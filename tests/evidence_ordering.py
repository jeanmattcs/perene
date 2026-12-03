"""An older transaction must not make the next submitted proof look superseded."""
from pathlib import Path

base = Path(__file__).with_name('settlement_smoke.py').read_text(encoding='utf-8')
exec(base.split("s=req('/demo/sessions'")[0])
s=req('/demo/sessions',{'scenario':'A'},expected=201)
pos='/positions/'+s['positionId'];p=req(pos)
beneficiary=next(x for x in p['people'] if x['role']=='BENEFICIARY')
guards=[x['id'] for x in p['people'] if x['role']=='GUARDIAN']
req(pos+'/instructions',{'expectedVersion':0,'allocations':[{'beneficiaryId':beneficiary['id'],'basisPoints':10000}],'guardianIds':guards,'text':'ordering regression'},s['csrfToken'],201)
ctx=req('/demo/context');op=next(x for x in ctx['actors'] if x['role']=='OPERATOR')
advisor=next(x for x in ctx['actors'] if x['role']=='ADVISOR')
switch(op);case_id=post('/cases',{'positionId':s['positionId'],'expectedVersion':1,'eventFixture':'DEATH_REPORTED'},201)['id']
case='/cases/'+case_id
switch(advisor)
old=post(case+'/evidence',{'claimId':None,'kind':'DEATH','fixtureId':'VALID_FIXTURE'},201)['id']
# Only this test's new evidence is changed. A timestamp ahead of the wall clock
# deterministically exercises the monotonic fallback, without race timing assumptions.
db("UPDATE evidence SET submitted_at=clock_timestamp()+interval '1 hour' WHERE id='"+old+"'")
new=post(case+'/evidence',{'claimId':None,'kind':'DEATH','fixtureId':'VALID_FIXTURE'},201)['id']
view=req('/succession')
assert next(x for x in view['evidence'] if x['id']==new)['current']
assert not next(x for x in view['evidence'] if x['id']==old)['current']
switch(op)
post('/evidence/'+old+'/review',{'decision':'APPROVED'},409)
post('/evidence/'+new+'/review',{'decision':'APPROVED'})
assert req('/succession')['deathApproved']
print('PASS evidence submissions strictly ordered and latest proof reviewable')
