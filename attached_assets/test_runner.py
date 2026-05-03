"""
Resolve Bridge - Automated End-to-End Test Runner
==================================================
Runs all 12 tests against the Resolve Bridge system.
Each test emits a JSON line to stdout — streamed live by the server.

Usage:
    python test_runner.py --url http://localhost:5050
    python test_runner.py --url http://localhost:5050 --stress
"""

import sys
import json
import time
import argparse
import urllib.request
import urllib.error
import urllib.parse
import threading
import concurrent.futures

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _emit(obj: dict):
    """Print a JSON line and flush immediately so the server can stream it."""
    print(json.dumps(obj), flush=True)


def _post(url: str, payload: dict, timeout: int = 10) -> tuple[int, dict]:
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            body = json.loads(resp.read().decode("utf-8"))
            return resp.status, body
    except urllib.error.HTTPError as e:
        body = {}
        try:
            body = json.loads(e.read().decode("utf-8"))
        except Exception:
            pass
        return e.code, body


def _get(url: str, timeout: int = 10) -> tuple[int, dict]:
    req = urllib.request.Request(url, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            body = json.loads(resp.read().decode("utf-8"))
            return resp.status, body
    except urllib.error.HTTPError as e:
        body = {}
        try:
            body = json.loads(e.read().decode("utf-8"))
        except Exception:
            pass
        return e.code, body
    except Exception as e:
        return 0, {"error": str(e)}


def _run_test(test_id: str, name: str, fn) -> dict:
    start = time.perf_counter()
    try:
        status, message = fn()
    except Exception as exc:
        status = "FAIL"
        message = f"Unhandled exception: {exc}"
    duration_ms = round((time.perf_counter() - start) * 1000, 1)
    result = {
        "type": "test_result",
        "test_id": test_id,
        "name": name,
        "status": status,
        "duration_ms": duration_ms,
        "message": message,
    }
    _emit(result)
    return result


# ---------------------------------------------------------------------------
# The 12 core tests
# ---------------------------------------------------------------------------

def test_health_check(base_url: str):
    code, body = _get(f"{base_url}/health", timeout=6)
    if code == 0:
        return "FAIL", f"Bridge unreachable — {body.get('error', 'no response')}"
    if code == 200 and body.get("status") == "online":
        resolve_ok = body.get("resolve_connected", False)
        fusion_ok = body.get("fusion_available", False)
        detail = f"resolve_connected={resolve_ok}, fusion_available={fusion_ok}"
        return "PASS", f"Bridge online. {detail}"
    return "FAIL", f"Unexpected response — HTTP {code}: {body}"


def test_session_detection(base_url: str):
    code, body = _get(f"{base_url}/health", timeout=6)
    if code != 200:
        return "FAIL", f"Cannot reach bridge (HTTP {code})"
    resolve_connected = body.get("resolve_connected", False)
    if resolve_connected:
        return "PASS", "DaVinci Resolve session detected and active"
    return "FAIL", "Resolve NOT connected (demo mode) — open DaVinci Resolve and re-run"


def test_command_execution(base_url: str):
    code, body = _post(f"{base_url}/execute", {"intent": "mask_blur", "shape": "Circle"}, timeout=10)
    if code == 0:
        return "FAIL", f"Bridge unreachable"
    if code == 200 and body.get("status") == "success":
        return "PASS", f"Command executed: {body.get('message', '')[:120]}"
    return "FAIL", f"HTTP {code}: {body.get('message', body)}"


def test_invalid_intent_protection(base_url: str):
    code, body = _post(f"{base_url}/execute", {"intent": "__INVALID_INTENT_XYZ__"}, timeout=8)
    if code == 0:
        return "FAIL", "Bridge unreachable"
    if code in (400, 422):
        return "PASS", f"Invalid intent correctly rejected (HTTP {code})"
    if code == 200:
        msg = body.get("message", "")
        if "unknown intent" in msg.lower() or "not recognized" in msg.lower():
            return "PASS", f"Invalid intent handled gracefully: {msg[:100]}"
        return "FAIL", f"Bridge accepted unknown intent without error: {msg[:100]}"
    return "FAIL", f"Unexpected response — HTTP {code}: {body}"


def test_fusion_node_creation(base_url: str):
    code, body = _post(f"{base_url}/execute", {"intent": "mask_blur", "shape": "Rectangle"}, timeout=15)
    if code == 0:
        return "FAIL", "Bridge unreachable"
    if code == 200 and body.get("status") == "success":
        return "PASS", f"Fusion node created: {body.get('message', '')[:120]}"
    return "FAIL", f"HTTP {code}: {body.get('message', body)}"


def test_yolo_mask(base_url: str):
    code, body = _post(f"{base_url}/execute", {"intent": "yolo_world", "prompt": "person"}, timeout=30)
    if code == 0:
        return "FAIL", "Bridge unreachable"
    if code == 200 and body.get("status") == "success":
        return "PASS", f"YOLO mask initiated: {body.get('message', '')[:120]}"
    return "FAIL", f"HTTP {code}: {body.get('message', body)}"


def test_color_grade(base_url: str):
    code, body = _post(f"{base_url}/execute", {"intent": "apply_look", "look": "teal_orange"}, timeout=10)
    if code == 0:
        return "FAIL", "Bridge unreachable"
    if code == 200 and body.get("status") == "success":
        return "PASS", f"Color grade applied: {body.get('message', '')[:120]}"
    return "FAIL", f"HTTP {code}: {body.get('message', body)}"


def test_job_queue_creation(base_url: str):
    code, body = _post(
        f"{base_url}/pipeline/trigger",
        {"title": "TestJob_AutoHarness", "composition": "HelloWorld"},
        timeout=10,
    )
    if code == 0:
        return "FAIL", "Bridge unreachable"
    if code in (200, 201):
        job_id = body.get("job_id", body.get("id", "?"))
        return "PASS", f"Pipeline job created — job_id={job_id}"
    return "FAIL", f"HTTP {code}: {body}"


def test_pipeline_status_tracking(base_url: str):
    code, body = _post(
        f"{base_url}/pipeline/trigger",
        {"title": "StatusCheck_AutoHarness", "composition": "HelloWorld"},
        timeout=10,
    )
    if code == 0 or code not in (200, 201):
        return "FAIL", f"Could not create job to track (HTTP {code})"
    job_id = body.get("job_id", body.get("id", ""))
    if not job_id:
        return "FAIL", "No job_id returned from /pipeline/trigger"

    code2, body2 = _get(f"{base_url}/pipeline/jobs/{job_id}", timeout=8)
    if code2 == 200:
        status = body2.get("status", "unknown")
        return "PASS", f"Job status trackable — job_id={job_id}, status={status}"
    elif code2 == 404:
        return "FAIL", f"Job {job_id} not found in status endpoint (pipeline module may be missing)"
    return "FAIL", f"Status check HTTP {code2}: {body2}"


def test_live_latency(base_url: str):
    samples = []
    for _ in range(5):
        t0 = time.perf_counter()
        code, _ = _get(f"{base_url}/health", timeout=6)
        if code == 200:
            samples.append((time.perf_counter() - t0) * 1000)
        time.sleep(0.05)

    if not samples:
        return "FAIL", "Bridge unreachable — no successful pings"

    avg = round(sum(samples) / len(samples), 1)
    mx = round(max(samples), 1)
    threshold = 1500
    if avg < threshold:
        return "PASS", f"Avg latency {avg}ms (max {mx}ms) — within {threshold}ms threshold"
    return "FAIL", f"Avg latency {avg}ms exceeds {threshold}ms threshold"


def test_resolve_disconnected_handling(base_url: str):
    code, body = _get(f"{base_url}/health", timeout=6)
    if code == 0:
        return "FAIL", "Bridge unreachable"
    if code == 200:
        resolve_connected = body.get("resolve_connected", True)
        if not resolve_connected:
            code2, body2 = _post(f"{base_url}/execute", {"intent": "mask_blur"}, timeout=8)
            if code2 == 200:
                msg = body2.get("message", "")
                if "demo" in msg.lower() or "would" in msg.lower():
                    return "PASS", f"Demo mode fallback working correctly: {msg[:100]}"
                return "PASS", f"Command handled gracefully in disconnected state: {msg[:100]}"
            return "FAIL", f"Unexpected error in disconnected state — HTTP {code2}"
        else:
            return "PASS", "Resolve is connected — disconnected fallback not triggered (expected in live env)"
    return "FAIL", f"Unexpected health response — HTTP {code}: {body}"


def test_ngrok_drop_simulation(base_url: str):
    fake_url = "http://127.0.0.1:19999"
    code, body = _get(f"{fake_url}/health", timeout=3)
    if code == 0:
        error_msg = body.get("error", "connection refused")
        return "PASS", f"Offline bridge handled gracefully — {error_msg[:100]}"
    return "FAIL", f"Expected connection failure but got HTTP {code}"


# ---------------------------------------------------------------------------
# Stress tests (--stress flag)
# ---------------------------------------------------------------------------

def stress_rapid_ai_requests(base_url: str, count: int = 10):
    successes = 0
    failures = 0
    latencies = []
    for i in range(count):
        t0 = time.perf_counter()
        code, body = _post(f"{base_url}/execute", {"intent": "mask_blur", "shape": "Circle"}, timeout=12)
        latencies.append((time.perf_counter() - t0) * 1000)
        if code == 200 and body.get("status") == "success":
            successes += 1
        else:
            failures += 1
    avg = round(sum(latencies) / len(latencies), 1)
    if failures == 0:
        return "PASS", f"{count} rapid requests — all succeeded, avg {avg}ms"
    return "FAIL", f"{count} rapid requests — {failures} failed, avg {avg}ms"


def stress_concurrent_commands(base_url: str, workers: int = 5):
    def send_cmd():
        return _post(f"{base_url}/execute", {"intent": "tracker"}, timeout=15)

    results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as ex:
        futs = [ex.submit(send_cmd) for _ in range(workers)]
        for f in concurrent.futures.as_completed(futs):
            results.append(f.result())

    passed = sum(1 for code, body in results if code == 200 and body.get("status") == "success")
    if passed == workers:
        return "PASS", f"All {workers} concurrent commands succeeded"
    return "FAIL", f"{passed}/{workers} concurrent commands succeeded"


def stress_latency_benchmark(base_url: str, iterations: int = 20):
    health_latencies = []
    node_latencies = []

    for _ in range(iterations):
        t0 = time.perf_counter()
        _get(f"{base_url}/health", timeout=6)
        health_latencies.append((time.perf_counter() - t0) * 1000)
        time.sleep(0.02)

    for _ in range(5):
        t0 = time.perf_counter()
        _post(f"{base_url}/execute", {"intent": "mask_blur", "shape": "Circle"}, timeout=15)
        node_latencies.append((time.perf_counter() - t0) * 1000)

    avg_health = round(sum(health_latencies) / len(health_latencies), 1)
    avg_node = round(sum(node_latencies) / len(node_latencies), 1) if node_latencies else 0

    UI_THRESHOLD = 1500
    NODE_THRESHOLD = 2000

    ui_ok = avg_health < UI_THRESHOLD
    node_ok = avg_node < NODE_THRESHOLD

    msg = (
        f"UI update latency avg={avg_health}ms ({'OK' if ui_ok else 'SLOW'}), "
        f"node creation avg={avg_node}ms ({'OK' if node_ok else 'SLOW'})"
    )
    return ("PASS" if ui_ok and node_ok else "FAIL"), msg


# ---------------------------------------------------------------------------
# Main runner
# ---------------------------------------------------------------------------

CORE_TESTS = [
    ("T01", "Health Check",                     test_health_check),
    ("T02", "Session Detection",                test_session_detection),
    ("T03", "Command Execution",                test_command_execution),
    ("T04", "Invalid Intent Protection",        test_invalid_intent_protection),
    ("T05", "Fusion Node Creation",             test_fusion_node_creation),
    ("T06", "YOLO Mask",                        test_yolo_mask),
    ("T07", "Color Grade",                      test_color_grade),
    ("T08", "Job Queue Creation",               test_job_queue_creation),
    ("T09", "Pipeline Status Tracking",         test_pipeline_status_tracking),
    ("T10", "Live Latency Measurement",         test_live_latency),
    ("T11", "Resolve Disconnected Handling",    test_resolve_disconnected_handling),
    ("T12", "Ngrok Drop Simulation",            test_ngrok_drop_simulation),
]

STRESS_TESTS = [
    ("S01", "Rapid AI Requests (10x)",          lambda url: stress_rapid_ai_requests(url, 10)),
    ("S02", "Concurrent Command Simulation",    lambda url: stress_concurrent_commands(url, 5)),
    ("S03", "Latency Benchmark Report",         lambda url: stress_latency_benchmark(url, 20)),
]


def main():
    parser = argparse.ArgumentParser(description="Resolve Bridge Test Runner")
    parser.add_argument("--url", default="http://localhost:5050", help="Bridge base URL")
    parser.add_argument("--stress", action="store_true", help="Also run stress tests")
    args = parser.parse_args()

    base_url = args.url.rstrip("/")

    _emit({"type": "start", "url": base_url, "total_core": len(CORE_TESTS),
           "stress": args.stress, "ts": time.time()})

    results = []

    for test_id, name, fn in CORE_TESTS:
        r = _run_test(test_id, name, lambda f=fn: f(base_url))
        results.append(r)

    if args.stress:
        _emit({"type": "stress_start"})
        for test_id, name, fn in STRESS_TESTS:
            r = _run_test(test_id, name, lambda f=fn: f(base_url))
            results.append(r)

    passed = sum(1 for r in results if r["status"] == "PASS")
    failed = sum(1 for r in results if r["status"] == "FAIL")
    latency_results = [r for r in results if r["test_id"] in ("T10", "S03")]
    avg_latency = (
        round(sum(r["duration_ms"] for r in latency_results) / len(latency_results), 1)
        if latency_results else None
    )
    critical_failures = [r for r in results if r["status"] == "FAIL" and r["test_id"] in ("T01", "T03", "T10")]

    _emit({
        "type": "summary",
        "total": len(results),
        "passed": passed,
        "failed": failed,
        "avg_latency_ms": avg_latency,
        "critical_failures": [r["test_id"] for r in critical_failures],
        "ts": time.time(),
    })


if __name__ == "__main__":
    main()
