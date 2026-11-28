import os,json,subprocess
from pathlib import Path
exec(Path(__file__).with_name('settlement_smoke.py').read_text(encoding='utf-8').split("s=req('/demo/sessions'")[0])
cid=json.loads(Path('local-data/anchor-cert-local/offline-pending.json').read_text(encoding='utf-8'))['checkpoint']
exe=Path('src/Perene.Anchor/bin/Debug/net10.0/Perene.Anchor.exe').resolve()
def anchor(*args):
    p=subprocess.run([str(exe),*args],capture_output=True,text=True,timeout=100)
    assert p.returncode==0,(args,p.stderr)
    return json.loads(p.stdout)
result=anchor('verify',cid);assert result['Valid'] and result['status']=='VERIFICATION_UNAVAILABLE',result
for i in range(1,6):
    db("UPDATE audit_anchor_outbox SET next_attempt_at=clock_timestamp()-interval '1 second' WHERE checkpoint_id='"+cid+"'")
    r=anchor('process');assert r['id']==cid and r['status']==('FAILED' if i==5 else 'RETRYABLE_ERROR'),r
    assert db("SELECT attempts FROM audit_anchor_outbox WHERE checkpoint_id='"+cid+"'")==str(i)
assert anchor('process')['status']=='NO_DUE_CHECKPOINT'
s=req('/demo/sessions',{'scenario':'A'},expected=201);pos='/positions/'+s['positionId'];p=req(pos)
req(pos+'/instructions',{'expectedVersion':0,'allocations':[{'beneficiaryId':x['id'],'basisPoints':5000} for x in p['people'] if x['role']=='BENEFICIARY'],'guardianIds':[x['id'] for x in p['people'] if x['role']=='GUARDIAN'],'text':'offline anchor fixture'},s['csrfToken'],201)
assert req(pos+'/audit')['verified']
print('PASS AN03 RPC outage records five bounded attempts; terminal failure; no core outage')
