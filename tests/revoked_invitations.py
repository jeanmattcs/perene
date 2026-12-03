"""Revoked cases must stop advertising invitations, while retaining history."""
from pathlib import Path

base=Path(__file__).with_name('settlement_smoke.py').read_text(encoding='utf-8')
exec(base.split("s=req('/demo/sessions'")[0])
s=req('/demo/sessions',{'scenario':'A'},expected=201)
pos='/positions/'+s['positionId'];p=req(pos)
ben=[x for x in p['people'] if x['role']=='BENEFICIARY']
guards=[x['id'] for x in p['people'] if x['role']=='GUARDIAN']
req(pos+'/instructions',{'expectedVersion':0,'allocations':[{'beneficiaryId':x['id'],'basisPoints':5000} for x in ben],'guardianIds':guards,'text':'revocation regression'},s['csrfToken'],201)
ctx=req('/demo/context');op=next(x for x in ctx['actors'] if x['role']=='OPERATOR')
holder=next(x for x in ctx['actors'] if x['role']=='HOLDER')
switch(op);case_id=post('/cases',{'positionId':s['positionId'],'expectedVersion':1,'eventFixture':'DEATH_REPORTED'},201)['id']
case='/cases/'+case_id
for cl in req('/succession')['claims']:
    post(case+'/invitations',{'claimId':cl['id']},201)
switch(ben[0]);invite=req('/succession')['invitations'][0]['id']
switch(holder);post(case+'/revoke')
for actor in ben:
    switch(actor);view=req('/succession')
    assert view['state']=='REVOKED' and view['invitations']==[],view
switch(ben[0]);post('/invitations/claim',{'invitationId':invite},409)
switch(op);post(case+'/invitations',{'claimId':cl['id']},409)
assert db("SELECT count(*) FROM invitation WHERE workspace_id=(SELECT workspace_id FROM succession_case WHERE id='"+case_id+"')")=='2'
print('PASS revoked case hides invitations, rejects acceptance and retains history')
