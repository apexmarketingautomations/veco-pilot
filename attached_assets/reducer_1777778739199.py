"""
Pure function reducer — the single place all state transitions are defined.

reduce_state(state, event) -> state

Rules:
  - no side effects
  - no I/O
  - no calls to tools or agents
  - returns a new state dict (caller owns mutation)
"""

import copy
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from events import Event

PIPELINE_STEPS = [
    "generate_image",
    "select_image",
    "animate",
    "import_video",
    "extract_frames",
    "analyze_frames",
    "fix_sections",
    "composite_fix",
    "color_grade",
    "add_audio",
    "render",
]

MAX_RETRIES = 3


def reduce_state(state: dict, event: "Event") -> dict:
    s   = copy.copy(state)
    t   = event.type.value if hasattr(event.type, "value") else str(event.type)
    out = event.output or {}

    if t == "STEP_START":
        s["current_step"] = event.step
        s["status"]       = "RUNNING"

    elif t == "STEP_COMPLETE":
        assets = copy.deepcopy(s["assets"])
        if "image_paths" in out:
            assets["images"].extend(out["image_paths"])
        if "video_path" in out:
            assets["videos"].append(out["video_path"])
        if "audio_path" in out:
            assets["audio"].append(out["audio_path"])
        # generic assets key from TOOL_RESULT passthrough
        if "assets" in out:
            for k, v in out["assets"].items():
                if k in assets and isinstance(v, list):
                    assets[k].extend(v)
        s["assets"]       = assets
        s["current_step"] = _next_step(event.step)
        if s["current_step"] is None:
            s["status"] = "COMPLETE"

    elif t == "STEP_FAIL":
        attempts          = dict(s["attempts"])
        attempts[event.step] = attempts.get(event.step, 0) + 1
        s["attempts"]     = attempts
        failed            = list(s["failed_segments"])
        failed.append({"step": event.step, "error": out.get("error", "unknown")})
        s["failed_segments"] = failed
        if attempts[event.step] >= MAX_RETRIES:
            s["status"]   = "FAILED"

    elif t == "RETRY":
        s["current_step"] = event.step

    elif t == "REROUTE":
        s["current_step"] = event.step

    elif t == "TOOL_RESULT":
        if "assets" in out:
            assets = copy.deepcopy(s["assets"])
            for k, v in out["assets"].items():
                if k in assets and isinstance(v, list):
                    assets[k].extend(v)
            s["assets"] = assets

    # TOOL_CALL — no state change, event is logged for replay

    return s


def _next_step(current: str) -> str | None:
    if current not in PIPELINE_STEPS:
        return None
    idx = PIPELINE_STEPS.index(current)
    return PIPELINE_STEPS[idx + 1] if idx + 1 < len(PIPELINE_STEPS) else None
