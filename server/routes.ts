import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertScriptSchema, insertCommandHistorySchema, insertBridgeSettingsSchema } from "@shared/schema";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // --- SCRIPTS ---
  app.get("/api/scripts", async (_req, res) => {
    const context = _req.query.context as string | undefined;
    const search = _req.query.search as string | undefined;

    if (search) {
      const results = await storage.searchScripts(search);
      return res.json(results);
    }
    if (context) {
      const results = await storage.getScriptsByContext(context);
      return res.json(results);
    }
    const all = await storage.getScripts();
    res.json(all);
  });

  app.post("/api/scripts", async (req, res) => {
    const parsed = insertScriptSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.message });
    }
    const script = await storage.createScript(parsed.data);
    res.status(201).json(script);
  });

  app.patch("/api/scripts/:id", async (req, res) => {
    const script = await storage.updateScript(req.params.id, req.body);
    if (!script) return res.status(404).json({ message: "Script not found" });
    res.json(script);
  });

  app.delete("/api/scripts/:id", async (req, res) => {
    await storage.deleteScript(req.params.id);
    res.status(204).send();
  });

  app.post("/api/scripts/:id/favorite", async (req, res) => {
    const script = await storage.toggleFavorite(req.params.id);
    if (!script) return res.status(404).json({ message: "Script not found" });
    res.json(script);
  });

  // --- COMMAND HISTORY ---
  app.get("/api/history", async (req, res) => {
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
    const history = await storage.getCommandHistory(limit);
    res.json(history);
  });

  app.post("/api/history", async (req, res) => {
    const parsed = insertCommandHistorySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.message });
    }
    const entry = await storage.createCommandHistory(parsed.data);
    res.status(201).json(entry);
  });

  app.delete("/api/history", async (_req, res) => {
    await storage.clearCommandHistory();
    res.status(204).send();
  });

  // --- BRIDGE SETTINGS ---
  app.get("/api/settings", async (_req, res) => {
    const settings = await storage.getBridgeSettings();
    res.json(settings);
  });

  app.patch("/api/settings", async (req, res) => {
    const parsed = insertBridgeSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.message });
    }
    const settings = await storage.updateBridgeSettings(parsed.data);
    res.json(settings);
  });

  // --- BRIDGE PROXY ---
  // Forwards commands from the dashboard to the user's local Python bridge
  // This avoids CORS issues since the server makes the request, not the browser
  app.post("/api/bridge/execute", async (req, res) => {
    const settings = await storage.getBridgeSettings();
    const bridgeUrl = settings.bridgeUrl;

    if (!bridgeUrl) {
      return res.status(400).json({ status: "error", message: "No bridge URL configured. Set it in settings." });
    }

    const { intent, ...params } = req.body;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 120000); // 2 min timeout for AI tasks

      const response = await fetch(`${bridgeUrl}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intent, ...params }),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      const data = await response.json();

      // Save to history
      await storage.createCommandHistory({
        intent,
        params: JSON.stringify(params),
        prompt: params.prompt || null,
        status: data.status || "success",
        message: data.message || "Executed",
      });

      res.json(data);
    } catch (err: any) {
      const message = err.name === "AbortError"
        ? "Request timed out. The AI task may still be running on your machine."
        : `Bridge unreachable at ${bridgeUrl}: ${err.message}`;

      await storage.createCommandHistory({
        intent,
        params: JSON.stringify(params),
        prompt: params.prompt || null,
        status: "error",
        message,
      });

      res.status(502).json({ status: "error", message });
    }
  });

  // Health check proxy
  app.get("/api/bridge/health", async (_req, res) => {
    const settings = await storage.getBridgeSettings();
    const bridgeUrl = settings.bridgeUrl;

    if (!bridgeUrl) {
      return res.json({ status: "offline", message: "No bridge URL configured" });
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);

      const response = await fetch(`${bridgeUrl}/health`, { signal: controller.signal });
      clearTimeout(timeout);

      const data = await response.json();
      res.json({ status: "online", ...data });
    } catch {
      res.json({ status: "offline", message: `Cannot reach ${bridgeUrl}` });
    }
  });

  return httpServer;
}
