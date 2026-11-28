import os
from pathlib import Path
base=Path(__file__).with_name('settlement_smoke.py').read_text(encoding='utf-8')
exec(base.split('# Scoped audit failure')[0].replace("BASE='http://127.0.0.1:5080/api/v1'","BASE=os.environ.get('PERENE_TEST_BASE','http://127.0.0.1:5080')+'/api/v1'"))
w=db("SELECT workspace_id FROM succession_case WHERE id='"+str(uuid.UUID(case_id))+"'")
assert uuid.UUID(w)
position=str(uuid.UUID(s['positionId']))
before_order=db("SELECT count(*) FROM settlement_order WHERE workspace_id='"+w+"'")
before_audit=db("SELECT audit_seq FROM workspace WHERE id='"+w+"'")
db("UPDATE position SET price_cents=1001 WHERE workspace_id='"+w+"' AND id='"+position+"'")
try:post('/claims/'+c2+'/execute',{'quoteId':q3['id'],'idempotencyKey':key()},409)
finally:db("UPDATE position SET price_cents=1000 WHERE workspace_id='"+w+"' AND id='"+position+"'")
assert db("SELECT count(*) FROM settlement_order WHERE workspace_id='"+w+"'")==before_order
assert db("SELECT audit_seq FROM workspace WHERE id='"+w+"'")==before_audit
print('PASS T22 changed price rejects old quote without mutation')
q3=authorized_quote(c2)
before_audit=db("SELECT audit_seq FROM workspace WHERE id='"+w+"'")
reserve=db("SELECT balance FROM account WHERE workspace_id='"+w+"' AND code='RESERVE' AND asset='USD_CENTS'")
# The reserve is unused in this fixture (only portability has executed). Change
# opening funding and materialized balance together as trusted lab admin.
assert db("SELECT count(*) FROM ledger_entry WHERE workspace_id='"+w+"' AND code='RESERVE'")=='0'
db("UPDATE account SET opening_balance=0,balance=0 WHERE workspace_id='"+w+"' AND code='RESERVE' AND asset='USD_CENTS'")
try:
    before=db("SELECT string_agg(code||':'||asset||':'||balance,',' ORDER BY code,asset) FROM account WHERE workspace_id='"+w+"'")
    post('/claims/'+c2+'/execute',{'quoteId':q3['id'],'idempotencyKey':key()},409)
    assert db("SELECT string_agg(code||':'||asset||':'||balance,',' ORDER BY code,asset) FROM account WHERE workspace_id='"+w+"'")==before
    assert db("SELECT count(*) FROM settlement_order WHERE workspace_id='"+w+"'")==before_order
    assert db("SELECT audit_seq FROM workspace WHERE id='"+w+"'")==before_audit
finally:db("UPDATE account SET opening_balance="+str(int(reserve))+",balance="+str(int(reserve))+" WHERE workspace_id='"+w+"' AND code='RESERVE' AND asset='USD_CENTS'")
print('PASS T23 insufficient reserve rolls back all preceding changes')
# Move the clock to exactly 180 days after acquisition (event date + 90d), with an expired approval.
switch(op)
db("UPDATE workspace SET demo_now='2027-02-26T12:00:00Z' WHERE id='"+w+"'")
post('/claims/'+c2+'/approve');switch(miguel);late=authorized_quote(c2)
assert late['grossCents']==9600000 and late['feeCents']==0 and late['netCents']==9600000
post('/claims/'+c2+'/execute',{'quoteId':late['id'],'idempotencyKey':key()},201)
print('PASS T21 exact maturity, zero penalty and real settlement')
switch(holder)
assert req(pos+'/audit')['verified']
original=db("SELECT encode(convert_to(facts_text,'UTF8'),'hex') FROM audit_event WHERE workspace_id='"+w+"' AND seq=1")
db("UPDATE audit_event SET facts_text='{}' WHERE workspace_id='"+w+"' AND seq=1")
try:assert not req(pos+'/audit')['verified']
finally:db("UPDATE audit_event SET facts_text=convert_from(decode('"+original+"','hex'),'UTF8') WHERE workspace_id='"+w+"' AND seq=1")
assert req(pos+'/audit')['verified']
print('PASS T25 persisted audit tamper detected and test fixture restored')
print('4/4 additional financial edge groups passed')
