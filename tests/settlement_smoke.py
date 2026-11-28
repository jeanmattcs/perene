import json, urllib.request, urllib.error, http.cookiejar, concurrent.futures, threading, subprocess, uuid
BASE='http://127.0.0.1:5080/api/v1'
b=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def req(path,body=None,csrf=None,expected=200):
    headers={'Content-Type':'application/json'} if body is not None else {}
    if csrf:headers['X-Perene-CSRF']=csrf
    try:
        with b.open(urllib.request.Request(BASE+path,data=None if body is None else json.dumps(body).encode(),headers=headers),timeout=20) as r:code=r.status;raw=r.read()
    except urllib.error.HTTPError as e:code=e.code;raw=e.read()
    assert code in (expected if isinstance(expected,tuple) else (expected,)),(path,code,expected,raw)
    return (code,json.loads(raw)) if isinstance(expected,tuple) else json.loads(raw)
def db(sql):
    return subprocess.check_output(['docker','compose','-p','perene-dev','exec','-T','db','psql','-U','perene_dev','-d','perene','-v','ON_ERROR_STOP=1','-tAc',sql],text=True).strip()
def switch(actor):
    global ctx
    ctx.update(req('/demo/role',{'actorId':actor['id']},ctx['csrfToken']))
def post(path,body=None,expected=200):return req(path,{} if body is None else body,ctx['csrfToken'],expected)
def key():return str(uuid.uuid4())
def authorized_quote(cl):
    actor=next(x for x in ctx['actors'] if x['id']==ctx['actorId'])
    quote=post('/claims/'+cl+'/quotes',expected=201)
    switch(next(x for x in ctx['actors'] if x['role']=='FINANCIAL_AUTHORIZER'))
    post('/quotes/'+quote['id']+'/authorize')
    switch(actor)
    return quote
s=req('/demo/sessions',{'scenario':'A'},expected=201);pos='/positions/'+s['positionId'];p=req(pos)
ben=[a for a in p['people'] if a['role']=='BENEFICIARY'];g=[a for a in p['people'] if a['role']=='GUARDIAN']
clara=next(a for a in ben if a['name'].startswith('Clara'));miguel=next(a for a in ben if a['name'].startswith('Miguel'))
req(pos+'/instructions',{'expectedVersion':0,'allocations':[{'beneficiaryId':clara['id'],'basisPoints':6000},{'beneficiaryId':miguel['id'],'basisPoints':4000}],'guardianIds':[a['id'] for a in g],'text':'financial fixture'},s['csrfToken'],201)
ctx=req('/demo/context');op=next(a for a in ctx['actors'] if a['role']=='OPERATOR');holder=next(a for a in ctx['actors'] if a['role']=='HOLDER')
switch(op);case_id=post('/cases',{'positionId':s['positionId'],'expectedVersion':1,'eventFixture':'DEATH_REPORTED'},201)['id'];case='/cases/'+case_id
claims={c['beneficiaryId']:c['id'] for c in req('/succession')['claims']};c1=claims[clara['id']];c2=claims[miguel['id']]
switch(next(a for a in ctx['actors'] if a['role']=='ADVISOR'));death=post(case+'/evidence',{'claimId':None,'kind':'DEATH','fixtureId':'VALID_FIXTURE'},201)['id'];switch(op);post('/evidence/'+death+'/review',{'decision':'APPROVED'})
for actor,cl in [(clara,c1),(miguel,c2)]:
    post(case+'/invitations',{'claimId':cl},201);switch(actor);invite=req('/succession')['invitations'][0]['id'];post('/invitations/claim',{'invitationId':invite})
    kinds=['IDENTITY','DOCUMENT']+(['RESIDENCE'] if actor==miguel else [])
    ids=[post(case+'/evidence',{'claimId':cl,'kind':kind,'fixtureId':'VALID_FIXTURE'},201)['id'] for kind in kinds]
    switch(op)
    for eid in ids:post('/evidence/'+eid+'/review',{'decision':'APPROVED'})
for guardian in g[:2]:
    switch(guardian);v=req('/succession');post(case+'/attestations',{'expectedSharedRevision':v['sharedRevision'],'decision':'CONFIRM'})
switch(op);v=req('/succession');post(case+'/opinions',{'expectedVersion':v['version']},201)
opinions={o['claimId']:o for o in req(case+'/opinions')['opinions']}
for cl in [c1,c2]:post(case+'/windows',{'claimId':cl,'opinionId':opinions[cl]['id']},201)
switch(clara);post('/claims/'+c1+'/choice',{'action':'PORTABILITY'},201)
switch(miguel);post('/claims/'+c2+'/choice',{'action':'REDEMPTION'},201)
switch(op);post('/claims/'+c1+'/approve',expected=409);post('/demo/clock',{'step':'NEXT_WINDOW'});post('/claims/'+c1+'/approve');post('/claims/'+c2+'/approve',expected=409)
print('PASS T26 before and exactly at window boundary; independent claim windows')
switch(clara);q1=authorized_quote(c1)
assert (q1['units'],q1['grossCents'],q1['feeCents'],q1['netCents'])==(14400,0,0,0)
k=key();payload={'quoteId':q1['id'],'idempotencyKey':k};barrier=threading.Barrier(2)
def race(i):
    barrier.wait(timeout=5);return req('/claims/'+c1+'/execute',payload,ctx['csrfToken'],(200,201))
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:results=list(ex.map(race,range(2)))
assert sorted(r[0] for r in results)==[200,201] and results[0][1]['id']==results[1][1]['id']
post('/claims/'+c1+'/execute',{'quoteId':q1['id'],'idempotencyKey':key()},409)
post('/claims/'+c1+'/execute',{'quoteId':key(),'idempotencyKey':k},409)
print('PASS T19/T29/T31 portability, concurrent replay and payload conflict')
switch(op);post('/demo/clock',{'step':'NEXT_WINDOW'});post('/claims/'+c2+'/approve')
switch(miguel);q2=authorized_quote(c2)
assert (q2['units'],q2['grossCents'],q2['feeCents'],q2['netCents'])==(9600,9600000,480000,9120000)
switch(op);post('/demo/clock',{'step':'FIVE_MINUTES'});switch(miguel)
post('/claims/'+c2+'/execute',{'quoteId':q2['id'],'idempotencyKey':key()},409)
q3=authorized_quote(c2)
print('PASS T20/T22 early redemption and quote expires at exact boundary')
# Scoped audit failure injected only in this newly generated workspace. No other database rows affected.
w=db("SELECT workspace_id FROM succession_case WHERE id='"+str(uuid.UUID(case_id))+"'")
assert uuid.UUID(w)
fn='test_audit_fail_'+uuid.uuid4().hex[:12]
db("CREATE FUNCTION "+fn+"() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.workspace_id='"+w+"'::uuid AND NEW.action='SETTLEMENT_EXECUTED' THEN RAISE EXCEPTION 'injected audit failure'; END IF; RETURN NEW; END; $$; CREATE TRIGGER "+fn+" BEFORE INSERT ON audit_event FOR EACH ROW EXECUTE FUNCTION "+fn+"()")
before=db("SELECT string_agg(code||':'||asset||':'||balance,',' ORDER BY code,asset) FROM account WHERE workspace_id='"+w+"'")
try:
    post('/claims/'+c2+'/execute',{'quoteId':q3['id'],'idempotencyKey':key()},500)
    assert db("SELECT count(*) FROM settlement_order WHERE workspace_id='"+w+"'")=='1'
    assert db("SELECT string_agg(code||':'||asset||':'||balance,',' ORDER BY code,asset) FROM account WHERE workspace_id='"+w+"'")==before
finally:db("DROP TRIGGER "+fn+" ON audit_event; DROP FUNCTION "+fn+"()")
print('PASS audit failure rolls back order, balance and ledger')
post('/claims/'+c2+'/execute',{'quoteId':q3['id'],'idempotencyKey':key()},201)
switch(holder);v=req(case+'/settlement');bal={(x['account'],x['asset']):x['balance'] for x in v['balances']}
assert bal['HOLDER','UNITS']==0 and bal['REDEEMED','UNITS']==9600 and bal['BENEFICIARY:'+clara['id'],'UNITS']==14400
assert bal['BENEFICIARY:'+miguel['id'],'USD_CENTS']==9120000 and bal['FEES','USD_CENTS']==480000 and bal['RESERVE','USD_CENTS']==14400000
assert db("SELECT count(*) FROM (SELECT batch_id,asset,sum(delta) FROM ledger_entry WHERE workspace_id='"+w+"' GROUP BY batch_id,asset HAVING sum(delta)<>0) bad")=='0'
assert db("SELECT count(*) FROM account a WHERE workspace_id='"+w+"' AND balance<>opening_balance+COALESCE((SELECT sum(delta) FROM ledger_entry e WHERE e.workspace_id=a.workspace_id AND e.code=a.code AND e.asset=a.asset),0)")=='0'
assert req('/succession')['state']=='SETTLED' and req(pos+'/audit')['verified']
print('PASS T19/T20 I6/I8/I10 balanced batches, account reconciliation and audit')
print('5/5 financial integration groups passed')
