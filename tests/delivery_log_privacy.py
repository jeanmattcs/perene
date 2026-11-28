"""Exercise the proxy's actual failure logger with harmless canaries; lab only."""
import uuid
from pathlib import Path
exec(Path(__file__).with_name('delivery_smoke.py').read_text(encoding='utf-8').split('\nhealthy()\n')[0])
marker='LAB_PRIVACY_'+uuid.uuid4().hex
since=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime(time.time()-2))
compose('stop','api')
try:
    request(browser(),'/api/v1/demo/context?canary='+marker,expected=502,headers={'Cookie':'perene_demo='+marker,'X-Perene-CSRF':marker})
    logs=compose('logs','--since',since,'proxy')
    assert marker not in logs,'Synthetic canary leaked into proxy logs'
    assert '502' in logs or 'connection refused' in logs,'Expected logged upstream failure absent'
    print('PASS proxy failure log excludes synthetic header, cookie and query canaries',flush=True)
finally:
    compose('start','api');healthy()
