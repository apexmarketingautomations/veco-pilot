import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Film,
  Sparkles,
  Play,
  CheckCircle2,
  Circle,
  Loader2,
  ImageIcon,
  Video,
  Eye,
  Zap,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Download,
  RefreshCw,
} from "lucide-react";

// ── Types ──────────────────────────────────────────────────────────────────────

interface ReelStep {
  id: string;
  label: string;
  model: string;
  status: "idle" | "running" | "done" | "error";
  detail?: string;
}

interface GeneratedImage {
  url: string;
  selected?: boolean;
  downloading?: boolean;
}

interface PipelineEvent {
  type: string;
  step?: string;
  message?: string;
  urls?: string[];
  selected?: number;
  error?: string;
  video_url?: string;
  balance?: any;
}

// ── Defaults ───────────────────────────────────────────────────────────────────

const DEFAULT_BRIEF = {
  hook:      "I don't even know... it's fine. like.",
  mid:       "I been good I think. it's just — you know when your brain just. won't. and you're not even sad it's just like... I don't know. it's a lot",
  close:     "anyway. I'm good.",
  character: "Real woman late 20s. Long thick curly dark brown hair loosely down, natural volume. Light brown skin, curvy fuller figure. Minimal or no makeup. Relaxed natural expression — slightly tired, not performing.",
};

const INITIAL_STEPS: ReelStep[] = [
  { id: "soul",     label: "Soul 2.0",      model: "Character DNA",     status: "idle" },
  { id: "nb2",      label: "NanoBanana 2",  model: "Scene generation",  status: "idle" },
  { id: "vision",   label: "Claude Vision", model: "Frame selection",   status: "idle" },
  { id: "seedance", label: "Seedance 2.0",  model: "Animation",         status: "idle" },
  { id: "final",    label: "Download",      model: "Final video",       status: "idle" },
];

// ── Sub-components ─────────────────────────────────────────────────────────────

function GlassCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-xl border ${className}`}
      style={{
        background: "rgba(255,255,255,0.03)",
        borderColor: "rgba(255,255,255,0.08)",
        backdropFilter: "blur(12px)",
      }}
    >
      {children}
    </div>
  );
}

function StepRow({ step, index }: { step: ReelStep; index: number }) {
  const icon =
    step.status === "done"    ? <CheckCircle2 size={16} className="text-emerald-400" /> :
    step.status === "running" ? <Loader2 size={16} className="text-blue-400 animate-spin" /> :
    step.status === "error"   ? <AlertCircle size={16} className="text-red-400" /> :
                                <Circle size={16} style={{ color: "rgba(255,255,255,0.2)" }} />;

  return (
    <div className="flex items-start gap-3 py-2.5 px-3">
      <div className="mt-0.5 shrink-0">{icon}</div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span
            className="text-sm font-medium"
            style={{ color: step.status === "idle" ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.9)" }}
          >
            {step.label}
          </span>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded"
            style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.4)" }}>
            {step.model}
          </span>
        </div>
        {step.detail && (
          <p className="text-xs mt-0.5 truncate" style={{ color: "rgba(255,255,255,0.45)" }}>
            {step.detail}
          </p>
        )}
      </div>
    </div>
  );
}

function ImageGrid({ images, selectedIdx }: { images: GeneratedImage[]; selectedIdx: number | null }) {
  if (images.length === 0) return null;
  return (
    <div className="grid grid-cols-2 gap-2">
      {images.map((img, i) => (
        <div key={i} className="relative rounded-lg overflow-hidden aspect-[9/16]"
          style={{ border: i === selectedIdx ? "2px solid #22C55E" : "1px solid rgba(255,255,255,0.1)" }}>
          <img src={img.url} alt={`NB2 frame ${i + 1}`} className="w-full h-full object-cover" />
          {i === selectedIdx && (
            <div className="absolute top-1.5 left-1.5 flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold"
              style={{ background: "rgba(34,197,94,0.9)", color: "#fff" }}>
              <Eye size={10} /> Claude Pick
            </div>
          )}
          <div className="absolute top-1.5 right-1.5 text-[10px] font-mono px-1.5 py-0.5 rounded"
            style={{ background: "rgba(0,0,0,0.6)", color: "rgba(255,255,255,0.7)" }}>
            {i + 1}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────────

export default function HiggsFieldPage() {
  const [brief, setBrief] = useState(DEFAULT_BRIEF);
  const [sessionToken, setSessionToken] = useState("");
  const [briefOpen, setBriefOpen] = useState(true);
  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState<ReelStep[]>(INITIAL_STEPS);
  const [images, setImages] = useState<GeneratedImage[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [balance, setBalance] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const logEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/higgsfield/status")
      .then(r => r.json())
      .then(d => {
        setHasToken(d.configured);
        if (d.balance) setBalance(d.balance);
      })
      .catch(() => setHasToken(false));
  }, []);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  function updateStep(id: string, patch: Partial<ReelStep>) {
    setSteps(s => s.map(step => step.id === id ? { ...step, ...patch } : step));
  }

  function addLog(msg: string) {
    setLogs(prev => [...prev, msg]);
  }

  async function runPipeline() {
    if (running) return;
    setRunning(true);
    setSteps(INITIAL_STEPS);
    setImages([]);
    setSelectedIdx(null);
    setVideoUrl(null);
    setLogs([]);

    abortRef.current = new AbortController();

    try {
      const res = await fetch("/api/higgsfield/reel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brief, sessionToken: sessionToken.trim() || undefined }),
        signal: abortRef.current.signal,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        addLog(`ERROR: ${err.error || res.statusText}`);
        setRunning(false);
        return;
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buf = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          const t = line.trim();
          if (!t.startsWith("data:")) continue;
          const raw = t.slice(5).trim();
          if (!raw || raw === "[DONE]") continue;
          try {
            const ev: PipelineEvent = JSON.parse(raw);
            handleEvent(ev);
          } catch { addLog(raw); }
        }
      }
    } catch (err: any) {
      if (err.name !== "AbortError") addLog(`Stream error: ${err.message}`);
    } finally {
      setRunning(false);
    }
  }

  function handleEvent(ev: PipelineEvent) {
    addLog(`[${ev.type}] ${ev.message || ev.step || ""}`);
    switch (ev.type) {
      case "soul_start":     updateStep("soul",     { status: "running", detail: "Generating character DNA…" }); break;
      case "soul_done":      updateStep("soul",     { status: "done",    detail: "Character reference ready" }); break;
      case "soul_error":     updateStep("soul",     { status: "error",   detail: ev.error }); break;
      case "nb2_start":      updateStep("nb2",      { status: "running", detail: "Generating 4 scene images…" }); break;
      case "nb2_progress":   updateStep("nb2",      { status: "running", detail: ev.message }); break;
      case "nb2_done":
        updateStep("nb2", { status: "done", detail: `${ev.urls?.length ?? 0} images ready` });
        if (ev.urls) setImages(ev.urls.map(u => ({ url: u })));
        break;
      case "vision_start":   updateStep("vision",   { status: "running", detail: "Claude is reviewing frames…" }); break;
      case "vision_done":
        updateStep("vision", { status: "done", detail: `Selected frame ${(ev.selected ?? 0) + 1}` });
        setSelectedIdx(ev.selected ?? 0);
        break;
      case "animate_start":  updateStep("seedance", { status: "running", detail: "Seedance 2.0 animating…" }); break;
      case "animate_progress": updateStep("seedance", { status: "running", detail: ev.message }); break;
      case "animate_done":   updateStep("seedance", { status: "done",   detail: "Video generated" }); break;
      case "download_start": updateStep("final",    { status: "running", detail: "Finalising…" }); break;
      case "download_done":
        updateStep("final", { status: "done", detail: "Complete" });
        if (ev.video_url) setVideoUrl(ev.video_url);
        break;
      case "error":
        addLog(`Pipeline error: ${ev.error}`);
        steps.forEach(s => { if (s.status === "running") updateStep(s.id, { status: "error", detail: ev.error }); });
        break;
    }
  }

  function stopPipeline() {
    abortRef.current?.abort();
    setRunning(false);
  }

  const allDone = steps.every(s => s.status === "done");

  return (
    <div className="flex flex-col h-full overflow-hidden" style={{ background: "#0B0F17" }}>
      {/* Header */}
      <div className="shrink-0 px-6 pt-5 pb-4 border-b" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{ background: "rgba(168,85,247,0.15)", border: "1px solid rgba(168,85,247,0.3)" }}>
              <Film size={16} style={{ color: "#A855F7" }} />
            </div>
            <div>
              <h1 className="text-base font-semibold" style={{ color: "rgba(255,255,255,0.92)" }}>
                Higgsfield AI Reels
              </h1>
              <p className="text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>
                Soul 2.0 → NanoBanana 2 → Claude Vision → Seedance 2.0
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {balance && (
              <span className="text-xs px-2 py-1 rounded-lg font-mono"
                style={{ background: "rgba(168,85,247,0.1)", color: "#A855F7", border: "1px solid rgba(168,85,247,0.2)" }}>
                {balance}
              </span>
            )}
            {hasToken === null ? (
              <Loader2 size={14} className="animate-spin" style={{ color: "rgba(255,255,255,0.3)" }} />
            ) : hasToken ? (
              <span className="text-xs px-2 py-1 rounded-lg flex items-center gap-1.5"
                style={{ background: "rgba(34,197,94,0.1)", color: "#22C55E", border: "1px solid rgba(34,197,94,0.2)" }}>
                <CheckCircle2 size={11} /> Token set
              </span>
            ) : (
              <span className="text-xs px-2 py-1 rounded-lg flex items-center gap-1.5"
                style={{ background: "rgba(239,68,68,0.1)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.2)" }}>
                <AlertCircle size={11} /> No HIGGSFIELD_TOKEN
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-1 min-h-0">
        {/* Left panel: brief + controls */}
        <div className="w-[340px] shrink-0 flex flex-col border-r gap-3 p-4 overflow-y-auto"
          style={{ borderColor: "rgba(255,255,255,0.06)" }}>

          {/* Creative Brief */}
          <GlassCard>
            <button
              className="w-full flex items-center justify-between px-3 py-2.5 text-left"
              onClick={() => setBriefOpen(o => !o)}
              data-testid="toggle-brief"
            >
              <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.5)" }}>
                Creative Brief
              </span>
              {briefOpen ? <ChevronDown size={14} style={{ color: "rgba(255,255,255,0.4)" }} /> : <ChevronRight size={14} style={{ color: "rgba(255,255,255,0.4)" }} />}
            </button>
            <AnimatePresence>
              {briefOpen && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }} className="overflow-hidden">
                  <div className="px-3 pb-3 space-y-3">
                    {(["hook", "mid", "close"] as const).map(key => (
                      <div key={key}>
                        <label className="block text-[10px] font-semibold uppercase tracking-wider mb-1"
                          style={{ color: "rgba(255,255,255,0.35)" }}>{key}</label>
                        <textarea
                          rows={2}
                          value={brief[key]}
                          onChange={e => setBrief(b => ({ ...b, [key]: e.target.value }))}
                          disabled={running}
                          className="w-full text-xs rounded-lg px-2.5 py-2 resize-none outline-none"
                          style={{
                            background: "rgba(255,255,255,0.05)",
                            border: "1px solid rgba(255,255,255,0.1)",
                            color: "rgba(255,255,255,0.8)",
                            fontFamily: "inherit",
                          }}
                          data-testid={`input-brief-${key}`}
                        />
                      </div>
                    ))}
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider mb-1"
                        style={{ color: "rgba(255,255,255,0.35)" }}>Character</label>
                      <textarea
                        rows={3}
                        value={brief.character}
                        onChange={e => setBrief(b => ({ ...b, character: e.target.value }))}
                        disabled={running}
                        className="w-full text-xs rounded-lg px-2.5 py-2 resize-none outline-none"
                        style={{
                          background: "rgba(255,255,255,0.05)",
                          border: "1px solid rgba(255,255,255,0.1)",
                          color: "rgba(255,255,255,0.8)",
                          fontFamily: "inherit",
                        }}
                        data-testid="input-brief-character"
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </GlassCard>

          {/* Model stack info */}
          <GlassCard>
            <div className="px-3 py-2.5 space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>Pipeline</p>
              {[
                { label: "Soul 2.0",      color: "#F59E0B", desc: "Character DNA lock" },
                { label: "NanoBanana 2",  color: "#A855F7", desc: "Full scene × 4" },
                { label: "Claude Opus",   color: "#22C55E", desc: "Best frame selection" },
                { label: "Seedance 2.0",  color: "#3B82F6", desc: "9-sec animation" },
              ].map(m => (
                <div key={m.label} className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: m.color }} />
                  <span className="text-xs font-medium" style={{ color: "rgba(255,255,255,0.7)" }}>{m.label}</span>
                  <span className="text-[10px] ml-auto" style={{ color: "rgba(255,255,255,0.35)" }}>{m.desc}</span>
                </div>
              ))}
            </div>
          </GlassCard>

          {/* Session token input — short-lived JWT pasted fresh each session */}
          <GlassCard>
            <div className="px-3 py-2.5 space-y-1.5">
              <label className="block text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: "rgba(255,255,255,0.35)" }}>
                Session Token <span style={{ color: "rgba(255,255,255,0.2)", fontWeight: 400 }}>(paste fresh JWT each session)</span>
              </label>
              <input
                type="password"
                value={sessionToken}
                onChange={e => setSessionToken(e.target.value)}
                disabled={running}
                placeholder="eyJhbGci… (grab from Network tab on higgsfield.ai)"
                className="w-full text-xs rounded-lg px-2.5 py-2 outline-none font-mono"
                style={{
                  background: sessionToken ? "rgba(34,197,94,0.06)" : "rgba(255,255,255,0.04)",
                  border: sessionToken ? "1px solid rgba(34,197,94,0.3)" : "1px solid rgba(255,255,255,0.1)",
                  color: "rgba(255,255,255,0.7)",
                }}
                data-testid="input-session-token"
              />
              {!hasToken && !sessionToken && (
                <p className="text-[10px]" style={{ color: "#EF4444" }}>
                  No saved token — paste one above to generate.
                </p>
              )}
              {sessionToken && (
                <p className="text-[10px]" style={{ color: "#22C55E" }}>
                  ✓ Session token ready — expires in ~5 min, paste fresh before each run.
                </p>
              )}
            </div>
          </GlassCard>

          {/* Generate button */}
          <button
            onClick={running ? stopPipeline : runPipeline}
            disabled={!hasToken && !sessionToken}
            data-testid="button-generate-reel"
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold transition-all"
            style={{
              background: running
                ? "rgba(239,68,68,0.15)"
                : (hasToken || sessionToken)
                ? "linear-gradient(135deg, rgba(168,85,247,0.8), rgba(79,140,255,0.8))"
                : "rgba(255,255,255,0.05)",
              color: running ? "#EF4444" : (hasToken || sessionToken) ? "#fff" : "rgba(255,255,255,0.3)",
              border: running ? "1px solid rgba(239,68,68,0.3)" : "none",
              cursor: (hasToken || sessionToken) ? "pointer" : "not-allowed",
            }}
          >
            {running ? (
              <><Loader2 size={15} className="animate-spin" /> Stop Pipeline</>
            ) : allDone ? (
              <><RefreshCw size={15} /> Generate Again</>
            ) : (
              <><Sparkles size={15} /> Generate Reel</>
            )}
          </button>

          {/* Steps */}
          <GlassCard>
            <div className="px-1 py-1 divide-y" style={{ divideColor: "rgba(255,255,255,0.05)" }}>
              {steps.map((step, i) => <StepRow key={step.id} step={step} index={i} />)}
            </div>
          </GlassCard>

          {/* Log output */}
          {logs.length > 0 && (
            <GlassCard>
              <div className="px-3 py-2 border-b" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
                <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.35)" }}>Log</p>
              </div>
              <ScrollArea className="h-32">
                <div className="px-3 py-2 space-y-0.5">
                  {logs.map((l, i) => (
                    <p key={i} className="text-[10px] font-mono leading-relaxed" style={{ color: "rgba(255,255,255,0.45)" }}>{l}</p>
                  ))}
                  <div ref={logEndRef} />
                </div>
              </ScrollArea>
            </GlassCard>
          )}
        </div>

        {/* Right panel: images + video */}
        <div className="flex-1 min-w-0 p-4 overflow-y-auto">
          {!running && images.length === 0 && !videoUrl && (
            <div className="flex flex-col items-center justify-center h-full gap-4"
              style={{ color: "rgba(255,255,255,0.2)" }}>
              <Film size={48} strokeWidth={1} />
              <div className="text-center">
                <p className="text-sm font-medium" style={{ color: "rgba(255,255,255,0.35)" }}>No reel generated yet</p>
                <p className="text-xs mt-1">Edit the brief and click Generate Reel</p>
              </div>
            </div>
          )}

          {running && images.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full gap-3"
              style={{ color: "rgba(255,255,255,0.3)" }}>
              <Loader2 size={32} className="animate-spin" style={{ color: "#A855F7" }} />
              <p className="text-sm">Pipeline running…</p>
            </div>
          )}

          {images.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <ImageIcon size={14} style={{ color: "rgba(255,255,255,0.4)" }} />
                <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.4)" }}>
                  NanoBanana 2 — {images.length} frames
                </span>
                {selectedIdx !== null && (
                  <span className="ml-auto text-[10px] px-2 py-0.5 rounded flex items-center gap-1"
                    style={{ background: "rgba(34,197,94,0.12)", color: "#22C55E", border: "1px solid rgba(34,197,94,0.25)" }}>
                    <Eye size={10} /> Claude selected #{selectedIdx + 1}
                  </span>
                )}
              </div>
              <ImageGrid images={images} selectedIdx={selectedIdx} />
            </div>
          )}

          {videoUrl && (
            <div className="mt-6 space-y-3">
              <div className="flex items-center gap-2">
                <Video size={14} style={{ color: "#A855F7" }} />
                <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.4)" }}>
                  Final Reel — Seedance 2.0
                </span>
                <a
                  href={videoUrl}
                  download="friday_reel.mp4"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-auto flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg transition-all"
                  style={{ background: "rgba(168,85,247,0.15)", color: "#A855F7", border: "1px solid rgba(168,85,247,0.25)" }}
                  data-testid="link-download-reel"
                >
                  <Download size={11} /> Download
                </a>
              </div>
              <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(168,85,247,0.3)" }}>
                <video
                  src={videoUrl}
                  controls
                  autoPlay
                  loop
                  className="w-full max-h-[60vh] object-contain"
                  style={{ background: "#000" }}
                  data-testid="video-final-reel"
                />
              </div>
              <div className="rounded-lg px-3 py-2 text-xs"
                style={{ background: "rgba(34,197,94,0.08)", color: "#22C55E", border: "1px solid rgba(34,197,94,0.2)" }}>
                <Zap size={11} className="inline mr-1.5" />
                Reel complete — Soul 2.0 character → NanoBanana 2 scene → Claude Vision selection → Seedance 2.0 animation
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
