"""New synthetic fixtures only. A balanced batch is not necessarily an authorized batch."""
from pathlib import Path
exec(Path(__file__).with_name('settlement_smoke.py').read_text(encoding='utf-8').split('switch(clara);q1=')[0])
w=db("SELECT workspace_id FROM succession_case WHERE id='"+case_id+"'")
switch(clara);quote=authorized_quote(c1)
def deny(sql):
    p=subprocess.run(['docker','compose','-p','perene-dev','exec','-T','db','psql','-U','perene_dev','-d','perene','-v','ON_ERROR_STOP=1','-c','SET ROLE perene_runtime; '+sql],capture_output=True,text=True)
    assert p.returncode!=0 and 'Invalid direct destination ledger' in p.stderr,(p.stdout,p.stderr)
oid,bid=key(),key()
wrong='BENEFICIARY:'+miguel['id']
deny("BEGIN; INSERT INTO account(workspace_id,code,asset,opening_balance,balance) VALUES('"+w+"','"+wrong+"','UNITS',0,0); INSERT INTO settlement_order(workspace_id,id,claim_id,quote_id,actor_id,idempotency_key,action,executed_at) VALUES('"+w+"','"+oid+"','"+c1+"','"+quote['id']+"','"+clara['id']+"','"+key()+"','PORTABILITY',(SELECT demo_now FROM workspace WHERE id='"+w+"')); INSERT INTO ledger_batch VALUES('"+w+"','"+bid+"','"+oid+"'); INSERT INTO ledger_entry VALUES('"+w+"','"+bid+"','HOLDER','UNITS',-14400),('"+w+"','"+bid+"','"+wrong+"','UNITS',14400); UPDATE account SET balance=balance-14400 WHERE workspace_id='"+w+"' AND code='HOLDER' AND asset='UNITS'; UPDATE account SET balance=balance+14400 WHERE workspace_id='"+w+"' AND code='"+wrong+"' AND asset='UNITS'; COMMIT;")
assert db("SELECT count(*) FROM settlement_order WHERE workspace_id='"+w+"'")=='0'
assert db("SELECT count(*) FROM account WHERE workspace_id='"+w+"' AND code='"+wrong+"'")=='0'
post('/claims/'+c1+'/execute',{'quoteId':quote['id'],'idempotencyKey':key()},201)
bid=db("SELECT id FROM ledger_batch WHERE workspace_id='"+w+"'")
deny("BEGIN; INSERT INTO ledger_entry VALUES('"+w+"','"+bid+"','RESERVE','USD_CENTS',-1),('"+w+"','"+bid+"','FEES','USD_CENTS',1); UPDATE account SET balance=balance-1 WHERE workspace_id='"+w+"' AND code='RESERVE' AND asset='USD_CENTS'; UPDATE account SET balance=balance+1 WHERE workspace_id='"+w+"' AND code='FEES' AND asset='USD_CENTS'; COMMIT;")
assert db("SELECT count(*) FROM ledger_entry WHERE workspace_id='"+w+"' AND batch_id='"+bid+"'")=='2'
switch(holder);assert req(pos+'/audit')['verified']
print('PASS exact direct plan: balanced wrong beneficiary rejected, later balanced append rejected, valid execution preserved')
