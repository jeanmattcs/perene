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
    f=json.loads(d['payload'])['facts']
    if a['kind']=='OPINION_ISSUED':
        basis=f['basis']
        assert basis['confirmations']==2 and basis['structure']=='AST'
        assert basis['instructionId']==db("SELECT instruction_id FROM succession_case WHERE id='"+case_id+"'")
        assert {e['kind'] for e in basis['evidence']}>={'DEATH','IDENTITY','DOCUMENT'}
        for e in basis['evidence']:
            assert e['usedAsApproved'] and e['status']=='APPROVED'
            assert e['digest']==db("SELECT document_digest FROM evidence WHERE workspace_id='"+w+"' AND id='"+e['id']+"'")
            assert e['reviewHash']==db("SELECT hash FROM audit_event WHERE workspace_id='"+w+"' AND seq="+str(e['reviewSequence'])+" AND action='EVIDENCE_REVIEWED' AND resource_id='"+e['id']+"'")
        assert b'Fundamento:' in pdf and b'Registro:' in pdf
    if a['kind']=='SETTLEMENT_EXECUTED':
        auth=f['authorization']
        assert auth['opinionId']==opinions[a['claimId']]['id']
        actual=db("SELECT qa.authorized_at::text||'|'||r.display_name||'|'||a.display_name FROM quote_authorization qa JOIN actor a ON a.workspace_id=qa.workspace_id AND a.id=qa.actor_id JOIN quote q ON q.workspace_id=qa.workspace_id AND q.id=qa.quote_id JOIN approval ap ON ap.workspace_id=q.workspace_id AND ap.id=q.approval_id JOIN actor r ON r.workspace_id=ap.workspace_id AND r.id=ap.approved_by WHERE qa.workspace_id='"+w+"' AND qa.quote_id='"+f['quoteId']+"'").split('|')
        assert auth['institutionalReviewer']==actual[1] and auth['financialAuthorizer']==actual[2]
        assert auth['institutionalReviewer']!=auth['financialAuthorizer']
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
print('PASS signed opinion evidence/review references and exact receipt authorization chain, PDF, privacy and idempotency')
