"""
In-memory priority job queue.

Designed to be a drop-in compatible interface with Redis Queue (RQ) or BullMQ —
swap the backend, keep the interface.

Priority: higher number = processed first (5 is default, 10 is urgent).
"""

import queue
import threading
import time
from dataclasses import dataclass, field


@dataclass
class QueueJob:
    job_id:     str
    priority:   int  = 5
    payload:    dict = field(default_factory=dict)
    created_at: float = field(default_factory=time.time)
    status:     str  = "queued"   # queued | processing | done | failed

    def __lt__(self, other: "QueueJob") -> bool:
        # For PriorityQueue tie-breaking
        return self.created_at < other.created_at


class JobQueue:

    def __init__(self):
        # PriorityQueue is a min-heap — negate priority so higher = first out
        self._q:       queue.PriorityQueue = queue.PriorityQueue()
        self._counter: int                 = 0
        self._lock:    threading.Lock      = threading.Lock()
        self._index:   dict[str, QueueJob] = {}   # job_id → job (for status lookups)

    # ── Producer ─────────────────────────────────────────────────────────────

    def enqueue(self, job: QueueJob) -> None:
        with self._lock:
            self._counter += 1
            self._q.put((-job.priority, self._counter, job))
            self._index[job.job_id] = job

    # ── Consumer ─────────────────────────────────────────────────────────────

    def dequeue(self, timeout: float | None = None) -> QueueJob | None:
        try:
            _, _, job = self._q.get(timeout=timeout)
            with self._lock:
                job.status = "processing"
            return job
        except queue.Empty:
            return None

    def task_done(self, job_id: str, success: bool = True) -> None:
        with self._lock:
            job = self._index.get(job_id)
            if job:
                job.status = "done" if success else "failed"
        self._q.task_done()

    # ── Queries ───────────────────────────────────────────────────────────────

    def size(self) -> int:
        return self._q.qsize()

    def get_status(self, job_id: str) -> str | None:
        with self._lock:
            job = self._index.get(job_id)
            return job.status if job else None

    def list_jobs(self) -> list[dict]:
        with self._lock:
            return [
                {"job_id": j.job_id, "priority": j.priority,
                 "status": j.status, "created_at": j.created_at}
                for j in self._index.values()
            ]

    def wait(self) -> None:
        """Block until all enqueued tasks are processed."""
        self._q.join()
