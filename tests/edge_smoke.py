import json, urllib.request, urllib.error, http.cookiejar, concurrent.futures, threading, subprocess, uuid
BASE='http://127.0.0.1:5080/api/v1'
def browser(): return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
b=browser()
def req(path,body=None,csrf=None,expected=200,opener=None):
    headers={'Content-Type':'application/json'} if body is not None else {}
    if csrf: headers['X-Perene-CSRF']=csrf
    try:
        with (opener or b).open(urllib.request.Request(BASE+path,data=None if body is None else json.dumps(body).encode(),headers=headers),timeout=20) as r: code=r.status; raw=r.read()
    except urllib.error.HTTPError as e: code=e.code;raw=e.read()
    assert code in (expected if isinstance(expected,tuple) else (expected,)),(path,code,expected,raw)
    return (code,json.loads(raw)) if isinstance(expected,tuple) else json.loads(raw)
def race(path,body,expected):
    barrier=threading.Barrier(2)
    def go(_):
        barrier.wait(timeout=5)
        return req(path,body,ctx['csrfToken'],expected)[0]
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:return sorted(ex.map(go,range(2)))
def switch(actor):
    global ctx
    ctx.update(req('/demo/role',{'actorId':actor['id']},ctx['csrfToken']))
def post(path,body,expected=200):return req(path,body,ctx['csrfToken'],expected)
def db(sql):
    return subprocess.check_output(['docker','compose','-p','perene-dev','exec','-T','db','psql','-U','perene_dev','-d','perene','-v','ON_ERROR_STOP=1','-tAc',sql],text=True).strip()
s=req('/demo/sessions',{'scenario':'A'},expected=201); pos='/positions/'+s['positionId']; p=req(pos)
ben=[a for a in p['people'] if a['role']=='BENEFICIARY']; guardians=[a for a in p['people'] if a['role']=='GUARDIAN']; g=[a['id'] for a in guardians]
draft={'expectedVersion':0,'allocations':[{'beneficiaryId':ben[0]['id'],'basisPoints':6000},{'beneficiaryId':ben[1]['id'],'basisPoints':4000}],'guardianIds':g,'text':'edge fixture'}
for x,y in [(6000,3900),(6000,4100),(-1,10001),(0,10000)]:
    bad={**draft,'allocations':[{'beneficiaryId':ben[0]['id'],'basisPoints':x},{'beneficiaryId':ben[1]['id'],'basisPoints':y}]}
    req(pos+'/instructions',bad,s['csrfToken'],422)
assert req(pos)['version']==0
print('PASS T02 invalid totals and nonpositive allocation')
req(pos+'/instructions',draft,s['csrfToken'],201)
ctx=req('/demo/context'); operator=next(a for a in ctx['actors'] if a['role']=='OPERATOR');holder=next(a for a in ctx['actors'] if a['role']=='HOLDER')
switch(operator)
assert race('/cases',{'positionId':s['positionId'],'expectedVersion':1,'eventFixture':'DEATH_REPORTED'},(201,409))==[201,409]
v=req('/succession'); case='/cases/'+v['caseId']; cl=next(c for c in v['claims'] if c['beneficiaryId']==ben[1]['id'])
print('PASS T04 simultaneous report one case')
post(case+'/invitations',{'claimId':cl['id']},201)
switch(ben[1]); inv=req('/succession')['invitations'][0]['id']; inv=str(uuid.UUID(inv))
assert db("UPDATE invitation SET expires_at=now()-interval '1 minute' WHERE id='"+inv+"' AND used_at IS NULL RETURNING id").splitlines()[0]==inv
post('/invitations/claim',{'invitationId':inv},409)
switch(operator);post(case+'/invitations',{'claimId':cl['id']},201)
switch(ben[1]); new=req('/succession')['invitations'][0]['id'];assert new!=inv
post('/invitations/claim',{'invitationId':inv},409);post('/invitations/claim',{'invitationId':new})
print('PASS T05 expired and superseded invitations denied')
switch(guardians[0]);v=req('/succession');post(case+'/attestations',{'expectedSharedRevision':v['sharedRevision'],'decision':'CONFIRM'},422)
switch(operator);post(case+'/opinions',{'expectedVersion':req('/succession')['version']},422)
switch(next(a for a in ctx['actors'] if a['role']=='ADVISOR'));death=post(case+'/evidence',{'claimId':None,'kind':'DEATH','fixtureId':'VALID_FIXTURE'},201)['id'];switch(operator)
post('/evidence/'+death+'/review',{'decision':'APPROVED'})
print('PASS T06 no event evidence blocks quorum and opinion')
switch(guardians[0]);rev=req('/succession')['sharedRevision']
assert race(case+'/attestations',{'expectedSharedRevision':rev,'decision':'CONFIRM'},(200,409))==[200,409]
assert req('/succession')['confirmations']==1
switch(operator);post(case+'/opinions',{'expectedVersion':req('/succession')['version']},422)
switch(guardians[1]);post(case+'/attestations',{'expectedSharedRevision':rev,'decision':'CONFIRM'})
print('PASS T09/T11 one guardian and concurrent duplicate')
switch(ben[1])
bad=post(case+'/evidence',{'claimId':cl['id'],'kind':'IDENTITY','fixtureId':'INCOMPLETE_FIXTURE'},201)['id']
switch(operator);post('/evidence/'+bad+'/review',{'decision':'REJECTED'})
v=req('/succession');post(case+'/opinions',{'expectedVersion':v['version']},201)
o=next(o for o in req(case+'/opinions')['opinions'] if o['claimId']==cl['id']);assert o['decision']['outcome']=='REVIEW_REQUIRED'
print('PASS T07 rejected identity blocks eligibility')
switch(ben[1]); proofs=[post(case+'/evidence',{'claimId':cl['id'],'kind':kind,'fixtureId':'VALID_FIXTURE'},201)['id'] for kind in ['IDENTITY','DOCUMENT','RESIDENCE']]
switch(operator)
for eid in proofs:post('/evidence/'+eid+'/review',{'decision':'APPROVED'})
v=req('/succession');post(case+'/opinions',{'expectedVersion':v['version']},201)
o=next(o for o in req(case+'/opinions')['opinions'] if o['claimId']==cl['id'])
assert o['decision']['outcome']=='ELIGIBLE' and o['decision']['contestDays']==15 and o['current']
print('PASS T15 MER with residence eligible and 15-day requirement')
v=req('/succession');post(case+'/opinions',{'expectedVersion':v['version']},201)
o2=next(o for o in req(case+'/opinions')['opinions'] if o['claimId']==cl['id'])
assert o['decision']==o2['decision'] and o['id']!=o2['id']
oid1=str(uuid.UUID(o['id']));oid2=str(uuid.UUID(o2['id']))
assert db("SELECT count(DISTINCT input_digest) FROM opinion WHERE id IN ('"+oid1+"','"+oid2+"')")=='1'
print('PASS T24 same facts and policy produce same digest and decision')
other=browser(); t=req('/demo/sessions',{'scenario':'B'},expected=201,opener=other)
req(case+'/opinions',expected=404,opener=other)
req(case+'/evidence',{'claimId':None,'kind':'DEATH','fixtureId':'VALID_FIXTURE'},t['csrfToken'],404,opener=other)
print('PASS T42 cross-workspace case read/write denied')
print('9/9 targeted edge checks passed')
