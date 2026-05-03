import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import type { PipelineJob, PipelineEvent } from "@shared/schema";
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
} from "lucide-react";

// ── Types ──────────────────────────────────────────────────────────────────

interface JobWithEvents extends PipelineJob {
  events?: PipelineEvent[];
}

interface WatcherStatus {
  status: "running" | "stopped" | "offline";
  watch_dir?: string;
  output_dir?: string;
  jobs_processed?: number;
}

// ── Helpers ────────────────────────────────────────────────────────────────

function statusBadge(status: string) {
  const map: Record<string, { label: string; className: string }> = {
    pending:   { label: "Pending",   className: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20" },
    running:   { label: "Running",   className: "bg-blue-500/10 text-blue-400 border-blue-500/20" },
    complete:  { label: "Complete",  className: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" },
    failed:    { label: "Failed",    className: "bg-red-500/10 text-red-400 border-red-500/20" },
    cancelled: { label: "Cancelled", className: "bg-zinc-500/10 text-zinc-400 border-zinc-500/20" },
  };
  const s = map[status] ?? { label: status, className: "bg-zinc-500/10 text-zinc-400" };
  return (
    <Badge variant="outline" className={`text-[10px] font-mono ${s.className}`}>
      {s.label}
    </Badge>
  );
}

function eventIcon(type: string) {
  switch (type) {
    case "STEP_START":    return <ChevronRight className="w-3 h-3 text-blue-400" />;
    case "STEP_COMPLETE": return <CheckCircle2 className="w-3 h-3 text-emerald-400" />;
    case "STEP_FAIL":     return <XCircle className="w-3 h-3 text-red-400" />;
    case "TOOL_CALL":     return <Zap className="w-3 h-3 text-orange-400" />;
    case "TOOL_RESULT":   return <CheckCircle2 className="w-3 h-3 text-orange-300" />;
    case "RETRY":         return <RefreshCw className="w-3 h-3 text-yellow-400" />;
    default:              return <ChevronRight className="w-3 h-3 text-zinc-400" />;
  }
}

function timeAgo(dateStr: string | null | Date) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  const diff = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diff < 60)  return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

// ── Trigger Form ───────────────────────────────────────────────────────────

function TriggerForm({ onTriggered }: { onTriggered: () => void }) {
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
      onTriggered();
    },
    onError: (err: any) => {
      toast({ title: "Failed to trigger", description: err.message, variant: "destructive" });
    },
  });

  return (
    <Card className="border-border bg-card">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Film className="w-4 h-4 text-orange-400" />
          Remotion → Resolve Render
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div>
          <label className="text-xs text-muted-foreground mb-1 block">Video Title / Description</label>
          <Input
            data-testid="input-pipeline-title"
            placeholder="e.g. CrashConnect Promo Reel"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && title.trim() && trigger.mutate()}
            className="font-mono text-sm"
          />
        </div>
        <div>
          <label className="text-xs text-muted-foreground mb-1 block">Composition ID</label>
          <Input
            data-testid="input-pipeline-composition"
            placeholder="HelloWorld"
            value={composition}
            onChange={(e) => setComposition(e.target.value)}
            className="font-mono text-sm"
          />
        </div>
        <Button
          data-testid="button-trigger-pipeline"
          className="w-full bg-orange-500 hover:bg-orange-600 text-white"
          disabled={!title.trim() || trigger.isPending}
          onClick={() => trigger.mutate()}
        >
          {trigger.isPending ? (
            <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Triggering...</>
          ) : (
            <><Play className="w-4 h-4 mr-2" /> Trigger Render</>
          )}
        </Button>
        <p className="text-[10px] text-muted-foreground leading-relaxed">
          Sends to Remotion server → waits for render → AI Pipeline picks up the .mp4 →
          Claude Vision analyzes frames → color grade applied → imported to Resolve.
        </p>
      </CardContent>
    </Card>
  );
}

// ── Watcher Control ────────────────────────────────────────────────────────

function WatcherControl() {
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
      toast({ title: "Watcher started", description: `Watching ${watchDir}` });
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
    <Card className="border-border bg-card">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <FolderOpen className="w-4 h-4 text-blue-400" />
          File Watcher
          <span className={`ml-auto w-2 h-2 rounded-full ${isRunning ? "bg-emerald-400 animate-pulse" : "bg-zinc-600"}`} />
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {watcher?.status === "running" && (
          <div className="text-xs text-muted-foreground space-y-1 bg-emerald-500/5 border border-emerald-500/10 rounded-lg p-3">
            <p className="text-emerald-400 font-medium">Watcher is running</p>
            <p>Watch: <span className="font-mono">{watcher.watch_dir}</span></p>
            <p>Output: <span className="font-mono">{watcher.output_dir}</span></p>
            {watcher.jobs_processed !== undefined && (
              <p>Jobs processed: <span className="font-mono">{watcher.jobs_processed}</span></p>
            )}
          </div>
        )}
        {watcher?.status !== "running" && (
          <>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Watch Folder</label>
              <Input
                data-testid="input-watch-dir"
                value={watchDir}
                onChange={(e) => setWatchDir(e.target.value)}
                className="font-mono text-xs"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Output Folder</label>
              <Input
                data-testid="input-output-dir"
                value={outputDir}
                onChange={(e) => setOutputDir(e.target.value)}
                className="font-mono text-xs"
              />
            </div>
          </>
        )}
        <div className="flex gap-2">
          <Button
            data-testid="button-watcher-start"
            size="sm"
            className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
            disabled={isRunning || start.isPending}
            onClick={() => start.mutate()}
          >
            <Play className="w-3 h-3 mr-1.5" /> Start
          </Button>
          <Button
            data-testid="button-watcher-stop"
            size="sm"
            variant="outline"
            className="flex-1"
            disabled={!isRunning || stop.isPending}
            onClick={() => stop.mutate()}
          >
            <Square className="w-3 h-3 mr-1.5" /> Stop
          </Button>
        </div>
        <p className="text-[10px] text-muted-foreground">
          Watches for new .mp4/.mov files → auto-imports to Resolve, analyzes with Claude Vision, applies color grade.
        </p>
      </CardContent>
    </Card>
  );
}

// ── Event Log ──────────────────────────────────────────────────────────────

function EventLog({ jobId }: { jobId: string }) {
  const { data: job } = useQuery<JobWithEvents>({
    queryKey: ["/api/pipeline/jobs", jobId],
    queryFn: () => fetch(`/api/pipeline/jobs/${jobId}`).then((r) => r.json()),
    refetchInterval: (q) => {
      const status = q.state.data?.status;
      return status === "running" || status === "pending" ? 2000 : false;
    },
  });

  const events = job?.events ?? [];

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-2 mb-3">
        <GitBranch className="w-4 h-4 text-muted-foreground" />
        <span className="text-sm font-medium">Event Log</span>
        <span className="text-xs text-muted-foreground font-mono ml-auto">{events.length} events</span>
      </div>
      <ScrollArea className="flex-1">
        {events.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-8">No events yet.</p>
        ) : (
          <div className="space-y-1">
            {events.map((ev) => (
              <div
                key={ev.id}
                data-testid={`event-${ev.id}`}
                className="flex items-start gap-2 py-1.5 px-2 rounded hover:bg-muted/30 transition-colors"
              >
                <span className="mt-0.5 shrink-0">{eventIcon(ev.type)}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono text-muted-foreground uppercase">{ev.type}</span>
                    {ev.step && (
                      <span className="text-[10px] font-mono text-foreground">{ev.step}</span>
                    )}
                    {ev.tool && (
                      <span className="text-[10px] font-mono text-orange-400">{ev.tool}</span>
                    )}
                    <span className="text-[10px] text-muted-foreground ml-auto shrink-0">
                      {timeAgo(ev.createdAt)}
                    </span>
                  </div>
                  {(() => {
                    try {
                      const out = JSON.parse(ev.output || "{}");
                      const msg = out.message || out.error || out.video_url;
                      return msg ? (
                        <p className="text-[10px] text-muted-foreground font-mono truncate mt-0.5">{msg}</p>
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

// ── Job Queue ──────────────────────────────────────────────────────────────

function JobQueue({ selectedId, onSelect }: { selectedId: string | null; onSelect: (id: string) => void }) {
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
    <Card className="border-border bg-card h-full flex flex-col">
      <CardHeader className="pb-3 shrink-0">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Clapperboard className="w-4 h-4 text-orange-400" />
            Job Queue
            <Badge variant="outline" className="text-[10px] ml-1">
              {jobs.length}
            </Badge>
          </CardTitle>
          <div className="flex gap-1">
            <Button
              data-testid="button-refresh-jobs"
              size="icon"
              variant="ghost"
              className="w-7 h-7"
              onClick={() => refetch()}
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </Button>
            <Button
              data-testid="button-clear-jobs"
              size="icon"
              variant="ghost"
              className="w-7 h-7 text-muted-foreground hover:text-red-400"
              onClick={() => clear.mutate()}
              disabled={jobs.length === 0}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <Separator />
      <CardContent className="flex-1 p-0 min-h-0">
        <ScrollArea className="h-full">
          {isLoading && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          )}
          {!isLoading && jobs.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <Clapperboard className="w-8 h-8 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No pipeline jobs yet.</p>
              <p className="text-xs mt-1">Trigger a render to get started.</p>
            </div>
          )}
          {jobs.map((job) => (
            <button
              key={job.id}
              data-testid={`job-row-${job.id}`}
              onClick={() => onSelect(job.id)}
              className={`
                w-full text-left px-4 py-3 border-b border-border/50 transition-colors
                hover:bg-muted/30
                ${selectedId === job.id ? "bg-muted/50 border-l-2 border-l-orange-500" : ""}
              `}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{job.title}</p>
                  <p className="text-xs font-mono text-muted-foreground mt-0.5">{job.composition}</p>
                </div>
                {statusBadge(job.status)}
              </div>
              <div className="flex items-center gap-3 mt-2">
                <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                  <Clock className="w-3 h-3" />
                  {timeAgo(job.createdAt)}
                </div>
                {job.status === "running" && (
                  <div className="flex-1 bg-muted rounded-full h-1">
                    <div
                      className="bg-blue-500 h-1 rounded-full transition-all"
                      style={{ width: `${job.progress ?? 0}%` }}
                    />
                  </div>
                )}
                {job.status === "failed" && job.error && (
                  <p className="text-[10px] text-red-400 truncate flex-1">{job.error}</p>
                )}
                {job.status === "complete" && job.videoUrl && (
                  <a
                    href={job.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="text-[10px] text-orange-400 hover:underline truncate flex-1"
                  >
                    View Video
                  </a>
                )}
              </div>
            </button>
          ))}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

// ── Pipeline Page ──────────────────────────────────────────────────────────

export default function PipelinePage() {
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const qc = useQueryClient();

  return (
    <div className="flex flex-col h-full bg-background text-foreground overflow-hidden">
      {/* Header */}
      <div className="shrink-0 p-4 md:p-6 pb-0">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-orange-500 to-purple-600 flex items-center justify-center">
              <GitBranch className="w-4 h-4 text-white" />
            </div>
            <h1 className="text-lg font-bold tracking-tight">AI Pipeline</h1>
            <Badge variant="outline" className="text-[10px] text-orange-400 border-orange-500/30 bg-orange-500/5">
              Remotion → Resolve
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground ml-10">
            Trigger Remotion renders · Monitor the DAG pipeline · Watch folders for auto-import
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 p-4 md:p-6">
        <div className="max-w-7xl mx-auto h-full grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4">

          {/* Left column: controls */}
          <div className="space-y-4 overflow-y-auto">
            <TriggerForm onTriggered={() => qc.invalidateQueries({ queryKey: ["/api/pipeline/jobs"] })} />
            <WatcherControl />
          </div>

          {/* Right column: job queue + event log */}
          <div className="grid grid-rows-[1fr_auto] gap-4 min-h-0">
            <JobQueue
              selectedId={selectedJobId}
              onSelect={setSelectedJobId}
            />
            {selectedJobId && (
              <Card className="border-border bg-card" style={{ height: "280px" }}>
                <CardContent className="p-4 h-full">
                  <EventLog jobId={selectedJobId} />
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
