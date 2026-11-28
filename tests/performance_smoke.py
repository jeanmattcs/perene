import json, urllib.request, uuid, secrets, hashlib, subprocess, concurrent.futures, time, statistics, math, os
from pathlib import Path
BASE=os.getenv('PERENE_TEST_BASE','http://127.0.0.1:5083')+'/api/v1'
def db(sql):return subprocess.check_output(['docker','compose','-p','perene-dev','exec','-T','db','psql','-U','perene_dev','-d','perene','-v','ON_ERROR_STOP=1','-tAc',sql],text=True).strip()
def uid():return str(uuid.uuid4())
fixtures=[];sql=['BEGIN;']
for i in range(10):
    w,holder,pos=uid(),uid(),uid();bs=[uid(),uid()];gs=[uid(),uid(),uid()];token=secrets.token_hex(32);csrf=secrets.token_hex(32)
    sql.append(f"INSERT INTO workspace(id,scenario,expires_at) VALUES('{w}','A',now()+interval '20 minutes');")
    sql.append(f"INSERT INTO actor(workspace_id,id,role,display_name) VALUES('{w}','{holder}','HOLDER','Load fixture');")
    for j,g in enumerate(gs):sql.append(f"INSERT INTO actor(workspace_id,id,role,display_name) VALUES('{w}','{g}','GUARDIAN','Guardian {j}');")
    for j,b in enumerate(bs):sql.append(f"INSERT INTO actor(workspace_id,id,role,display_name,jurisdiction,birth_date) VALUES('{w}','{b}','BENEFICIARY','Beneficiary {j}','AST','1990-01-15');")
    sql.append(f"INSERT INTO position(workspace_id,id,holder_id,units,price_cents) VALUES('{w}','{pos}','{holder}',24000,1000);")
    sql.append(f"INSERT INTO demo_session(token_hash,workspace_id,actor_id,csrf_token,expires_at) VALUES('{hashlib.sha256(token.encode()).hexdigest()}','{w}','{holder}','{csrf}',now()+interval '20 minutes');")
    fixtures.append(dict(w=w,pos=pos,token=token,csrf=csrf,bs=bs,gs=gs,version=0))
sql.append('COMMIT;');db(''.join(sql))
def request(f,path,body=None,expected=200):
    headers={'Cookie':'perene_demo='+f['token']}
    if body is not None:headers.update({'Content-Type':'application/json','X-Perene-CSRF':f['csrf']})
    start=time.perf_counter()
    with urllib.request.urlopen(urllib.request.Request(BASE+path,headers=headers,data=None if body is None else json.dumps(body).encode()),timeout=10) as r:
        assert r.status==expected;data=json.loads(r.read())
    return (time.perf_counter()-start)*1000,data
def cycle(f):
    path='/positions/'+f['pos'];a,p=request(f,path);b,_=request(f,'/succession')
    assert p['version']==f['version']
    c,result=request(f,path+'/instructions',{'expectedVersion':f['version'],'allocations':[{'beneficiaryId':f['bs'][0],'basisPoints':6000},{'beneficiaryId':f['bs'][1],'basisPoints':4000}],'guardianIds':f['gs'],'text':'load fixture'},201)
    f['version']+=1;assert result['version']==f['version']
    return [a,b],c
def metrics(a):return {'n':len(a),'p50_ms':round(statistics.median(a),2),'p95_ms':round(sorted(a)[math.ceil(.95*len(a))-1],2),'max_ms':round(max(a),2)}
results=[]
try:
    for n in [1,5,10]:
        reads=[];writes=[]
        for _ in range(2):
            with concurrent.futures.ThreadPoolExecutor(max_workers=n) as pool:
                for rs,wr in pool.map(cycle,fixtures[:n]):reads+=rs;writes.append(wr)
        row={'parallel_sessions':n,'reads':metrics(reads),'commands':metrics(writes)}
        results.append(row);print(json.dumps(row),flush=True)
    assert all(r['reads']['p95_ms']<300 and r['commands']['p95_ms']<700 for r in results)
    print('PASS local burst target 300ms reads / 700ms commands; not sustained or production benchmark')
finally:
    ids=','.join("'"+f['w']+"'" for f in fixtures)
    db("UPDATE workspace SET expires_at=clock_timestamp() WHERE id IN ("+ids+"); DELETE FROM demo_session WHERE workspace_id IN ("+ids+");")
Path('local-data/performance-smoke.json').write_text(json.dumps(results,indent=2),encoding='utf-8')
