import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Activity, CheckCircle2, XCircle, Clock, Film, UserRound, Zap, TrendingUp } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { format } from "date-fns";

interface CommandHistoryEntry {
  id: string;
  intent: string;
  params: string;
  status: string;
  message: string | null;
  createdAt: string;
}

interface PipelineJob {
  id: string;
  title: string;
  status: string;
  createdAt: string;
}

interface FaceSwapJob {
  id: string;
  status: string;
  createdAt: string;
}

function StatCard({ label, value, sub, icon: Icon, accent }: {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ComponentType<any>;
  accent: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-4 rounded-2xl flex items-center gap-4"
      style={{
        backgroundColor: "rgba(15,22,35,0.75)",
        border: "1px solid rgba(255,255,255,0.06)",
        backdropFilter: "blur(12px)",
      }}
    >
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
        style={{ backgroundColor: `${accent}18`, border: `1px solid ${accent}30` }}
      >
        <Icon className="w-5 h-5" style={{ color: accent }} />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-mono uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.35)" }}>{label}</p>
        <p className="text-2xl font-bold leading-tight" style={{ color: "rgba(255,255,255,0.92)" }}>{value}</p>
        {sub && <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.40)" }}>{sub}</p>}
      </div>
    </motion.div>
  );
}

function IntentBar({ intent, count, max, accent }: { intent: string; count: number; max: number; accent: string }) {
  const pct = max > 0 ? (count / max) * 100 : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-mono truncate" style={{ color: "rgba(255,255,255,0.65)" }}>{intent}</span>
        <span className="text-[10px] font-mono shrink-0 ml-2" style={{ color: "rgba(255,255,255,0.35)" }}>{count}×</span>
      </div>
      <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: "rgba(255,255,255,0.06)" }}>
        <motion.div
          className="h-full rounded-full"
          style={{ background: accent }}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        />
      </div>
    </div>
  );
}

export default function AnalyticsPage() {
  const { data: history = [] } = useQuery<CommandHistoryEntry[]>({
    queryKey: ["/api/history"],
    queryFn: () => fetch("/api/history?limit=200").then(r => r.json()),
    refetchInterval: 10000,
  });

  const { data: pipelineJobs = [] } = useQuery<PipelineJob[]>({
    queryKey: ["/api/pipeline/jobs"],
    queryFn: () => fetch("/api/pipeline/jobs?limit=200").then(r => r.json()),
    refetchInterval: 10000,
  });

  const { data: faceSwapJobs = [] } = useQuery<FaceSwapJob[]>({
    queryKey: ["/api/face-swap/jobs"],
    queryFn: () => fetch("/api/face-swap/jobs?limit=200").then(r => r.json()),
    refetchInterval: 10000,
  });

  const successCount = history.filter(h => h.status === "success").length;
  const errorCount = history.filter(h => h.status === "error").length;
  const successRate = history.length > 0 ? Math.round((successCount / history.length) * 100) : 0;

  const intentCounts: Record<string, number> = {};
  history.forEach(h => { intentCounts[h.intent] = (intentCounts[h.intent] || 0) + 1; });
  const topIntents = Object.entries(intentCounts).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const maxIntentCount = topIntents[0]?.[1] ?? 1;

  const pipelineDone = pipelineJobs.filter(j => j.status === "complete").length;
  const pipelineFailed = pipelineJobs.filter(j => j.status === "failed").length;
  const faceSwapDone = faceSwapJobs.filter(j => j.status === "done").length;

  const accentColors = [
    "linear-gradient(90deg,#4F8CFF,#6AA6FF)",
    "linear-gradient(90deg,#A855F7,#C084FC)",
    "linear-gradient(90deg,#22C55E,#4ADE80)",
    "linear-gradient(90deg,#FB923C,#FCD34D)",
    "linear-gradient(90deg,#EF4444,#F97316)",
    "linear-gradient(90deg,#14B8A6,#2DD4BF)",
    "linear-gradient(90deg,#EC4899,#F472B6)",
    "linear-gradient(90deg,#84CC16,#A3E635)",
  ];

  return (
    <div className="flex flex-col h-full overflow-y-auto p-6 space-y-5">
      <div className="flex items-center gap-3">
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center"
          style={{ background: "linear-gradient(135deg,rgba(79,140,255,0.3),rgba(79,140,255,0.1))", border: "1px solid rgba(79,140,255,0.3)" }}
        >
          <Activity className="w-4 h-4" style={{ color: "#6AA6FF" }} />
        </div>
        <div>
          <h1 className="text-base font-bold" style={{ color: "rgba(255,255,255,0.92)" }}>Analytics</h1>
          <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.40)" }}>
            Command history · Pipeline stats · Face Swap metrics
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <StatCard label="Total Commands" value={history.length} icon={Zap} accent="#6AA6FF" sub={`${successCount} succeeded`} />
        <StatCard label="Success Rate" value={`${successRate}%`} icon={TrendingUp} accent="#22C55E" sub={`${errorCount} errors`} />
        <StatCard label="Pipeline Renders" value={pipelineJobs.length} icon={Film} accent="#FB923C" sub={`${pipelineDone} complete · ${pipelineFailed} failed`} />
        <StatCard label="Face Swaps" value={faceSwapJobs.length} icon={UserRound} accent="#A855F7" sub={`${faceSwapDone} done`} />
      </div>

      {topIntents.length > 0 && (
        <div
          className="rounded-2xl p-5 space-y-4"
          style={{ backgroundColor: "rgba(15,22,35,0.75)", border: "1px solid rgba(255,255,255,0.06)", backdropFilter: "blur(12px)" }}
        >
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.40)" }}>
            Most Used Scripts
          </p>
          <div className="space-y-3">
            {topIntents.map(([intent, count], i) => (
              <IntentBar key={intent} intent={intent} count={count} max={maxIntentCount} accent={accentColors[i % accentColors.length]} />
            ))}
          </div>
        </div>
      )}

      <div
        className="rounded-2xl overflow-hidden flex-1"
        style={{ backgroundColor: "rgba(15,22,35,0.75)", border: "1px solid rgba(255,255,255,0.06)", backdropFilter: "blur(12px)", minHeight: 200 }}
      >
        <div className="flex items-center gap-2 px-4 py-3 border-b" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
          <Clock className="w-3.5 h-3.5" style={{ color: "rgba(255,255,255,0.40)" }} />
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.55)" }}>
            Recent Activity
          </span>
          <span className="ml-auto text-[10px] font-mono" style={{ color: "rgba(255,255,255,0.30)" }}>
            last {history.length} commands
          </span>
        </div>

        <ScrollArea style={{ maxHeight: 300 }}>
          {history.length === 0 ? (
            <div className="flex items-center justify-center h-24">
              <p className="text-xs" style={{ color: "rgba(255,255,255,0.25)" }}>No command history yet.</p>
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: "rgba(255,255,255,0.04)" }}>
              {history.slice(0, 50).map(entry => (
                <div
                  key={entry.id}
                  data-testid={`analytics-history-${entry.id}`}
                  className="flex items-center gap-3 px-4 py-2.5"
                >
                  {entry.status === "success"
                    ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: "#22C55E" }} />
                    : <XCircle className="w-3.5 h-3.5 shrink-0" style={{ color: "#EF4444" }} />
                  }
                  <span className="text-[11px] font-mono flex-1 truncate" style={{ color: "rgba(255,255,255,0.70)" }}>
                    {entry.intent}
                  </span>
                  {entry.message && (
                    <span className="text-[10px] truncate max-w-[140px]" style={{ color: "rgba(255,255,255,0.35)" }}>
                      {entry.message}
                    </span>
                  )}
                  <span className="text-[10px] font-mono shrink-0" style={{ color: "rgba(255,255,255,0.25)" }}>
                    {format(new Date(entry.createdAt), "MM/dd HH:mm")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </div>
    </div>
  );
}
