"""Actual document lifecycle, negative cases, contact recovery and workspace isolation."""
import hashlib, json
from pathlib import Path
base=Path(__file__).with_name('succession_smoke.py').read_text(encoding='utf-8')
exec(base.split("identity=post")[0])
advisor=next(x for x in ctx['actors'] if x['role']=='ADVISOR')
for fixture,code in [('INCOMPLETE_FIXTURE','REQUIRED_FIELD_MISSING'),('TAMPERED_FIXTURE','SIGNATURE_INVALID'),('WRONG_SUBJECT_FIXTURE','SUBJECT_MISMATCH')]:
    switch(ben[0])
    e=post(case+'/evidence',{'claimId':cl['id'],'kind':'IDENTITY','fixtureId':fixture},201)
    assert code in e['validationCodes'],e
    d=req('/evidence/'+e['id']+'/document')
    assert hashlib.sha256(d['payload'].encode()).hexdigest()==d['digest']
    assert code in d['validationCodes'] and d['publicKey']
    switch(ben[1]);req('/evidence/'+e['id']+'/document',expected=404)
    switch(operator)
    post('/evidence/'+e['id']+'/review',{'decision':'APPROVED'},422)
    post('/evidence/'+e['id']+'/review',{'decision':'REJECTED','reason':'REVIEW_CONFIRMED'},422)
    post('/evidence/'+e['id']+'/review',{'decision':'REJECTED','reason':'FIELD_MISMATCH'})
    assert req('/evidence/'+e['id']+'/document')['reviewReason']=='FIELD_MISMATCH'
print('PASS document incomplete, tampered, wrong subject, reason, forbidden review and privacy')
switch(ben[0])
first=post(case+'/evidence',{'claimId':cl['id'],'kind':'IDENTITY','fixtureId':'VALID_FIXTURE'},201)
second=post(case+'/evidence',{'claimId':cl['id'],'kind':'IDENTITY','fixtureId':'VALID_FIXTURE'},201)
assert not first['validationCodes'] and not second['validationCodes']
switch(operator)
assert not req('/evidence/'+first['id']+'/document')['current']
post('/evidence/'+first['id']+'/review',{'decision':'APPROVED'},409)
post('/evidence/'+second['id']+'/review',{'decision':'APPROVED','reason':'REVIEW_CONFIRMED'})
doc=req('/evidence/'+second['id']+'/document')
assert doc['current'] and doc['status']=='APPROVED' and doc['reviewer']
assert json.loads(doc['payload'])['registration']==second['id']
print('PASS supersession and current independently reviewed document')
other=next(x for x in req('/succession')['claims'] if x['beneficiaryId']==ben[1]['id'])
failed=post(case+'/invitations',{'claimId':other['id'],'channel':'PRIMARY'},201)
assert not failed['sent'] and failed['reason']=='STALE_CONTACT'
switch(ben[1]);assert not req('/succession')['invitations'] and not req('/succession')['dossier']['contacts']
switch(operator)
assert req('/succession')['dossier']['contacts'][0]['outcome']=='STALE_CONTACT'
assert post(case+'/invitations',{'claimId':other['id'],'channel':'DEMO_INBOX'},201)['sent']
assert req('/succession')['dossier']['contacts'][0]['outcome']=='DELIVERED'
switch(ben[1]); assert len(req('/succession')['invitations'])==1
assert req('/succession')['claims'][0]['reservedUnits'] is None
assert not req('/acts')['acts']
switch(operator)
acts=req('/acts')['acts'];assert {x['kind'] for x in acts}=={'INSTRUCTION_PUBLISHED','EVENT_REPORTED'}
term=next(x for x in acts if x['kind']=='INSTRUCTION_PUBLISHED')
act=req('/acts/'+term['id'])
assert act['verified'] and act['auditMatches']
payload=json.loads(act['payload'])
assert hashlib.sha256(payload['auditCanonical'].encode()).hexdigest()==payload['auditHash']
assert hashlib.sha256(payload['auditFacts'].encode()).hexdigest()==json.loads(payload['auditCanonical'])['factsDigest']
switch(holder)
assert any(x['code']=='CONTACT_STALE' for x in req(pos+'/preflight')['items'])
assert req(pos+'/audit')['verified']
print('PASS stale contact, fallback delivery, private dossier and signed act')
# Another workspace cannot access any act or evidence; anonymous verifier contains no case information.
req('/demo/sessions',{'scenario':'B'},expected=201)
req('/acts/'+term['id'],expected=404);req('/evidence/'+second['id']+'/document',expected=404)
sample=req('/verification/demo')
assert sample['scope']=='PUBLIC_SYNTHETIC_SAMPLE_NOT_REGISTRY'
assert sample['payload']!=sample['tamperedPayload'] and hashlib.sha256(sample['payload'].encode()).hexdigest()==sample['digest']
assert term['id'] not in json.dumps(sample) and second['id'] not in json.dumps(sample)
# Two instruction versions, immutable superseded term.
new=req('/demo/session');p=req('/positions/'+new['positionId'])
ben2=[x for x in p['people'] if x['role']=='BENEFICIARY'];g2=[x for x in p['people'] if x['role']=='GUARDIAN']
draft2={'expectedVersion':0,'allocations':[{'beneficiaryId':x['id'],'basisPoints':5000} for x in ben2],'guardianIds':[x['id'] for x in g2],'text':'version one'}
req('/positions/'+new['positionId']+'/instructions',draft2,new['csrfToken'],201)
draft2['expectedVersion']=1;draft2['text']='version two'
req('/positions/'+new['positionId']+'/instructions',draft2,new['csrfToken'],201)
terms=req('/acts')['acts'];assert [x['state'] for x in terms]==['CURRENT','SUPERSEDED']
assert all(req('/acts/'+x['id'])['verified'] for x in terms)
print('PASS cross-workspace denial, public sample and signed version history')
