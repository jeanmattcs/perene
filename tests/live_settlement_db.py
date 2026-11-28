"""Attempt stale, wrong-time and contested orders as the restricted runtime in a fresh fixture."""
from pathlib import Path
exec(Path(__file__).with_name('settlement_smoke.py').read_text(encoding='utf-8').split('switch(clara);q1=')[0])
w=db("SELECT workspace_id FROM succession_case WHERE id='"+case_id+"'")
switch(clara);old=authorized_quote(c1);new=authorized_quote(c1)
def deny(quote,offset=''):
    sql="SET ROLE perene_runtime; INSERT INTO settlement_order(workspace_id,id,claim_id,quote_id,actor_id,idempotency_key,action,executed_at) VALUES('"+w+"','"+key()+"','"+c1+"','"+quote['id']+"','"+clara['id']+"','"+key()+"','PORTABILITY',(SELECT demo_now "+offset+" FROM workspace WHERE id='"+w+"'))"
    p=subprocess.run(['docker','compose','-p','perene-dev','exec','-T','db','psql','-U','perene_dev','-d','perene','-v','ON_ERROR_STOP=1','-c',sql],capture_output=True,text=True)
    assert p.returncode!=0 and 'Live settlement context required' in p.stderr,(p.stdout,p.stderr)
deny(old)
deny(new,"+interval '1 second'")
posid=s['positionId']
db("UPDATE position SET price_cents=1001 WHERE workspace_id='"+w+"' AND id='"+posid+"'; UPDATE position SET price_cents=1000 WHERE workspace_id='"+w+"' AND id='"+posid+"'")
deny(new)
new=authorized_quote(c1)
switch(holder);post(case+'/disputes',{'reason':'BENEFICIARY_CONFLICT'},201)
deny(new)
assert db("SELECT count(*) FROM settlement_order WHERE workspace_id='"+w+"'")=='0'
assert req(pos+'/audit')['verified']
print('PASS persistence denies replaced quote, spoofed execution time, price ABA and live dispute; no order')

# Reissuing an equivalent opinion at the same simulated time must not invalidate the existing window.
b=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
exec(Path(__file__).with_name('settlement_smoke.py').read_text(encoding='utf-8').split('for cl in [c1,c2]:post')[0])
post(case+'/windows',{'claimId':c1,'opinionId':opinions[c1]['id']},201)
first=opinions[c1]['id']
post(case+'/opinions',{'expectedVersion':req('/succession')['version']},201)
second=next(x for x in req(case+'/opinions')['opinions'] if x['claimId']==c1)['id']
assert first!=second
assert db("SELECT count(DISTINCT input_digest) FROM opinion WHERE id IN ('"+first+"','"+second+"')")=='1'
switch(clara);post('/claims/'+c1+'/choice',{'action':'PORTABILITY'},201)
switch(op);post('/demo/clock',{'step':'NEXT_WINDOW'});post('/claims/'+c1+'/approve')
switch(clara);current=authorized_quote(c1)
post('/claims/'+c1+'/execute',{'quoteId':current['id'],'idempotencyKey':key()},201)
print('PASS equivalent opinion reissue preserves original window and exact authorization')
