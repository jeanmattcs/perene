"""Verify all four actual business act types and exact receipt amounts."""
from pathlib import Path
import json, hashlib
exec(Path(__file__).with_name('settlement_smoke.py').read_text(encoding='utf-8'))
acts=req('/acts')['acts']
assert len(acts)==6,acts
assert {a['kind'] for a in acts}=={'INSTRUCTION_PUBLISHED','EVENT_REPORTED','OPINION_ISSUED','SETTLEMENT_EXECUTED'}
for a in acts:
    d=req('/acts/'+a['id']);assert d['verified'] and d['auditMatches'],d
    with b.open(BASE+'/acts/'+a['id']+'/pdf',timeout=15) as response:
        pdf=response.read();assert response.headers.get_content_type()=='application/pdf'
    assert pdf.startswith(b'%PDF-') and a['id'].encode() in pdf
    expected='HISTORICAL' if a['kind']=='OPINION_ISSUED' else 'MATCH'
    assert req('/verification/pdf',{'code':a['id'],'digest':hashlib.sha256(pdf).hexdigest()})['status']==expected
    if a['kind']=='SETTLEMENT_EXECUTED':
        assert b'Comprovante de recebimento' in pdf and b'Cotas:' in pdf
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
