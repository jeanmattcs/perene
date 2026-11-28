"""Verify all four actual business act types and exact receipt amounts."""
from pathlib import Path
import json
exec(Path(__file__).with_name('settlement_smoke.py').read_text(encoding='utf-8'))
acts=req('/acts')['acts']
assert len(acts)==6,acts
assert {a['kind'] for a in acts}=={'INSTRUCTION_PUBLISHED','EVENT_REPORTED','OPINION_ISSUED','SETTLEMENT_EXECUTED'}
for a in acts:
    d=req('/acts/'+a['id']);assert d['verified'] and d['auditMatches'],d
    if a['kind']=='SETTLEMENT_EXECUTED':
        f=json.loads(d['payload'])['facts']
        assert f['Gross']==(0 if f['action']=='PORTABILITY' else 9600000)
        assert f['Net']==(0 if f['action']=='PORTABILITY' else 9120000)
assert db("SELECT count(*) FROM document_act WHERE workspace_id='"+w+"' AND kind='SETTLEMENT_EXECUTED'")=='2'
switch(clara)
own=req('/acts')['acts'];assert len(own)==2 and all(x['claimId']==c1 for x in own)
foreign=next(a for a in acts if a['claimId']==c2);req('/acts/'+foreign['id'],expected=404)
switch(next(x for x in ctx['actors'] if x['role']=='FINANCIAL_AUTHORIZER'))
assert req('/acts')['acts']==[]
print('PASS four signed act types, exact receipts, idempotency and per-beneficiary visibility')
