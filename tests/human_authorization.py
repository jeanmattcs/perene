from pathlib import Path
base=Path(__file__).with_name('settlement_smoke.py').read_text(encoding='utf-8')
exec(base.split('switch(clara);q1=')[0])
fin=next(x for x in ctx['actors'] if x['role']=='FINANCIAL_AUTHORIZER')
advisor=next(x for x in ctx['actors'] if x['role']=='ADVISOR')
w=db("SELECT workspace_id FROM succession_case WHERE id='"+str(uuid.UUID(case_id))+"'")
def snapshot():
    return db("SELECT (SELECT count(*) FROM settlement_order WHERE workspace_id=w.id),(SELECT count(*) FROM quote_authorization WHERE workspace_id=w.id),(SELECT string_agg(code||':'||asset||':'||balance,',' ORDER BY code,asset) FROM account WHERE workspace_id=w.id) FROM workspace w WHERE id='"+w+"'")
def deny_authorize(actor,quote,status=403):
    switch(actor);post('/quotes/'+quote['id']+'/authorize',expected=status)
switch(clara);raw=post('/claims/'+c1+'/quotes',expected=201)
before=snapshot()
post('/claims/'+c1+'/execute',{'quoteId':raw['id'],'idempotencyKey':key()},409)
assert req('/claims/'+c1+'/quotes/current')['quote']['authorized'] is False
for actor in (clara,op,holder,advisor,g[0]):deny_authorize(actor,raw)
assert snapshot()==before
switch(fin);assert req('/claims/'+c1+'/quotes/current')['quote']['id']==raw['id']
post('/claims/'+c1+'/approve',expected=403)
eid=req('/succession')['evidence'][0]['id'];post('/evidence/'+eid+'/review',{'decision':'APPROVED'},403)
post('/claims/'+c1+'/quotes',expected=403)
post('/claims/'+c1+'/execute',{'quoteId':raw['id'],'idempotencyKey':key()},403)
# Unknown/cross-workspace identifiers cannot be authorized.
post('/quotes/'+key()+'/authorize',expected=404)
a=post('/quotes/'+raw['id']+'/authorize');assert a['authorized'] and not a['replayed']
assert post('/quotes/'+raw['id']+'/authorize')['replayed']
assert db("SELECT count(*) FROM quote_authorization WHERE workspace_id='"+w+"'")=='1'
print('PASS H02/H03 independent financial role; quote cannot execute before explicit authorization; replay safe')
# A new identical proposal still requires separate consent and authorization.
switch(clara);new=post('/claims/'+c1+'/quotes',expected=201)
assert new['id']!=raw['id']
post('/claims/'+c1+'/execute',{'quoteId':raw['id'],'idempotencyKey':key()},409)
post('/claims/'+c1+'/execute',{'quoteId':new['id'],'idempotencyKey':key()},409)
switch(fin);post('/quotes/'+raw['id']+'/authorize',expected=409)
post('/quotes/'+new['id']+'/authorize')
switch(clara);assert req('/claims/'+c1+'/quotes/current')['quote']['authorized']
# Price ABA invalidates even when numeric value matches.
position=s['positionId']
db("UPDATE position SET price_cents=1001 WHERE workspace_id='"+w+"' AND id='"+position+"'; UPDATE position SET price_cents=1000 WHERE workspace_id='"+w+"' AND id='"+position+"'")
assert req('/claims/'+c1+'/quotes/current')['quote'] is None
post('/claims/'+c1+'/execute',{'quoteId':new['id'],'idempotencyKey':key()},409)
switch(fin);post('/quotes/'+new['id']+'/authorize',expected=409)
switch(clara);newer=post('/claims/'+c1+'/quotes',expected=201)
switch(fin);post('/quotes/'+newer['id']+'/authorize')
switch(op);post('/demo/clock',{'step':'FIVE_MINUTES'})
switch(clara);post('/claims/'+c1+'/execute',{'quoteId':newer['id'],'idempotencyKey':key()},409)
switch(fin);post('/quotes/'+newer['id']+'/authorize',expected=409)
switch(clara);last=authorized_quote(c1)
post('/claims/'+c1+'/execute',{'quoteId':last['id'],'idempotencyKey':key()},201)
print('PASS H04/H05 exact quote, supersession, ABA, expiry, reauthorization and final consent')
# Preserve first order, reject self-review and invalidate pending claims when shared evidence changes.
switch(op);proof=post(case+'/evidence',{'claimId':None,'kind':'DEATH','fixtureId':'VALID_FIXTURE'},201)['id']
before=snapshot()
post('/evidence/'+proof+'/review',{'decision':'APPROVED'},403)
post('/evidence/'+proof+'/review',{'decision':'REJECTED'},403)
assert snapshot()==before
assert not req('/succession')['deathApproved']
assert db("SELECT count(*) FROM settlement_order WHERE workspace_id='"+w+"'")=='1'
switch(advisor);replacement=post(case+'/evidence',{'claimId':None,'kind':'DEATH','fixtureId':'VALID_FIXTURE'},201)['id']
switch(op);post('/evidence/'+replacement+'/review',{'decision':'APPROVED'})
assert req('/succession')['deathApproved']
print('PASS H01/H09 self-review denied, superseded evidence independently reviewed, prior order preserved')
print('3/3 human authorization integration groups passed')
