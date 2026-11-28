"""Delivery lab only: trusted local CA, TLS, cookie/session, privacy and restart."""
import http.cookiejar, json, ssl, urllib.request, urllib.error, subprocess, time
from pathlib import Path
# Keep TLS hostname and certificate validation; avoid Windows IPv6 fallback on the IPv4-only lab port.
import socket
_original_getaddrinfo=socket.getaddrinfo
def lab_getaddrinfo(host,port,family=0,type=0,proto=0,flags=0):
    if host=='localhost' and str(port)=='5443':
        family=socket.AF_INET
    return _original_getaddrinfo(host,port,family,type,proto,flags)
socket.getaddrinfo=lab_getaddrinfo
BASE='https://localhost:5443'
ca=Path('local-data/deploy-secrets/lab-ca.crt')
sslctx=ssl.create_default_context(cafile=str(ca))
def browser():
    return urllib.request.build_opener(urllib.request.HTTPSHandler(context=sslctx),urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def request(b,path,body=None,csrf=None,expected=200,headers=None):
    h=dict(headers or {})
    if body is not None:h.update({'Content-Type':'application/json','Origin':BASE})
    if csrf:h['X-Perene-CSRF']=csrf
    r=urllib.request.Request(BASE+path,data=None if body is None else json.dumps(body).encode(),headers=h)
    try:
        with b.open(r,timeout=10) as response:status=response.status;raw=response.read();rh=response.headers
    except urllib.error.HTTPError as e:status=e.code;raw=e.read();rh=e.headers
    assert status==expected,(path,status,expected,raw[:200])
    return raw,rh
def api(b,path,body=None,csrf=None,expected=200,headers=None):
    raw,h=request(b,'/api/v1'+path,body,csrf,expected,headers)
    assert 'no-store' in h.get('Cache-Control','')
    return json.loads(raw),h
def compose(*args):
    return subprocess.check_output(['docker','compose','-p','perene-delivery-lab','-f','deploy/compose.yaml',*args],text=True).strip()
def healthy():
    for _ in range(40):
        try:request(browser(),'/healthz');return
        except Exception:time.sleep(.5)
    raise RuntimeError('Delivery lab not ready')
healthy()
b=browser();html,h=request(b,'/?view=demo')
assert b'root' in html and 'frame-ancestors' in h['Content-Security-Policy']
assert h.get('Strict-Transport-Security'),h
a,h=api(b,'/demo/sessions',{'scenario':'A'},expected=201)
cookie=h['Set-Cookie'].lower()
assert 'secure' in cookie and 'httponly' in cookie and 'samesite=strict' in cookie
pos='/positions/'+a['positionId'];p,_=api(b,pos)
assert p['units']==24000
body={'expectedVersion':0,'allocations':[{'beneficiaryId':x['id'],'basisPoints':5000} for x in p['people'] if x['role']=='BENEFICIARY'],'guardianIds':[x['id'] for x in p['people'] if x['role']=='GUARDIAN'],'text':'delivery synthetic fixture'}
api(b,pos+'/instructions',body,a['csrfToken'],201)
audit,_=api(b,pos+'/audit');assert audit['verified']
acts,_=api(b,'/acts');assert len(acts['acts'])==1
act_id=acts['acts'][0]['id'];act,_=api(b,'/acts/'+act_id);assert act['verified'] and act['auditMatches']
other=browser();x,_=api(other,'/demo/sessions',{'scenario':'B'},expected=201)
api(other,pos,expected=404);api(other,pos+'/audit',expected=404)
api(other,'/acts/'+act_id,expected=404);api(browser(),'/acts/'+act_id,expected=401)
api(other,pos+'/instructions',body,x['csrfToken'],404)
api(browser(),pos,expected=401)
api(b,pos+'/instructions',body,None,403)
print('PASS TLS with lab CA, HSTS/CSP, Secure/HttpOnly/SameSite, no-store, cross-workspace read/write denied',flush=True)
# New container process, same isolated database. No development database is touched.
compose('restart','api');healthy()
again,_=api(b,pos);assert again['version']==1
assert api(b,pos+'/audit')[0]['verified']
restored_act,_=api(b,'/acts/'+act_id);assert restored_act==act and restored_act['verified']
print('PASS signed act persists after API restart; anonymous and cross-workspace reads denied',flush=True)
print('PASS API restart preserves secure session, instruction and audit',flush=True)
# Persist only synthetic fixture IDs needed for backup verification, never credentials.
Path('local-data/delivery-fixture.json').write_text(json.dumps({'position':a['positionId'],'version':1}),encoding='utf-8')
