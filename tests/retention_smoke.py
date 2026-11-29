"""Targeted retention test, restricted to newly created synthetic fixtures."""
import os, subprocess, uuid
from pathlib import Path
os.environ['PERENE_REP_MODE']='redemption'
exec(Path(__file__).with_name('supervised_representation.py').read_text(encoding='utf-8'))
def run(sql,allowed=True):
    p=subprocess.run(['docker','compose','-p','perene-dev','exec','-T','db','psql','-U','perene_dev','-d','perene','-v','ON_ERROR_STOP=1','-tAc',sql],capture_output=True,text=True)
    assert (p.returncode==0)==allowed,(p.stdout,p.stderr)
    return p.stdout.strip().splitlines()[-1] if p.stdout.strip() else ''
# Register an authorized act PDF so the existing FK cascade is exercised.
switch(holder)
registered=req('/acts')['acts'][0]['id']
with b.open(BASE+'/acts/'+registered+'/pdf',timeout=15) as response:
    assert response.read().startswith(b'%PDF-')
assert run("SELECT count(*) FROM document_pdf WHERE workspace_id='"+w+"'")=='1'
run("SET ROLE perene_runtime; UPDATE document_pdf SET digest=repeat('0',64) WHERE code='"+registered+"'",False)
cid=str(uuid.uuid4())
# Synthetic pending checkpoint: this is a DB fixture, not an on-chain proof.
run("INSERT INTO audit_checkpoint(workspace_id,id,seq,head,nonce,commitment,network,chain_id,contract,publisher,genesis_hash) SELECT id,'"+cid+"',audit_seq,audit_head,decode(repeat('00',32),'hex'),'"+uuid.uuid4().hex+uuid.uuid4().hex+"','LOCAL_EVM',11155111,'0x'||repeat('1',40),'0x'||repeat('2',40),'0x'||repeat('3',64) FROM workspace WHERE id='"+w+"'")
run("INSERT INTO audit_anchor_outbox(workspace_id,checkpoint_id,lease_token,lease_until) VALUES('"+w+"','"+cid+"','"+str(uuid.uuid4())+"',clock_timestamp()+interval '120 seconds')")
assert run("SELECT perene_maintain_expired(1,'"+w+"')")=='0'
run("SET ROLE perene_runtime; SELECT perene_maintain_expired(1,'"+w+"')",False)
run("SELECT perene_maintain_expired(NULL,'"+w+"')",False)
run("SELECT perene_maintain_expired(101,'"+w+"')",False)
run("UPDATE workspace SET expires_at=clock_timestamp()-interval '25 hours' WHERE id='"+w+"'")
assert run("SELECT perene_maintain_expired(1,'"+w+"')")=='0'
assert run("SELECT count(*) FROM settlement_order WHERE workspace_id='"+w+"'")=='1'
run("UPDATE audit_anchor_outbox SET lease_until=clock_timestamp()-interval '1 second' WHERE checkpoint_id='"+cid+"'")
assert run("SELECT perene_maintain_expired(1,'"+w+"')")=='1'
for table in ['workspace','actor','representation','quote_authorization','settlement_order','ledger_entry','audit_event','audit_checkpoint','audit_anchor_outbox','document_issuer','document_act','document_pdf','actor_contact','contact_attempt','evidence']:
    field='id' if table=='workspace' else 'workspace_id'
    assert run("SELECT count(*) FROM "+table+" WHERE "+field+"='"+w+"'")=='0',table
assert run("SELECT perene_maintain_expired(1,'"+w+"')")=='0'
print('PASS retention: supervised redemption, active anchor lease protected, bounded parameters, restricted API, complete targeted cascade and replay')
