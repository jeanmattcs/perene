from pathlib import Path
import hashlib,secrets
base=Path(__file__).with_name('settlement_smoke.py').read_text(encoding='utf-8')
exec(base.split('switch(clara);q1=')[0])
fin=next(x for x in ctx['actors'] if x['role']=='FINANCIAL_AUTHORIZER')
w=db("SELECT workspace_id FROM succession_case WHERE id='"+str(uuid.UUID(case_id))+"'")
switch(clara);quote=post('/claims/'+c1+'/quotes',expected=201)
def deny_sql(sql,message):
    p=subprocess.run(['docker','compose','-p','perene-dev','exec','-T','db','psql','-U','perene_dev','-d','perene','-v','ON_ERROR_STOP=1','-c','SET ROLE perene_runtime; '+sql],capture_output=True,text=True)
    assert p.returncode!=0 and message in p.stderr,(p.stdout,p.stderr)
deny_sql("INSERT INTO quote_authorization VALUES('"+w+"','"+quote['id']+"','"+op['id']+"',(SELECT demo_now FROM workspace WHERE id='"+w+"'))","Independent financial authorizer required")
deny_sql("INSERT INTO settlement_order(workspace_id,id,claim_id,quote_id,actor_id,idempotency_key,action,executed_at) VALUES('"+w+"','"+key()+"','"+c1+"','"+quote['id']+"','"+clara['id']+"','"+key()+"','PORTABILITY',(SELECT demo_now FROM workspace WHERE id='"+w+"'))","Exact quote authorization required")
assert db("SELECT count(*) FROM settlement_order WHERE workspace_id='"+w+"'")=='0'
print('PASS H02 database denies non-financial authorization and order without exact authorization')
# Independent authenticated test sessions (not UI role switching during race).
def session(actor):
    token=secrets.token_hex(32);csrf=secrets.token_hex(32)
    db("INSERT INTO demo_session(token_hash,workspace_id,actor_id,csrf_token,expires_at) VALUES('"+hashlib.sha256(token.encode()).hexdigest()+"','"+w+"','"+str(uuid.UUID(actor['id']))+"','"+csrf+"',now()+interval '10 minutes')")
    return token,csrf
def call(auth,path,body,expected):
    headers={'Content-Type':'application/json','X-Perene-CSRF':auth[1],'Cookie':'perene_demo='+auth[0]}
    try:
        with urllib.request.urlopen(urllib.request.Request(BASE+path,data=json.dumps(body).encode(),headers=headers),timeout=20) as r:code=r.status;raw=r.read()
    except urllib.error.HTTPError as e:code=e.code;raw=e.read()
    assert code in expected,(path,code,raw)
    return code,json.loads(raw)
fa=session(fin);ba=session(clara);barrier=threading.Barrier(2)
def race(i):
    barrier.wait(timeout=5)
    return call(fa,'/quotes/'+quote['id']+'/authorize',{},(200,)) if i==0 else call(ba,'/claims/'+c1+'/execute',{'quoteId':quote['id'],'idempotencyKey':key()},(201,409))
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:auth,exe=list(pool.map(race,[0,1]))
assert auth[0]==200
if exe[0]==409:call(ba,'/claims/'+c1+'/execute',{'quoteId':quote['id'],'idempotencyKey':key()},(201,))
assert db("SELECT count(*) FROM settlement_order WHERE workspace_id='"+w+"'")=='1'
assert db("SELECT count(*) FROM audit_event WHERE workspace_id='"+w+"' AND action='QUOTE_AUTHORIZED'")=='1'
print('PASS H06 authorization/execute simultaneous; exactly one order and one authorization event; first result='+str(exe[0]))
# Separate workspace, real role; not merely a random unknown quote ID.
old=b
b=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
other=req('/demo/sessions',{'scenario':'A'},expected=201)
other_ctx=req('/demo/context');other_fin=next(x for x in other_ctx['actors'] if x['role']=='FINANCIAL_AUTHORIZER')
other_ctx.update(req('/demo/role',{'actorId':other_fin['id']},other_ctx['csrfToken']))
req('/quotes/'+quote['id']+'/authorize',{},other_ctx['csrfToken'],404)
req('/claims/'+c1+'/quotes/current',expected=404)
b=old
print('PASS H07 cross-workspace financial authorization and quote read denied')
print('3/3 database and concurrency authorization groups passed')
