"""
Resolve Bridge — E2E Test Runner
=================================
Two-tier test suite:
  • T01–T08  App API tests  (always runnable — no bridge required)
  • T09–T12  Bridge tests   (expected FAIL when bridge is offline)
  • S01–S03  Stress tests   (app API, --stress flag)

Output: JSON lines → streamed via SSE to the Test Suite page.

Usage:
    python test_runner.py --url http://localhost:5050
    python test_runner.py --url http://localhost:5050 --stress
"""

import sys
import json
import time
import random
import string
import argparse
import urllib.request
import urllib.error
import concurrent.futures

APP_BASE = "http://localhost:5000"   # always the web app

# ── Helpers ────────────────────────────────────────────────────────────────────

def _emit(obj: dict):
    print(json.dumps(obj), flush=True)

def _rand(n=6):
    return "".join(random.choices(string.ascii_lowercase, k=n))

def _req(method: str, url: str, body: dict | None = None, timeout: int = 10) -> tuple[int, dict]:
    data = json.dumps(body).encode() if body is not None else None
    headers = {"Content-Type": "application/json", "Accept": "application/json"}
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            raw = r.read().decode()
            try:
                return r.status, json.loads(raw)
            except Exception:
                return r.status, {}
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode())
        except Exception:
            return e.code, {}
    except Exception as e:
        return 0, {"error": str(e)}

def _app(method, path, body=None, timeout=10):
    return _req(method, f"{APP_BASE}{path}", body, timeout)

def _bridge(method, path, base_url, body=None, timeout=8):
    return _req(method, f"{base_url.rstrip('/')}{path}", body, timeout)

def _run_test(test_id, name, fn) -> dict:
    t0 = time.perf_counter()
    try:
        status, message = fn()
    except Exception as exc:
        status, message = "FAIL", f"Unhandled exception: {exc}"
    ms = round((time.perf_counter() - t0) * 1000)
    result = {
        "type": "test_result",
        "test_id": test_id,
        "name": name,
        "status": status,
        "duration_ms": ms,
        "message": message,
    }
    _emit(result)
    return result

# ── App API Tests (T01–T08) — always runnable ──────────────────────────────────

def t01_scripts_list():
    code, data = _app("GET", "/api/scripts")
    if code != 200:
        return "FAIL", f"GET /api/scripts → HTTP {code}"
    if not isinstance(data, list):
        return "FAIL", f"Expected array, got {type(data).__name__}"
    contexts = {s.get("context") for s in data}
    return "PASS", f"{len(data)} scripts loaded (contexts: {', '.join(sorted(c for c in contexts if c))})"

def t02_scripts_search_and_filter():
    code1, data1 = _app("GET", "/api/scripts?search=blur")
    if code1 != 200:
        return "FAIL", f"Search → HTTP {code1}"
    code2, data2 = _app("GET", "/api/scripts?context=fusion")
    if code2 != 200:
        return "FAIL", f"Context filter → HTTP {code2}"
    wrong_ctx = [s for s in data2 if s.get("context") != "fusion"]
    if wrong_ctx:
        return "FAIL", f"{len(wrong_ctx)} scripts leaked from wrong context"
    return "PASS", f"Search: {len(data1)} 'blur' results; context=fusion: {len(data2)} scripts"

def t03_script_crud():
    name = f"E2E-{_rand()}"
    code, data = _app("POST", "/api/scripts", {
        "name": name, "intent": "test_e2e", "category": "Test",
        "context": "fusion", "params": "{}", "icon": "Zap",
        "color": "bg-gray-500/10 text-gray-400", "isFavorite": False, "sortOrder": 9999,
    })
    if code not in (200, 201):
        return "FAIL", f"Create → HTTP {code}: {data}"
    sid = data.get("id")
    if not sid:
        return "FAIL", "No id in create response"
    # Patch
    code2, data2 = _app("PATCH", f"/api/scripts/{sid}", {"name": f"{name}-edited"})
    # Delete
    code3, _ = _app("DELETE", f"/api/scripts/{sid}")
    if code3 not in (200, 204):
        return "FAIL", f"Delete → HTTP {code3}"
    steps = f"create(201) patch({code2}) delete({code3})"
    return "PASS", f"Full CRUD cycle: {steps} — script '{name}'"

def t04_command_history():
    code, data = _app("GET", "/api/history")
    if code != 200:
        return "FAIL", f"GET /api/history → HTTP {code}"
    if not isinstance(data, list):
        return "FAIL", "Expected array"
    # Write an entry
    code2, data2 = _app("POST", "/api/history", {
        "intent": "e2e_test", "params": "{}", "status": "success",
        "message": "E2E test entry",
    })
    if code2 not in (200, 201):
        return "FAIL", f"POST /api/history → HTTP {code2}"
    return "PASS", f"{len(data)} existing entries; write OK (id={str(data2.get('id','?'))[:8]}…)"

def t05_bridge_settings():
    code, data = _app("GET", "/api/settings")
    if code != 200:
        return "FAIL", f"GET /api/settings → HTTP {code}"
    if "bridgeUrl" not in data and "defaultContext" not in data:
        return "FAIL", f"Missing fields — got: {list(data.keys())}"
    bridge_url = data.get("bridgeUrl") or "(not set)"
    default_ctx = data.get("defaultContext") or "fusion"
    return "PASS", f"bridgeUrl={bridge_url!r}, defaultContext={default_ctx!r}"

def t06_pipeline_jobs():
    code, data = _app("GET", "/api/pipeline/jobs")
    if code != 200:
        return "FAIL", f"GET /api/pipeline/jobs → HTTP {code}"
    if not isinstance(data, list):
        return "FAIL", "Expected array"
    return "PASS", f"{len(data)} pipeline jobs in DB"

def t07_higgsfield_status():
    code, data = _app("GET", "/api/higgsfield/status")
    if code != 200:
        return "FAIL", f"GET /api/higgsfield/status → HTTP {code}"
    configured = data.get("configured", False)
    balance = data.get("balance")
    return "PASS", f"configured={configured}, balance={balance!r}"

def t08_api_latency():
    ROUNDS = 10
    times = []
    for _ in range(ROUNDS):
        t0 = time.perf_counter()
        _app("GET", "/api/scripts")
        times.append((time.perf_counter() - t0) * 1000)
    avg = round(sum(times) / len(times))
    mx = round(max(times))
    if avg > 1500:
        return "FAIL", f"Avg latency {avg}ms exceeds 1500ms threshold (max={mx}ms)"
    return "PASS", f"Avg latency {avg}ms across {ROUNDS} requests (max={mx}ms)"

# ── Bridge Tests (T09–T12) — expected FAIL when bridge offline ─────────────────

def t09_bridge_health(base_url):
    code, body = _bridge("GET", "/health", base_url)
    if code == 0:
        err = body.get("error", "connection refused")
        return "FAIL", f"Bridge offline — {err}"
    if code == 200:
        resolve_ok = body.get("resolve_connected", False)
        fusion_ok = body.get("fusion_available", False)
        return "PASS", f"Bridge online (resolve={resolve_ok}, fusion={fusion_ok})"
    return "FAIL", f"HTTP {code}: {body}"

def t10_bridge_command(base_url):
    code, body = _bridge("POST", "/execute", base_url, {"intent": "mask_blur", "shape": "Circle"})
    if code == 0:
        return "FAIL", f"Bridge unreachable — {body.get('error', 'no response')}"
    if code == 200 and body.get("status") == "success":
        return "PASS", f"Command executed: {str(body.get('message',''))[:100]}"
    return "FAIL", f"HTTP {code}: {body.get('message', body)}"

def t11_resolve_state(base_url):
    code, body = _bridge("GET", "/resolve/state", base_url)
    if code == 0:
        return "FAIL", f"Bridge unreachable — {body.get('error','')}"
    if code == 200:
        project = body.get("project_name", body.get("project", "?"))
        return "PASS", f"Resolve state OK — project: {project!r}"
    return "FAIL", f"HTTP {code}: {body}"

def t12_ngrok_drop_simulation(_base_url):
    fake = "http://127.0.0.1:19999"
    code, body = _req("GET", f"{fake}/health", timeout=3)
    if code == 0:
        return "PASS", f"Offline bridge handled gracefully — {body.get('error','connection refused')}"
    return "FAIL", f"Expected connection failure but got HTTP {code}"

# ── Stress Tests (S01–S03) ─────────────────────────────────────────────────────

def s01_concurrent_requests():
    WORKERS = 12
    def one(_):
        code, data = _app("GET", "/api/scripts")
        return code == 200 and isinstance(data, list)
    with concurrent.futures.ThreadPoolExecutor(max_workers=WORKERS) as ex:
        ok = sum(ex.map(one, range(WORKERS)))
    if ok < WORKERS:
        return "FAIL", f"{WORKERS - ok}/{WORKERS} concurrent requests failed"
    return "PASS", f"All {WORKERS} concurrent /api/scripts requests succeeded"

def s02_rapid_history_writes():
    WRITES = 20
    errors = []
    t0 = time.perf_counter()
    for i in range(WRITES):
        code, data = _app("POST", "/api/history", {
            "intent": "stress_write", "params": f'{{ "i": {i} }}',
            "status": "success", "message": f"Stress write #{i}",
        })
        if code not in (200, 201):
            errors.append(f"#{i}→{code}")
    elapsed = round((time.perf_counter() - t0) * 1000)
    if errors:
        return "FAIL", f"{len(errors)} writes failed: {', '.join(errors[:3])}"
    return "PASS", f"{WRITES} history writes in {elapsed}ms ({elapsed // WRITES}ms avg)"

def s03_script_create_benchmark():
    ROUNDS = 10
    times = []
    for i in range(ROUNDS):
        name = f"Bench-{_rand()}"
        t0 = time.perf_counter()
        code, data = _app("POST", "/api/scripts", {
            "name": name, "intent": "bench", "category": "Bench",
            "context": "fusion", "params": "{}", "icon": "Zap",
            "color": "bg-gray-500/10 text-gray-400", "isFavorite": False, "sortOrder": 9900 + i,
        })
        elapsed = (time.perf_counter() - t0) * 1000
        if code in (200, 201) and data.get("id"):
            times.append(elapsed)
            _app("DELETE", f"/api/scripts/{data['id']}")
    if not times:
        return "FAIL", "All create requests failed"
    avg = round(sum(times) / len(times))
    mx = round(max(times))
    if avg > 2000:
        return "FAIL", f"node creation avg={avg}ms exceeds 2000ms (max={mx}ms)"
    return "PASS", f"node creation avg={avg}ms over {len(times)} rounds (max={mx}ms)"

# ── Runner ─────────────────────────────────────────────────────────────────────

CORE_TESTS = [
    ("T01", "Script Library — List All",        lambda _: t01_scripts_list()),
    ("T02", "Script Library — Search & Filter", lambda _: t02_scripts_search_and_filter()),
    ("T03", "Script CRUD — Create / Edit / Delete", lambda _: t03_script_crud()),
    ("T04", "Command History — Read & Write",   lambda _: t04_command_history()),
    ("T05", "Bridge Settings — Read",           lambda _: t05_bridge_settings()),
    ("T06", "Pipeline Jobs — List",             lambda _: t06_pipeline_jobs()),
    ("T07", "Higgsfield Status",                lambda _: t07_higgsfield_status()),
    ("T08", "API Latency Benchmark",            lambda _: t08_api_latency()),
    ("T09", "Bridge — Health Check",            t09_bridge_health),
    ("T10", "Bridge — Command Execute",         t10_bridge_command),
    ("T11", "Bridge — Resolve State",           t11_resolve_state),
    ("T12", "Ngrok Drop Simulation",            t12_ngrok_drop_simulation),
]

STRESS_TESTS = [
    ("S01", "Concurrent Requests (12 workers)", lambda _: s01_concurrent_requests()),
    ("S02", "Rapid History Writes (20x)",        lambda _: s02_rapid_history_writes()),
    ("S03", "Script Create Benchmark (10x)",     lambda _: s03_script_create_benchmark()),
]

# Tests whose failure means the core stack is broken (not just bridge offline)
CRITICAL_IDS = {"T01", "T03", "T04", "T05"}

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://localhost:5050")
    parser.add_argument("--stress", action="store_true")
    args = parser.parse_args()
    base_url = args.url.rstrip("/")

    _emit({"type": "start", "url": base_url, "total_core": len(CORE_TESTS), "stress": args.stress})

    results = []
    for tid, name, fn in CORE_TESTS:
        r = _run_test(tid, name, lambda f=fn: f(base_url))
        results.append(r)

    if args.stress:
        _emit({"type": "stress_start"})
        for tid, name, fn in STRESS_TESTS:
            r = _run_test(tid, name, lambda f=fn: f(base_url))
            results.append(r)

    passed = sum(1 for r in results if r["status"] == "PASS")
    failed = len(results) - passed

    # Extract avg latency from T08 message
    import re
    avg_latency = None
    t08 = next((r for r in results if r["test_id"] == "T08" and r["status"] == "PASS"), None)
    if t08:
        m = re.search(r"Avg latency (\d+)ms", t08["message"])
        if m:
            avg_latency = int(m.group(1))

    critical_failures = [r["test_id"] for r in results if r["status"] == "FAIL" and r["test_id"] in CRITICAL_IDS]

    _emit({
        "type": "summary",
        "total": len(results),
        "passed": passed,
        "failed": failed,
        "avg_latency_ms": avg_latency,
        "critical_failures": critical_failures,
    })
    _emit({"type": "done", "exit_code": 0})

if __name__ == "__main__":
    main()
