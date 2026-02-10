import { create } from "zustand";
import { persist } from "zustand/middleware";

interface BridgeState {
  bridgeUrl: string;
  isConnected: boolean;
  context: "fusion" | "color" | "edit" | "fairlight";
  setBridgeUrl: (url: string) => void;
  setIsConnected: (status: boolean) => void;
  setContext: (context: "fusion" | "color" | "edit" | "fairlight") => void;
  checkConnection: () => Promise<boolean>;
  executeCommand: (intent: string, params?: any) => Promise<any>;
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
      bridgeUrl: "http://localhost:5000",
      isConnected: false,
      context: "fusion",
      logs: [],
      
      setBridgeUrl: (url: string) => set({ bridgeUrl: url }),
      setIsConnected: (status: boolean) => set({ isConnected: status }),
      setContext: (context) => set({ context }),
      
      addLog: (message: string, type: "info" | "success" | "error" = "info") => {
        const entry: LogEntry = {
          id: Math.random().toString(36).substring(7),
          timestamp: Date.now(),
          message,
          type
        };
        set((state) => ({ logs: [entry, ...state.logs].slice(0, 50) }));
      },
      
      clearLogs: () => set({ logs: [] }),

      checkConnection: async () => {
        const { bridgeUrl, addLog, setIsConnected } = get();
        try {
          addLog(`Checking connection to ${bridgeUrl}...`, "info");
          
          if (!bridgeUrl) throw new Error("No URL provided");
          
          // Simulate latency
          await new Promise(resolve => setTimeout(resolve, 600));
          
          setIsConnected(true);
          addLog("Bridge connected successfully.", "success");
          return true;
        } catch (err) {
          setIsConnected(false);
          addLog(`Connection failed: ${(err as Error).message}`, "error");
          return false;
        }
      },

      executeCommand: async (intent: string, params: any = {}) => {
        const { addLog } = get();
        addLog(`Sending command: ${intent} ${JSON.stringify(params)}`, "info");
        
        try {
          // Mock response
          await new Promise(resolve => setTimeout(resolve, 800));
          
          if (intent === "mask_blur") {
             addLog(`Successfully added ${params.shape} Mask & Blur to Fusion composition.`, "success");
             return { status: "success", message: "Mask added" };
          } else if (intent === "tracker") {
             addLog("Tracker node added to active tool.", "success");
             return { status: "success", message: "Tracker added" };
          } else if (intent === "master_track") {
             addLog(`Starting AI Analysis (YOLOv8) for '${params.prompt}'...`, "info");
             await new Promise(resolve => setTimeout(resolve, 1500)); // Simulate processing time
             addLog("Generating frame-by-frame masks...", "info");
             await new Promise(resolve => setTimeout(resolve, 1500));
             addLog("Importing mask sequence to Fusion...", "info");
             await new Promise(resolve => setTimeout(resolve, 800));
             addLog("Master Masking Complete. Loader node connected.", "success");
             return { status: "success", message: "Master Masking Complete" };
          }
          
          addLog("Command executed.", "success");
          return { status: "success" };
          
        } catch (err) {
          addLog(`Command failed: ${(err as Error).message}`, "error");
          throw err;
        }
      },
    }),
    {
      name: "resolve-bridge-storage",
      partialize: (state) => ({ bridgeUrl: state.bridgeUrl }),
    }
  )
);
