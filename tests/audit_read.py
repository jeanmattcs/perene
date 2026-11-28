import json
from pathlib import Path
exec(Path(__file__).with_name('settlement_smoke.py').read_text(encoding='utf-8').split("s=req('/demo/sessions'")[0])
s=req('/demo/sessions',{'scenario':'A'},expected=201);pos='/positions/'+s['positionId'];p=req(pos)
req(pos+'/instructions',{'expectedVersion':0,'allocations':[{'beneficiaryId':x['id'],'basisPoints':5000} for x in p['people'] if x['role']=='BENEFICIARY'],'guardianIds':[x['id'] for x in p['people'] if x['role']=='GUARDIAN'],'text':'private synthetic note'},s['csrfToken'],201)
audit=req(pos+'/audit');assert audit['verified'] and audit['verificationStatus']=='CONSISTENT_LOCAL' and audit['anchor'] is None
assert audit['events'][0]['actorName']=='Helena Almeida' and audit['events'][0]['actorRole']=='HOLDER' and audit['events'][0]['occurredAt']
assert 'private synthetic note' not in json.dumps(audit)
w=db("SELECT workspace_id FROM position WHERE id='"+s['positionId']+"'")
original=db("SELECT encode(convert_to(canonical_text,'UTF8'),'hex') FROM audit_event WHERE workspace_id='"+w+"' AND seq=1")
try:
    db("UPDATE audit_event SET canonical_text='not-json' WHERE workspace_id='"+w+"' AND seq=1")
    a=req(pos+'/audit');assert not a['verified'] and a['verificationStatus']=='DIVERGENT'
finally:
    db("UPDATE audit_event SET canonical_text=convert_from(decode('"+original+"','hex'),'UTF8') WHERE workspace_id='"+w+"' AND seq=1")
assert req(pos+'/audit')['verified']
try:
    db("UPDATE audit_event SET occurred_at=occurred_at+interval '1 second' WHERE workspace_id='"+w+"' AND seq=1")
    assert not req(pos+'/audit')['verified']
finally:
    db("UPDATE audit_event SET occurred_at=occurred_at-interval '1 second' WHERE workspace_id='"+w+"' AND seq=1")
assert req(pos+'/audit')['verified']
ctx=req('/demo/context');guard=next(x for x in ctx['actors'] if x['role']=='GUARDIAN');switch(guard)
req(pos+'/audit',expected=401)
print('PASS readable holder audit, no raw facts, malformed canonical and timestamp mismatch fail closed, guardian denied')
