import json,urllib.request,urllib.error,http.cookiejar,uuid,subprocess
BASE='http://127.0.0.1:5080/api/v1'
def browser():return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def call(b,path,body=None,csrf=None,status=200,extra=None):
    headers={'Content-Type':'application/json'} if body is not None else {}
    if csrf:headers['X-Perene-CSRF']=csrf
    headers.update(extra or {})
    data=None if body is None else (body if isinstance(body,bytes) else json.dumps(body).encode())
    try:
        with b.open(urllib.request.Request(BASE+path,data=data,headers=headers),timeout=10) as r:code=r.status;raw=r.read()
    except urllib.error.HTTPError as e:code=e.code;raw=e.read()
    assert code in (status if isinstance(status,tuple) else (status,)),(path,code,status,raw)
    return json.loads(raw) if raw and raw.startswith(b'{') else {}
a=browser();b=browser();s=call(a,'/demo/sessions',{'scenario':'A'},status=201);t=call(b,'/demo/sessions',{'scenario':'B'},status=201)
pos='/positions/'+s['positionId'];p=call(a,pos);pb='/positions/'+t['positionId']
call(a,'/demo/context',status=403 if False else 200)
call(a,'/demo/reset',{},status=403)
call(a,'/demo/reset',{},s['csrfToken'],403,{'Origin':'https://example.invalid'})
call(browser(),'/demo/context',status=401,extra={'Cookie':'perene_demo='+'0'*64})
call(a,pos+'/instructions',b'{',s['csrfToken'],400)
call(a,pos+'/instructions',{'expectedVersion':0,'allocations':None,'guardianIds':None,'text':None},s['csrfToken'],422)
assert call(a,pos)['version']==0
print('PASS malformed JSON, null payload, invalid cookie, CSRF and cross-origin')
# Preserve cookie for replay after reset.
jar=next(h.cookiejar for h in a.handlers if isinstance(h,urllib.request.HTTPCookieProcessor))
old=next(c.value for c in jar if c.name=='perene_demo')
call(a,'/demo/reset',{},s['csrfToken'])
call(a,'/demo/context',status=401)
call(browser(),'/demo/context',status=401,extra={'Cookie':'perene_demo='+old})
assert call(b,pb)['units']==38000
print('PASS T46 reset invalidates old session while independent workspace survives')
# Exercise real expiration of the fixture, not a server time bypass.
w=subprocess.check_output(['docker','compose','-p','perene-dev','exec','-T','db','psql','-U','perene_dev','-d','perene','-tAc',"SELECT workspace_id FROM position WHERE id='"+str(uuid.UUID(t['positionId']))+"'"],text=True).strip()
assert uuid.UUID(w)
subprocess.check_call(['docker','compose','-p','perene-dev','exec','-T','db','psql','-U','perene_dev','-d','perene','-v','ON_ERROR_STOP=1','-c',"UPDATE workspace SET expires_at=now()-interval '1 minute' WHERE id='"+w+"'"])
call(b,'/demo/context',status=401);call(b,pb,status=401);call(b,'/demo/reset',{},t['csrfToken'],401)
print('PASS expired workspace cannot read or mutate')
print('3/3 security checks passed')
