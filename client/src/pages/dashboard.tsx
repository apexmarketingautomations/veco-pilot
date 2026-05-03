import { useState } from "react";
import { useLocation } from "wouter";
import { useBridgeStore } from "@/lib/bridge-store";
import { CommandPalette } from "@/components/dashboard/command-palette";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sparkles,
  ArrowRight,
  Loader2,
  ChevronDown,
  ChevronRight,
  Layers,
  Palette,
  Scissors,
  Music,
  Box,
  ExternalLink,
} from "lucide-react";
import type { PipelineJob } from "@shared/schema";

const contexts = [
  { id: "fusion", label: "Fusion", icon: Layers },
  { id: "color", label: "Color", icon: Palette },
  { id: "edit", label: "Edit", icon: Scissors },
  { id: "fairlight", label: "Audio", icon: Music },
  { id: "blender", label: "Blender", icon: Box },
] as const;

function GlassCard({
  children,
  className = "",
  accent = false,
}: {
  children: React.ReactNode;
  className?: string;
  accent?: boolean;
}) {
  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
      className={`rounded-2xl overflow-hidden ${className}`}
      style={{
        backgroundColor: "rgba(15,22,35,0.75)",
        backdropFilter: "blur(12px)",
        border: accent
          ? "1px solid rgba(79,140,255,0.25)"
          : "1px solid rgba(255,255,255,0.06)",
        boxShadow: "0 1px 3px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.04)",
      }}
    >
      {accent && (
        <div
          className="h-0.5 w-full"
          style={{ background: "linear-gradient(90deg, #4F8CFF, #6AA6FF)" }}
        />
      )}
      {children}
    </motion.div>
  );
}

function LiveCommandBar() {
  const { executeCommand, isConnected, context } = useBridgeStore();
  const [query, setQuery] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [aiPhase, setAiPhase] = useState<"idle" | "thinking" | "executing">("idle");
  const [lastExplanation, setLastExplanation] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setIsProcessing(true);
    setLastExplanation(null);

    try {
      // Step 1 — ask Claude to interpret the prompt
      setAiPhase("thinking");
      const aiRes = await fetch("/api/ai/magic-bar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: query, context }),
      });
      const { intent, params, explanation } = await aiRes.json();
      setLastExplanation(explanation ?? null);

      // Step 2 — execute the resolved intent on the bridge
      setAiPhase("executing");
      await executeCommand(intent, params, query);
      setQuery("");
    } finally {
      setIsProcessing(false);
      setAiPhase("idle");
    }
  };

  const phaseLabel =
    aiPhase === "thinking" ? "Claude is thinking…"
    : aiPhase === "executing" ? "Sending to Resolve…"
    : isConnected
      ? "Describe what you want Resolve to do in plain English"
      : "Connect bridge first…";

  return (
    <GlassCard accent>
      <div className="p-5">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4" style={{ color: "#6AA6FF" }} />
          <span
            className="text-xs font-semibold uppercase tracking-wider"
            style={{ color: "rgba(255,255,255,0.55)" }}
          >
            Live Command
          </span>
          <span
            className="ml-auto text-[10px] font-mono px-1.5 py-0.5 rounded"
            style={{
              backgroundColor: "rgba(79,140,255,0.10)",
              border: "1px solid rgba(79,140,255,0.20)",
              color: "#6AA6FF",
            }}
          >
            Claude AI
          </span>
        </div>
        <form onSubmit={handleSubmit}>
          <div
            className="flex items-center gap-3 rounded-xl px-4 py-3 transition-all"
            style={{
              backgroundColor: "rgba(11,15,23,0.8)",
              border: `1px solid ${aiPhase === "thinking" ? "rgba(168,85,247,0.4)" : aiPhase === "executing" ? "rgba(34,197,94,0.3)" : "rgba(79,140,255,0.2)"}`,
              boxShadow: aiPhase !== "idle" ? "0 0 16px rgba(79,140,255,0.10)" : "none",
              transition: "border-color 0.3s, box-shadow 0.3s",
            }}
          >
            <div style={{ color: aiPhase === "thinking" ? "#A855F7" : aiPhase === "executing" ? "#22C55E" : "#4F8CFF" }}>
              {isProcessing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
            </div>
            <input
              data-testid="input-magic-bar"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={phaseLabel}
              disabled={isProcessing || !isConnected}
              className="flex-1 bg-transparent text-sm outline-none"
              style={{
                color: "rgba(255,255,255,0.85)",
                caretColor: "#4F8CFF",
              }}
            />
            <button
              type="submit"
              data-testid="btn-magic-send"
              disabled={!query.trim() || isProcessing || !isConnected}
              className="flex items-center justify-center w-8 h-8 rounded-lg transition-all disabled:opacity-30"
              style={{
                background: "linear-gradient(135deg, #4F8CFF, #6AA6FF)",
                boxShadow: "0 0 12px rgba(79,140,255,0.3)",
              }}
            >
              <ArrowRight className="w-4 h-4 text-white" />
            </button>
          </div>
        </form>

        {lastExplanation ? (
          <p className="text-[11px] mt-2" style={{ color: "#6AA6FF" }}>
            ✦ {lastExplanation}
          </p>
        ) : (
          <p className="text-[11px] mt-2" style={{ color: "rgba(255,255,255,0.28)" }}>
            Claude maps your words to a Resolve command — e.g. "blur the face", "go cinematic", "switch to color page"
          </p>
        )}
      </div>
    </GlassCard>
  );
}

function ActivePipelineCard() {
  const [expanded, setExpanded] = useState(false);
  const [, navigate] = useLocation();

  const { data: jobs = [] } = useQuery<PipelineJob[]>({
    queryKey: ["/api/pipeline/jobs"],
    queryFn: () => fetch("/api/pipeline/jobs").then((r) => r.json()),
    refetchInterval: 3000,
  });

  const running = jobs.filter((j) => j.status === "running");
  const pending = jobs.filter((j) => j.status === "pending");
  const recent = jobs.slice(0, 3);

  return (
    <GlassCard>
      <div className="p-4">
        <div className="flex items-center gap-1">
          <button
            className="flex-1 flex items-center justify-between"
            onClick={() => setExpanded((v) => !v)}
            data-testid="btn-expand-active-pipeline"
          >
            <div className="flex items-center gap-2">
              <span
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: "rgba(255,255,255,0.55)" }}
              >
                Active Pipeline
              </span>
              <span
                className="text-[10px] font-mono px-1.5 py-0.5 rounded"
                style={{
                  backgroundColor:
                    running.length > 0
                      ? "rgba(79,140,255,0.12)"
                      : "rgba(255,255,255,0.05)",
                  color:
                    running.length > 0
                      ? "#6AA6FF"
                      : "rgba(255,255,255,0.35)",
                  border: `1px solid ${running.length > 0 ? "rgba(79,140,255,0.2)" : "rgba(255,255,255,0.06)"}`,
                }}
              >
                {running.length + pending.length} active
              </span>
            </div>
            {expanded ? (
              <ChevronDown className="w-4 h-4" style={{ color: "rgba(255,255,255,0.35)" }} />
            ) : (
              <ChevronRight className="w-4 h-4" style={{ color: "rgba(255,255,255,0.35)" }} />
            )}
          </button>
          <button
            onClick={() => navigate("/pipeline")}
            data-testid="btn-goto-pipeline"
            title="Open Pipeline Studio"
            className="w-6 h-6 flex items-center justify-center rounded-md shrink-0 transition-colors hover:bg-white/5"
            style={{ color: "rgba(255,255,255,0.25)" }}
          >
            <ExternalLink className="w-3 h-3" />
          </button>
        </div>

        <AnimatePresence>
          {expanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="mt-3 space-y-2">
                {recent.length === 0 && (
                  <p
                    className="text-xs text-center py-4"
                    style={{ color: "rgba(255,255,255,0.30)" }}
                  >
                    No pipeline jobs yet
                  </p>
                )}
                {recent.map((job) => (
                  <div
                    key={job.id}
                    data-testid={`pipeline-summary-${job.id}`}
                    className="rounded-lg p-3"
                    style={{
                      backgroundColor: "rgba(255,255,255,0.03)",
                      border: "1px solid rgba(255,255,255,0.05)",
                    }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span
                        className="text-xs font-medium truncate"
                        style={{ color: "rgba(255,255,255,0.80)" }}
                      >
                        {job.title}
                      </span>
                      <span
                        className="text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ml-2"
                        style={{
                          backgroundColor:
                            job.status === "running"
                              ? "rgba(79,140,255,0.12)"
                              : job.status === "complete"
                              ? "rgba(34,197,94,0.12)"
                              : job.status === "failed"
                              ? "rgba(239,68,68,0.12)"
                              : "rgba(255,255,255,0.05)",
                          color:
                            job.status === "running"
                              ? "#6AA6FF"
                              : job.status === "complete"
                              ? "#22C55E"
                              : job.status === "failed"
                              ? "#EF4444"
                              : "rgba(255,255,255,0.40)",
                        }}
                      >
                        {job.status}
                      </span>
                    </div>
                    {job.status === "running" && (
                      <div
                        className="w-full h-1 rounded-full overflow-hidden"
                        style={{ backgroundColor: "rgba(255,255,255,0.08)" }}
                      >
                        <motion.div
                          className="h-full rounded-full"
                          style={{
                            background: "linear-gradient(90deg, #4F8CFF, #6AA6FF)",
                            width: `${job.progress ?? 10}%`,
                          }}
                          animate={{ width: `${job.progress ?? 10}%` }}
                          transition={{ duration: 0.5 }}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {!expanded && running.length > 0 && (
          <div className="mt-2 space-y-1.5">
            {running.slice(0, 2).map((job) => (
              <div key={job.id} className="space-y-1">
                <div className="flex items-center justify-between">
                  <span
                    className="text-[11px] truncate"
                    style={{ color: "rgba(255,255,255,0.60)" }}
                  >
                    {job.title}
                  </span>
                  <span
                    className="text-[10px] font-mono"
                    style={{ color: "#6AA6FF" }}
                  >
                    {job.progress ?? 0}%
                  </span>
                </div>
                <div
                  className="w-full h-1 rounded-full overflow-hidden"
                  style={{ backgroundColor: "rgba(255,255,255,0.08)" }}
                >
                  <motion.div
                    className="h-full rounded-full"
                    style={{
                      background: "linear-gradient(90deg, #4F8CFF, #6AA6FF)",
                    }}
                    animate={{ width: `${job.progress ?? 10}%` }}
                    transition={{ duration: 0.5 }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </GlassCard>
  );
}

function ResolveStateCard() {
  const { isConnected, bridgeUrl } = useBridgeStore();
  const [expanded, setExpanded] = useState(false);
  const [, navigate] = useLocation();

  const stateItems = [
    { label: "Connection", value: isConnected ? "Live" : "Offline", ok: isConnected },
    { label: "Bridge URL", value: bridgeUrl || "Not configured", ok: !!bridgeUrl },
    { label: "Last Node", value: "—", ok: true },
    { label: "Active Comp", value: "—", ok: true },
  ];

  return (
    <GlassCard>
      <div className="p-4">
        <div className="flex items-center gap-1">
          <button
            className="flex-1 flex items-center justify-between"
            onClick={() => setExpanded((v) => !v)}
            data-testid="btn-expand-resolve-state"
          >
            <div className="flex items-center gap-2">
              <span
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: "rgba(255,255,255,0.55)" }}
              >
                Resolve State
              </span>
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: isConnected ? "#22C55E" : "#3F3F46" }}
              />
            </div>
            {expanded ? (
              <ChevronDown className="w-4 h-4" style={{ color: "rgba(255,255,255,0.35)" }} />
            ) : (
              <ChevronRight className="w-4 h-4" style={{ color: "rgba(255,255,255,0.35)" }} />
            )}
          </button>
          <button
            onClick={() => navigate("/resolve-ops")}
            data-testid="btn-goto-resolve-ops"
            title="Open Resolve Ops"
            className="w-6 h-6 flex items-center justify-center rounded-md shrink-0 transition-colors hover:bg-white/5"
            style={{ color: "rgba(255,255,255,0.25)" }}
          >
            <ExternalLink className="w-3 h-3" />
          </button>
        </div>

        <AnimatePresence>
          {expanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="mt-3 space-y-2">
                {stateItems.map(({ label, value, ok }) => (
                  <div key={label} className="flex items-center justify-between">
                    <span
                      className="text-xs"
                      style={{ color: "rgba(255,255,255,0.45)" }}
                    >
                      {label}
                    </span>
                    <span
                      className="text-xs font-mono"
                      style={{
                        color: ok
                          ? "rgba(255,255,255,0.75)"
                          : "rgba(239,68,68,0.8)",
                      }}
                    >
                      {value}
                    </span>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {!expanded && (
          <p
            className="mt-1 text-[11px]"
            style={{
              color: isConnected ? "#22C55E" : "rgba(255,255,255,0.30)",
            }}
          >
            {isConnected ? "Connected to DaVinci Resolve" : "Not connected — configure bridge URL"}
          </p>
        )}
      </div>
    </GlassCard>
  );
}

export default function Dashboard() {
  const { context, setContext } = useBridgeStore();

  return (
    <div
      className="flex flex-col h-full overflow-hidden"
      style={{ backgroundColor: "#0B0F17" }}
    >
      <div
        className="shrink-0 px-6 py-3 flex items-center justify-between border-b"
        style={{ borderColor: "rgba(255,255,255,0.06)" }}
      >
        <div>
          <h1
            className="font-bold text-base"
            style={{ color: "rgba(255,255,255,0.90)" }}
          >
            Live Control
          </h1>
          <p className="text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>
            Command interface for DaVinci Resolve
          </p>
        </div>

        <div
          className="flex items-center gap-1 p-1 rounded-xl"
          style={{
            backgroundColor: "rgba(15,22,35,0.8)",
            border: "1px solid rgba(255,255,255,0.06)",
          }}
        >
          {contexts.map((ctx) => (
            <button
              key={ctx.id}
              data-testid={`context-${ctx.id}`}
              onClick={() => setContext(ctx.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
              style={{
                backgroundColor:
                  context === ctx.id
                    ? "rgba(79,140,255,0.15)"
                    : "transparent",
                color:
                  context === ctx.id
                    ? "rgba(255,255,255,0.90)"
                    : "rgba(255,255,255,0.40)",
                border:
                  context === ctx.id
                    ? "1px solid rgba(79,140,255,0.25)"
                    : "1px solid transparent",
              }}
            >
              <ctx.icon className="w-3.5 h-3.5" />
              <span>{ctx.label}</span>
            </button>
          ))}
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-6 space-y-4 max-w-3xl mx-auto">
          <LiveCommandBar />

          <div className="grid grid-cols-2 gap-4">
            <ActivePipelineCard />
            <ResolveStateCard />
          </div>

          <div>
            <p
              className="text-xs font-semibold uppercase tracking-wider mb-3"
              style={{ color: "rgba(255,255,255,0.35)" }}
            >
              Quick Actions — {contexts.find((c) => c.id === context)?.label ?? context}
            </p>
            <CommandPalette />
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
