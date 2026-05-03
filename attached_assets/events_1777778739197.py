from dataclasses import dataclass, field
from enum import Enum
import uuid, time


class EventType(str, Enum):
    STEP_START    = "STEP_START"
    STEP_COMPLETE = "STEP_COMPLETE"
    STEP_FAIL     = "STEP_FAIL"
    TOOL_CALL     = "TOOL_CALL"
    TOOL_RESULT   = "TOOL_RESULT"
    RETRY         = "RETRY"
    REROUTE       = "REROUTE"


@dataclass
class Event:
    job_id:    str
    type:      EventType
    step:      str | None  = None
    tool:      str | None  = None
    input:     dict        = field(default_factory=dict)
    output:    dict        = field(default_factory=dict)
    event_id:  str         = field(default_factory=lambda: str(uuid.uuid4()))
    timestamp: float       = field(default_factory=time.time)

    @staticmethod
    def make(job_id, type, step=None, tool=None, input=None, output=None):
        return Event(
            job_id=job_id,
            type=type,
            step=step,
            tool=tool,
            input=input or {},
            output=output or {},
        )

    def to_dict(self) -> dict:
        return {
            "event_id":  self.event_id,
            "job_id":    self.job_id,
            "type":      self.type.value,
            "step":      self.step,
            "tool":      self.tool,
            "input":     self.input,
            "output":    self.output,
            "timestamp": self.timestamp,
        }
