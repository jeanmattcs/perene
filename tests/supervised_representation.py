# Local fixture only: two independent financial modes and version/contest negative cases.
import os
from pathlib import Path
base=Path(__file__).with_name('settlement_smoke.py').read_text(encoding='utf-8')
exec(base.split("s=req('/demo/sessions'")[0])
mode=os.getenv('PERENE_REP_MODE','portability')
s=req('/demo/sessions',{'scenario':'B'},expected=201);pos='/positions/'+s['positionId'];p=req(pos)
lia=next(x for x in p['people'] if x['name'].startswith('Lia'))
theo=next(x for x in p['people'] if x['name'].startswith('Theo'))
guards=[x for x in p['people'] if x['role']=='GUARDIAN']
req(pos+'/instructions',{'expectedVersion':0,'allocations':[{'beneficiaryId':lia['id'],'basisPoints':5000},{'beneficiaryId':theo['id'],'basisPoints':5000}],'guardianIds':[x['id'] for x in guards],'text':'supervised fixture'},s['csrfToken'],201)
ctx=req('/demo/context')
def actor(role):return next(x for x in ctx['actors'] if x['role']==role)
op,advisor,fin,holder=map(actor,['OPERATOR','ADVISOR','FINANCIAL_AUTHORIZER','HOLDER'])
switch(op);case_id=post('/cases',{'positionId':s['positionId'],'expectedVersion':1,'eventFixture':'DEATH_REPORTED'},201)['id'];case='/cases/'+case_id
claims={x['beneficiaryId']:x['id'] for x in req('/succession')['claims']};cl=claims[lia['id']];other=claims[theo['id']];path='/claims/'+cl
switch(advisor);death=post(case+'/evidence',{'claimId':None,'kind':'DEATH','fixtureId':'VALID_FIXTURE'},201)['id']
switch(op);post('/evidence/'+death+'/review',{'decision':'APPROVED'});post(case+'/invitations',{'claimId':cl},201)
switch(lia);invite=req('/succession')['invitations'][0]['id'];post('/invitations/claim',{'invitationId':invite})
proofs=[post(case+'/evidence',{'claimId':cl,'kind':kind,'fixtureId':'VALID_FIXTURE'},201)['id'] for kind in ['IDENTITY','DOCUMENT','RESIDENCE']]
post(case+'/evidence',{'claimId':cl,'kind':'REPRESENTATION','fixtureId':'VALID_FIXTURE'},403)
post(path+'/representation',{'expectedVersion':0,'fixture':'VALID_LINK_FIXTURE'},403)
switch(op)
for proof in proofs:post('/evidence/'+proof+'/review',{'decision':'APPROVED'})
post(path+'/representation',{'expectedVersion':0,'fixture':'VALID_LINK_FIXTURE'},403)
for g in guards[:2]:
    switch(g);v=req('/succession');post(case+'/attestations',{'expectedSharedRevision':v['sharedRevision'],'decision':'CONFIRM'})
switch(advisor);assert req(path+'/representation')['minor']
post(path+'/representation',{'expectedVersion':0,'fixture':'INVALID'},422)
link=post(path+'/representation',{'expectedVersion':0,'fixture':'VALID_LINK_FIXTURE'},201)
post(path+'/representation',{'expectedVersion':0,'fixture':'VALID_LINK_FIXTURE'},409)
ctx.update(req('/demo/context'));rep=next(x for x in ctx['actors'] if x['id']==link['representativeId'])
switch(rep);assert len(req('/succession')['claims'])==1
req('/claims/'+other+'/representation',expected=404)
post(case+'/evidence',{'claimId':other,'kind':'REPRESENTATION','fixtureId':'VALID_FIXTURE'},403)
def proofs_for_rep():
    ids=[post(case+'/evidence',{'claimId':cl,'kind':kind,'fixtureId':'VALID_FIXTURE'},201)['id'] for kind in ['REPRESENTATION','SUPERVISED_ACCOUNT']]
    post('/evidence/'+ids[0]+'/review',{'decision':'APPROVED'},403)
    switch(op)
    for proof in ids:post('/evidence/'+proof+'/review',{'decision':'APPROVED'})
proofs_for_rep()
def opinion():
    switch(op);v=req('/succession');post(case+'/opinions',{'expectedVersion':v['version']},201)
    return {x['claimId']:x for x in req(case+'/opinions')['opinions']}
ops=opinion();assert ops[cl]['decision']['outcome']=='ELIGIBLE' and ops[cl]['decision']['requiredDestination']=='SUPERVISED'
assert ops[other]['decision']['outcome']=='DENIED'
post(case+'/windows',{'claimId':cl,'opinionId':ops[cl]['id']},201)
post(case+'/windows',{'claimId':other,'opinionId':ops[other]['id']},409)
switch(lia);post(path+'/choice',{'action':'REDEMPTION'},409);post(path+'/quotes',expected=409)
switch(rep);action='PORTABILITY' if mode=='portability' else 'REDEMPTION'
post(path+'/choice',{'action':action},201)
switch(op);post(path+'/approve',expected=409);post('/demo/clock',{'step':'NEXT_WINDOW'});post(path+'/approve')
switch(rep);quote=post(path+'/quotes',expected=201)
assert quote['destinationKind']=='SUPERVISED' and quote['destinationId']==link['id']
post(path+'/execute',{'quoteId':quote['id'],'idempotencyKey':key()},409)
switch(fin);assert req(path+'/quotes/current')['quote']['destinationId']==link['id']
post('/quotes/'+quote['id']+'/authorize')
w=db("SELECT workspace_id FROM succession_case WHERE id='"+str(uuid.UUID(case_id))+"'")
if mode in ('database','race_withdraw_first','race_execute_first','race_concurrent'):
    def db_deny(sql,message):
        p=subprocess.run(['docker','compose','-p','perene-dev','exec','-T','db','psql','-U','perene_dev','-d','perene','-v','ON_ERROR_STOP=1','-c','SET ROLE perene_runtime; '+sql],capture_output=True,text=True)
        assert p.returncode!=0 and message in p.stderr,(p.stdout,p.stderr)
    def order_sql(order,actor):
        return "INSERT INTO settlement_order(workspace_id,id,claim_id,quote_id,actor_id,idempotency_key,action,executed_at) VALUES('"+w+"','"+order+"','"+cl+"','"+quote['id']+"','"+actor['id']+"','"+key()+"','"+action+"',(SELECT demo_now FROM workspace WHERE id='"+w+"'));"
    if mode=='database':
        db_deny(order_sql(key(),lia),'Exact quote authorization required')
        order,batch=key(),key()
        # Balanced but wrong destination: this must fail the supervised semantic constraint.
        wrong='BENEFICIARY:'+lia['id']
        sql="BEGIN; INSERT INTO account(workspace_id,code,asset,opening_balance,balance) VALUES('"+w+"','"+wrong+"','USD_CENTS',0,0); "+order_sql(order,rep)
        sql+="INSERT INTO ledger_batch VALUES('"+w+"','"+batch+"','"+order+"');"
        entries=[('HOLDER','UNITS',-19000),('REDEEMED','UNITS',19000),('RESERVE','USD_CENTS',-19000000),(wrong,'USD_CENTS',18050000),('FEES','USD_CENTS',950000)]
        sql+="INSERT INTO ledger_entry VALUES "+','.join("('"+w+"','"+batch+"','"+code+"','"+asset+"',"+str(delta)+")" for code,asset,delta in entries)+"; "+" ".join("UPDATE account SET balance=balance+("+str(delta)+") WHERE workspace_id='"+w+"' AND code='"+code+"' AND asset='"+asset+"';" for code,asset,delta in entries)+" COMMIT;"
        db_deny(sql,'Invalid supervised destination ledger')
        assert db("SELECT count(*) FROM settlement_order WHERE workspace_id='"+w+"'")=='0'
        assert db("SELECT count(*) FROM account WHERE workspace_id='"+w+"' AND code='"+wrong+"'")=='0'
        switch(rep);post(path+'/execute',{'quoteId':quote['id'],'idempotencyKey':key()},201)
        print('PASS supervised database rejects minor as actor and balanced ledger with wrong destination, rollback complete')
    else:
        import hashlib,secrets
        def session(actor):
            token=secrets.token_hex(32);csrf=secrets.token_hex(32)
            db("INSERT INTO demo_session(token_hash,workspace_id,actor_id,csrf_token,expires_at) VALUES('"+hashlib.sha256(token.encode()).hexdigest()+"','"+w+"','"+actor['id']+"','"+csrf+"',now()+interval '10 minutes')")
            return token,csrf
        def call(auth,path,body,expected):
            headers={'Content-Type':'application/json','X-Perene-CSRF':auth[1],'Cookie':'perene_demo='+auth[0]}
            try:
                with urllib.request.urlopen(urllib.request.Request(BASE+path,data=json.dumps(body).encode(),headers=headers),timeout=20) as r:code=r.status
            except urllib.error.HTTPError as e:code=e.code
            assert code in expected,(path,code,expected)
            return code
        ar,rr=session(advisor),session(rep)
        def withdraw():return call(ar,path+'/representation',{'expectedVersion':1,'fixture':'WITHDRAW_LINK_FIXTURE'},(201,409))
        def execute():return call(rr,path+'/execute',{'quoteId':quote['id'],'idempotencyKey':key()},(201,404,409))
        if mode=='race_withdraw_first':
            change,exe=withdraw(),execute();assert change==201 and exe==404
        elif mode=='race_execute_first':
            exe,change=execute(),withdraw();assert exe==201 and change==409
        else:
            barrier=threading.Barrier(2)
            def run(i):barrier.wait(timeout=5);return withdraw() if i==0 else execute()
            with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:change,exe=list(pool.map(run,[0,1]))
            assert (change==201 and exe==404) or (change==409 and exe==201)
        assert db("SELECT count(*) FROM settlement_order WHERE workspace_id='"+w+"'")==('1' if exe==201 else '0')
        print('PASS supervised '+mode+' withdraw='+str(change)+' execute='+str(exe)+'; one consistent outcome')
elif mode=='replacement':
    switch(advisor);new=post(path+'/representation',{'expectedVersion':1,'fixture':'VALID_LINK_FIXTURE'},201)
    switch(rep);req('/succession',expected=404);post(path+'/execute',{'quoteId':quote['id'],'idempotencyKey':key()},404)
    post(case+'/evidence',{'claimId':cl,'kind':'REPRESENTATION','fixtureId':'VALID_FIXTURE'},403)
    switch(fin);post('/quotes/'+quote['id']+'/authorize',expected=409)
    ops=opinion();assert ops[cl]['decision']['outcome']=='REVIEW_REQUIRED' and 'REPRESENTATION' in ops[cl]['decision']['missingEvidence']
    switch(advisor);post(path+'/representation',{'expectedVersion':2,'fixture':'WITHDRAW_LINK_FIXTURE'},201)
    assert req(path+'/representation')['representativeId'] is None
    assert db("SELECT count(*) FROM settlement_order WHERE workspace_id='"+w+"'")=='0'
    print('PASS H08 replacement invalidates proofs, window, approval and quote; removed representative denied; withdrawal blocks')
elif mode=='dispute':
    switch(holder);post(case+'/disputes',{'reason':'BENEFICIARY_CONFLICT'},201)
    switch(rep);post(path+'/execute',{'quoteId':quote['id'],'idempotencyKey':key()},409)
    switch(fin);post('/quotes/'+quote['id']+'/authorize',expected=409)
    assert db("SELECT count(*) FROM settlement_order WHERE workspace_id='"+w+"'")=='0'
    print('PASS H08 dispute blocks authorized supervised execution')
else:
    switch(lia);post(path+'/execute',{'quoteId':quote['id'],'idempotencyKey':key()},409)
    switch(rep);receipt=post(path+'/execute',{'quoteId':quote['id'],'idempotencyKey':key()},201)
    settlement=req(case+'/settlement')
    assert settlement['claims'][0]['receipt']['destinationKind']=='SUPERVISED'
    expected_balances={'UNITS':19000 if action=='PORTABILITY' else 0,'USD_CENTS':0 if action=='PORTABILITY' else quote['netCents']}
    def assert_supervised_balances(view):
        assert {x['asset']:x['balance'] for x in view['balances']}==expected_balances,view
        assert all(x['account']=='SUPERVISED:'+link['id'] for x in view['balances']),view
    assert_supervised_balances(settlement)
    switch(lia);assert_supervised_balances(req(case+'/settlement'))
    switch(theo);assert req(case+'/settlement')['balances']==[]
    switch(rep)
    bal=lambda code,asset:db("SELECT balance FROM account WHERE workspace_id='"+w+"' AND code='"+code+"' AND asset='"+asset+"'")
    dest='SUPERVISED:'+link['id']
    assert bal('HOLDER','UNITS')=='19000'
    assert bal('BENEFICIARY:'+lia['id'],'UNITS')=='' and bal('BENEFICIARY:'+rep['id'],'USD_CENTS')==''
    if mode=='portability':
        assert bal(dest,'UNITS')=='19000' and bal(dest,'USD_CENTS')=='0'
    else:
        assert bal(dest,'UNITS')=='0' and bal(dest,'USD_CENTS')=='18050000' and quote['feeCents']==950000
    assert db("SELECT count(*) FROM (SELECT batch_id,asset,sum(delta) FROM ledger_entry WHERE workspace_id='"+w+"' GROUP BY batch_id,asset HAVING sum(delta)<>0) bad")=='0'
    assert db("SELECT count(*) FROM account a WHERE workspace_id='"+w+"' AND balance<>opening_balance+COALESCE((SELECT sum(delta) FROM ledger_entry e WHERE e.workspace_id=a.workspace_id AND e.code=a.code AND e.asset=a.asset),0)")=='0'
    switch(advisor);post(path+'/representation',{'expectedVersion':1,'fixture':'WITHDRAW_LINK_FIXTURE'},409)
    switch(holder);assert req(pos+'/audit')['verified']
    print('PASS H08 supervised '+mode+' exact ledger destination; no direct minor/representative credit; audit and balance reconciliation')
print('PASS supervised '+mode)
