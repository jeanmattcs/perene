"""An issued opinion must preserve its original approved documents across later revisions."""
from pathlib import Path
import hashlib
base=Path(__file__).with_name('settlement_smoke.py').read_text(encoding='utf-8')
exec(base.split('for cl in [c1,c2]:post(case')[0])
old=next(a for a in req('/acts')['acts'] if a['resourceId']==opinions[c1]['id'])
original=req('/acts/'+old['id'])
f=json.loads(original['payload'])['facts']
identity=next(e for e in f['basis']['evidence'] if e['kind']=='IDENTITY')
assert identity['usedAsApproved'] and identity['reviewSequence']
with b.open(BASE+'/acts/'+old['id']+'/pdf',timeout=15) as response: pdf=response.read()
switch(clara)
replacement=post(case+'/evidence',{'claimId':c1,'kind':'IDENTITY','fixtureId':'VALID_FIXTURE'},201)
switch(op)
assert not next(o for o in req(case+'/opinions')['opinions'] if o['claimId']==c1)['current']
post(case+'/windows',{'claimId':c1,'opinionId':old['resourceId']},409)
after=req('/acts/'+old['id']);assert after==original
with b.open(BASE+'/acts/'+old['id']+'/pdf',timeout=15) as response: assert response.read()==pdf
post(case+'/opinions',{'expectedVersion':req('/succession')['version']},201)
current=next(o for o in req(case+'/opinions')['opinions'] if o['claimId']==c1)
assert current['decision']['outcome']=='REVIEW_REQUIRED'
new=next(a for a in req('/acts')['acts'] if a['resourceId']==current['id'])
proof=json.loads(req('/acts/'+new['id'])['payload'])['facts']['basis']
pending=next(e for e in proof['evidence'] if e['kind']=='IDENTITY')
assert pending['id']==replacement['id'] and not pending['usedAsApproved'] and pending['reviewSequence'] is None
assert req('/verification/pdf',{'code':old['id'],'digest':hashlib.sha256(pdf).hexdigest()})['status']=='HISTORICAL'
switch(miguel);req('/acts/'+old['id'],expected=404);req('/acts/'+new['id'],expected=404)
print('PASS evidence replacement invalidates current opinion, blocks old authorization, preserves signed decision and archived PDF; new pending evidence recorded, privacy maintained')
