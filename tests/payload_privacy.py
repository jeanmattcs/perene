"""Verify the actual read payloads before/after invitation and verification."""
from pathlib import Path
base=Path(__file__).with_name('succession_smoke.py').read_text(encoding='utf-8')
exec(base.split('switch(ben[0]);post(case+')[0])
# One verified, one unclaimed. Operator can see both; financial role only the verified.
switch(ben[1])
v=req('/succession');assert len(v['claims'])==1 and v['claims'][0]['reservedUnits'] is None
assert req(case+'/opinions')['opinions']==[]
assert req(case+'/settlement')['claims']==[]
assert req(case+'/settlement')['balances']==[]
fin=next(a for a in ctx['actors'] if a['role']=='FINANCIAL_AUTHORIZER')
switch(fin);v=req('/succession');assert len(v['claims'])==1 and v['claims'][0]['beneficiaryId']==ben[0]['id']
assert all(x['claimId'] is None for x in v['evidence'])
assert len(req(case+'/opinions')['opinions'])==1
assert len(req(case+'/settlement')['claims'])==1 and req(case+'/settlement')['balances']==[]
switch(ben[0]);v=req('/succession');assert len(v['claims'])==1 and v['claims'][0]['reservedUnits'] is not None
assert len(req(case+'/opinions')['opinions'])==1
assert all(x['claimId'] is None or x['claimId']==cl['id'] for x in v['evidence'])
print('PASS payload minimization: unclaimed opinion hidden, finance sees verified only, individual evidence restricted')
