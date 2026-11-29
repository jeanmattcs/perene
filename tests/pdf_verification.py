"""Real PDF bytes, immutable registered downloads, lifecycle and privacy."""
import hashlib,json,urllib.request,urllib.error,http.cookiejar,uuid,concurrent.futures
from pathlib import Path
BASE='http://127.0.0.1:5080/api/v1'
SAMPLE='9e6dc404-5a7d-4e0d-a632-6f6db5881a71'
out=Path('local-data/pdf-checks');out.mkdir(parents=True,exist_ok=True)
def browser():return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def request(b,path,body=None,csrf=None,status=200,binary=False):
 headers={'Content-Type':'application/json'} if body is not None else {}
 if csrf:headers['X-Perene-CSRF']=csrf
 try:
  with b.open(urllib.request.Request(BASE+path,data=None if body is None else json.dumps(body).encode(),headers=headers),timeout=15) as r:
   code=r.status;raw=r.read();mime=r.headers.get_content_type()
 except urllib.error.HTTPError as e:code=e.code;raw=e.read();mime=e.headers.get_content_type()
 assert code==status,(path,code,status,raw[:300])
 if binary:
  assert mime=='application/pdf' and raw.startswith(b'%PDF-') and raw.rstrip().endswith(b'%%EOF')
  return raw
 return json.loads(raw)
def check(b,code,pdf,want):
 data=request(b,'/verification/pdf',{'code':code,'digest':hashlib.sha256(pdf).hexdigest()})
 assert data['status']==want,(data,want)
 return data
a=browser()
original=request(a,'/verification/sample/original',binary=True);altered=request(a,'/verification/sample/altered',binary=True)
assert original!=altered
assert original==request(a,'/verification/sample/original',binary=True)
check(a,SAMPLE,original,'MATCH');check(a,SAMPLE,altered,'DIFFERENT');check(a,None,original,'MATCH');check(a,None,altered,'UNKNOWN')
# Edit arbitrary bytes independently of built-in altered sample, including date.
assert b'28/11/2026' in original
check(a,SAMPLE,original.replace(b'28/11/2026',b'29/11/2026'),'DIFFERENT')
check(a,SAMPLE,original+b'\n','DIFFERENT')
check(a,str(uuid.uuid4()),original,'UNKNOWN')
request(a,'/verification/pdf',{'code':SAMPLE,'digest':'x'},status=400)
(out/'original.pdf').write_bytes(original);(out/'altered.pdf').write_bytes(altered)
print('PASS real public PDF bytes; exact match, arbitrary edit, unknown code, malformed digest')
s=request(a,'/demo/sessions',{'scenario':'A'},status=201)
pos='/positions/'+s['positionId'];p=request(a,pos)
ben=[x for x in p['people'] if x['role']=='BENEFICIARY'];guards=[x['id'] for x in p['people'] if x['role']=='GUARDIAN']
draft={'expectedVersion':0,'allocations':[{'beneficiaryId':ben[0]['id'],'basisPoints':6000},{'beneficiaryId':ben[1]['id'],'basisPoints':4000}],'guardianIds':guards,'text':'Teste de PDF: revisão (fictícia) e barra \\.'}
request(a,pos+'/instructions',draft,s['csrfToken'],201)
act=request(a,'/acts')['acts'][0]['id']
# Before first registered export: unknown; concurrent exports yield identical bytes.
check(a,act,original,'UNKNOWN')
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
 copies=list(pool.map(lambda _:request(a,'/acts/'+act+'/pdf',binary=True),range(2)))
assert copies[0]==copies[1]
pdf=copies[0];(out/'term.pdf').write_bytes(pdf)
check(a,act,pdf,'MATCH');check(a,None,pdf,'MATCH');check(a,act,pdf+b' ','DIFFERENT')
draft['expectedVersion']=1
request(a,pos+'/instructions',draft,s['csrfToken'],201)
check(a,act,pdf,'SUPERSEDED')
assert pdf==request(a,'/acts/'+act+'/pdf',binary=True)
anon=browser();check(anon,act,pdf,'UNKNOWN');check(anon,None,pdf,'UNKNOWN');request(anon,'/acts/'+act+'/pdf',status=401)
b=browser();request(b,'/demo/sessions',{'scenario':'B'},status=201)
check(b,act,pdf,'UNKNOWN');request(b,'/acts/'+act+'/pdf',status=404)
print('PASS concurrent first export, immutable PDF, version supersession, anonymous and foreign workspace denial')

# The same family workflow provides reviewable, registered evidence PDFs.
c=request(a,'/demo/context')
def switch_role(role):
 global c
 actor=next(x for x in c['actors'] if x['role']==role)
 request(a,'/demo/role',{'actorId':actor['id']},c['csrfToken'])
 c=request(a,'/demo/context')
switch_role('ADVISOR')
case=request(a,'/cases',{'positionId':s['positionId'],'expectedVersion':2,'eventFixture':'DEATH_REPORTED'},c['csrfToken'],201)['id']
path='/cases/'+case+'/evidence'
bad=request(a,path,{'kind':'DEATH','claimId':None,'fixtureId':'TAMPERED_FIXTURE'},c['csrfToken'],201)['id']
bad_pdf=request(a,'/evidence/'+bad+'/pdf',binary=True)
check(a,bad,bad_pdf,'SOURCE_INVALID')
check(a,bad,bad_pdf+b' ','DIFFERENT')
switch_role('OPERATOR')
request(a,'/evidence/'+bad+'/review',{'decision':'APPROVED'},c['csrfToken'],422)
request(a,'/evidence/'+bad+'/review',{'decision':'REJECTED','reason':'SIGNATURE_INVALID'},c['csrfToken'])
switch_role('ADVISOR')
good=request(a,path,{'kind':'DEATH','claimId':None,'fixtureId':'VALID_FIXTURE'},c['csrfToken'],201)['id']
good_pdf=request(a,'/evidence/'+good+'/pdf',binary=True)
(out/'evidence.pdf').write_bytes(good_pdf)
check(a,good,good_pdf,'PENDING_REVIEW')
check(a,None,good_pdf,'PENDING_REVIEW')
switch_role('OPERATOR')
request(a,'/evidence/'+good+'/review',{'decision':'APPROVED','reason':'REVIEW_CONFIRMED'},c['csrfToken'])
check(a,good,good_pdf,'EVIDENCE_APPROVED')
switch_role('BENEFICIARY')
check(a,good,good_pdf,'UNKNOWN');check(a,None,good_pdf,'UNKNOWN')
request(a,'/evidence/'+good+'/pdf',status=404)
check(b,good,good_pdf,'UNKNOWN');request(b,'/evidence/'+good+'/pdf',status=404)
print('PASS PDF evidence integrity distinct from source signature and human review; same-role privacy')
