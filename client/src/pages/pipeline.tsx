import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import type { PipelineJob, PipelineEvent } from "@shared/schema";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play,
  Square,
  Trash2,
  RefreshCw,
  FolderOpen,
  Clapperboard,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Loader2,
  Clock,
  Zap,
  Film,
  GitBranch,
  ChevronDown,
} from "lucide-react";

interface JobWithEvents extends PipelineJob {
  events?: PipelineEvent[];
}

interface WatcherStatus {
  status: "running" | "stopped" | "offline";
  watch_dir?: string;
  output_dir?: string;
  jobs_processed?: number;
}

function timeAgo(dateStr: string | null | Date) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  const diff = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, { bg: string; color: string; border: string }> = {
    pending:   { bg: "rgba(234,179,8,0.12)",   color: "#EAB308",  border: "rgba(234,179,8,0.25)" },
    running:   { bg: "rgba(79,140,255,0.12)",  color: "#6AA6FF",  border: "rgba(79,140,255,0.25)" },
    complete:  { bg: "rgba(34,197,94,0.12)",   color: "#22C55E",  border: "rgba(34,197,94,0.25)" },
    failed:    { bg: "rgba(239,68,68,0.12)",   color: "#EF4444",  border: "rgba(239,68,68,0.25)" },
    cancelled: { bg: "rgba(113,113,122,0.12)", color: "#71717A",  border: "rgba(113,113,122,0.25)" },
  };
  const s = styles[status] ?? styles.cancelled;
  return (
    <span
      className="text-[10px] font-mono px-2 py-0.5 rounded-md"
      style={{ backgroundColor: s.bg, color: s.color, border: `1px solid ${s.border}` }}
    >
      {status}
    </span>
  );
}

function NodeFlowCard({ job, selected, onSelect }: {
  job: PipelineJob;
  selected: boolean;
  onSelect: () => void;
}) {
  const nodes = [
    { label: "Trigger", done: true },
    { label: "Processing", done: job.status !== "pending" },
    { label: "Resolve Exec", done: job.status === "complete" },
    { label: "Output", done: job.status === "complete" && !!job.videoUrl },
  ];

  return (
    <motion.button
      data-testid={`job-row-${job.id}`}
      onClick={onSelect}
      whileHover={{ y: -1 }}
      transition={{ duration: 0.15 }}
      className="w-full text-left p-4 rounded-xl transition-all"
      style={{
        backgroundColor: selected ? "rgba(79,140,255,0.08)" : "rgba(15,22,35,0.75)",
        border: selected
          ? "1px solid rgba(79,140,255,0.3)"
          : "1px solid rgba(255,255,255,0.06)",
        boxShadow: "0 1px 3px rgba(0,0,0,0.4)",
      }}
    >
      {selected && (
        <div
          className="absolute left-0 top-0 bottom-0 w-0.5 rounded-l-xl"
          style={{ background: "linear-gradient(180deg, #4F8CFF, #6AA6FF)" }}
        />
      )}
      <div className="flex items-start justify-between mb-3">
        <div className="min-w-0">
          <p
            className="text-sm font-semibold truncate"
            style={{ color: "rgba(255,255,255,0.90)" }}
          >
            {job.title}
          </p>
          <p
            className="text-[11px] font-mono mt-0.5"
            style={{ color: "rgba(255,255,255,0.40)" }}
          >
            {job.composition}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 ml-3">
          <StatusBadge status={job.status} />
          {job.status === "running" && (
            <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: "#6AA6FF" }} />
          )}
        </div>
      </div>

      <div className="flex items-center gap-1">
        {nodes.map((node, i) => (
          <div key={node.label} className="flex items-center gap-1 flex-1">
            <div className="flex-1">
              <div
                className="text-[9px] font-mono mb-1 text-center"
                style={{ color: "rgba(255,255,255,0.35)" }}
              >
                {node.label}
              </div>
              <div
                className="h-1.5 rounded-full transition-all duration-500"
                style={{
                  backgroundColor: node.done
                    ? job.status === "failed" && i >= 2
                      ? "#EF4444"
                      : "#4F8CFF"
                    : "rgba(255,255,255,0.08)",
                }}
              />
            </div>
            {i < nodes.length - 1 && (
              <ChevronRight
                className="w-2.5 h-2.5 shrink-0 -mt-3"
                style={{ color: "rgba(255,255,255,0.20)" }}
              />
            )}
          </div>
        ))}
      </div>

      {job.status === "running" && (
        <div className="mt-2">
          <div
            className="w-full h-1 rounded-full overflow-hidden"
            style={{ backgroundColor: "rgba(255,255,255,0.06)" }}
          >
            <motion.div
              className="h-full rounded-full"
              style={{ background: "linear-gradient(90deg, #4F8CFF, #6AA6FF)" }}
              animate={{ width: `${job.progress ?? 5}%` }}
              transition={{ duration: 0.5 }}
            />
          </div>
        </div>
      )}

      <div
        className="flex items-center gap-2 mt-2"
        style={{ color: "rgba(255,255,255,0.35)" }}
      >
        <Clock className="w-3 h-3" />
        <span className="text-[10px] font-mono">{timeAgo(job.createdAt)}</span>
        {job.status === "failed" && job.error && (
          <span
            className="text-[10px] truncate ml-1"
            style={{ color: "#EF4444" }}
          >
            {job.error}
          </span>
        )}
        {job.status === "complete" && job.videoUrl && (
          <a
            href={job.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-[10px] ml-1 hover:underline"
            style={{ color: "#6AA6FF" }}
          >
            View Video →
          </a>
        )}
      </div>
    </motion.button>
  );
}

function eventIcon(type: string) {
  switch (type) {
    case "STEP_START":    return <ChevronRight className="w-3 h-3" style={{ color: "#6AA6FF" }} />;
    case "STEP_COMPLETE": return <CheckCircle2 className="w-3 h-3" style={{ color: "#22C55E" }} />;
    case "STEP_FAIL":     return <XCircle className="w-3 h-3" style={{ color: "#EF4444" }} />;
    case "TOOL_CALL":     return <Zap className="w-3 h-3" style={{ color: "#F97316" }} />;
    case "TOOL_RESULT":   return <CheckCircle2 className="w-3 h-3" style={{ color: "#FB923C" }} />;
    case "RETRY":         return <RefreshCw className="w-3 h-3" style={{ color: "#EAB308" }} />;
    default:              return <ChevronRight className="w-3 h-3" style={{ color: "rgba(255,255,255,0.35)" }} />;
  }
}

function EventLog({ jobId }: { jobId: string }) {
  const { data: job } = useQuery<JobWithEvents>({
    queryKey: ["/api/pipeline/jobs", jobId],
    queryFn: () => fetch(`/api/pipeline/jobs/${jobId}`).then((r) => r.json()),
    refetchInterval: (q) => {
      const s = q.state.data?.status;
      return s === "running" || s === "pending" ? 2000 : false;
    },
  });

  const events = job?.events ?? [];

  return (
    <div className="flex flex-col h-full">
      <div
        className="shrink-0 flex items-center gap-2 px-4 py-3 border-b"
        style={{ borderColor: "rgba(255,255,255,0.06)" }}
      >
        <GitBranch className="w-3.5 h-3.5" style={{ color: "rgba(255,255,255,0.40)" }} />
        <span
          className="text-xs font-semibold uppercase tracking-wider"
          style={{ color: "rgba(255,255,255,0.55)" }}
        >
          Event Log
        </span>
        <span
          className="ml-auto text-[10px] font-mono"
          style={{ color: "rgba(255,255,255,0.30)" }}
        >
          {events.length} events
        </span>
      </div>
      <ScrollArea className="flex-1 p-3">
        {events.length === 0 ? (
          <p
            className="text-xs text-center py-8"
            style={{ color: "rgba(255,255,255,0.30)" }}
          >
            No events yet.
          </p>
        ) : (
          <div className="space-y-1">
            {events.map((ev) => (
              <div
                key={ev.id}
                data-testid={`event-${ev.id}`}
                className="flex items-start gap-2 py-1.5 px-2 rounded-lg"
                style={{ backgroundColor: "rgba(255,255,255,0.02)" }}
              >
                <span className="mt-0.5 shrink-0">{eventIcon(ev.type)}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="text-[10px] font-mono uppercase"
                      style={{ color: "rgba(255,255,255,0.40)" }}
                    >
                      {ev.type}
                    </span>
                    {ev.step && (
                      <span
                        className="text-[10px] font-mono"
                        style={{ color: "rgba(255,255,255,0.65)" }}
                      >
                        {ev.step}
                      </span>
                    )}
                    {ev.tool && (
                      <span
                        className="text-[10px] font-mono"
                        style={{ color: "#F97316" }}
                      >
                        {ev.tool}
                      </span>
                    )}
                    <span
                      className="text-[10px] font-mono ml-auto shrink-0"
                      style={{ color: "rgba(255,255,255,0.25)" }}
                    >
                      {timeAgo(ev.createdAt)}
                    </span>
                  </div>
                  {(() => {
                    try {
                      const out = JSON.parse(ev.output || "{}");
                      const msg = out.message || out.error || out.video_url;
                      return msg ? (
                        <p
                          className="text-[10px] font-mono truncate mt-0.5"
                          style={{ color: "rgba(255,255,255,0.40)" }}
                        >
                          {msg}
                        </p>
                      ) : null;
                    } catch { return null; }
                  })()}
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}

function TriggerPanel() {
  const [open, setOpen] = useState(true);
  const [title, setTitle] = useState("");
  const [composition, setComposition] = useState("HelloWorld");
  const { toast } = useToast();
  const qc = useQueryClient();

  const trigger = useMutation({
    mutationFn: () =>
      apiRequest("POST", "/api/pipeline/trigger", { title, composition }),
    onSuccess: () => {
      toast({ title: "Pipeline triggered", description: `Render started: ${title}` });
      setTitle("");
      qc.invalidateQueries({ queryKey: ["/api/pipeline/jobs"] });
    },
    onError: (err: any) => {
      toast({ title: "Failed to trigger", description: err.message, variant: "destructive" });
    },
  });

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{
        backgroundColor: "rgba(15,22,35,0.75)",
        border: "1px solid rgba(255,255,255,0.06)",
        backdropFilter: "blur(12px)",
      }}
    >
      <button
        className="w-full flex items-center gap-3 px-4 py-3"
        onClick={() => setOpen((v) => !v)}
        data-testid="btn-toggle-trigger"
      >
        <Film className="w-4 h-4" style={{ color: "#F97316" }} />
        <span
          className="text-sm font-semibold flex-1 text-left"
          style={{ color: "rgba(255,255,255,0.85)" }}
        >
          Remotion → Resolve Render
        </span>
        {open ? (
          <ChevronDown className="w-4 h-4" style={{ color: "rgba(255,255,255,0.35)" }} />
        ) : (
          <ChevronRight className="w-4 h-4" style={{ color: "rgba(255,255,255,0.35)" }} />
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div
              className="px-4 pb-4 space-y-3 border-t"
              style={{ borderColor: "rgba(255,255,255,0.06)" }}
            >
              <div className="pt-3 space-y-2">
                <label
                  className="text-xs"
                  style={{ color: "rgba(255,255,255,0.45)" }}
                >
                  Video Title
                </label>
                <Input
                  data-testid="input-pipeline-title"
                  placeholder="e.g. CrashConnect Promo Reel"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && title.trim() && trigger.mutate()}
                  className="font-mono text-sm bg-transparent"
                  style={{
                    backgroundColor: "rgba(11,15,23,0.8)",
                    border: "1px solid rgba(255,255,255,0.08)",
                    color: "rgba(255,255,255,0.85)",
                  }}
                />
              </div>
              <div className="space-y-2">
                <label
                  className="text-xs"
                  style={{ color: "rgba(255,255,255,0.45)" }}
                >
                  Composition ID
                </label>
                <Input
                  data-testid="input-pipeline-composition"
                  placeholder="HelloWorld"
                  value={composition}
                  onChange={(e) => setComposition(e.target.value)}
                  className="font-mono text-sm"
                  style={{
                    backgroundColor: "rgba(11,15,23,0.8)",
                    border: "1px solid rgba(255,255,255,0.08)",
                    color: "rgba(255,255,255,0.85)",
                  }}
                />
              </div>
              <button
                data-testid="button-trigger-pipeline"
                className="w-full py-2.5 rounded-xl text-sm font-semibold transition-all disabled:opacity-40"
                disabled={!title.trim() || trigger.isPending}
                onClick={() => trigger.mutate()}
                style={{
                  background: "linear-gradient(135deg, #4F8CFF, #6AA6FF)",
                  color: "#fff",
                  boxShadow: "0 0 16px rgba(79,140,255,0.3)",
                }}
              >
                {trigger.isPending ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" /> Triggering…
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    <Play className="w-4 h-4" /> Trigger Render
                  </span>
                )}
              </button>
              <p
                className="text-[10px] leading-relaxed"
                style={{ color: "rgba(255,255,255,0.30)" }}
              >
                Sends to Remotion → waits for render → AI Pipeline picks up the .mp4 → Claude Vision analyzes → color grade applied → imported to Resolve.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function WatcherPanel() {
  const [open, setOpen] = useState(false);
  const [watchDir, setWatchDir] = useState("~/Desktop/AI_Incoming");
  const [outputDir, setOutputDir] = useState("~/Desktop/AI_Done");
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: watcher, refetch } = useQuery<WatcherStatus>({
    queryKey: ["/api/pipeline/watcher"],
    queryFn: () => fetch("/api/pipeline/watcher").then((r) => r.json()),
    refetchInterval: 5000,
  });

  const start = useMutation({
    mutationFn: () =>
      apiRequest("POST", "/api/pipeline/watcher/start", { watch_dir: watchDir, output_dir: outputDir }),
    onSuccess: () => {
      toast({ title: "Watcher started" });
      refetch();
    },
    onError: (err: any) => toast({ title: "Failed", description: err.message, variant: "destructive" }),
  });

  const stop = useMutation({
    mutationFn: () => apiRequest("POST", "/api/pipeline/watcher/stop", {}),
    onSuccess: () => {
      toast({ title: "Watcher stopped" });
      refetch();
    },
    onError: (err: any) => toast({ title: "Failed", description: err.message, variant: "destructive" }),
  });

  const isRunning = watcher?.status === "running";

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{
        backgroundColor: "rgba(15,22,35,0.75)",
        border: "1px solid rgba(255,255,255,0.06)",
        backdropFilter: "blur(12px)",
      }}
    >
      <button
        className="w-full flex items-center gap-3 px-4 py-3"
        onClick={() => setOpen((v) => !v)}
        data-testid="btn-toggle-watcher"
      >
        <FolderOpen className="w-4 h-4" style={{ color: "#6AA6FF" }} />
        <span
          className="text-sm font-semibold flex-1 text-left"
          style={{ color: "rgba(255,255,255,0.85)" }}
        >
          File Watcher
        </span>
        <span
          className="w-2 h-2 rounded-full mr-2"
          style={{ backgroundColor: isRunning ? "#22C55E" : "#3F3F46" }}
        />
        {open ? (
          <ChevronDown className="w-4 h-4" style={{ color: "rgba(255,255,255,0.35)" }} />
        ) : (
          <ChevronRight className="w-4 h-4" style={{ color: "rgba(255,255,255,0.35)" }} />
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div
              className="px-4 pb-4 space-y-3 border-t"
              style={{ borderColor: "rgba(255,255,255,0.06)" }}
            >
              {isRunning ? (
                <div
                  className="mt-3 rounded-lg p-3 text-xs space-y-1"
                  style={{
                    backgroundColor: "rgba(34,197,94,0.06)",
                    border: "1px solid rgba(34,197,94,0.15)",
                  }}
                >
                  <p className="font-medium" style={{ color: "#22C55E" }}>
                    Watcher is running
                  </p>
                  <p style={{ color: "rgba(255,255,255,0.55)" }}>
                    Watch: <span className="font-mono">{watcher?.watch_dir}</span>
                  </p>
                  <p style={{ color: "rgba(255,255,255,0.55)" }}>
                    Output: <span className="font-mono">{watcher?.output_dir}</span>
                  </p>
                </div>
              ) : (
                <div className="pt-3 space-y-2">
                  <div className="space-y-1">
                    <label
                      className="text-xs"
                      style={{ color: "rgba(255,255,255,0.45)" }}
                    >
                      Watch Folder
                    </label>
                    <Input
                      data-testid="input-watch-dir"
                      value={watchDir}
                      onChange={(e) => setWatchDir(e.target.value)}
                      className="font-mono text-xs"
                      style={{
                        backgroundColor: "rgba(11,15,23,0.8)",
                        border: "1px solid rgba(255,255,255,0.08)",
                        color: "rgba(255,255,255,0.85)",
                      }}
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      className="text-xs"
                      style={{ color: "rgba(255,255,255,0.45)" }}
                    >
                      Output Folder
                    </label>
                    <Input
                      data-testid="input-output-dir"
                      value={outputDir}
                      onChange={(e) => setOutputDir(e.target.value)}
                      className="font-mono text-xs"
                      style={{
                        backgroundColor: "rgba(11,15,23,0.8)",
                        border: "1px solid rgba(255,255,255,0.08)",
                        color: "rgba(255,255,255,0.85)",
                      }}
                    />
                  </div>
                </div>
              )}
              <div className="flex gap-2">
                <button
                  data-testid="button-watcher-start"
                  className="flex-1 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all disabled:opacity-40"
                  disabled={isRunning || start.isPending}
                  onClick={() => start.mutate()}
                  style={{
                    backgroundColor: "rgba(34,197,94,0.15)",
                    color: "#22C55E",
                    border: "1px solid rgba(34,197,94,0.25)",
                  }}
                >
                  <Play className="w-3 h-3" /> Start
                </button>
                <button
                  data-testid="button-watcher-stop"
                  className="flex-1 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all disabled:opacity-40"
                  disabled={!isRunning || stop.isPending}
                  onClick={() => stop.mutate()}
                  style={{
                    backgroundColor: "rgba(255,255,255,0.05)",
                    color: "rgba(255,255,255,0.60)",
                    border: "1px solid rgba(255,255,255,0.10)",
                  }}
                >
                  <Square className="w-3 h-3" /> Stop
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function JobQueue({
  selectedId,
  onSelect,
}: {
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data: jobs = [], isLoading, refetch } = useQuery<PipelineJob[]>({
    queryKey: ["/api/pipeline/jobs"],
    queryFn: () => fetch("/api/pipeline/jobs").then((r) => r.json()),
    refetchInterval: 5000,
  });

  const clear = useMutation({
    mutationFn: () => apiRequest("DELETE", "/api/pipeline/jobs", undefined),
    onSuccess: () => {
      toast({ title: "Job queue cleared" });
      qc.invalidateQueries({ queryKey: ["/api/pipeline/jobs"] });
    },
  });

  return (
    <div className="flex flex-col h-full">
      <div
        className="shrink-0 flex items-center justify-between px-4 py-3 border-b"
        style={{ borderColor: "rgba(255,255,255,0.06)" }}
      >
        <div className="flex items-center gap-2">
          <Clapperboard className="w-4 h-4" style={{ color: "#F97316" }} />
          <span
            className="text-xs font-semibold uppercase tracking-wider"
            style={{ color: "rgba(255,255,255,0.55)" }}
          >
            Job Queue
          </span>
          <span
            className="text-[10px] font-mono px-1.5 py-0.5 rounded"
            style={{
              backgroundColor: "rgba(255,255,255,0.05)",
              color: "rgba(255,255,255,0.40)",
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            {jobs.length}
          </span>
        </div>
        <div className="flex gap-1">
          <button
            data-testid="button-refresh-jobs"
            onClick={() => refetch()}
            className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors hover:bg-white/5"
            style={{ color: "rgba(255,255,255,0.35)" }}
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button
            data-testid="button-clear-jobs"
            onClick={() => clear.mutate()}
            disabled={jobs.length === 0}
            className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors hover:bg-red-500/10 disabled:opacity-30"
            style={{ color: "rgba(255,255,255,0.35)" }}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <ScrollArea className="flex-1 p-3">
        {isLoading && (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-5 h-5 animate-spin" style={{ color: "rgba(255,255,255,0.35)" }} />
          </div>
        )}
        {!isLoading && jobs.length === 0 && (
          <div className="text-center py-12">
            <Clapperboard
              className="w-8 h-8 mx-auto mb-3 opacity-20"
              style={{ color: "rgba(255,255,255,0.50)" }}
            />
            <p className="text-sm" style={{ color: "rgba(255,255,255,0.30)" }}>
              No pipeline jobs yet.
            </p>
            <p className="text-xs mt-1" style={{ color: "rgba(255,255,255,0.20)" }}>
              Trigger a render to get started.
            </p>
          </div>
        )}
        <div className="space-y-2 relative">
          {jobs.map((job) => (
            <NodeFlowCard
              key={job.id}
              job={job}
              selected={selectedId === job.id}
              onSelect={() => onSelect(job.id)}
            />
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}

export default function PipelinePage() {
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const qc = useQueryClient();

  return (
    <div
      className="flex flex-col h-full overflow-hidden"
      style={{ backgroundColor: "#0B0F17" }}
    >
      <div
        className="shrink-0 px-6 py-3 flex items-center gap-3 border-b"
        style={{ borderColor: "rgba(255,255,255,0.06)" }}
      >
        <div
          className="w-7 h-7 rounded-xl flex items-center justify-center"
          style={{
            background: "linear-gradient(135deg, #4F8CFF, #9333EA)",
          }}
        >
          <GitBranch className="w-4 h-4 text-white" />
        </div>
        <div>
          <h1
            className="font-bold text-base"
            style={{ color: "rgba(255,255,255,0.90)" }}
          >
            Pipeline Studio
          </h1>
          <p className="text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>
            Remotion renders · DAG monitoring · File watcher automation
          </p>
        </div>
      </div>

      <div className="flex-1 min-h-0 p-4 grid grid-cols-[280px_1fr] gap-4">
        <div className="space-y-3 overflow-y-auto">
          <TriggerPanel />
          <WatcherPanel />
        </div>

        <div
          className="flex flex-col rounded-2xl overflow-hidden"
          style={{
            backgroundColor: "rgba(15,22,35,0.75)",
            border: "1px solid rgba(255,255,255,0.06)",
            backdropFilter: "blur(12px)",
          }}
        >
          <div className="flex-1 min-h-0 flex flex-col">
            <JobQueue
              selectedId={selectedJobId}
              onSelect={setSelectedJobId}
            />
          </div>

          <AnimatePresence>
            {selectedJobId && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 240, opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="shrink-0 border-t overflow-hidden"
                style={{ borderColor: "rgba(255,255,255,0.06)" }}
              >
                <EventLog jobId={selectedJobId} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
