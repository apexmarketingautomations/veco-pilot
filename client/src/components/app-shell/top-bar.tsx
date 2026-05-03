import { useBridgeStore } from "@/lib/bridge-store";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import type { PipelineJob } from "@shared/schema";

function PulseDot({ status }: { status: "online" | "degraded" | "offline" }) {
  const color =
    status === "online" ? "#22C55E" : status === "degraded" ? "#EAB308" : "#EF4444";
  return (
    <span className="relative flex items-center justify-center w-2 h-2">
      {status === "online" && (
        <span
          className="absolute inline-flex h-full w-full rounded-full animate-ping opacity-60"
          style={{ backgroundColor: color }}
        />
      )}
      <span
        className="relative inline-flex rounded-full w-2 h-2"
        style={{ backgroundColor: color }}
      />
    </span>
  );
}

interface PingResult {
  status: "online" | "degraded" | "offline";
  latency: number | null;
  message?: string;
}

export function TopBar() {
  const { isConnected } = useBridgeStore();
  const [, navigate] = useLocation();

  const { data: jobs = [] } = useQuery<PipelineJob[]>({
    queryKey: ["/api/pipeline/jobs"],
    queryFn: () => fetch("/api/pipeline/jobs").then((r) => r.json()),
    refetchInterval: 5000,
  });

  const { data: ping } = useQuery<PingResult>({
    queryKey: ["/api/bridge/ping"],
    queryFn: () => fetch("/api/bridge/ping").then((r) => r.json()),
    refetchInterval: 5000,
    enabled: isConnected,
  });

  const activeJobs = jobs.filter(
    (j) => j.status === "running" || j.status === "pending"
  ).length;

  const resolveStatus = isConnected ? "online" : "offline";

  const latencyStatus: "online" | "degraded" | "offline" =
    !isConnected ? "offline" : (ping?.status ?? "offline");

  const latencyLabel =
    !isConnected
      ? "Not connected"
      : ping?.latency != null
      ? `${ping.latency}ms`
      : "—";

  const latencyColor =
    latencyStatus === "online"
      ? "#22C55E"
      : latencyStatus === "degraded"
      ? "#EAB308"
      : "rgba(255,255,255,0.35)";

  return (
    <header
      data-testid="top-bar"
      className="h-12 shrink-0 flex items-center justify-between px-5 border-b"
      style={{
        backgroundColor: "#0B0F17",
        borderColor: "rgba(255,255,255,0.06)",
        zIndex: 50,
      }}
    >
      <div className="flex items-center gap-3">
        <div className="w-6 h-6 rounded-md bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center overflow-hidden shadow-sm">
          <img src="/resolve-bridge-logo.png" alt="Logo" className="w-full h-full object-cover opacity-90" />
        </div>
        <span
          className="font-bold text-sm tracking-tight"
          style={{ color: "rgba(255,255,255,0.92)" }}
          data-testid="text-app-name"
        >
          Resolve Bridge
        </span>
        <span
          className="text-[10px] font-mono px-1.5 py-0.5 rounded"
          style={{
            backgroundColor: "rgba(79,140,255,0.1)",
            color: "rgba(79,140,255,0.9)",
            border: "1px solid rgba(79,140,255,0.2)",
          }}
        >
          APEX
        </span>
      </div>

      <div className="flex items-center gap-5">
        <div
          className="flex items-center gap-2"
          data-testid="status-resolve-connection"
        >
          <PulseDot status={resolveStatus} />
          <span
            className="text-xs font-mono"
            style={{ color: "rgba(255,255,255,0.55)" }}
          >
            Resolve
          </span>
          <span
            className="text-xs font-mono"
            style={{
              color:
                resolveStatus === "online"
                  ? "#22C55E"
                  : "rgba(255,255,255,0.35)",
            }}
          >
            {resolveStatus === "online" ? "LIVE" : "OFFLINE"}
          </span>
        </div>

        <div
          className="w-px h-4"
          style={{ backgroundColor: "rgba(255,255,255,0.08)" }}
        />

        <button
          className="flex items-center gap-2 transition-opacity hover:opacity-80"
          data-testid="status-active-jobs"
          onClick={() => navigate("/pipeline")}
          title="Open Pipeline Studio"
        >
          <span
            className="text-xs font-mono"
            style={{ color: "rgba(255,255,255,0.55)" }}
          >
            Jobs
          </span>
          <span
            className="text-xs font-mono px-1.5 py-0.5 rounded"
            style={{
              backgroundColor:
                activeJobs > 0
                  ? "rgba(79,140,255,0.12)"
                  : "rgba(255,255,255,0.05)",
              color:
                activeJobs > 0
                  ? "#6AA6FF"
                  : "rgba(255,255,255,0.35)",
              border: `1px solid ${activeJobs > 0 ? "rgba(79,140,255,0.2)" : "rgba(255,255,255,0.06)"}`,
            }}
          >
            {activeJobs}
          </span>
        </button>

        <div
          className="w-px h-4"
          style={{ backgroundColor: "rgba(255,255,255,0.08)" }}
        />

        <div className="flex items-center gap-2" data-testid="status-latency">
          <PulseDot status={latencyStatus} />
          <span
            className="text-xs font-mono"
            style={{ color: "rgba(255,255,255,0.55)" }}
          >
            Latency
          </span>
          <span
            className="text-xs font-mono"
            style={{ color: latencyColor }}
            data-testid="text-latency-value"
          >
            {latencyLabel}
          </span>
        </div>
      </div>
    </header>
  );
}
