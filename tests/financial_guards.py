# Isolated local fixture; requires running development API and perene-dev database.
import os, hashlib, secrets
from pathlib import Path
base=Path(__file__).with_name('settlement_smoke.py').read_text(encoding='utf-8')
exec(base.split('switch(clara);q1=')[0])
# Local test: independently authenticated simulated actors, so lock races are real.
workspace=db("SELECT workspace_id FROM succession_case WHERE id='"+str(uuid.UUID(case_id))+"'")
assert uuid.UUID(workspace)
def actor_session(actor):
    token=secrets.token_hex(32);csrf=secrets.token_hex(32)
    db("INSERT INTO demo_session(token_hash,workspace_id,actor_id,csrf_token,expires_at) VALUES('"+hashlib.sha256(token.encode()).hexdigest()+"','"+workspace+"','"+str(uuid.UUID(actor['id']))+"','"+csrf+"',now()+interval '10 minutes')")
    return token,csrf
def as_actor(token,csrf,path,body,expected):
    headers={'Content-Type':'application/json','X-Perene-CSRF':csrf,'Cookie':'perene_demo='+token}
    try:
        with urllib.request.urlopen(urllib.request.Request(BASE+path,data=json.dumps(body).encode(),headers=headers),timeout=20) as r:code=r.status;raw=r.read()
    except urllib.error.HTTPError as e:code=e.code;raw=e.read()
    assert code in expected,(path,code,expected,raw)
    return code,json.loads(raw)
switch(clara);q1=post('/claims/'+c1+'/quotes',expected=201); token,csrf=actor_session(holder)
# Change the applicable policy version on this isolated local development catalog, then restore it.
old=db("SELECT config_json FROM policy_version WHERE code='AST' AND version=1")
policy=json.loads(old);policy['version']=999;policy['contestDays']=8;policy['effectiveFrom']='2026-12-01'
assert db("SELECT count(*) FROM policy_version WHERE code='AST' AND version=999")=='0'
db("INSERT INTO policy_version(code,version,effective_from,config_json) VALUES('AST',999,'2026-12-01','"+json.dumps(policy,separators=(',',':')).replace("'","''")+"')")
try:
    assert not next(x for x in req(case+'/opinions')['opinions'] if x['claimId']==c1)['current']
    post('/claims/'+c1+'/execute',{'quoteId':q1['id'],'idempotencyKey':key()},409)
    assert db("SELECT count(*) FROM settlement_order WHERE workspace_id='"+workspace+"'")=='0'
finally:
    db("DELETE FROM policy_version WHERE code='AST' AND version=999")
print('PASS policy supersession denies stale opinion and execution')
# Open a dispute before execute, resolve with explicit fixture, and verify old opinions cannot be used.
assert as_actor(token,csrf,case+'/disputes',{'reason':'BENEFICIARY_CONFLICT'},(201,))[0]==201
post('/claims/'+c1+'/execute',{'quoteId':q1['id'],'idempotencyKey':key()},409)
switch(op);post(case+'/resolve',{'fixture':'INVALID'},422);post(case+'/resolve',{'fixture':'VALID_RESOLUTION_FIXTURE'})
assert req('/succession')['confirmations']==0
post(case+'/windows',{'claimId':c1,'opinionId':opinions[c1]['id']},409)
print('PASS T27/T32 dispute blocks settlement and resolution invalidates quorum, opinion and window')
# Re-establish quorum and open fresh window before exercising the revoke/execute race.
for guardian in g[:2]:
    switch(guardian);v=req('/succession');post(case+'/attestations',{'expectedSharedRevision':v['sharedRevision'],'decision':'CONFIRM'})
switch(op);v=req('/succession');post(case+'/opinions',{'expectedVersion':v['version']},201)
fresh=next(o for o in req(case+'/opinions')['opinions'] if o['claimId']==c1)
post(case+'/windows',{'claimId':c1,'opinionId':fresh['id']},201)
switch(clara);post('/claims/'+c1+'/choice',{'action':'PORTABILITY'},201)
switch(op);post('/demo/clock',{'step':'NEXT_WINDOW'});post('/claims/'+c1+'/approve')
switch(clara);q=post('/claims/'+c1+'/quotes',expected=201)
benef_token,benef_csrf=actor_session(clara)
# Exercise both serial orders deterministically via separate test fixtures across invocations.
mode=os.getenv('PERENE_RACE_MODE','concurrent')
payload={'quoteId':q['id'],'idempotencyKey':key()}
if mode=='revoke_first':
    rev=as_actor(token,csrf,case+'/revoke',{},(200,))[0];exe=as_actor(benef_token,benef_csrf,'/claims/'+c1+'/execute',payload,(409,))[0]
elif mode=='execute_first':
    exe=as_actor(benef_token,benef_csrf,'/claims/'+c1+'/execute',payload,(201,))[0];rev=as_actor(token,csrf,case+'/revoke',{},(200,))[0]
else:
    barrier=threading.Barrier(2)
    def run(action):
        barrier.wait(timeout=5)
        return as_actor(token,csrf,case+'/revoke',{},(200,)) if action==0 else as_actor(benef_token,benef_csrf,'/claims/'+c1+'/execute',payload,(201,409))
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:results=list(ex.map(run,[0,1]))
    rev,exe=results[0][0],results[1][0]
assert rev==200 and exe in (201,409)
assert db("SELECT count(*) FROM settlement_order WHERE workspace_id='"+workspace+"'")==('1' if exe==201 else '0')
assert req(case+'/settlement')['revoked']
post('/claims/'+c1+'/execute',{'quoteId':q['id'],'idempotencyKey':key()},409)
print('PASS T28/T30 revoke/execute '+mode+'; result='+str(exe)+'; committed operations preserved')
print('3/3 guard groups passed')
