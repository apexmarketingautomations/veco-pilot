import { useRef, useEffect } from "react";
import { useBridgeStore, LogEntry } from "@/lib/bridge-store";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Terminal, Trash2, Clock } from "lucide-react";
import { format } from "date-fns";

export function ConsoleOutput() {
  const { logs, clearLogs } = useBridgeStore();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [logs]);

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a] border border-border rounded-lg overflow-hidden shadow-inner">
      <div className="flex items-center justify-between px-4 py-2 bg-muted/20 border-b border-border">
        <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
          <Terminal className="w-3.5 h-3.5" />
          <span>SYSTEM LOG</span>
        </div>
        <button 
          onClick={clearLogs}
          className="text-xs text-muted-foreground hover:text-destructive transition-colors flex items-center gap-1"
        >
          <Trash2 className="w-3 h-3" />
          Clear
        </button>
      </div>
      <ScrollArea className="flex-1 p-4 font-mono text-xs">
        <div className="space-y-2">
          {logs.length === 0 && (
            <div className="text-muted-foreground/40 italic text-center py-8">
              No activity recorded...
            </div>
          )}
          {logs.map((log) => (
            <LogLine key={log.id} log={log} />
          ))}
          <div ref={bottomRef} />
        </div>
      </ScrollArea>
    </div>
  );
}

function LogLine({ log }: { log: LogEntry }) {
  const typeStyles = {
    info: "text-blue-400",
    success: "text-emerald-400",
    error: "text-rose-400",
  };

  return (
    <div className="flex gap-3 group animate-in fade-in slide-in-from-left-2 duration-200">
      <span className="text-muted-foreground/40 shrink-0 select-none">
        {format(log.timestamp, "HH:mm:ss")}
      </span>
      <span className={`break-all ${typeStyles[log.type] || "text-foreground"}`}>
        {log.type === "error" ? "ERROR: " : "> "}
        {log.message}
      </span>
    </div>
  );
}
