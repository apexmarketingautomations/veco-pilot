"""
DAG orchestration engine — replaces linear step sequences with a dependency graph.

A node runs when ALL its dependencies are complete.
Independent nodes (same level) run in parallel.

Usage:
    g = SceneGraph()
    g.node("gen_image_A", tool="generate_image", input={"prompt": "..."})
    g.node("gen_image_B", tool="generate_image", input={"prompt": "..."})
    g.node("animate_A",   tool="generate_video", input={})
    g.node("animate_B",   tool="generate_video", input={})
    g.node("compose",     tool="import_media_to_timeline", input={})

    g.edge("gen_image_A", "animate_A")
    g.edge("gen_image_B", "animate_B")
    g.edge("animate_A",   "compose")
    g.edge("animate_B",   "compose")

    for level in g.execution_levels():
        run_level_in_parallel(level)
"""

from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass, field
from typing import Callable

from events import Event, EventType
from job import PipelineJob
from tools import run_tool


@dataclass
class DAGNode:
    name:     str
    tool:     str
    input:    dict  = field(default_factory=dict)
    # Optional callable(job) -> dict to build input from job state at runtime
    input_fn: Callable | None = None


class SceneGraph:

    def __init__(self):
        self._nodes:    dict[str, DAGNode]  = {}
        self._children: dict[str, list[str]] = defaultdict(list)
        self._in_degree: dict[str, int]      = {}

    # ── Builder API ───────────────────────────────────────────────────────────

    def node(self, name: str, tool: str, input: dict = None,
             input_fn: Callable = None) -> "SceneGraph":
        self._nodes[name]    = DAGNode(name=name, tool=tool,
                                       input=input or {}, input_fn=input_fn)
        self._in_degree[name] = self._in_degree.get(name, 0)
        return self

    def edge(self, from_node: str, to_node: str) -> "SceneGraph":
        self._children[from_node].append(to_node)
        self._in_degree[to_node] = self._in_degree.get(to_node, 0) + 1
        self._in_degree.setdefault(from_node, 0)
        return self

    # ── Topology ─────────────────────────────────────────────────────────────

    def execution_levels(self) -> list[list[str]]:
        """
        BFS topological sort → list of levels.
        Each level is a list of node names that have no unsatisfied dependencies
        and can execute in parallel.
        """
        in_deg  = dict(self._in_degree)
        current = [n for n, d in in_deg.items() if d == 0]
        levels  = []

        while current:
            levels.append(current)
            nxt = set()
            for name in current:
                for child in self._children[name]:
                    in_deg[child] -= 1
                    if in_deg[child] == 0:
                        nxt.add(child)
            current = list(nxt)

        all_scheduled = {n for level in levels for n in level}
        unscheduled   = set(self._nodes) - all_scheduled
        if unscheduled:
            raise ValueError(f"SceneGraph has a cycle involving: {unscheduled}")

        return levels

    def validate(self) -> list[str]:
        """Return list of error strings (empty = graph is valid)."""
        errors = []
        for (src, dsts) in self._children.items():
            if src not in self._nodes:
                errors.append(f"Edge source '{src}' is not a registered node.")
            for dst in dsts:
                if dst not in self._nodes:
                    errors.append(f"Edge target '{dst}' is not a registered node.")
        try:
            self.execution_levels()
        except ValueError as e:
            errors.append(str(e))
        return errors

    # ── Execution ─────────────────────────────────────────────────────────────

    def execute(
        self,
        job: PipelineJob,
        max_workers: int = 5,
        on_event: Callable[[Event], None] | None = None,
    ) -> dict[str, dict]:
        """
        Execute the full graph against job.
        Levels run sequentially; nodes within a level run in parallel.
        Returns {node_name: tool_result} for all nodes.
        """
        errors = self.validate()
        if errors:
            raise ValueError("Invalid SceneGraph: " + "; ".join(errors))

        results: dict[str, dict] = {}

        def _emit(event: Event) -> None:
            job.apply_event(event)
            if on_event:
                on_event(event)

        for level in self.execution_levels():
            level_results = _run_level_parallel(
                level, self._nodes, job, _emit, max_workers
            )
            results.update(level_results)

            # If any node in this level failed and exhausted retries, stop
            if job.state["status"] == "FAILED":
                break

        return results

    def to_dict(self) -> dict:
        return {
            "nodes": [
                {"name": n.name, "tool": n.tool, "input": n.input}
                for n in self._nodes.values()
            ],
            "edges": [
                [src, dst]
                for src, dsts in self._children.items()
                for dst in dsts
            ],
        }


# ── Parallel level runner ─────────────────────────────────────────────────────

def _run_level_parallel(
    level:      list[str],
    nodes:      dict[str, DAGNode],
    job:        PipelineJob,
    emit:       Callable[[Event], None],
    max_workers: int,
) -> dict[str, dict]:

    def _execute_node(name: str) -> tuple[str, dict]:
        node    = nodes[name]
        payload = node.input_fn(job) if node.input_fn else node.input

        emit(Event.make(job.job_id, EventType.TOOL_CALL,
                        step=name, tool=node.tool, input=payload))
        result = run_tool(node.tool, payload)
        emit(Event.make(job.job_id, EventType.TOOL_RESULT,
                        step=name, tool=node.tool, output=result))
        return name, result

    results = {}
    with ThreadPoolExecutor(max_workers=min(max_workers, len(level))) as pool:
        futures = {pool.submit(_execute_node, name): name for name in level}
        for future in as_completed(futures):
            name, result = future.result()
            results[name] = result

    return results


# ── Parallel scene runner (convenience wrapper) ───────────────────────────────

def run_scenes_parallel(
    scenes:      list[dict],
    mode:        str = "AUTOPILOT",
    max_workers: int = 5,
    store=None,
) -> dict[str, PipelineJob]:
    """
    Run independent scenes in parallel.

    scenes: [{"name": "scene_1", "plan": [StepPlan, ...]}, ...]
    Returns {scene_name: completed PipelineJob}
    """
    from agent import process as pipeline_process

    def _run_scene(scene: dict) -> tuple[str, PipelineJob]:
        from job import PipelineJob as _Job
        on_ev = store.append if store else None
        j = _Job(mode=mode, on_event=on_ev)
        pipeline_process(j, scene["plan"])
        return scene["name"], j

    results = {}
    with ThreadPoolExecutor(max_workers=max_workers) as pool:
        futures = {pool.submit(_run_scene, s): s["name"] for s in scenes}
        for future in as_completed(futures):
            name, job = future.result()
            results[name] = job

    return results
