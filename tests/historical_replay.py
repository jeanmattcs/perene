import json,hashlib,datetime,subprocess
def db(sql):return subprocess.check_output(['docker','compose','-p','perene-dev','exec','-T','db','psql','-U','perene_dev','-d','perene','-v','ON_ERROR_STOP=1','-tAc',sql],text=True).strip()
rows=json.loads(db("""SELECT COALESCE(json_agg(x),'[]') FROM (SELECT o.id,o.workspace_id,o.claim_id,o.input_digest,o.policy_digest,o.result_json::json AS result,a.role AS actor_role,EXISTS(SELECT 1 FROM audit_event e WHERE e.workspace_id=o.workspace_id AND e.resource_id=o.id AND e.actor_id=o.created_by AND e.action='OPINION_ISSUED') AS audit_exists FROM opinion o JOIN succession_case k ON k.workspace_id=o.workspace_id AND k.id=o.case_id JOIN actor a ON a.workspace_id=o.workspace_id AND a.id=o.created_by JOIN claim c ON c.workspace_id=o.workspace_id AND c.id=o.claim_id WHERE (o.shared_revision<k.shared_revision OR o.identity_revision<c.identity_revision) AND o.result_json::jsonb ? 'policyAsOf' ORDER BY o.created_at DESC LIMIT 20) x"""))
assert rows,'No superseded opinions'
for row in rows:
    result=row['result'];f=result['facts'];d=result['decision']
    assert row['actor_role']=='OPERATOR' and row['audit_exists']
    assert hashlib.sha256(json.dumps(f,separators=(',',':'),ensure_ascii=True).encode()).hexdigest()==row['input_digest']
    configs=[]
    for ref in result['policyVersions']:
        assert ref['code'].isalpha() and len(ref['code'])==3
        cfg=db("SELECT config_json FROM policy_version WHERE code='"+ref['code']+"' AND version="+str(int(ref['version'])))
        assert cfg
        configs.append(json.loads(cfg))
    selected=[]
    for code in sorted(set([f['structure'],f['beneficiary']])):
        options=[p for p in configs if p['code']==code and p['effectiveFrom']<=result['policyAsOf']]
        if options:selected.append(max(options,key=lambda p:(p['effectiveFrom'],p['version'])))
    if len(selected)!=len(set([f['structure'],f['beneficiary']])):
        assert d['outcome']=='REVIEW_REQUIRED' and d['reasons']==['UNKNOWN_JURISDICTION'] and not d['allowedActions']
        continue
    refs=sorted(p['code']+':v'+str(p['version'])+':'+r for p in selected for r in p['ruleRefs'])
    assert d['policyRefs']==refs and d['contestDays']==max(p['contestDays'] for p in selected)
    birth=datetime.date.fromisoformat(f['birth']);event=datetime.date.fromisoformat(f['eventDate'])
    age=event.year-birth.year-((event.month,event.day)<(birth.month,birth.day))
    allowed_intersection=set.intersection(*(set(p['allowedActions']) for p in selected))
    if any(not p['directReceiptAllowed'] for p in selected) or not allowed_intersection or (age<18 and any(p['minorMode']=='deny' for p in selected)):
        assert d['outcome']=='DENIED' and d['reasons']==['DIRECT_RECEIPT_DENIED'] and d['requiredDestination']=='NONE' and not d['allowedActions']
        continue
    required=set(['DEATH','IDENTITY','DOCUMENT'])
    for p in selected:required.update(p['requiredEvidence'])
    destination='DIRECT'
    if age<18:
        required.add('REPRESENTATION');destination='REPRESENTATIVE'
        if any(p['minorMode']=='supervised' for p in selected):required.add('SUPERVISED_ACCOUNT');destination='SUPERVISED'
    missing=sorted(required-set(f['approved']));assert d['missingEvidence']==missing and d['requiredDestination']==destination
    claimed=f['identityRevision']>0
    expected='REVIEW_REQUIRED' if missing or not claimed else 'ELIGIBLE'
    assert d['outcome']==expected
    allowed=set.intersection(*(set(p['allowedActions']) for p in selected)) if expected=='ELIGIBLE' else set()
    assert sorted(d['allowedActions'])==sorted(allowed)
print('PASS T24 independent replay of '+str(len(rows))+' superseded stored opinions, facts digest, historical policy refs, actor and audit')
