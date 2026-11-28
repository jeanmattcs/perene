from pathlib import Path
import subprocess
exec(Path(__file__).with_name('smoke.py').read_text(encoding='utf-8').split("assert urllib.request.urlopen")[0])
def db(sql):
    return subprocess.check_output(['docker','compose','-p','perene-dev','exec','-T','db','psql','-U','perene_dev','-d','perene','-v','ON_ERROR_STOP=1','-tAc',sql],text=True).strip()
for scenario in ('A','B'):
    b=browser();s=req(b,'/demo/sessions',{'scenario':scenario},status=201);pos='/positions/'+s['positionId'];p=req(b,pos)
    assert req(b,pos+'/preflight')['items'][0]['code']=='PLAN_REQUIRED'
    ben=[x for x in p['people'] if x['role']=='BENEFICIARY'];g=[x['id'] for x in p['people'] if x['role']=='GUARDIAN']
    req(b,pos+'/instructions',{'expectedVersion':0,'allocations':[{'beneficiaryId':x['id'],'basisPoints':5000} for x in ben],'guardianIds':g,'text':''},s['csrfToken'],201)
    w=db("SELECT workspace_id FROM position WHERE id='"+s['positionId']+"'")
    def snapshot():
        return db("SELECT audit_seq,(SELECT count(*) FROM succession_case WHERE workspace_id=w.id),(SELECT count(*) FROM opinion WHERE workspace_id=w.id),(SELECT count(*) FROM settlement_order WHERE workspace_id=w.id) FROM workspace w WHERE id='"+w+"'")
    before=snapshot();d=req(b,pos+'/preflight');assert not d['authorizesSettlement'];codes={x['code'] for x in d['items']}
    assert 'ALLOCATION' in codes and 'GUARDIANS' in codes
    assert ('RESIDENCE_FUTURE' in codes) if scenario=='A' else ('REPRESENTATION_REQUIRED' in codes and ('JURISDICTION_UNKNOWN' in codes or 'RECEIPT_RESTRICTED' in codes))
    assert req(b,pos+'/preflight')==d and snapshot()==before
    other=browser();req(other,'/demo/sessions',{'scenario':'A'},status=201);req(other,pos+'/preflight',status=404)
    ctx=req(b,'/demo/context');actor=next(x for x in ctx['actors'] if x['role']=='BENEFICIARY')
    req(b,'/demo/role',{'actorId':actor['id']},ctx['csrfToken']);req(b,pos+'/preflight',status=403)
    print('PASS preflight '+scenario+': read-only, rules, cross-workspace and beneficiary denial')
print('2/2 preflight integration groups passed')
