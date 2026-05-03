import { useQuery } from "@tanstack/react-query";
import { useBridgeStore } from "@/lib/bridge-store";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Cpu,
  Film,
  Layers,
  Monitor,
  Palette,
  Edit3,
  SkipBack,
  SkipForward,
  Play,
  RefreshCw,
  Loader2,
  AlertTriangle,
  FolderOpen,
  Clock,
} from "lucide-react";
import { useState } from "react";

interface ResolveState {
  connected: boolean;
  project_name?: string;
  timeline_name?: string;
  current_page?: string;
  fps?: number;
  width?: number;
  height?: number;
  duration_frames?: number;
}

interface QuickAction {
  id: string;
  label: string;
  description: string;
  icon: React.ComponentType<any>;
  intent: string;
  params?: Record<string, any>;
  color: string;
  accentColor: string;
}

const QUICK_ACTIONS: QuickAction[] = [
  {
    id: "switch-color",
    label: "Color Page",
    description: "Switch Resolve to Color grading page",
    icon: Palette,
    intent: "switch_page",
    params: { page: "color" },
    color: "rgba(251,146,60,0.10)",
    accentColor: "#FB923C",
  },
  {
    id: "switch-edit",
    label: "Edit Page",
    description: "Switch Resolve to Edit page",
    icon: Edit3,
    intent: "switch_page",
    params: { page: "edit" },
    color: "rgba(79,140,255,0.10)",
    accentColor: "#6AA6FF",
  },
  {
    id: "switch-fusion",
    label: "Fusion Page",
    description: "Switch Resolve to Fusion VFX page",
    icon: Layers,
    intent: "switch_page",
    params: { page: "fusion" },
    color: "rgba(168,85,247,0.10)",
    accentColor: "#A855F7",
  },
  {
    id: "switch-deliver",
    label: "Deliver Page",
    description: "Switch Resolve to Deliver (render) page",
    icon: Play,
    intent: "switch_page",
    params: { page: "deliver" },
    color: "rgba(34,197,94,0.10)",
    accentColor: "#22C55E",
  },
  {
    id: "go-to-start",
    label: "Go to Start",
    description: "Move playhead to beginning of timeline",
    icon: SkipBack,
    intent: "go_to_start",
    params: {},
    color: "rgba(234,179,8,0.10)",
    accentColor: "#EAB308",
  },
  {
    id: "go-to-end",
    label: "Go to End",
    description: "Move playhead to end of timeline",
    icon: SkipForward,
    intent: "go_to_end",
    params: {},
    color: "rgba(234,179,8,0.10)",
    accentColor: "#EAB308",
  },
  {
    id: "render-timeline",
    label: "Render Timeline",
    description: "Trigger render of the current timeline",
    icon: Film,
    intent: "render_current_timeline",
    params: {},
    color: "rgba(239,68,68,0.10)",
    accentColor: "#EF4444",
  },
  {
    id: "refresh-state",
    label: "Refresh State",
    description: "Re-read Resolve project and timeline info",
    icon: RefreshCw,
    intent: "get_project_info",
    params: {},
    color: "rgba(20,184,166,0.10)",
    accentColor: "#14B8A6",
  },
];

function StatCard({ label, value, icon: Icon, accent }: {
  label: string;
  value: string;
  icon: React.ComponentType<any>;
  accent: string;
}) {
  return (
    <div
      className="flex items-center gap-3 p-3 rounded-xl"
      style={{
        backgroundColor: "rgba(15,22,35,0.75)",
        border: "1px solid rgba(255,255,255,0.06)",
      }}
    >
      <div
        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
        style={{ backgroundColor: `${accent}18`, border: `1px solid ${accent}30` }}
      >
        <Icon className="w-4 h-4" style={{ color: accent }} />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-mono uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.35)" }}>
          {label}
        </p>
        <p className="text-sm font-semibold truncate" style={{ color: "rgba(255,255,255,0.85)" }}>
          {value}
        </p>
      </div>
    </div>
  );
}

function ActionButton({ action, onRun, loading }: {
  action: QuickAction;
  onRun: (action: QuickAction) => void;
  loading: boolean;
}) {
  const Icon = action.icon;
  return (
    <motion.button
      data-testid={`btn-resolve-op-${action.id}`}
      onClick={() => onRun(action)}
      disabled={loading}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.97 }}
      transition={{ duration: 0.15 }}
      className="flex flex-col items-start gap-2 p-4 rounded-xl text-left transition-all disabled:opacity-40"
      style={{
        backgroundColor: action.color,
        border: `1px solid ${action.accentColor}25`,
        boxShadow: `0 1px 3px rgba(0,0,0,0.4)`,
      }}
    >
      <div
        className="w-8 h-8 rounded-lg flex items-center justify-center"
        style={{ backgroundColor: `${action.accentColor}18`, border: `1px solid ${action.accentColor}30` }}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin" style={{ color: action.accentColor }} />
        ) : (
          <Icon className="w-4 h-4" style={{ color: action.accentColor }} />
        )}
      </div>
      <div className="min-w-0 w-full">
        <p className="text-sm font-semibold" style={{ color: "rgba(255,255,255,0.85)" }}>
          {action.label}
        </p>
        <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: "rgba(255,255,255,0.40)" }}>
          {action.description}
        </p>
      </div>
    </motion.button>
  );
}

export default function ResolveOpsPage() {
  const { isConnected, executeCommand } = useBridgeStore();
  const { toast } = useToast();
  const [loadingAction, setLoadingAction] = useState<string | null>(null);

  const { data: resolveState, isLoading: stateLoading, refetch } = useQuery<ResolveState>({
    queryKey: ["/api/resolve/state"],
    queryFn: () => fetch("/api/resolve/state").then((r) => r.json()),
    refetchInterval: isConnected ? 3000 : false,
  });

  const connected = resolveState?.connected && isConnected;

  const handleAction = async (action: QuickAction) => {
    if (!isConnected) {
      toast({ title: "Bridge offline", description: "Connect your bridge first.", variant: "destructive" });
      return;
    }
    setLoadingAction(action.id);
    try {
      const result = await executeCommand(action.intent, action.params);
      if (result?.status === "success" || result?.status === "ok") {
        toast({ title: action.label, description: result.message || "Done." });
        refetch();
      } else {
        toast({
          title: action.label,
          description: result?.message || "Command sent (check Resolve).",
        });
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoadingAction(null);
    }
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto p-6 space-y-5">
      <div className="flex items-center gap-3">
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center"
          style={{ background: "linear-gradient(135deg, rgba(79,140,255,0.3), rgba(79,140,255,0.1))", border: "1px solid rgba(79,140,255,0.3)" }}
        >
          <Cpu className="w-4 h-4" style={{ color: "#6AA6FF" }} />
        </div>
        <div>
          <h1 className="text-base font-bold" style={{ color: "rgba(255,255,255,0.92)" }}>Resolve Ops</h1>
          <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.40)" }}>
            Live project controls · dispatched to your local DaVinci Resolve
          </p>
        </div>
      </div>

      {!isConnected && (
        <div
          className="flex items-center gap-3 px-4 py-3 rounded-xl"
          style={{ backgroundColor: "rgba(234,179,8,0.08)", border: "1px solid rgba(234,179,8,0.20)" }}
          data-testid="alert-resolve-offline"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: "#EAB308" }} />
          <p className="text-xs" style={{ color: "#EAB308" }}>
            Bridge offline — connect your local bridge in the sidebar to see live Resolve state.
          </p>
        </div>
      )}

      <div
        className="rounded-2xl overflow-hidden"
        style={{
          backgroundColor: "rgba(15,22,35,0.75)",
          border: "1px solid rgba(255,255,255,0.06)",
          backdropFilter: "blur(12px)",
        }}
      >
        <div
          className="flex items-center gap-2 px-4 py-3 border-b"
          style={{ borderColor: "rgba(255,255,255,0.06)" }}
        >
          <Monitor className="w-3.5 h-3.5" style={{ color: "rgba(255,255,255,0.40)" }} />
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.55)" }}>
            Resolve State
          </span>
          {stateLoading && <Loader2 className="w-3 h-3 animate-spin ml-1" style={{ color: "rgba(255,255,255,0.30)" }} />}
          <span
            className="ml-auto text-[10px] font-mono px-2 py-0.5 rounded-md"
            data-testid="status-resolve-connection"
            style={{
              backgroundColor: connected ? "rgba(34,197,94,0.12)" : "rgba(113,113,122,0.12)",
              color: connected ? "#22C55E" : "#71717A",
              border: `1px solid ${connected ? "rgba(34,197,94,0.25)" : "rgba(113,113,122,0.25)"}`,
            }}
          >
            {connected ? "live" : "offline"}
          </span>
        </div>

        <div className="p-4 grid grid-cols-2 gap-3">
          <StatCard
            label="Project"
            value={resolveState?.project_name ?? (connected ? "Loading…" : "—")}
            icon={FolderOpen}
            accent="#6AA6FF"
          />
          <StatCard
            label="Timeline"
            value={resolveState?.timeline_name ?? (connected ? "Loading…" : "—")}
            icon={Film}
            accent="#A855F7"
          />
          <StatCard
            label="Current Page"
            value={resolveState?.current_page ?? (connected ? "Loading…" : "—")}
            icon={Monitor}
            accent="#22C55E"
          />
          <StatCard
            label="Resolution"
            value={
              resolveState?.width && resolveState?.height
                ? `${resolveState.width}×${resolveState.height}`
                : connected ? "Loading…" : "—"
            }
            icon={Layers}
            accent="#FB923C"
          />
          {resolveState?.fps != null && (
            <StatCard
              label="Frame Rate"
              value={`${resolveState.fps} fps`}
              icon={Clock}
              accent="#EAB308"
            />
          )}
        </div>
      </div>

      <div
        className="rounded-2xl overflow-hidden"
        style={{
          backgroundColor: "rgba(15,22,35,0.75)",
          border: "1px solid rgba(255,255,255,0.06)",
          backdropFilter: "blur(12px)",
        }}
      >
        <div
          className="flex items-center gap-2 px-4 py-3 border-b"
          style={{ borderColor: "rgba(255,255,255,0.06)" }}
        >
          <Play className="w-3.5 h-3.5" style={{ color: "rgba(255,255,255,0.40)" }} />
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.55)" }}>
            Quick Actions
          </span>
          {!isConnected && (
            <span className="ml-auto text-[10px]" style={{ color: "rgba(255,255,255,0.30)" }}>
              Connect bridge to enable
            </span>
          )}
        </div>

        <div className="p-4 grid grid-cols-2 gap-3">
          {QUICK_ACTIONS.map((action) => (
            <ActionButton
              key={action.id}
              action={action}
              onRun={handleAction}
              loading={loadingAction === action.id}
            />
          ))}
        </div>
      </div>

      <p
        className="text-[10px] leading-relaxed text-center pb-2"
        style={{ color: "rgba(255,255,255,0.20)" }}
      >
        Commands are proxied to your local bridge → DaVinci Resolve scripting API.
        Resolve must be open on your machine.
      </p>
    </div>
  );
}
