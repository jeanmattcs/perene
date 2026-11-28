from pathlib import Path
base=Path(__file__).with_name('settlement_smoke.py').read_text(encoding='utf-8')
exec(base.split('switch(clara);q1=')[0])
switch(clara);old=post('/claims/'+c1+'/quotes',expected=201)
post('/claims/'+c1+'/choice',{'action':'REDEMPTION'},201)
post('/claims/'+c1+'/execute',{'quoteId':old['id'],'idempotencyKey':key()},409)
switch(op);post('/claims/'+c1+'/approve')
switch(clara);new=post('/claims/'+c1+'/quotes',expected=201)
assert new['action']=='REDEMPTION' and new['grossCents']==14400000 and new['feeCents']==720000
post('/claims/'+c1+'/execute',{'quoteId':old['id'],'idempotencyKey':key()},409)
print('PASS T22 changed choice requires new approval and quote')
barrier=threading.Barrier(2)
def race(i):
    barrier.wait(timeout=5);return req('/claims/'+c1+'/execute',{'quoteId':new['id'],'idempotencyKey':key()},ctx['csrfToken'],(201,409))[0]
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:codes=sorted(pool.map(race,[0,1]))
assert codes==[201,409]
w=db("SELECT workspace_id FROM succession_case WHERE id='"+str(uuid.UUID(case_id))+"'")
assert db("SELECT count(*) FROM settlement_order WHERE workspace_id='"+w+"'")=='1'
print('PASS T29 different keys concurrent: one order')
print('2/2 additional choice/idempotency groups passed')
