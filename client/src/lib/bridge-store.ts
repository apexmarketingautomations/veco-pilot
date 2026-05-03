import { create } from "zustand";
import { persist } from "zustand/middleware";
import { queryClient } from "./queryClient";

interface BridgeState {
  bridgeUrl: string;
  isConnected: boolean;
  context: "fusion" | "color" | "edit" | "fairlight" | "blender";
  setBridgeUrl: (url: string) => void;
  setIsConnected: (status: boolean) => void;
  setContext: (context: "fusion" | "color" | "edit" | "fairlight" | "blender") => void;
  checkConnection: () => Promise<boolean>;
  initialize: () => void;
  executeCommand: (intent: string, params?: any, prompt?: string) => Promise<any>;
  logs: LogEntry[];
  addLog: (message: string, type?: "info" | "success" | "error") => void;
  clearLogs: () => void;
}

export interface LogEntry {
  id: string;
  timestamp: number;
  message: string;
  type: "info" | "success" | "error";
}

export const useBridgeStore = create<BridgeState>()(
  persist(
    (set, get) => ({
      bridgeUrl: "",
      isConnected: false,
      context: "fusion",
      logs: [],

      setBridgeUrl: (url: string) => set({ bridgeUrl: url }),
      setIsConnected: (status: boolean) => set({ isConnected: status }),
      setContext: (context) => set({ context }),

      initialize: () => {
        const { bridgeUrl, checkConnection } = get();
        if (bridgeUrl) {
          checkConnection();
        }
      },

      addLog: (message: string, type: "info" | "success" | "error" = "info") => {
        const entry: LogEntry = {
          id: Math.random().toString(36).substring(7),
          timestamp: Date.now(),
          message,
          type,
        };
        set((state) => ({ logs: [entry, ...state.logs].slice(0, 100) }));
      },

      clearLogs: () => {
        set({ logs: [] });
        fetch("/api/history", { method: "DELETE" }).catch(() => {});
        queryClient.invalidateQueries({ queryKey: ["/api/history"] });
      },

      checkConnection: async () => {
        const { bridgeUrl, addLog, setIsConnected } = get();
        try {
          addLog(`Checking connection to ${bridgeUrl}...`, "info");
          if (!bridgeUrl) throw new Error("No bridge URL configured");

          await fetch("/api/settings", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ bridgeUrl, defaultContext: get().context }),
          });

          const res = await fetch("/api/bridge/health");
          const data = await res.json();

          if (data.status === "online") {
            setIsConnected(true);
            const resolveStatus = data.resolve_connected ? "Resolve connected" : "Demo mode";
            addLog(`Bridge online (${resolveStatus}).`, "success");
            return true;
          } else {
            throw new Error(data.message || "Bridge offline");
          }
        } catch (err) {
          setIsConnected(false);
          addLog(`Connection failed: ${(err as Error).message}`, "error");
          return false;
        }
      },

      executeCommand: async (intent: string, params: any = {}, prompt?: string) => {
        const { addLog, isConnected } = get();
        const payload = { intent, ...params, ...(prompt ? { prompt } : {}) };

        const formatValue = (v: any): string => {
          if (Array.isArray(v)) return `[${v.map(formatValue).join(", ")}]`;
          if (v !== null && typeof v === "object") {
            const inner = Object.entries(v).map(([k, val]) => `${k}: ${formatValue(val)}`).join(", ");
            return `{${inner}}`;
          }
          return String(v);
        };
        const paramsStr = Object.keys(params).length > 0
          ? ` — ${Object.entries(params).map(([k, v]) => `${k}: ${formatValue(v)}`).join(", ")}`
          : "";
        addLog(`Sending: ${intent}${paramsStr}`, "info");

        if (!isConnected) {
          addLog("Not connected to bridge. Configure your Ngrok URL first.", "error");
          return { status: "error", message: "Not connected" };
        }

        try {
          const res = await fetch("/api/bridge/execute", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

          const data = await res.json();
          queryClient.invalidateQueries({ queryKey: ["/api/history"] });

          if (data.status === "success") {
            addLog(data.message, "success");
          } else {
            addLog(`Error: ${data.message}`, "error");
          }

          return data;
        } catch (err) {
          const errMsg = `Bridge request failed: ${(err as Error).message}`;
          addLog(errMsg, "error");
          return { status: "error", message: errMsg };
        }
      },
    }),
    {
      name: "bridge-store",
      partialize: (state) => ({ bridgeUrl: state.bridgeUrl, context: state.context }),
    }
  )
);
