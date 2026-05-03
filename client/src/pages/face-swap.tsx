import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { useBridgeStore } from "@/lib/bridge-store";
import type { FaceSwapJob } from "@shared/schema";
import { motion, AnimatePresence } from "framer-motion";
import {
  UserRound,
  Play,
  Clock,
  Loader2,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Sparkles,
  FolderOpen,
  AlertTriangle,
} from "lucide-react";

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
    pending: { bg: "rgba(234,179,8,0.12)",   color: "#EAB308",  border: "rgba(234,179,8,0.25)" },
    running: { bg: "rgba(79,140,255,0.12)",  color: "#6AA6FF",  border: "rgba(79,140,255,0.25)" },
    done:    { bg: "rgba(34,197,94,0.12)",   color: "#22C55E",  border: "rgba(34,197,94,0.25)" },
    failed:  { bg: "rgba(239,68,68,0.12)",   color: "#EF4444",  border: "rgba(239,68,68,0.25)" },
  };
  const s = styles[status] ?? styles.pending;
  return (
    <span
      className="text-[10px] font-mono px-2 py-0.5 rounded-md"
      style={{ backgroundColor: s.bg, color: s.color, border: `1px solid ${s.border}` }}
    >
      {status}
    </span>
  );
}

function JobCard({ job }: { job: FaceSwapJob }) {
  const [expanded, setExpanded] = useState(false);
  let opts: Record<string, any> = {};
  try { opts = JSON.parse(job.options || "{}"); } catch {}

  return (
    <motion.div
      data-testid={`face-swap-job-${job.id}`}
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl overflow-hidden"
      style={{
        backgroundColor: "rgba(15,22,35,0.75)",
        border: "1px solid rgba(255,255,255,0.06)",
        boxShadow: "0 1px 3px rgba(0,0,0,0.4)",
      }}
    >
      <button
        className="w-full flex items-start gap-3 p-4 text-left"
        onClick={() => setExpanded((v) => !v)}
        data-testid={`btn-expand-job-${job.id}`}
      >
        <div
          className="mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
          style={{ backgroundColor: "rgba(168,85,247,0.12)", border: "1px solid rgba(168,85,247,0.20)" }}
        >
          <UserRound className="w-3.5 h-3.5" style={{ color: "#A855F7" }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-1">
            <p className="text-sm font-semibold truncate" style={{ color: "rgba(255,255,255,0.90)" }}>
              {job.sourcePath.split("/").pop() ?? job.sourcePath}
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <StatusBadge status={job.status} />
              {job.status === "running" && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: "#6AA6FF" }} />
              )}
            </div>
          </div>
          <p className="text-[11px] font-mono truncate" style={{ color: "rgba(255,255,255,0.40)" }}>
            → {job.targetPath.split("/").pop() ?? job.targetPath}
          </p>
          <div className="flex items-center gap-2 mt-2" style={{ color: "rgba(255,255,255,0.35)" }}>
            <Clock className="w-3 h-3" />
            <span className="text-[10px] font-mono">{timeAgo(job.createdAt)}</span>
            {expanded ? (
              <ChevronDown className="w-3 h-3 ml-auto" />
            ) : (
              <ChevronRight className="w-3 h-3 ml-auto" />
            )}
          </div>
        </div>
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <div
              className="px-4 pb-4 pt-0 space-y-2 border-t"
              style={{ borderColor: "rgba(255,255,255,0.06)" }}
            >
              <div className="pt-3 grid grid-cols-2 gap-2 text-[11px] font-mono">
                {[
                  ["Source", job.sourcePath],
                  ["Target", job.targetPath],
                  ["Output", job.outputPath || "—"],
                  ["Model", opts.processorModel || "inswapper_128"],
                  ["Selector", opts.faceSelectorMode || "reference"],
                  ["Quality", opts.outputQuality != null ? `${opts.outputQuality}%` : "90%"],
                  ["Enhancer", opts.faceEnhancer ? "on" : "off"],
                ].map(([k, v]) => (
                  <div key={k}>
                    <span style={{ color: "rgba(255,255,255,0.35)" }}>{k}: </span>
                    <span className="truncate" style={{ color: "rgba(255,255,255,0.70)" }}>{v}</span>
                  </div>
                ))}
              </div>
              {job.status === "failed" && job.error && (
                <div
                  className="flex items-start gap-2 px-3 py-2 rounded-lg"
                  style={{ backgroundColor: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.20)" }}
                >
                  <XCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" style={{ color: "#EF4444" }} />
                  <p className="text-[11px] font-mono" style={{ color: "#EF4444" }}>{job.error}</p>
                </div>
              )}
              {job.status === "done" && job.outputPath && (
                <div
                  className="flex items-center gap-2 px-3 py-2 rounded-lg"
                  style={{ backgroundColor: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.20)" }}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: "#22C55E" }} />
                  <p className="text-[11px] font-mono truncate" style={{ color: "#22C55E" }}>{job.outputPath}</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function FaceSwapPage() {
  const { isConnected } = useBridgeStore();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [sourcePath, setSourcePath] = useState("");
  const [targetPath, setTargetPath] = useState("");
  const [faceSelectorMode, setFaceSelectorMode] = useState("reference");
  const [faceEnhancer, setFaceEnhancer] = useState(true);
  const [outputQuality, setOutputQuality] = useState(90);
  const [processorModel, setProcessorModel] = useState("inswapper_128");

  const { data: jobs = [], isLoading } = useQuery<FaceSwapJob[]>({
    queryKey: ["/api/face-swap/jobs"],
    queryFn: () => fetch("/api/face-swap/jobs").then((r) => r.json()),
    refetchInterval: 4000,
  });

  const trigger = useMutation({
    mutationFn: () =>
      apiRequest("POST", "/api/face-swap/trigger", {
        sourcePath,
        targetPath,
        options: { faceSelectorMode, faceEnhancer, outputQuality, processorModel },
      }),
    onSuccess: () => {
      toast({ title: "Face swap dispatched", description: "Job sent to your local bridge." });
      setSourcePath("");
      setTargetPath("");
      qc.invalidateQueries({ queryKey: ["/api/face-swap/jobs"] });
    },
    onError: (err: any) => {
      toast({ title: "Dispatch failed", description: err.message, variant: "destructive" });
    },
  });

  const canSubmit = sourcePath.trim() && targetPath.trim() && isConnected;

  return (
    <div className="flex h-full overflow-hidden">
      <div className="flex-1 flex flex-col min-h-0 overflow-y-auto p-6 space-y-5">

        <div>
          <div className="flex items-center gap-3 mb-1">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center"
              style={{ background: "linear-gradient(135deg, rgba(168,85,247,0.3), rgba(168,85,247,0.1))", border: "1px solid rgba(168,85,247,0.3)" }}
            >
              <UserRound className="w-4 h-4" style={{ color: "#A855F7" }} />
            </div>
            <div>
              <h1 className="text-base font-bold" style={{ color: "rgba(255,255,255,0.92)" }}>Face Swap</h1>
              <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.40)" }}>
                Powered by FaceFusion · runs on your local bridge machine
              </p>
            </div>
          </div>
        </div>

        {!isConnected && (
          <div
            className="flex items-center gap-3 px-4 py-3 rounded-xl"
            style={{ backgroundColor: "rgba(234,179,8,0.08)", border: "1px solid rgba(234,179,8,0.20)" }}
            data-testid="alert-bridge-offline"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: "#EAB308" }} />
            <p className="text-xs" style={{ color: "#EAB308" }}>
              Bridge offline — connect your local bridge in the sidebar before dispatching a job.
            </p>
          </div>
        )}

        <div
          className="rounded-2xl p-5 space-y-4"
          style={{
            backgroundColor: "rgba(15,22,35,0.75)",
            border: "1px solid rgba(255,255,255,0.06)",
            backdropFilter: "blur(12px)",
          }}
        >
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.40)" }}>
            Input Paths
          </p>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-xs" style={{ color: "rgba(255,255,255,0.50)" }}>
                Source Face (image path on your machine)
              </label>
              <div className="relative">
                <FolderOpen className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5" style={{ color: "rgba(255,255,255,0.30)" }} />
                <Input
                  data-testid="input-source-path"
                  value={sourcePath}
                  onChange={(e) => setSourcePath(e.target.value)}
                  placeholder="/Users/you/faces/source.jpg"
                  className="pl-8 font-mono text-sm"
                  style={{
                    backgroundColor: "rgba(11,15,23,0.8)",
                    border: "1px solid rgba(255,255,255,0.08)",
                    color: "rgba(255,255,255,0.85)",
                  }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs" style={{ color: "rgba(255,255,255,0.50)" }}>
                Target (image or video path on your machine)
              </label>
              <div className="relative">
                <FolderOpen className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5" style={{ color: "rgba(255,255,255,0.30)" }} />
                <Input
                  data-testid="input-target-path"
                  value={targetPath}
                  onChange={(e) => setTargetPath(e.target.value)}
                  placeholder="/Users/you/videos/target.mp4"
                  className="pl-8 font-mono text-sm"
                  style={{
                    backgroundColor: "rgba(11,15,23,0.8)",
                    border: "1px solid rgba(255,255,255,0.08)",
                    color: "rgba(255,255,255,0.85)",
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        <div
          className="rounded-2xl p-5 space-y-4"
          style={{
            backgroundColor: "rgba(15,22,35,0.75)",
            border: "1px solid rgba(255,255,255,0.06)",
            backdropFilter: "blur(12px)",
          }}
        >
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.40)" }}>
            Options
          </p>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs" style={{ color: "rgba(255,255,255,0.50)" }}>Face Selector Mode</label>
              <select
                data-testid="select-face-selector-mode"
                value={faceSelectorMode}
                onChange={(e) => setFaceSelectorMode(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm font-mono outline-none"
                style={{
                  backgroundColor: "rgba(11,15,23,0.8)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  color: "rgba(255,255,255,0.85)",
                }}
              >
                <option value="reference">reference</option>
                <option value="one">one</option>
                <option value="many">many</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs" style={{ color: "rgba(255,255,255,0.50)" }}>Swapper Model</label>
              <select
                data-testid="select-processor-model"
                value={processorModel}
                onChange={(e) => setProcessorModel(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm font-mono outline-none"
                style={{
                  backgroundColor: "rgba(11,15,23,0.8)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  color: "rgba(255,255,255,0.85)",
                }}
              >
                <option value="inswapper_128">inswapper_128</option>
                <option value="inswapper_128_fp16">inswapper_128_fp16</option>
                <option value="simswap_256">simswap_256</option>
                <option value="ghost_256_unet_2">ghost_256_unet_2</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs" style={{ color: "rgba(255,255,255,0.50)" }}>
                Output Quality — {outputQuality}%
              </label>
              <input
                data-testid="slider-output-quality"
                type="range"
                min={50}
                max={100}
                step={5}
                value={outputQuality}
                onChange={(e) => setOutputQuality(Number(e.target.value))}
                className="w-full accent-purple-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs" style={{ color: "rgba(255,255,255,0.50)" }}>Face Enhancer (GFPGAN)</label>
              <button
                data-testid="toggle-face-enhancer"
                onClick={() => setFaceEnhancer((v) => !v)}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all"
                style={{
                  backgroundColor: faceEnhancer ? "rgba(168,85,247,0.12)" : "rgba(11,15,23,0.8)",
                  border: faceEnhancer ? "1px solid rgba(168,85,247,0.30)" : "1px solid rgba(255,255,255,0.08)",
                  color: faceEnhancer ? "#A855F7" : "rgba(255,255,255,0.50)",
                }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                {faceEnhancer ? "Enhancer ON" : "Enhancer OFF"}
              </button>
            </div>
          </div>
        </div>

        <button
          data-testid="button-trigger-face-swap"
          disabled={!canSubmit || trigger.isPending}
          onClick={() => trigger.mutate()}
          className="w-full py-3 rounded-xl text-sm font-semibold transition-all disabled:opacity-40"
          style={{
            background: "linear-gradient(135deg, #A855F7, #9333EA)",
            color: "#fff",
            boxShadow: canSubmit ? "0 0 20px rgba(168,85,247,0.3)" : "none",
          }}
        >
          {trigger.isPending ? (
            <span className="flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Dispatching…
            </span>
          ) : !isConnected ? (
            <span className="flex items-center justify-center gap-2">
              <AlertTriangle className="w-4 h-4" /> Bridge Offline
            </span>
          ) : (
            <span className="flex items-center justify-center gap-2">
              <Play className="w-4 h-4" /> Run Face Swap
            </span>
          )}
        </button>

        <p className="text-[10px] leading-relaxed text-center" style={{ color: "rgba(255,255,255,0.25)" }}>
          Sends a POST to your bridge → bridge runs <code className="font-mono">facefusion.py headless-run</code> with the selected parameters · output path shown in the job list below
        </p>
      </div>

      <div
        className="w-[340px] shrink-0 border-l flex flex-col"
        style={{ borderColor: "rgba(255,255,255,0.06)", backgroundColor: "rgba(11,15,23,0.5)" }}
      >
        <div
          className="shrink-0 flex items-center gap-2 px-4 py-3 border-b"
          style={{ borderColor: "rgba(255,255,255,0.06)" }}
        >
          <UserRound className="w-3.5 h-3.5" style={{ color: "rgba(255,255,255,0.40)" }} />
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.55)" }}>
            Recent Jobs
          </span>
          <span className="ml-auto text-[10px] font-mono" style={{ color: "rgba(255,255,255,0.30)" }}>
            {jobs.length} total
          </span>
        </div>

        <ScrollArea className="flex-1 p-3">
          {isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-20 rounded-xl animate-pulse"
                  style={{ backgroundColor: "rgba(255,255,255,0.04)" }}
                />
              ))}
            </div>
          ) : jobs.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 gap-2">
              <UserRound className="w-8 h-8" style={{ color: "rgba(255,255,255,0.12)" }} />
              <p className="text-xs text-center" style={{ color: "rgba(255,255,255,0.30)" }}>
                No face swap jobs yet.
                <br />Fill in the form and hit Run.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {jobs.map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
          )}
        </ScrollArea>
      </div>
    </div>
  );
}
