import json, urllib.request, urllib.error, http.cookiejar
BASE='http://127.0.0.1:5080/api/v1'
b=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def req(path, body=None, csrf=None, expected=200):
    h={'Content-Type':'application/json'} if body is not None else {}
    if csrf: h['X-Perene-CSRF']=csrf
    try:
        with b.open(urllib.request.Request(BASE+path,data=None if body is None else json.dumps(body).encode(),headers=h),timeout=20) as r: code=r.status; data=r.read()
    except urllib.error.HTTPError as e: code=e.code; data=e.read()
    assert code==expected,(path,code,expected,data)
    return json.loads(data)
s=req('/demo/sessions',{'scenario':'A'},expected=201)
pos='/positions/'+s['positionId']; p=req(pos)
ben=[x for x in p['people'] if x['role']=='BENEFICIARY']; guardians=[x for x in p['people'] if x['role']=='GUARDIAN']
draft={'expectedVersion':0,'allocations':[{'beneficiaryId':ben[0]['id'],'basisPoints':6000},{'beneficiaryId':ben[1]['id'],'basisPoints':4000}],'guardianIds':[g['id'] for g in guardians],'text':'fixture'}
req(pos+'/instructions',draft,s['csrfToken'],201)
ctx=req('/demo/context'); actors=ctx['actors']; operator=next(x for x in actors if x['role']=='OPERATOR'); holder=next(x for x in actors if x['role']=='HOLDER')
def switch(actor):
    global ctx
    ctx.update(req('/demo/role',{'actorId':actor['id']},ctx['csrfToken']))
    assert ctx['actorId']==actor['id']
def post(path,body,expected=200): return req(path,body,ctx['csrfToken'],expected)
post('/cases',{'positionId':s['positionId'],'expectedVersion':1,'eventFixture':'DEATH_REPORTED'},403)
switch(operator); c=post('/cases',{'positionId':s['positionId'],'expectedVersion':1,'eventFixture':'DEATH_REPORTED'},201); case='/cases/'+c['id']
post('/cases',{'positionId':s['positionId'],'expectedVersion':1,'eventFixture':'DEATH_REPORTED'},409)
cl=next(x for x in req('/succession')['claims'] if x['beneficiaryId']==ben[0]['id'])
assert sum(x['reservedUnits'] for x in req('/succession')['claims'])==24000
print('PASS event authorization, snapshot and one case')
post(case+'/invitations',{'claimId':cl['id']},201);switch(ben[1]);assert req('/succession')['invitations']==[]
switch(ben[0]); view=req('/succession');assert len(view['claims'])==1 and view['claims'][0]['reservedUnits'] is None
invite=view['invitations'][0]['id'];post('/invitations/claim',{'invitationId':invite});post('/invitations/claim',{'invitationId':invite},409)
assert req('/succession')['claims'][0]['state']=='CLAIMED';print('PASS private inbox and single-use claim')
identity=post(case+'/evidence',{'claimId':cl['id'],'kind':'IDENTITY','fixtureId':'VALID_FIXTURE'},201)['id']
doc=post(case+'/evidence',{'claimId':cl['id'],'kind':'DOCUMENT','fixtureId':'VALID_FIXTURE'},201)['id']
post('/evidence/'+identity+'/review',{'decision':'APPROVED'},403)
switch(next(a for a in ctx['actors'] if a['role']=='ADVISOR'));death=post(case+'/evidence',{'claimId':None,'kind':'DEATH','fixtureId':'INCOMPLETE_FIXTURE'},201)['id'];switch(operator)
post('/evidence/'+death+'/review',{'decision':'APPROVED'},422)
switch(next(a for a in ctx['actors'] if a['role']=='ADVISOR'));death=post(case+'/evidence',{'claimId':None,'kind':'DEATH','fixtureId':'VALID_FIXTURE'},201)['id'];switch(operator)
post('/evidence/'+death+'/review',{'decision':'APPROVED'})
post('/evidence/'+identity+'/review',{'decision':'APPROVED'})
assert next(x for x in req('/succession')['claims'] if x['id']==cl['id'])['state']=='CLAIMED'
post('/evidence/'+doc+'/review',{'decision':'APPROVED'})
assert next(x for x in req('/succession')['claims'] if x['id']==cl['id'])['state']=='VERIFIED'
print('PASS independent evidence review and incomplete evidence rejection')
switch(guardians[0]);v=req('/succession');assert v['claims']==[] and all(x['kind']=='DEATH' for x in v['evidence']);rev=v['sharedRevision']
post(case+'/attestations',{'expectedSharedRevision':rev,'decision':'CONFIRM'})
post(case+'/attestations',{'expectedSharedRevision':rev,'decision':'CONFIRM'},409)
switch(guardians[1]);assert post(case+'/attestations',{'expectedSharedRevision':rev,'decision':'CONFIRM'})['quorum']
assert req('/succession')['state']=='POLICY_REVIEW';print('PASS distinct guardian quorum and restricted view')
switch(operator); v=req('/succession'); result=post(case+'/opinions',{'expectedVersion':v['version']},201)
opinions=req(case+'/opinions')['opinions']
clara=next(o for o in opinions if o['beneficiaryId']==ben[0]['id'])
miguel=next(o for o in opinions if o['beneficiaryId']==ben[1]['id'])
assert clara['decision']['outcome']=='ELIGIBLE' and clara['decision']['contestDays']==7 and clara['current']
assert miguel['decision']['outcome']=='REVIEW_REQUIRED' and miguel['decision']['contestDays']==15 and 'RESIDENCE' in miguel['decision']['missingEvidence']
assert len(result['opinions'])==2
switch(ben[0]); assert len(req(case+'/opinions')['opinions'])==1
switch(guardians[0]);req(case+'/opinions',expected=403)
print('PASS versioned jurisdiction opinions and role-based visibility')

switch(ben[0]);post(case+'/evidence',{'claimId':cl['id'],'kind':'IDENTITY','fixtureId':'VALID_FIXTURE'},201)
assert req('/succession')['confirmations']==2 and req('/succession')['sharedRevision']==rev
switch(next(a for a in ctx['actors'] if a['role']=='ADVISOR'));post(case+'/evidence',{'claimId':None,'kind':'DEATH','fixtureId':'VALID_FIXTURE'},201);switch(operator)
assert req('/succession')['confirmations']==0 and req('/succession')['sharedRevision']>rev
switch(guardians[2]);post(case+'/attestations',{'expectedSharedRevision':rev,'decision':'CONFIRM'},409)
print('PASS separate individual and shared evidence revisions')
switch(operator); stale=req(case+'/opinions')['opinions']; assert all(not o['current'] for o in stale)
pending=next(e for e in req('/succession')['evidence'] if e['kind']=='DEATH' and e['status']=='PENDING')
post('/evidence/'+pending['id']+'/review',{'decision':'APPROVED'})
switch(guardians[2]); v=req('/succession'); post(case+'/attestations',{'expectedSharedRevision':v['sharedRevision'],'decision':'CONTEST'})
switch(next(a for a in ctx['actors'] if a['role']=='ADVISOR'));post(case+'/evidence',{'claimId':None,'kind':'DEATH','fixtureId':'VALID_FIXTURE'},201);switch(operator)
v=req('/succession'); assert v['state']=='ON_HOLD' and v['contests']>=1
post(case+'/opinions',{'expectedVersion':v['version']},409)
print('PASS stale opinions and persistent contest after evidence replacement')

switch(holder);draft['expectedVersion']=1;post(pos+'/instructions',draft,409)
assert req(pos+'/audit')['verified'];print('PASS instruction freeze and audit chain')
s=req('/demo/sessions',{'scenario':'B'},expected=201)
pos='/positions/'+s['positionId']; p=req(pos)
ben=[x for x in p['people'] if x['role']=='BENEFICIARY']; guardians=[x for x in p['people'] if x['role']=='GUARDIAN']
draft={'expectedVersion':0,'allocations':[{'beneficiaryId':x['id'],'basisPoints':5000} for x in ben],'guardianIds':[g['id'] for g in guardians],'text':'fixture'}
req(pos+'/instructions',draft,s['csrfToken'],201)
ctx=req('/demo/context');operator=next(x for x in ctx['actors'] if x['role']=='OPERATOR')
switch(operator); c=post('/cases',{'positionId':s['positionId'],'expectedVersion':1,'eventFixture':'DEATH_REPORTED'},201);case='/cases/'+c['id']
switch(next(a for a in ctx['actors'] if a['role']=='ADVISOR'));death=post(case+'/evidence',{'claimId':None,'kind':'DEATH','fixtureId':'VALID_FIXTURE'},201)['id'];switch(operator);post('/evidence/'+death+'/review',{'decision':'APPROVED'})
for guardian in guardians[:2]:
    switch(guardian);v=req('/succession');post(case+'/attestations',{'expectedSharedRevision':v['sharedRevision'],'decision':'CONFIRM'})
switch(operator);v=req('/succession');post(case+'/opinions',{'expectedVersion':v['version']},201)
opinions=req(case+'/opinions')['opinions']
lia=next(x for x in ben if x['name'].startswith('Lia'));theo=next(x for x in ben if x['name'].startswith('Theo'))
l=next(o['decision'] for o in opinions if o['beneficiaryId']==lia['id']);t=next(o['decision'] for o in opinions if o['beneficiaryId']==theo['id'])
assert l['outcome']=='REVIEW_REQUIRED' and l['requiredDestination']=='SUPERVISED' and 'MINOR_DIRECT_RECEIPT_DENIED' in l['reasons']
assert t['outcome']=='DENIED' and 'DIRECT_RECEIPT_DENIED' in t['reasons'] and t['contestDays']==30 and t['allowedActions']==[]
print('PASS family B minor and configured Solaris denial')
print('9/9 succession integration checks passed')

