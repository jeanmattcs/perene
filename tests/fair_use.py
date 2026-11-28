# Test local request fairness under one IP; role rotation and invalid cookies cannot escape the respective limits.
import urllib.request,urllib.error,http.cookiejar,json,secrets
base='http://127.0.0.1:5080/api/v1'
def browser():return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def call(b,path,body=None,csrf=None,cookie=None):
    h={'Content-Type':'application/json'} if body is not None else {}
    if csrf:h['X-Perene-CSRF']=csrf
    if cookie:h['Cookie']='perene_demo='+cookie
    try:
        with b.open(urllib.request.Request(base+path,data=None if body is None else json.dumps(body).encode(),headers=h),timeout=10) as r:code=r.status;raw=r.read();headers=r.headers
    except urllib.error.HTTPError as e:code=e.code;raw=e.read();headers=e.headers
    return code,json.loads(raw),headers
a,b=browser(),browser()
assert call(a,'/demo/sessions',{'scenario':'A'})[0]==201
assert call(b,'/demo/sessions',{'scenario':'B'})[0]==201
code,ctx,_=call(a,'/demo/context');assert code==200
actor=next(x for x in ctx['actors'] if x['role']=='OPERATOR')
assert call(a,'/demo/role',{'actorId':actor['id']},ctx['csrfToken'])[0]==200
# Two requests already count against workspace A; role switch has rotated the token.
for i in range(148):assert call(a,'/demo/context')[0]==200
code,data,h=call(a,'/demo/context');assert code==429 and data['code']=='RATE_LIMITED' and int(h['Retry-After'])>0
for i in range(125):assert call(b,'/demo/context')[0]==200
print('PASS workspace quotas shared across actor rotation; independent family on same IP unaffected')
anonymous=urllib.request.build_opener()
for i in range(120):assert call(anonymous,'/demo/context',cookie=secrets.token_hex(32))[0]==401
code,data,h=call(anonymous,'/demo/context',cookie=secrets.token_hex(32));assert code==429 and int(h['Retry-After'])>0
assert call(b,'/demo/context')[0]==200
print('PASS arbitrary unrecognized cookie rotation cannot evade anonymous quota')
