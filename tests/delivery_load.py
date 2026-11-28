"""Short sustained local TLS workload. Only isolated delivery lab; not an internet capacity claim."""
import http.cookiejar,json,ssl,urllib.request,concurrent.futures,time,statistics,math,subprocess
from pathlib import Path
# Reuse only helper definitions, no smoke side effects.
exec(Path(__file__).with_name('delivery_smoke.py').read_text(encoding='utf-8').split('\nhealthy()\n')[0])
fixtures=[]
def seed():
    b=browser();s,_=api(b,'/demo/sessions',{'scenario':'A'},expected=201);path='/positions/'+s['positionId'];p,_=api(b,path)
    return b,s,path,p
# Restart resets the in-process quota to create ten fixtures in this authorized laboratory.
# This is not an assertion that ten new sessions can be created at once from one production IP.
compose('restart','api');healthy()
for _ in range(5):fixtures.append(seed())
compose('restart','api');healthy()
for _ in range(5):fixtures.append(seed())
def work(f,deadline):
    b,s,path,p=f;p,_=api(b,path);version=p['version'];reads=[];writes=[]
    while time.monotonic()<deadline:
        t=time.perf_counter();p,_=api(b,path);reads.append((time.perf_counter()-t)*1000);assert p['version']==version
        t=time.perf_counter();api(b,path+'/audit');reads.append((time.perf_counter()-t)*1000)
        body={'expectedVersion':version,'allocations':[{'beneficiaryId':x['id'],'basisPoints':5000} for x in p['people'] if x['role']=='BENEFICIARY'],'guardianIds':[x['id'] for x in p['people'] if x['role']=='GUARDIAN'],'text':'delivery load fixture'}
        t=time.perf_counter();r,_=api(b,path+'/instructions',body,s['csrfToken'],201);writes.append((time.perf_counter()-t)*1000)
        version+=1;assert r['version']==version
        time.sleep(3)
    return reads,writes
def metrics(a):return {'n':len(a),'p95_ms':round(sorted(a)[math.ceil(.95*len(a))-1],2),'max_ms':round(max(a),2)}
rows=[]
for n in (1,5,10):
    stop=time.monotonic()+21
    with concurrent.futures.ThreadPoolExecutor(max_workers=n) as ex:
        out=list(ex.map(lambda f:work(f,stop),fixtures[:n]))
    row={'sessions':n,'duration_s':21,'reads':metrics([v for r,w in out for v in r]),'writes':metrics([v for r,w in out for v in w])}
    rows.append(row);print(json.dumps(row),flush=True)
Path('local-data/delivery-load.json').write_text(json.dumps(rows,indent=2),encoding='utf-8')
print('PASS 3 paced load phases; no errors; local TLS only',flush=True)
