import os, hashlib, secrets
from pathlib import Path
base=Path(__file__).with_name('settlement_smoke.py').read_text(encoding='utf-8')
exec(base.split('switch(clara);q1=')[0])
w=db("SELECT workspace_id FROM succession_case WHERE id='"+str(uuid.UUID(case_id))+"'")
def actor_session(actor):
    token=secrets.token_hex(32);csrf=secrets.token_hex(32)
    db("INSERT INTO demo_session(token_hash,workspace_id,actor_id,csrf_token,expires_at) VALUES('"+hashlib.sha256(token.encode()).hexdigest()+"','"+w+"','"+str(uuid.UUID(actor['id']))+"','"+csrf+"',now()+interval '10 minutes')")
    return token,csrf
def action(auth,path,body,expected):
    try:
        with urllib.request.urlopen(urllib.request.Request(BASE+path,data=json.dumps(body).encode(),headers={'Content-Type':'application/json','X-Perene-CSRF':auth[1],'Cookie':'perene_demo='+auth[0]}),timeout=20) as r:code=r.status
    except urllib.error.HTTPError as e:code=e.code
    assert code in expected,(path,code,expected)
    return code
switch(clara);q=post('/claims/'+c1+'/quotes',expected=201)
h=actor_session(holder);be=actor_session(clara);payload={'quoteId':q['id'],'idempotencyKey':key()}
def dispute():return action(h,case+'/disputes',{'reason':'BENEFICIARY_CONFLICT'},(201,))
def execute():return action(be,'/claims/'+c1+'/execute',payload,(201,409))
mode=os.getenv('PERENE_RACE_MODE','concurrent')
if mode=='dispute_first':dis=dispute();exe=execute();assert exe==409
elif mode=='execute_first':exe=execute();dis=dispute();assert exe==201
else:
    barrier=threading.Barrier(2)
    def run(i):barrier.wait(timeout=5);return dispute() if i==0 else execute()
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:dis,exe=list(pool.map(run,[0,1]))
assert dis==201 and req('/succession')['state']=='ON_HOLD'
assert db("SELECT count(*) FROM settlement_order WHERE workspace_id='"+w+"'")==('1' if exe==201 else '0')
assert action(be,'/claims/'+c1+'/execute',{'quoteId':q['id'],'idempotencyKey':key()},(409,))==409
print('PASS T30 dispute/execute '+mode+' result='+str(exe)+'; earlier commits preserved')
