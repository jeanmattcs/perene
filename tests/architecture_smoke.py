# Local-only architecture regression using the existing isolated settlement fixture.
from pathlib import Path
import subprocess
base=Path(__file__).with_name('settlement_smoke.py').read_text(encoding='utf-8')
exec(base.split('switch(clara);q1=')[0])
w=db("SELECT workspace_id FROM succession_case WHERE id='"+str(uuid.UUID(case_id))+"'")
assert uuid.UUID(w)
assert req('/succession')['state']=='READY'
switch(clara);q1=authorized_quote(c1)
# Explicitly try to commit invalid batches as the restricted runtime role.
def bad_commit(sql):
    p=subprocess.run(['docker','compose','-p','perene-dev','exec','-T','db','psql','-U','perene_dev','-d','perene','-v','ON_ERROR_STOP=1','-c',sql],capture_output=True,text=True)
    assert p.returncode!=0 and ('Unbalanced or empty ledger batch' in p.stderr or 'Settlement has no ledger batch' in p.stderr or 'Invalid direct destination ledger' in p.stderr),(p.stdout,p.stderr)
def create_order(order):
    return "INSERT INTO settlement_order(workspace_id,id,claim_id,quote_id,actor_id,idempotency_key,action,executed_at) VALUES('"+w+"','"+order+"','"+c1+"','"+q1['id']+"','"+clara['id']+"','"+key()+"','PORTABILITY',(SELECT demo_now FROM workspace WHERE id='"+w+"'));"
for mode in ('no_batch','empty','unbalanced'):
    order,batch=key(),key()
    sql='SET ROLE perene_runtime; BEGIN; '+create_order(order)
    if mode!='no_batch':sql+="INSERT INTO ledger_batch VALUES('"+w+"','"+batch+"','"+order+"');"
    if mode=='unbalanced':sql+="INSERT INTO ledger_entry VALUES('"+w+"','"+batch+"','HOLDER','UNITS',-1);"
    bad_commit(sql+'COMMIT;')
    assert db("SELECT count(*) FROM settlement_order WHERE workspace_id='"+w+"'")=='0'
print('PASS database rejects missing, empty and unbalanced batches at commit')
# Ensure approved quote is bound to a price revision, even if price returns to its original value.
posid=str(uuid.UUID(s['positionId']))
db("UPDATE position SET price_cents=1001 WHERE workspace_id='"+w+"' AND id='"+posid+"'; UPDATE position SET price_cents=1000 WHERE workspace_id='"+w+"' AND id='"+posid+"'")
post('/claims/'+c1+'/execute',{'quoteId':q1['id'],'idempotencyKey':key()},409)
fresh=authorized_quote(c1)
post('/claims/'+c1+'/execute',{'quoteId':fresh['id'],'idempotencyKey':key()},201)
assert db("SELECT count(*) FROM price_version WHERE workspace_id='"+w+"'")=='3'
print('PASS price ABA change invalidates legacy quote even at same numeric price')
# Finish both claims and verify fully settled case cannot mutate.
switch(op);post('/demo/clock',{'step':'NEXT_WINDOW'});post('/claims/'+c2+'/approve')
switch(miguel);q2=authorized_quote(c2);post('/claims/'+c2+'/execute',{'quoteId':q2['id'],'idempotencyKey':key()},201)
switch(op);assert req('/succession')['state']=='SETTLED'
before=db("SELECT audit_seq FROM workspace WHERE id='"+w+"'")
post(case+'/evidence',{'claimId':None,'kind':'DEATH','fixtureId':'VALID_FIXTURE'},409)
post(case+'/opinions',{'expectedVersion':req('/succession')['version']},409)
switch(g[0]);post(case+'/attestations',{'expectedSharedRevision':req('/succession')['sharedRevision'],'decision':'CONTEST'},409)
assert db("SELECT audit_seq FROM workspace WHERE id='"+w+"'")==before
print('PASS terminal case prevents changes to shared evidence, opinions and attestations')
# Purge is explicitly admin-only and tested on this completed synthetic fixture only.
assert db("SELECT public.perene_purge_expired(1,'"+w+"')")=='0'
db("UPDATE workspace SET expires_at=clock_timestamp()-interval '25 hours' WHERE id='"+w+"'")
assert db("SELECT public.perene_purge_expired(1,'"+w+"')")=='1'
assert db("SELECT count(*) FROM workspace WHERE id='"+w+"'")=='0'
assert db("SELECT count(*) FROM settlement_order WHERE workspace_id='"+w+"'")=='0'
assert db("SELECT count(*) FROM audit_event WHERE workspace_id='"+w+"'")=='0'
print('PASS targeted maintenance purges expired demo and rejects unexpired fixture')
print('4/4 architectural integration groups passed')
