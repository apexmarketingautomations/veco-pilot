import { useBridgeStore, LogEntry } from "@/lib/bridge-store";
import { useQuery } from "@tanstack/react-query";
import { ScrollArea } from "@/components/ui/scroll-area";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { CheckCircle2, XCircle, Info, Trash2, Terminal } from "lucide-react";

function LogBlock({ log }: { log: LogEntry }) {
  const icon =
    log.type === "success" ? (
      <CheckCircle2 className="w-3.5 h-3.5" style={{ color: "#22C55E" }} />
    ) : log.type === "error" ? (
      <XCircle className="w-3.5 h-3.5" style={{ color: "#EF4444" }} />
    ) : (
      <Info className="w-3.5 h-3.5" style={{ color: "#6AA6FF" }} />
    );

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-lg p-2.5 space-y-1"
      style={{
        backgroundColor: "rgba(255,255,255,0.03)",
        border: "1px solid rgba(255,255,255,0.05)",
      }}
    >
      <div className="flex items-start gap-2">
        <span className="mt-0.5 shrink-0">{icon}</span>
        <div className="flex-1 min-w-0">
          <p
            className="text-xs leading-snug break-words"
            style={{ color: "rgba(255,255,255,0.80)" }}
          >
            {log.message}
          </p>
          <p
            className="text-[10px] font-mono mt-0.5"
            style={{ color: "rgba(255,255,255,0.30)" }}
          >
            {format(log.timestamp, "HH:mm:ss")}
          </p>
        </div>
      </div>
    </motion.div>
  );
}

interface CommandHistoryEntry {
  id: string;
  intent: string;
  result: string | null;
  createdAt: string;
}

export function InspectorPanel() {
  const { logs, clearLogs } = useBridgeStore();

  const { data: history = [] } = useQuery<CommandHistoryEntry[]>({
    queryKey: ["/api/history"],
    queryFn: () => fetch("/api/history").then((r) => r.json()),
    refetchInterval: 5000,
  });

  return (
    <aside
      data-testid="inspector-panel"
      className="w-[340px] shrink-0 flex flex-col border-l h-full overflow-hidden"
      style={{
        backgroundColor: "#0F1623",
        borderColor: "rgba(255,255,255,0.06)",
      }}
    >
      <div
        className="shrink-0 px-4 py-3 flex items-center justify-between border-b"
        style={{ borderColor: "rgba(255,255,255,0.06)" }}
      >
        <div className="flex items-center gap-2">
          <Terminal className="w-3.5 h-3.5" style={{ color: "rgba(255,255,255,0.40)" }} />
          <span
            className="text-xs font-semibold uppercase tracking-wider"
            style={{ color: "rgba(255,255,255,0.55)" }}
          >
            Inspector
          </span>
        </div>
        <button
          data-testid="btn-clear-logs"
          onClick={clearLogs}
          className="flex items-center gap-1 text-[10px] font-mono transition-colors hover:opacity-80"
          style={{ color: "rgba(255,255,255,0.30)" }}
        >
          <Trash2 className="w-3 h-3" />
          Clear
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
        <div
          className="px-3 py-2 text-[10px] font-mono uppercase tracking-widest"
          style={{ color: "rgba(255,255,255,0.25)" }}
        >
          System Log — {logs.length} entries
        </div>

        <ScrollArea className="flex-1 px-3 pb-2">
          <div className="space-y-1.5">
            {logs.length === 0 && (
              <p
                className="text-center py-10 text-xs italic"
                style={{ color: "rgba(255,255,255,0.25)" }}
              >
                No activity yet
              </p>
            )}
            {logs.map((log) => (
              <LogBlock key={log.id} log={log} />
            ))}
          </div>
        </ScrollArea>
      </div>

      {history.length > 0 && (
        <div
          className="shrink-0 border-t"
          style={{ borderColor: "rgba(255,255,255,0.06)" }}
        >
          <div
            className="px-3 py-2 text-[10px] font-mono uppercase tracking-widest"
            style={{ color: "rgba(255,255,255,0.25)" }}
          >
            Command History
          </div>
          <ScrollArea style={{ maxHeight: 160 }}>
            <div className="px-3 pb-3 space-y-1">
              {history.slice(0, 10).map((item) => (
                <div
                  key={item.id}
                  data-testid={`history-item-${item.id}`}
                  className="flex items-center gap-2 px-2 py-1.5 rounded-md"
                  style={{ backgroundColor: "rgba(255,255,255,0.02)" }}
                >
                  <span
                    className="text-[10px] font-mono truncate flex-1"
                    style={{ color: "rgba(255,255,255,0.55)" }}
                  >
                    {item.intent}
                  </span>
                  <span
                    className="text-[10px] shrink-0"
                    style={{ color: "rgba(255,255,255,0.25)" }}
                  >
                    {format(new Date(item.createdAt), "HH:mm")}
                  </span>
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>
      )}
    </aside>
  );
}
