import { useState, useRef, useEffect, useCallback } from "react";
import { useTestStore } from "@/lib/test-store";
import { ScrollArea } from "@/components/ui/scroll-area";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play,
  Square,
  CheckCircle2,
  XCircle,
  Loader2,
  Clock,
  Zap,
  AlertTriangle,
  FlaskConical,
  BarChart3,
  ChevronRight,
  History,
  RotateCcw,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface TestResult {
  type: "test_result";
  test_id: string;
  name: string;
  status: "PASS" | "FAIL";
  duration_ms: number;
  message: string;
}

interface Summary {
  type: "summary";
  total: number;
  passed: number;
  failed: number;
  avg_latency_ms: number | null;
  critical_failures: string[];
}

interface LogLine {
  type: "log";
  level: string;
  message: string;
}

interface StartEvent {
  type: "start";
  url: string;
  total_core: number;
  stress: boolean;
}

type StreamEvent = TestResult | Summary | LogLine | StartEvent | { type: string; [k: string]: unknown };

interface StoredRun {
  id: string;
  stress: boolean;
  total: number;
  passed: number;
  failed: number;
  avgLatencyMs: number | null;
  criticalFailures: string[];
  createdAt: string;
}

interface StoredResult {
  id: string;
  runId: string;
  testId: string;
  name: string;
  status: string;
  durationMs: number;
  message: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function passBadge(status: "PASS" | "FAIL" | "running") {
  if (status === "PASS")
    return (
      <span
        className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-md"
        style={{ backgroundColor: "rgba(34,197,94,0.12)", color: "#22C55E", border: "1px solid rgba(34,197,94,0.25)" }}
        data-testid="badge-pass"
      >
        <CheckCircle2 className="w-3 h-3" /> PASS
      </span>
    );
  if (status === "FAIL")
    return (
      <span
        className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-md"
        style={{ backgroundColor: "rgba(239,68,68,0.12)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.25)" }}
        data-testid="badge-fail"
      >
        <XCircle className="w-3 h-3" /> FAIL
      </span>
    );
  return (
    <span
      className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-md"
      style={{ backgroundColor: "rgba(79,140,255,0.12)", color: "#6AA6FF", border: "1px solid rgba(79,140,255,0.25)" }}
    >
      <Loader2 className="w-3 h-3 animate-spin" /> RUNNING
    </span>
  );
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

// ---------------------------------------------------------------------------
// Latency card
// ---------------------------------------------------------------------------

function LatencyCard({ results }: { results: TestResult[] }) {
  const latencyTest = results.find((r) => r.test_id === "T10");
  const benchmarkTest = results.find((r) => r.test_id === "S03");

  if (!latencyTest && !benchmarkTest) return null;

  const UI_THRESHOLD = 1500;
  const NODE_THRESHOLD = 2000;

  const uiMsg = latencyTest?.message ?? "";
  const uiMatch = uiMsg.match(/Avg latency ([\d.]+)ms/i);
  const uiMs = uiMatch ? parseFloat(uiMatch[1]) : null;

  const nodeMsg = benchmarkTest?.message ?? "";
  const nodeMatch = nodeMsg.match(/node creation avg=([\d.]+)ms/);
  const nodeMs = nodeMatch ? parseFloat(nodeMatch[1]) : null;

  const uiOk = latencyTest
    ? latencyTest.status === "PASS"
    : uiMs !== null
    ? uiMs < UI_THRESHOLD
    : null;
  const nodeOk = benchmarkTest
    ? benchmarkTest.status === "PASS"
    : nodeMs !== null
    ? nodeMs < NODE_THRESHOLD
    : null;

  function Indicator({ ok, label, value, threshold }: { ok: boolean | null; label: string; value: number | null; threshold: number }) {
    const color = ok === null ? "rgba(255,255,255,0.30)" : ok ? "#22C55E" : "#EF4444";
    const bg = ok === null ? "rgba(255,255,255,0.04)" : ok ? "rgba(34,197,94,0.08)" : "rgba(239,68,68,0.08)";
    return (
      <div
        className="flex-1 rounded-xl p-3 flex flex-col gap-1.5"
        style={{ backgroundColor: bg, border: `1px solid ${color}30` }}
        data-testid={`latency-${label.toLowerCase().replace(/\s+/g, "-")}`}
      >
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
          <span className="text-[10px] font-mono uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.45)" }}>
            {label}
          </span>
        </div>
        <p className="text-lg font-bold font-mono" style={{ color }}>
          {value !== null ? `${value}ms` : "—"}
        </p>
        <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.35)" }}>
          Threshold: {threshold}ms
        </p>
      </div>
    );
  }

  return (
    <div
      className="rounded-2xl p-4"
      style={{ backgroundColor: "rgba(15,22,35,0.75)", border: "1px solid rgba(255,255,255,0.06)" }}
      data-testid="latency-card"
    >
      <div className="flex items-center gap-2 mb-3">
        <BarChart3 className="w-4 h-4" style={{ color: "#6AA6FF" }} />
        <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.55)" }}>
          Latency Benchmarks
        </span>
      </div>
      <div className="flex gap-3">
        <Indicator ok={uiOk} label="UI Update" value={uiMs} threshold={UI_THRESHOLD} />
        <Indicator ok={nodeOk} label="Node Creation" value={nodeMs} threshold={NODE_THRESHOLD} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Summary card
// ---------------------------------------------------------------------------

function SummaryCard({ summary }: { summary: Summary }) {
  const pct = Math.round((summary.passed / summary.total) * 100);
  const hasCritical = summary.critical_failures.length > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl p-4 space-y-3"
      style={{
        backgroundColor: hasCritical ? "rgba(239,68,68,0.06)" : "rgba(34,197,94,0.06)",
        border: `1px solid ${hasCritical ? "rgba(239,68,68,0.25)" : "rgba(34,197,94,0.25)"}`,
      }}
      data-testid="summary-card"
    >
      <div className="flex items-center gap-2">
        {hasCritical ? (
          <AlertTriangle className="w-4 h-4" style={{ color: "#EF4444" }} />
        ) : (
          <CheckCircle2 className="w-4 h-4" style={{ color: "#22C55E" }} />
        )}
        <span className="text-sm font-bold" style={{ color: hasCritical ? "#EF4444" : "#22C55E" }}>
          {hasCritical ? "Critical Failures Detected" : "All Systems Go"}
        </span>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex-1">
          <div
            className="w-full h-2 rounded-full overflow-hidden"
            style={{ backgroundColor: "rgba(255,255,255,0.08)" }}
          >
            <motion.div
              className="h-full rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.6, ease: "easeOut" }}
              style={{ background: hasCritical ? "#EF4444" : "#22C55E" }}
            />
          </div>
        </div>
        <span className="text-lg font-bold font-mono" style={{ color: hasCritical ? "#EF4444" : "#22C55E" }} data-testid="summary-score">
          {summary.passed}/{summary.total}
        </span>
      </div>

      <div className="flex flex-wrap gap-4 text-xs font-mono" style={{ color: "rgba(255,255,255,0.55)" }}>
        <span data-testid="summary-passed">
          <span style={{ color: "#22C55E" }}>{summary.passed}</span> passed
        </span>
        <span data-testid="summary-failed">
          <span style={{ color: "#EF4444" }}>{summary.failed}</span> failed
        </span>
        {summary.avg_latency_ms !== null && (
          <span data-testid="summary-latency">
            avg latency <span style={{ color: "#6AA6FF" }}>{summary.avg_latency_ms}ms</span>
          </span>
        )}
      </div>

      {hasCritical && (
        <div
          className="rounded-lg px-3 py-2 text-xs font-mono"
          style={{ backgroundColor: "rgba(239,68,68,0.10)", color: "#EF4444" }}
          data-testid="critical-failures"
        >
          Critical: {summary.critical_failures.join(", ")} — check bridge connectivity
        </div>
      )}
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Test row
// ---------------------------------------------------------------------------

function TestRow({ result, index }: { result: TestResult; index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -6 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.2, delay: index * 0.03 }}
      className="flex items-start gap-3 py-2.5 px-3 rounded-xl"
      style={{
        backgroundColor:
          result.status === "PASS"
            ? "rgba(34,197,94,0.04)"
            : "rgba(239,68,68,0.05)",
        border: `1px solid ${result.status === "PASS" ? "rgba(34,197,94,0.10)" : "rgba(239,68,68,0.12)"}`,
      }}
      data-testid={`test-row-${result.test_id}`}
    >
      <span
        className="text-[10px] font-mono shrink-0 mt-0.5 w-7 text-right"
        style={{ color: "rgba(255,255,255,0.30)" }}
      >
        {result.test_id}
      </span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          {passBadge(result.status)}
          <span className="text-xs font-medium" style={{ color: "rgba(255,255,255,0.85)" }} data-testid={`test-name-${result.test_id}`}>
            {result.name}
          </span>
          <span
            className="ml-auto shrink-0 text-[10px] font-mono flex items-center gap-1"
            style={{ color: "rgba(255,255,255,0.30)" }}
            data-testid={`test-duration-${result.test_id}`}
          >
            <Clock className="w-3 h-3" />
            {result.duration_ms}ms
          </span>
        </div>
        <p
          className="text-[11px] mt-1 leading-relaxed"
          style={{ color: result.status === "FAIL" ? "#EF444499" : "rgba(255,255,255,0.40)" }}
          data-testid={`test-message-${result.test_id}`}
        >
          {result.message}
        </p>
      </div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Stress divider
// ---------------------------------------------------------------------------

function StressDivider() {
  return (
    <div className="flex items-center gap-3 py-1">
      <div className="flex-1 h-px" style={{ backgroundColor: "rgba(255,255,255,0.06)" }} />
      <span
        className="text-[10px] font-mono uppercase tracking-widest flex items-center gap-1.5"
        style={{ color: "rgba(255,255,255,0.30)" }}
      >
        <Zap className="w-3 h-3" style={{ color: "#F97316" }} /> Stress Tests
      </span>
      <div className="flex-1 h-px" style={{ backgroundColor: "rgba(255,255,255,0.06)" }} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// History panel
// ---------------------------------------------------------------------------

function HistoryPanel({
  runs,
  selectedRunId,
  onSelect,
  onRefresh,
}: {
  runs: StoredRun[];
  selectedRunId: string | null;
  onSelect: (id: string) => void;
  onRefresh: () => void;
}) {
  return (
    <div
      className="w-[220px] shrink-0 flex flex-col border-r overflow-hidden"
      style={{ borderColor: "rgba(255,255,255,0.06)" }}
    >
      <div
        className="flex items-center justify-between px-3 py-2.5 border-b"
        style={{ borderColor: "rgba(255,255,255,0.06)" }}
      >
        <div className="flex items-center gap-1.5">
          <History className="w-3.5 h-3.5" style={{ color: "rgba(255,255,255,0.40)" }} />
          <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.40)" }}>
            History
          </span>
        </div>
        <button
          data-testid="button-refresh-history"
          onClick={onRefresh}
          className="rounded-lg p-1 transition-colors hover:bg-white/5"
          title="Refresh history"
        >
          <RotateCcw className="w-3 h-3" style={{ color: "rgba(255,255,255,0.30)" }} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto py-1" data-testid="history-list">
        {runs.length === 0 && (
          <p className="px-3 py-4 text-[10px] text-center" style={{ color: "rgba(255,255,255,0.25)" }}>
            No past runs yet
          </p>
        )}
        {runs.map((run) => {
          const pct = Math.round((run.passed / run.total) * 100);
          const hasFail = run.failed > 0;
          const isSelected = run.id === selectedRunId;
          return (
            <button
              key={run.id}
              data-testid={`history-run-${run.id}`}
              onClick={() => onSelect(run.id)}
              className="w-full text-left px-3 py-2.5 transition-colors rounded-lg mx-1"
              style={{
                width: "calc(100% - 8px)",
                backgroundColor: isSelected ? "rgba(124,58,237,0.15)" : "transparent",
                border: isSelected ? "1px solid rgba(124,58,237,0.30)" : "1px solid transparent",
              }}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-mono" style={{ color: "rgba(255,255,255,0.35)" }}>
                  {formatDate(run.createdAt)}
                </span>
                {run.stress && (
                  <Zap className="w-2.5 h-2.5 shrink-0" style={{ color: "#F97316" }} />
                )}
              </div>
              <div className="flex items-center gap-2">
                <div
                  className="flex-1 h-1 rounded-full overflow-hidden"
                  style={{ backgroundColor: "rgba(255,255,255,0.08)" }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: hasFail ? "#EF4444" : "#22C55E",
                    }}
                  />
                </div>
                <span
                  className="text-[10px] font-mono font-bold shrink-0"
                  style={{ color: hasFail ? "#EF4444" : "#22C55E" }}
                >
                  {run.passed}/{run.total}
                </span>
              </div>
              {run.avgLatencyMs != null && (
                <p className="text-[9px] font-mono mt-0.5" style={{ color: "rgba(255,255,255,0.25)" }}>
                  avg {run.avgLatencyMs}ms
                </p>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

export default function TestsPage() {
  const { startRun, recordResult, finishRun } = useTestStore();
  const [running, setRunning] = useState(false);
  const [stress, setStress] = useState(false);
  const [bridgeUrl, setBridgeUrl] = useState("");
  const [results, setResults] = useState<TestResult[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [stressStarted, setStressStarted] = useState(false);
  const [startEvent, setStartEvent] = useState<StartEvent | null>(null);
  const [currentTest, setCurrentTest] = useState<string | null>(null);
  const [stderrLines, setStderrLines] = useState<string[]>([]);

  // History state
  const [historyRuns, setHistoryRuns] = useState<StoredRun[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [replayResults, setReplayResults] = useState<StoredResult[] | null>(null);
  const [loadingReplay, setLoadingReplay] = useState(false);

  const esRef = useRef<{ abort: () => void } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [results, stderrLines, summary]);

  const fetchHistory = useCallback(async () => {
    try {
      const resp = await fetch("/api/tests/runs");
      if (resp.ok) {
        const data = await resp.json();
        setHistoryRuns(data);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchHistory();
    fetch("/api/settings")
      .then((r) => r.ok ? r.json() : null)
      .then((data) => { if (data?.bridgeUrl) setBridgeUrl(data.bridgeUrl); })
      .catch(() => {});
  }, [fetchHistory]);

  const selectRun = async (id: string) => {
    if (running) return;
    setSelectedRunId(id);
    setLoadingReplay(true);
    try {
      const resp = await fetch(`/api/tests/runs/${id}`);
      if (resp.ok) {
        const data: StoredResult[] = await resp.json();
        setReplayResults(data);
        // Clear live results so the replay is shown
        setResults([]);
        setSummary(null);
        setStartEvent(null);
        setStressStarted(false);
        setStderrLines([]);
      }
    } catch {
      // ignore
    } finally {
      setLoadingReplay(false);
    }
  };

  const runTests = () => {
    // Reset state, clear replay
    setResults([]);
    setSummary(null);
    setStressStarted(false);
    setStartEvent(null);
    setCurrentTest(null);
    setStderrLines([]);
    setReplayResults(null);
    setSelectedRunId(null);
    setRunning(true);
    startRun();

    const ctrl = new AbortController();
    esRef.current = null;

    fetch("/api/tests/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stress, bridgeUrl: bridgeUrl.trim() || undefined }),
      signal: ctrl.signal,
    })
      .then(async (resp) => {
        const reader = resp.body!.getReader();
        const decoder = new TextDecoder();
        let buf = "";

        const processLine = (line: string) => {
          const trimmed = line.replace(/^data:\s*/, "").trim();
          if (!trimmed) return;
          try {
            const obj: StreamEvent = JSON.parse(trimmed);
            if (obj.type === "start") {
              setStartEvent(obj as StartEvent);
            } else if (obj.type === "test_result") {
              const tr = obj as TestResult;
              setCurrentTest(tr.test_id);
              setResults((prev) => [...prev, tr]);
              recordResult(tr.status);
            } else if (obj.type === "summary") {
              setSummary(obj as Summary);
              setCurrentTest(null);
              setRunning(false);
              finishRun();
            } else if (obj.type === "stress_start") {
              setStressStarted(true);
            } else if (obj.type === "log" && (obj as LogLine).level === "stderr") {
              setStderrLines((prev) => [...prev, (obj as LogLine).message]);
            } else if (obj.type === "done" || obj.type === "error") {
              setRunning(false);
              setCurrentTest(null);
              finishRun();
            }
          } catch {
            // non-JSON line — ignore
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const lines = buf.split("\n");
          buf = lines.pop() ?? "";
          for (const line of lines) processLine(line);
        }

        setRunning(false);
        setCurrentTest(null);
        finishRun();
        // Refresh history after run completes
        setTimeout(fetchHistory, 500);
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          setStderrLines((prev) => [...prev, `Connection error: ${err.message}`]);
        }
        setRunning(false);
        setCurrentTest(null);
        finishRun();
      });

    esRef.current = { abort: () => ctrl.abort() };
  };

  const stopTests = () => {
    esRef.current?.abort();
    setRunning(false);
    setCurrentTest(null);
  };

  // Convert stored replay results into TestResult shape for display
  const replayAsTestResults: TestResult[] = (replayResults ?? []).map((r) => ({
    type: "test_result",
    test_id: r.testId,
    name: r.name,
    status: r.status as "PASS" | "FAIL",
    duration_ms: r.durationMs,
    message: r.message,
  }));

  const displayResults = replayResults !== null ? replayAsTestResults : results;

  // Build a replay summary from stored run
  const replaySummary: Summary | null = (() => {
    if (replayResults === null || selectedRunId === null) return null;
    const run = historyRuns.find((r) => r.id === selectedRunId);
    if (!run) return null;
    return {
      type: "summary",
      total: run.total,
      passed: run.passed,
      failed: run.failed,
      avg_latency_ms: run.avgLatencyMs,
      critical_failures: run.criticalFailures ?? [],
    };
  })();

  const displaySummary = replayResults !== null ? replaySummary : summary;

  const coreResults = displayResults.filter((r) => r.test_id.startsWith("T"));
  const stressResults = displayResults.filter((r) => r.test_id.startsWith("S"));
  const totalExpected = startEvent ? startEvent.total_core + (startEvent.stress ? 3 : 0) : null;
  const showStressDivider = replayResults !== null ? stressResults.length > 0 : stressStarted;

  return (
    <div
      className="flex flex-col h-full overflow-hidden"
      style={{ backgroundColor: "#0B0F17" }}
    >
      {/* Header */}
      <div
        className="shrink-0 flex items-center justify-between px-6 py-4 border-b"
        style={{ borderColor: "rgba(255,255,255,0.06)" }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, #7C3AED, #A78BFA)" }}
          >
            <FlaskConical className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold" style={{ color: "rgba(255,255,255,0.92)" }}>
              Test Suite
            </h1>
            <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.40)" }}>
              End-to-end Resolve Bridge validation
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Bridge URL override */}
          <input
            data-testid="input-bridge-url"
            type="text"
            value={bridgeUrl}
            onChange={(e) => setBridgeUrl(e.target.value)}
            disabled={running}
            placeholder="http://localhost:5050"
            className="text-xs font-mono rounded-xl px-3 py-2 outline-none transition-colors"
            style={{
              backgroundColor: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.10)",
              color: "rgba(255,255,255,0.75)",
              width: "220px",
              opacity: running ? 0.5 : 1,
            }}
          />

          {/* Stress toggle */}
          <label className="flex items-center gap-2 cursor-pointer" data-testid="toggle-stress">
            <div
              className="relative w-9 h-5 rounded-full transition-colors"
              style={{ backgroundColor: stress ? "rgba(249,115,22,0.3)" : "rgba(255,255,255,0.08)" }}
              onClick={() => !running && setStress((v) => !v)}
            >
              <span
                className="absolute top-0.5 left-0.5 w-4 h-4 rounded-full transition-transform"
                style={{
                  backgroundColor: stress ? "#F97316" : "rgba(255,255,255,0.30)",
                  transform: stress ? "translateX(16px)" : "translateX(0)",
                }}
              />
            </div>
            <span className="text-xs font-mono" style={{ color: stress ? "#F97316" : "rgba(255,255,255,0.45)" }}>
              Stress
            </span>
          </label>

          {running ? (
            <button
              data-testid="button-stop-tests"
              onClick={stopTests}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all"
              style={{
                backgroundColor: "rgba(239,68,68,0.12)",
                color: "#EF4444",
                border: "1px solid rgba(239,68,68,0.25)",
              }}
            >
              <Square className="w-4 h-4" /> Stop
            </button>
          ) : (
            <button
              data-testid="button-run-tests"
              onClick={runTests}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all"
              style={{
                background: "linear-gradient(135deg, #7C3AED, #A78BFA)",
                color: "#fff",
                boxShadow: "0 0 16px rgba(124,58,237,0.3)",
              }}
            >
              <Play className="w-4 h-4" /> Run Tests
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 flex gap-0 overflow-hidden">
        {/* History sidebar */}
        <HistoryPanel
          runs={historyRuns}
          selectedRunId={selectedRunId}
          onSelect={selectRun}
          onRefresh={fetchHistory}
        />

        {/* Main stream panel */}
        <div className="flex-1 min-w-0 flex flex-col min-h-0">
          {/* Replay banner */}
          {replayResults !== null && selectedRunId !== null && (
            <div
              className="shrink-0 flex items-center gap-2 px-4 py-2 border-b text-xs font-mono"
              style={{
                borderColor: "rgba(255,255,255,0.06)",
                backgroundColor: "rgba(124,58,237,0.07)",
                color: "#A78BFA",
              }}
              data-testid="banner-replay"
            >
              <History className="w-3 h-3" />
              Replaying past run — {formatDate(historyRuns.find((r) => r.id === selectedRunId)?.createdAt ?? "")}
              <button
                data-testid="button-clear-replay"
                onClick={() => { setReplayResults(null); setSelectedRunId(null); }}
                className="ml-auto text-[10px] px-2 py-0.5 rounded-md"
                style={{ backgroundColor: "rgba(124,58,237,0.15)", color: "#A78BFA" }}
              >
                Clear
              </button>
            </div>
          )}

          {loadingReplay && (
            <div className="shrink-0 flex items-center justify-center py-6">
              <Loader2 className="w-5 h-5 animate-spin" style={{ color: "#A78BFA" }} />
            </div>
          )}

          {/* Progress bar */}
          {running && totalExpected && (
            <div
              className="shrink-0 px-6 py-2 flex items-center gap-3"
              style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}
            >
              <div
                className="flex-1 h-1 rounded-full overflow-hidden"
                style={{ backgroundColor: "rgba(255,255,255,0.06)" }}
              >
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: "linear-gradient(90deg, #7C3AED, #A78BFA)" }}
                  animate={{ width: `${Math.min((results.length / totalExpected) * 100, 100)}%` }}
                  transition={{ duration: 0.4 }}
                />
              </div>
              <span className="text-[10px] font-mono shrink-0" style={{ color: "rgba(255,255,255,0.40)" }}>
                {results.length}/{totalExpected}
              </span>
              {currentTest && (
                <span className="text-[10px] font-mono shrink-0 flex items-center gap-1" style={{ color: "#A78BFA" }}>
                  <Loader2 className="w-3 h-3 animate-spin" /> {currentTest}
                </span>
              )}
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4 space-y-2" ref={scrollRef}>
            {/* Empty state */}
            {displayResults.length === 0 && !running && !displaySummary && !loadingReplay && (
              <div className="flex flex-col items-center justify-center h-full gap-4 py-16">
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center"
                  style={{ backgroundColor: "rgba(124,58,237,0.10)", border: "1px solid rgba(124,58,237,0.20)" }}
                >
                  <FlaskConical className="w-7 h-7" style={{ color: "#A78BFA" }} />
                </div>
                <div className="text-center space-y-1">
                  <p className="text-sm font-semibold" style={{ color: "rgba(255,255,255,0.55)" }}>
                    12 tests ready to run
                  </p>
                  <p className="text-xs" style={{ color: "rgba(255,255,255,0.25)" }}>
                    Hit Run Tests to validate the entire Resolve Bridge stack
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-2 w-full max-w-xs">
                  {[
                    "Health Check", "Session Detection", "Command Execution", "Intent Protection",
                    "Fusion Node", "YOLO Mask", "Color Grade", "Job Queue",
                    "Pipeline Tracking", "Live Latency", "Disconnected Mode", "Ngrok Drop",
                  ].map((t) => (
                    <div
                      key={t}
                      className="flex items-center gap-1.5 text-[10px] font-mono"
                      style={{ color: "rgba(255,255,255,0.25)" }}
                    >
                      <ChevronRight className="w-3 h-3 shrink-0" /> {t}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Start banner */}
            {startEvent && results.length === 0 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center gap-2 py-2 px-3 rounded-xl text-xs font-mono"
                style={{ backgroundColor: "rgba(124,58,237,0.08)", color: "#A78BFA", border: "1px solid rgba(124,58,237,0.15)" }}
                data-testid="banner-start"
              >
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Testing against <span className="font-bold">{startEvent.url}</span>
                {startEvent.stress && <span className="ml-1 text-orange-400">+ stress</span>}
              </motion.div>
            )}

            {/* Core test rows */}
            <AnimatePresence>
              {coreResults.map((r, i) => (
                <TestRow key={r.test_id} result={r} index={i} />
              ))}
            </AnimatePresence>

            {/* Stress divider + stress rows */}
            {showStressDivider && <StressDivider />}
            <AnimatePresence>
              {stressResults.map((r, i) => (
                <TestRow key={r.test_id} result={r} index={i} />
              ))}
            </AnimatePresence>

            {/* Running indicator */}
            {running && currentTest && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-mono"
                style={{ backgroundColor: "rgba(79,140,255,0.06)", color: "#6AA6FF" }}
              >
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Running {currentTest}…
              </motion.div>
            )}

            {/* Stderr lines */}
            {stderrLines.length > 0 && (
              <div
                className="rounded-xl p-3 space-y-1"
                style={{ backgroundColor: "rgba(234,179,8,0.06)", border: "1px solid rgba(234,179,8,0.12)" }}
              >
                {stderrLines.map((l, i) => (
                  <p key={i} className="text-[10px] font-mono" style={{ color: "#EAB30899" }}>
                    {l}
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right panel: summary + latency */}
        {(displaySummary || displayResults.some((r) => r.test_id === "T10" || r.test_id === "S03")) && (
          <div
            className="w-[300px] shrink-0 flex flex-col gap-4 p-4 border-l overflow-y-auto"
            style={{ borderColor: "rgba(255,255,255,0.06)" }}
          >
            {displaySummary && <SummaryCard summary={displaySummary} />}
            <LatencyCard results={displayResults} />
          </div>
        )}
      </div>
    </div>
  );
}
