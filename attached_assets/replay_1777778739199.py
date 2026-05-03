"""
Replay system — rebuild any job's state from its persisted event log.

STATE = REDUCE(store.get_events(job_id))

This gives you:
  - crash recovery: rebuild exactly where you left off
  - point-in-time inspection: replay up to any step or event
  - debugging: see what state looked like at any moment in history
  - re-execution: resume a failed job from the last successful step
"""

import time
from events import Event, EventType
from job import PipelineJob
from reducer import reduce_state
from store import EventStore


def replay(
    job_id: str,
    store:  EventStore,
    up_to_step:  str   | None = None,
    up_to_event: int   | None = None,
) -> PipelineJob:
    """
    Rebuild job state by replaying events from the store.

    up_to_step:  stop before this step's STEP_START (exclusive)
    up_to_event: replay only the first N events (0-indexed)

    Returns a PipelineJob with state reconstructed from the event log.
    The returned job's apply_event is NOT wired to the store — it's a
    read-only snapshot. Wire on_event yourself before resuming.
    """
    events = store.get_events(job_id)
    if not events:
        raise ValueError(f"No events found for job '{job_id}'")

    # Extract job metadata from the events
    mode   = "AUTOPILOT"
    prompt = ""
    for e in events:
        if e.input.get("mode"):
            mode = e.input["mode"]
        if e.input.get("prompt"):
            prompt = e.input["prompt"]
        if mode != "AUTOPILOT" or prompt:
            break

    job = PipelineJob(job_id=job_id, mode=mode, prompt=prompt)

    for i, event in enumerate(events):
        if up_to_event is not None and i >= up_to_event:
            break
        if (up_to_step is not None
                and event.step == up_to_step
                and event.type == EventType.STEP_START):
            break
        job.events.append(event)
        job.state = reduce_state(job.state, event)

    return job


def resume(
    job_id: str,
    store:  EventStore,
    plan:   list,
) -> PipelineJob:
    """
    Resume a failed or incomplete job from its last successful step.

    Replays all events to rebuild current state, then calls process()
    with only the remaining steps (those not yet STEP_COMPLETE'd).
    Events from the resumed run are persisted to the store.
    """
    from agent import process as pipeline_process

    job = replay(job_id, store)

    completed = {
        e.step for e in job.events
        if e.type == EventType.STEP_COMPLETE
    }

    remaining = [s for s in plan if s["name"] not in completed]
    if not remaining:
        return job

    job._on_event = store.append
    pipeline_process(job, remaining)
    return job


def diff(job_id: str, store: EventStore) -> list[dict]:
    """
    Return a human-readable timeline of events for a job.
    Useful for debugging and auditing.
    """
    events = store.get_events(job_id)
    rows   = []
    for e in events:
        rows.append({
            "t":    _fmt_ts(e.timestamp),
            "type": e.type.value,
            "step": e.step or "",
            "tool": e.tool or "",
            "ok":   e.output.get("status", "") != "failure",
            "note": (e.output.get("output", {}) or e.output).get("error", ""),
        })
    return rows


def print_diff(job_id: str, store: EventStore) -> None:
    rows = diff(job_id, store)
    print(f"\nEvent log — job {job_id} ({len(rows)} events)\n")
    print(f"  {'TIME':<12} {'TYPE':<16} {'STEP':<22} {'TOOL':<24} {'OK'}")
    print("  " + "─" * 82)
    for r in rows:
        ok = "✓" if r["ok"] else f"✗ {r['note'][:30]}"
        print(f"  {r['t']:<12} {r['type']:<16} {r['step']:<22} {r['tool']:<24} {ok}")
    print()


def _fmt_ts(ts: float) -> str:
    from datetime import datetime
    return datetime.fromtimestamp(ts).strftime("%H:%M:%S.%f")[:12]
