import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertScriptSchema, insertCommandHistorySchema, insertBridgeSettingsSchema, insertPipelineJobSchema } from "@shared/schema";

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
  app.post("/api/bridge/execute", async (req, res) => {
    const settings = await storage.getBridgeSettings();
    const bridgeUrl = settings.bridgeUrl;

    if (!bridgeUrl) {
      return res.status(400).json({ status: "error", message: "No bridge URL configured. Set it in settings." });
    }

    const { intent, ...params } = req.body;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 120000);

      const response = await fetch(`${bridgeUrl}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intent, ...params }),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      const data = await response.json();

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

  // --- PIPELINE JOBS ---

  app.get("/api/pipeline/jobs", async (req, res) => {
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
    const jobs = await storage.getPipelineJobs(limit);
    res.json(jobs);
  });

  app.get("/api/pipeline/jobs/:id", async (req, res) => {
    const job = await storage.getPipelineJob(req.params.id);
    if (!job) return res.status(404).json({ message: "Job not found" });
    const events = await storage.getPipelineEvents(req.params.id);
    res.json({ ...job, events });
  });

  app.delete("/api/pipeline/jobs", async (_req, res) => {
    await storage.clearPipelineJobs();
    res.status(204).send();
  });

  // Trigger a new pipeline render job — proxies to the local bridge
  app.post("/api/pipeline/trigger", async (req, res) => {
    const settings = await storage.getBridgeSettings();
    const bridgeUrl = settings.bridgeUrl;

    const { title, composition } = req.body;
    if (!title) {
      return res.status(400).json({ message: "title is required" });
    }

    // Create a DB record immediately so the UI can show it
    const job = await storage.createPipelineJob({
      title,
      composition: composition || "HelloWorld",
      status: "pending",
      progress: 0,
    });

    if (!bridgeUrl) {
      await storage.updatePipelineJob(job.id, { status: "failed", error: "No bridge URL configured" });
      return res.status(400).json({ message: "No bridge URL configured" });
    }

    // Fire-and-forget: proxy to the bridge, update DB as status changes
    (async () => {
      try {
        await storage.updatePipelineJob(job.id, { status: "running" });
        await storage.createPipelineEvent({
          jobId: job.id,
          type: "STEP_START",
          step: "remotion_render",
          input: JSON.stringify({ title, composition }),
          output: "{}",
        });

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 600000); // 10 min for renders

        const response = await fetch(`${bridgeUrl}/pipeline/trigger`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, composition, job_id: job.id }),
          signal: controller.signal,
        });

        clearTimeout(timeout);
        const data = await response.json();

        if (data.success) {
          await storage.updatePipelineJob(job.id, {
            status: "complete",
            progress: 100,
            videoUrl: data.video_url || null,
            completedAt: new Date(),
          });
          await storage.createPipelineEvent({
            jobId: job.id,
            type: "STEP_COMPLETE",
            step: "remotion_render",
            output: JSON.stringify(data),
          });
        } else {
          await storage.updatePipelineJob(job.id, {
            status: "failed",
            error: data.error || "Pipeline failed",
          });
          await storage.createPipelineEvent({
            jobId: job.id,
            type: "STEP_FAIL",
            step: "remotion_render",
            output: JSON.stringify({ error: data.error }),
          });
        }
      } catch (err: any) {
        const error = err.name === "AbortError" ? "Render timed out after 10 minutes" : err.message;
        await storage.updatePipelineJob(job.id, { status: "failed", error });
        await storage.createPipelineEvent({
          jobId: job.id,
          type: "STEP_FAIL",
          step: "remotion_render",
          output: JSON.stringify({ error }),
        });
      }
    })();

    // Return immediately with the created job
    res.status(201).json(job);
  });

  // Sync a job's status from the bridge (poll from bridge into DB)
  app.post("/api/pipeline/sync/:id", async (req, res) => {
    const settings = await storage.getBridgeSettings();
    const bridgeUrl = settings.bridgeUrl;
    const job = await storage.getPipelineJob(req.params.id);
    if (!job) return res.status(404).json({ message: "Job not found" });

    if (!bridgeUrl) return res.json(job);

    try {
      const response = await fetch(`${bridgeUrl}/pipeline/jobs/${req.params.id}`, {
        signal: AbortSignal.timeout(5000),
      });
      const data = await response.json();

      const updated = await storage.updatePipelineJob(job.id, {
        status: data.status || job.status,
        progress: data.progress ?? job.progress,
        error: data.error || job.error,
        videoUrl: data.video_url || job.videoUrl,
      });

      // Sync new events
      if (Array.isArray(data.events)) {
        const existing = await storage.getPipelineEvents(job.id);
        const existingSteps = new Set(existing.map((e) => `${e.type}:${e.step}`));
        for (const ev of data.events) {
          const key = `${ev.type}:${ev.step}`;
          if (!existingSteps.has(key)) {
            await storage.createPipelineEvent({
              jobId: job.id,
              type: ev.type,
              step: ev.step,
              tool: ev.tool,
              input: JSON.stringify(ev.input || {}),
              output: JSON.stringify(ev.output || {}),
            });
          }
        }
      }

      res.json(updated);
    } catch {
      res.json(job);
    }
  });

  // Watcher control — proxies to bridge
  app.get("/api/pipeline/watcher", async (_req, res) => {
    const settings = await storage.getBridgeSettings();
    const bridgeUrl = settings.bridgeUrl;
    if (!bridgeUrl) return res.json({ status: "offline" });

    try {
      const response = await fetch(`${bridgeUrl}/pipeline/watcher/status`, {
        signal: AbortSignal.timeout(5000),
      });
      const data = await response.json();
      res.json(data);
    } catch {
      res.json({ status: "offline" });
    }
  });

  app.post("/api/pipeline/watcher/start", async (req, res) => {
    const settings = await storage.getBridgeSettings();
    const bridgeUrl = settings.bridgeUrl;
    if (!bridgeUrl) return res.status(400).json({ message: "No bridge URL configured" });

    try {
      const response = await fetch(`${bridgeUrl}/pipeline/watcher/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(req.body),
        signal: AbortSignal.timeout(5000),
      });
      const data = await response.json();
      res.json(data);
    } catch (err: any) {
      res.status(502).json({ message: `Bridge unreachable: ${err.message}` });
    }
  });

  app.post("/api/pipeline/watcher/stop", async (_req, res) => {
    const settings = await storage.getBridgeSettings();
    const bridgeUrl = settings.bridgeUrl;
    if (!bridgeUrl) return res.status(400).json({ message: "No bridge URL configured" });

    try {
      const response = await fetch(`${bridgeUrl}/pipeline/watcher/stop`, {
        method: "POST",
        signal: AbortSignal.timeout(5000),
      });
      const data = await response.json();
      res.json(data);
    } catch (err: any) {
      res.status(502).json({ message: `Bridge unreachable: ${err.message}` });
    }
  });

  return httpServer;
}
