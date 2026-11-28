import urllib.request,urllib.error,json
base='http://127.0.0.1:5080/api/v1/demo/sessions'
for i in range(7):
    try:
        with urllib.request.urlopen(urllib.request.Request(base,data=b'{"scenario":"A"}',headers={'Content-Type':'application/json'}),timeout=10) as r:code=r.status;body=r.read();headers=r.headers
    except urllib.error.HTTPError as e:code=e.code;body=e.read();headers=e.headers
    if i<6:assert code==201
    else:
        assert code==429 and json.loads(body)['code']=='RATE_LIMITED' and int(headers['Retry-After'])>0
print('PASS T43 explicit 429, JSON message and Retry-After')
