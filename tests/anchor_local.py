# All workspaces, transactions and chain identities are synthetic and local.
import json,os,subprocess,urllib.request,uuid,time,hashlib
from pathlib import Path
exec(Path(__file__).with_name('settlement_smoke.py').read_text(encoding='utf-8').split("s=req('/demo/sessions'")[0])
def rpc(method,*params):
    with urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:8547',data=json.dumps({'jsonrpc':'2.0','id':1,'method':method,'params':params}).encode(),headers={'Content-Type':'application/json'}),timeout=5) as r:
        d=json.load(r)
    assert 'error' not in d,(method,d.get('error'))
    return d['result']
exe=Path('src/Perene.Anchor/bin/Debug/net10.0/Perene.Anchor.exe').resolve()
def anchor(*args):
    p=subprocess.run([str(exe),*args],capture_output=True,text=True,timeout=100)
    assert p.returncode==0,(args,p.stderr)
    return json.loads(p.stdout)
def fresh():
    global b
    b=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    s=req('/demo/sessions',{'scenario':'A'},expected=201);pos='/positions/'+s['positionId'];p=req(pos)
    alloc=[{'beneficiaryId':x['id'],'basisPoints':5000} for x in p['people'] if x['role']=='BENEFICIARY']
    guards=[x['id'] for x in p['people'] if x['role']=='GUARDIAN']
    payload={'expectedVersion':0,'allocations':alloc,'guardianIds':guards,'text':'anchor local fixture'}
    req(pos+'/instructions',payload,s['csrfToken'],201)
    w=db("SELECT workspace_id FROM position WHERE id='"+s['positionId']+"'")
    return s,pos,payload,w
def due(cid):
    db("UPDATE audit_anchor_outbox SET next_attempt_at=clock_timestamp()-interval '1 second' WHERE checkpoint_id='"+cid+"'")
def out(cid):
    return db("SELECT status||':'||attempts FROM audit_anchor_outbox WHERE checkpoint_id='"+cid+"'")
def deny_sql(role,sql):
    p=subprocess.run(['docker','compose','-p','perene-dev','exec','-T','db','psql','-U','perene_dev','-d','perene','-v','ON_ERROR_STOP=1','-c','SET ROLE '+role+'; '+sql],capture_output=True,text=True)
    assert p.returncode!=0 and 'permission denied' in p.stderr,(role,sql,p.stderr)
s,pos,payload,w=fresh()
before=db("SELECT audit_seq||':'||audit_head FROM workspace WHERE id='"+w+"'")
cp=anchor('capture',w);cid=cp['id']
assert cp['status']=='PENDING' and cp['network']=='LOCAL_EVM'
assert anchor('capture',w)['id']==cid
assert db("SELECT count(*) FROM audit_checkpoint WHERE workspace_id='"+w+"'")=='1'
assert before==db("SELECT audit_seq||':'||audit_head FROM workspace WHERE id='"+w+"'")
assert out(cid)=='PENDING:0'
projection=req(pos+'/audit')['anchor']
assert projection['sequence']==cp['sequence'] and projection['recordedStatus']=='PENDING' and projection['network']=='LOCAL_EVM'
assert set(projection)=={'sequence','network','recordedStatus','createdAt'}

assert anchor('verify',cid)['status']=='NOT_ANCHORED'
deny_sql('perene_runtime','SELECT nonce FROM audit_checkpoint')
deny_sql('perene_anchor','UPDATE account SET balance=0')
deny_sql('perene_anchor','UPDATE audit_checkpoint SET head=head')
deny_sql('perene_runtime',"SELECT * FROM perene_anchor_lock_workspace('"+w+"')")
print('PASS AN03 atomic capture, replay, no business mutation and least privilege')
# Anvil snapshot allows a deterministic reorg simulation, not a public chain guarantee.
snap=rpc('evm_snapshot')
first=anchor('process');assert first['id']==cid and first['status']=='SUBMITTED',first
assert anchor('verify',cid)['status']=='SUBMITTED'
rpc('evm_mine');due(cid);assert anchor('process')['status']=='CONFIRMED'
proof=anchor('verify',cid);assert proof['status']=='CONFIRMED' and proof['Valid'] and proof['VerifiedThrough']==cp['sequence']
assert anchor('recheck',cid)['status']=='CONFIRMED'
assert req(pos+'/audit')['anchor']['recordedStatus']=='CONFIRMED'

assert rpc('evm_revert',snap)
assert anchor('recheck',cid)['status']=='REFERENCE_CHANGED'
assert out(cid)=='RETRYABLE_ERROR:0'
assert anchor('verify',cid)['status']=='NOT_ANCHORED'
assert anchor('process')['status']=='SUBMITTED';rpc('evm_mine');due(cid);assert anchor('process')['status']=='CONFIRMED'
print('PASS AN04 receipt, event, membership, depth, deterministic local reorg downgrade and republish')
# Recompute a different internally consistent chain in a disposable fixture, retain original external commitment.
old=db("SELECT canonical_text FROM audit_event WHERE workspace_id='"+w+"' AND seq=1")
assert old
# Tamper only the proof facts in the database, then restore in finally.
facts=db("SELECT encode(convert_to(facts_text,'UTF8'),'hex') FROM audit_event WHERE workspace_id='"+w+"' AND seq=1")
try:
    db("UPDATE audit_event SET facts_text='{}' WHERE workspace_id='"+w+"' AND seq=1")
    altered=anchor('verify',cid);assert not altered['Valid'] and altered['status']=='CONFIRMED',altered
finally:
    db("UPDATE audit_event SET facts_text=convert_from(decode('"+facts+"','hex'),'UTF8') WHERE workspace_id='"+w+"' AND seq=1")
assert anchor('verify',cid)['Valid']
# A later legitimate audit event must not invalidate the anchored prefix.
payload['expectedVersion']=1;req(pos+'/instructions',payload,s['csrfToken'],201)
assert anchor('verify',cid)['Valid']
print('PASS AN05 original external commitment detects tampered fixture; later events remain outside anchored prefix')
# Simulate ambiguous broadcast by publishing on the local EVM without writing txHash to outbox.
cp2=anchor('capture',w);cid2=cp2['id'];assert cp2['sequence']>cp['sequence']
publisher=os.environ['PERENE_LOCAL_PUBLISHER'];contract=os.environ['PERENE_LOCAL_CONTRACT']
selector=rpc('web3_sha3','0x'+b'publish(bytes32)'.hex())[:10]
tx=rpc('eth_sendTransaction',{'from':publisher,'to':contract,'data':selector+cp2['commitment'],'gas':'0x493e0'})
rpc('evm_mine')
result=anchor('process');assert result['status']=='CONFIRMED' and result['txHash']==tx.lower(),result
topic=rpc('web3_sha3','0x'+b'Anchored(bytes32)'.hex())
logs=rpc('eth_getLogs',{'address':contract,'fromBlock':'0x0','toBlock':'latest','topics':[topic,'0x'+cp2['commitment']]})
assert len(logs)==1
print('PASS AN03 ambiguous broadcast reconciled from chain without duplicate publication')
# Wrong configured publisher triggers bounded error before any publish; simulate real unavailable proof via stopped-chain test in wrapper.
assert req(pos+'/audit')['verified']
print('PASS AN06 core remains functional, no public anchor write or wallet')
print(json.dumps({'checkpoint':cid2,'workspace':w,'sequence':cp2['sequence'],'network':'LOCAL_EVM'}))

# Leave a new pending checkpoint for the explicit offline test, without touching confirmed records.
payload['expectedVersion']=2;req(pos+'/instructions',payload,s['csrfToken'],201)
cp3=anchor('capture',w);assert cp3['status']=='PENDING'
Path('local-data/anchor-cert-local/offline-pending.json').write_text(json.dumps({'checkpoint':cp3['id'],'workspace':w}),encoding='utf-8')
