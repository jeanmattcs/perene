"""Account invariant tests on a newly created synthetic workspace."""
from pathlib import Path
exec(Path(__file__).with_name('settlement_smoke.py').read_text(encoding='utf-8').split('switch(clara);q1=')[0])
w=db("SELECT workspace_id FROM succession_case WHERE id='"+case_id+"'")
def deny(sql,message):
    p=subprocess.run(['docker','compose','-p','perene-dev','exec','-T','db','psql','-U','perene_dev','-d','perene','-v','ON_ERROR_STOP=1','-c','SET ROLE perene_runtime; '+sql],capture_output=True,text=True)
    assert p.returncode!=0 and message in p.stderr,(p.stdout,p.stderr)
before=db("SELECT balance FROM account WHERE workspace_id='"+w+"' AND code='HOLDER'")
deny("UPDATE account SET balance=balance+1 WHERE workspace_id='"+w+"' AND code='HOLDER'","Account balance does not reconcile")
assert db("SELECT balance FROM account WHERE workspace_id='"+w+"' AND code='HOLDER'")==before
deny("INSERT INTO account(workspace_id,code,asset,opening_balance,balance) VALUES('"+w+"','BENEFICIARY:"+clara['id']+"','USD_CENTS',10,10)","Invalid account opening")
deny("INSERT INTO account(workspace_id,code,asset,opening_balance,balance) VALUES('"+w+"','FAKE','UNITS',0,0)","Invalid account opening")
switch(clara);quote=authorized_quote(c1);oid,bid=key(),key();dest='BENEFICIARY:'+clara['id']
# The correct ledger entries, but no materialized account updates: must still roll back.
deny("BEGIN; INSERT INTO account(workspace_id,code,asset,opening_balance,balance) VALUES('"+w+"','"+dest+"','UNITS',0,0); INSERT INTO settlement_order(workspace_id,id,claim_id,quote_id,actor_id,idempotency_key,action,executed_at) VALUES('"+w+"','"+oid+"','"+c1+"','"+quote['id']+"','"+clara['id']+"','"+key()+"','PORTABILITY',(SELECT demo_now FROM workspace WHERE id='"+w+"')); INSERT INTO ledger_batch VALUES('"+w+"','"+bid+"','"+oid+"'); INSERT INTO ledger_entry VALUES('"+w+"','"+bid+"','HOLDER','UNITS',-14400),('"+w+"','"+bid+"','"+dest+"','UNITS',14400); COMMIT;","Account balance does not reconcile")
assert db("SELECT count(*) FROM settlement_order WHERE workspace_id='"+w+"'")=='0'
assert db("SELECT count(*) FROM account WHERE workspace_id='"+w+"' AND code='"+dest+"'")=='0'
post('/claims/'+c1+'/execute',{'quoteId':quote['id'],'idempotencyKey':key()},201)
assert db("SELECT count(*) FROM account a WHERE workspace_id='"+w+"' AND balance<>opening_balance+COALESCE((SELECT sum(delta) FROM ledger_entry e WHERE e.workspace_id=a.workspace_id AND e.code=a.code AND e.asset=a.asset),0)")=='0'
print('PASS account opening, fabricated balance and correct ledger without materialized deltas denied; valid settlement reconciles')
