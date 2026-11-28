import json,urllib.request,urllib.error,http.cookiejar,uuid,subprocess
from pathlib import Path
base=Path(__file__).with_name('settlement_smoke.py').read_text(encoding='utf-8')
exec(base.split('switch(clara);q1=')[0])
w=db("SELECT workspace_id FROM succession_case WHERE id='"+str(uuid.UUID(case_id))+"'")
switch(clara);old=post('/claims/'+c1+'/quotes',expected=201)
switch(op)
initial=req(case+'/guardians')
assert initial['version']==1 and len(initial['members'])==3
rev=initial['sharedRevision']
post(case+'/guardians/replace',{'removedActorId':g[0]['id'],'expectedSharedRevision':rev,'fixture':'INVALID'},422)
post(case+'/guardians/replace',{'removedActorId':clara['id'],'expectedSharedRevision':rev,'fixture':'VALID_REPLACEMENT_FIXTURE'},422)
switch(clara)
post(case+'/guardians/replace',{'removedActorId':g[0]['id'],'expectedSharedRevision':rev,'fixture':'VALID_REPLACEMENT_FIXTURE'},403)
switch(op)
new=post(case+'/guardians/replace',{'removedActorId':g[0]['id'],'expectedSharedRevision':rev,'fixture':'VALID_REPLACEMENT_FIXTURE'},201)
assert new['version']==2
post(case+'/guardians/replace',{'removedActorId':g[1]['id'],'expectedSharedRevision':rev,'fixture':'VALID_REPLACEMENT_FIXTURE'},409)
view=req('/succession');assert view['confirmations']==0 and view['sharedRevision']==rev+1
assert req(case+'/guardians')['version']==2
assert db("SELECT count(*) FROM case_guardian_member WHERE workspace_id='"+w+"'")=='6'
switch(clara);post('/claims/'+c1+'/execute',{'quoteId':old['id'],'idempotencyKey':key()},409)
switch(g[0]);post(case+'/attestations',{'expectedSharedRevision':rev+1,'decision':'CONFIRM'},404)
switch(op);ctx.update(req('/demo/context'));replacement=next(a for a in ctx['actors'] if a['id']==new['replacementActorId'])
switch(replacement);post(case+'/attestations',{'expectedSharedRevision':rev+1,'decision':'CONTEST'})
switch(op);view=req('/succession');assert view['contests']==1
newer=post(case+'/guardians/replace',{'removedActorId':replacement['id'],'expectedSharedRevision':view['sharedRevision'],'fixture':'VALID_REPLACEMENT_FIXTURE'},201)
assert newer['version']==3
view=req('/succession');assert view['contests']==1 and view['confirmations']==0 and view['state']=='ON_HOLD'
post(case+'/opinions',{'expectedVersion':view['version']},409)
assert db("SELECT count(*) FROM settlement_order WHERE workspace_id='"+w+"'")=='0'
print('PASS T12 versioned replacement, invalid actor/fixture, auth, stale revision, old vote/quote rejected, dispute persists')
print('1/1 guardian replacement integration group passed')
