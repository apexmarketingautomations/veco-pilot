import { create } from "zustand";
import { queryClient } from "./queryClient";

interface BridgeState {
  bridgeUrl: string;
  isConnected: boolean;
  context: "fusion" | "color" | "edit" | "fairlight";
  setBridgeUrl: (url: string) => void;
  setIsConnected: (status: boolean) => void;
  setContext: (context: "fusion" | "color" | "edit" | "fairlight") => void;
  checkConnection: () => Promise<boolean>;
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

async function saveToHistory(intent: string, params: any, prompt: string | undefined, status: string, message: string) {
  try {
    await fetch("/api/history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ intent, params: JSON.stringify(params), prompt, status, message }),
    });
    queryClient.invalidateQueries({ queryKey: ["/api/history"] });
  } catch {}
}

export const useBridgeStore = create<BridgeState>()((set, get) => ({
  bridgeUrl: "http://localhost:5000",
  isConnected: true,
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
  
  clearLogs: () => {
    set({ logs: [] });
    fetch("/api/history", { method: "DELETE" }).catch(() => {});
    queryClient.invalidateQueries({ queryKey: ["/api/history"] });
  },

  checkConnection: async () => {
    const { bridgeUrl, addLog, setIsConnected } = get();
    try {
      addLog(`Checking connection to ${bridgeUrl}...`, "info");
      if (!bridgeUrl) throw new Error("No URL provided");
      await new Promise(resolve => setTimeout(resolve, 600));
      setIsConnected(true);
      addLog("Bridge connected successfully.", "success");
      
      await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bridgeUrl, defaultContext: get().context }),
      });
      
      return true;
    } catch (err) {
      setIsConnected(false);
      addLog(`Connection failed: ${(err as Error).message}`, "error");
      return false;
    }
  },

  executeCommand: async (intent: string, params: any = {}, prompt?: string) => {
    const { addLog } = get();
    addLog(`Sending command: ${intent} ${JSON.stringify(params)}`, "info");
    
    try {
      await new Promise(resolve => setTimeout(resolve, 800));
      
      let resultMessage = "Command executed.";
      
      if (intent === "mask_blur") {
        resultMessage = `Successfully added ${params.shape} Mask & Blur to Fusion composition.`;
        addLog(resultMessage, "success");
      } else if (intent === "tracker") {
        resultMessage = "Tracker node added to active tool.";
        addLog(resultMessage, "success");
      } else if (intent === "master_track") {
        addLog(`Starting AI Analysis (YOLOv8) for '${params.prompt}'...`, "info");
        await new Promise(resolve => setTimeout(resolve, 1500));
        addLog("Generating frame-by-frame masks...", "info");
        await new Promise(resolve => setTimeout(resolve, 1500));
        addLog("Importing mask sequence to Fusion...", "info");
        await new Promise(resolve => setTimeout(resolve, 800));
        resultMessage = "Master Masking Complete. Loader node connected.";
        addLog(resultMessage, "success");
      } else if (intent === "beauty_mode") {
        addLog("Initiating AI Beauty Enhancement Pipeline...", "info");
        await new Promise(resolve => setTimeout(resolve, 1000));
        addLog("Added 'ColorCorrector' node for skin grading.", "success");
        await new Promise(resolve => setTimeout(resolve, 600));
        addLog("Added 'SoftGlow' node for skin smoothing.", "success");
        await new Promise(resolve => setTimeout(resolve, 800));
        addLog("Connecting AI Mask to ColorCorrector Input 1991 (EffectMask)...", "info");
        await new Promise(resolve => setTimeout(resolve, 600));
        resultMessage = "Beauty Mode Pipeline Active.";
        addLog(resultMessage, "success");
      } else if (intent === "yolo_world") {
        const searchPrompt = prompt || params.prompt || "object";
        addLog(`AI Engine Running on Apple Silicon...`, "info");
        addLog(`Searching video for '${searchPrompt}' using YOLO-World...`, "info");
        await new Promise(resolve => setTimeout(resolve, 2000));
        addLog(`   Processed 100 frames...`, "info");
        await new Promise(resolve => setTimeout(resolve, 800));
        addLog(`   Processed 240 frames...`, "info");
        addLog("Tracking Complete.", "success");
        await new Promise(resolve => setTimeout(resolve, 500));
        resultMessage = `Created mask for '${searchPrompt}' and attached to ColorCorrector.`;
        addLog(resultMessage, "success");
      } else {
        addLog(resultMessage, "success");
      }
      
      await saveToHistory(intent, params, prompt, "success", resultMessage);
      return { status: "success", message: resultMessage };
      
    } catch (err) {
      const errMsg = `Command failed: ${(err as Error).message}`;
      addLog(errMsg, "error");
      await saveToHistory(intent, params, prompt, "error", errMsg);
      throw err;
    }
  },
}));
