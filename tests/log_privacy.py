"""Regression: caller-controlled data must never reach application request logs."""
import http.cookiejar
import json
import os
from pathlib import Path
import time
import urllib.error
import urllib.request
import uuid

canary = "PRIVATE_CANARY_" + uuid.uuid4().hex
base = "http://127.0.0.1:5080/api/v1"
client = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

def request(path, expected, body=None, extra=None):
    headers = {"X-Private-Canary": canary, "Content-Type": "application/json"}
    headers.update(extra or {})
    req = urllib.request.Request(base + path, data=body, headers=headers)
    try:
        with client.open(req, timeout=10) as result:
            status, raw = result.status, result.read()
    except urllib.error.HTTPError as error:
        status, raw = error.code, error.read()
    assert status == expected, (path, status, expected)
    return json.loads(raw) if raw.startswith(b"{") else {}

request("/unknown-" + canary + "?private=" + canary, 404)
request("/demo/context?private=" + canary, 401, extra={"Cookie": "perene_demo=" + canary})
request("/demo/sessions", 422, json.dumps({"scenario": canary}).encode())
session = request("/demo/sessions", 201, b'{"scenario":"A"}')
position = session["positionId"]
request("/positions/" + position + "?private=" + canary, 200)
request("/positions/" + position + "/instructions", 400, ('{"private":"' + canary).encode(),
        {"X-Perene-CSRF": session["csrfToken"]})
log = Path(os.environ["PERENE_API_LOG"])
for _ in range(30):
    output = log.read_text(encoding="utf-8", errors="replace")
    if "status=400" in output and "durationMs=" in output:
        break
    time.sleep(0.1)
assert "Perene.RequestTelemetry" in output and "durationMs=" in output, output[-1000:]
assert "status=400" in output and "status=401" in output and "status=404" in output
assert "/positions/{id:guid}" in output
for secret in (canary, position, session["csrfToken"]):
    assert secret not in output, "sensitive value found in application logs"
assert "Microsoft.AspNetCore.Hosting.Diagnostics" not in output
print("PASS sanitized telemetry: path, query, header, cookie, payload, position and CSRF canaries absent; route/status/duration present")
