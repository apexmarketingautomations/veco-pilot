import copy
import json
import uuid

from events import Event, EventType
from reducer import reduce_state


class PipelineJob:

    def __init__(self, job_id: str = None, mode: str = "AUTOPILOT", prompt: str = "",
                 on_event=None):
        self.state: dict = {
            "job_id":          job_id or str(uuid.uuid4())[:8],
            "mode":            mode if isinstance(mode, str) else mode.value,
            "status":          "RUNNING",
            "current_step":    None,
            "scene_graph":     [],
            "assets":          {"images": [], "videos": [], "audio": []},
            "failed_segments": [],
            "attempts":        {},
            "metadata":        {},
            "prompt":          prompt,
        }
        self.events: list[Event] = []
        self._on_event = on_event  # optional: called after every apply_event (used by store/worker)

    # ── The one mutation entry point ──────────────────────────────────────────

    def apply_event(self, event: Event) -> None:
        self.events.append(event)
        self.state = reduce_state(self.state, event)
        if self._on_event:
            self._on_event(event)

    # ── Convenience accessors (read-only views into self.state) ───────────────

    @property
    def job_id(self) -> str:
        return self.state["job_id"]

    @property
    def mode(self) -> str:
        return self.state["mode"]

    @property
    def status(self) -> str:
        return self.state["status"]

    @property
    def current_step(self) -> str | None:
        return self.state["current_step"]

    @property
    def failed_segments(self) -> list:
        return self.state["failed_segments"]

    @property
    def active_tools(self) -> list[str]:
        """Derived from event log: tools called but not yet returned."""
        active: list[str] = []
        for e in self.events:
            if e.type == EventType.TOOL_CALL and e.tool:
                active.append(e.tool)
            elif e.type == EventType.TOOL_RESULT and e.tool in active:
                active.remove(e.tool)
        return active

    # ── Queries ───────────────────────────────────────────────────────────────

    def can_retry(self, step: str) -> bool:
        from reducer import MAX_RETRIES
        return self.state["attempts"].get(step, 0) < MAX_RETRIES

    def step_output(self, step: str) -> dict:
        for e in reversed(self.events):
            if e.type == EventType.STEP_COMPLETE and e.step == step:
                return e.output
        return {}

    def needs_checkpoint(self) -> bool:
        CHECKPOINTS = {"select_image", "analyze_frames", "fix_sections"}
        return self.state["mode"] == "CO_PILOT" and self.state["current_step"] in CHECKPOINTS

    # ── Serialization ─────────────────────────────────────────────────────────

    def to_dict(self) -> dict:
        return copy.deepcopy(self.state)

    def to_json(self) -> str:
        return json.dumps(self.to_dict(), indent=2)

    def save(self, path: str) -> None:
        data = self.to_dict()
        data["_events"] = [e.to_dict() for e in self.events]
        with open(path, "w") as f:
            json.dump(data, f, indent=2)

    def __repr__(self) -> str:
        return (
            f"PipelineJob(id={self.job_id}, mode={self.mode}, "
            f"status={self.status}, step={self.current_step})"
        )
