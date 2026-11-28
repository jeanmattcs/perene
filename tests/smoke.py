import json, urllib.request, urllib.error, http.cookiejar, concurrent.futures, threading
BASE='http://127.0.0.1:5080/api/v1'
def browser(): return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def req(b,path,body=None,csrf=None,status=200):
    headers={'Content-Type':'application/json'} if body is not None else {}
    if csrf: headers['X-Perene-CSRF']=csrf
    try:
        with b.open(urllib.request.Request(BASE+path,data=None if body is None else json.dumps(body).encode(),headers=headers),timeout=15) as r: code=r.status; raw=r.read()
    except urllib.error.HTTPError as e: code=e.code; raw=e.read()
    assert code in (status if isinstance(status,tuple) else (status,)),(path,code,status,raw)
    return (code,json.loads(raw)) if isinstance(status,tuple) else json.loads(raw)
assert urllib.request.urlopen('http://127.0.0.1:5080/healthz',timeout=5).status==200
with urllib.request.urlopen('http://127.0.0.1:5080/',timeout=5) as r:
    page=r.read().decode(); assert 'Perene' in page and '/assets/' in page
print('PASS health and SPA delivery')
b=browser(); s=req(b,'/demo/sessions',{'scenario':'A'},status=201); pos='/positions/'+s['positionId']; p=req(b,pos)
assert p['units']==24000 and p['version']==0
ben=[a for a in p['people'] if a['role']=='BENEFICIARY']; g=[a['id'] for a in p['people'] if a['role']=='GUARDIAN']
draft={'expectedVersion':0,'allocations':[{'beneficiaryId':ben[0]['id'],'basisPoints':6000},{'beneficiaryId':ben[1]['id'],'basisPoints':4000}],'guardianIds':g,'text':'fixture'}
req(b,pos+'/instructions',draft,status=403); print('PASS missing CSRF denied')
bad=json.loads(json.dumps(draft)); bad['allocations'][1]['basisPoints']=3900
req(b,pos+'/instructions',bad,s['csrfToken'],422)
assert req(b,pos)['version']==0; print('PASS invalid total leaves version unchanged')
first=req(b,pos+'/instructions',draft,s['csrfToken'],201); assert first['version']==1
req(b,pos+'/instructions',draft,s['csrfToken'],409); print('PASS version conflict')
draft['expectedVersion']=1
req(b,pos+'/instructions',draft,s['csrfToken'],201)
p=req(b,pos); assert p['version']==2 and len(p['history'])==2 and sum(x['active'] for x in p['history'])==1
a=req(b,pos+'/audit'); assert a['verified'] and a['sequence']==2 and a['externalAnchor']=='NOT_IMPLEMENTED'; print('PASS history and local audit')
c=browser(); t=req(c,'/demo/sessions',{'scenario':'B'},status=201)
req(c,pos,status=404); req(c,pos+'/instructions',draft,t['csrfToken'],404)
assert req(c,'/positions/'+t['positionId'])['units']==38000; print('PASS cross-workspace denial and family B')
draft['expectedVersion']=2
barrier=threading.Barrier(2)
def race():
    barrier.wait(timeout=5)
    return req(b,pos+'/instructions',draft,s['csrfToken'],(201,409))[0]
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex: outcomes=list(ex.map(lambda _:race(),range(2)))
assert sorted(outcomes)==[201,409],outcomes
p=req(b,pos); a=req(b,pos+'/audit')
assert p['version']==3 and len(p['history'])==3 and sum(x['active'] for x in p['history'])==1 and a['verified'] and a['sequence']==3
print('PASS concurrent publications: exactly one commit and one conflict')
print('7/7 integration checks passed')
