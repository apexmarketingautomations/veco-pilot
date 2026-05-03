import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertScriptSchema, insertCommandHistorySchema, insertBridgeSettingsSchema, insertPipelineJobSchema } from "@shared/schema";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import Anthropic from "@anthropic-ai/sdk";
import { spawn } from "child_process";

const anthropic = new Anthropic({
  apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL,
});

const GITHUB_REPO = process.env.STITCH_REPO || "starkidzz8719/stitch-skills";
const GITHUB_SECRET = process.env.STITCH_CALLBACK_SECRET || "";
const SKILLS_DIR = path.join(process.cwd(), "attached_assets");

let webhookLastPing: string | null = null;

async function githubApiGet(endpoint: string): Promise<any> {
  const resp = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/${endpoint}`, {
    headers: {
      "Accept": "application/vnd.github+json",
      "User-Agent": "resolve-bridge",
    },
    signal: AbortSignal.timeout(10000),
  });
  if (!resp.ok) throw new Error(`GitHub API error: ${resp.status}`);
  return resp.json();
}

function verifyGithubSignature(payload: string, signature: string): boolean {
  if (!GITHUB_SECRET) return true;
  const expected = "sha256=" + crypto.createHmac("sha256", GITHUB_SECRET).update(payload).digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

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

    // Blender intents route to the Blender sub-bridge on /blender/execute
    const isBlenderIntent = typeof intent === "string" && intent.startsWith("blender_");
    const executeEndpoint = isBlenderIntent ? "/blender/execute" : "/execute";

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 120000);

      const response = await fetch(`${bridgeUrl}${executeEndpoint}`, {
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

  // --- AI MAGIC BAR ---
  // Takes natural language and uses Claude to map it to a Resolve intent + params
  app.post("/api/ai/magic-bar", async (req, res) => {
    const { prompt, context = "fusion" } = req.body;
    if (!prompt?.trim()) {
      return res.status(400).json({ error: "prompt is required" });
    }

    const isBlender = context === "blender";

    const SYSTEM = isBlender
      ? `You are the AI engine for "Resolve Bridge" in Blender mode.
Your job is to translate a user's natural language prompt into a single structured JSON command for the Blender scripting bridge.

Available Blender intents and their params:
- blender_add_mesh        { type: "cube" | "sphere" | "cylinder" | "plane" | "torus" | "monkey" }
- blender_add_text        { text: string, extrude: number (0.01-0.2), size: number (0.5-3.0) }
- blender_set_material    { name: string, color: [r,g,b] (0-1), metallic: number (0-1), roughness: number (0-1), emission?: number }
- blender_add_light       { type: "POINT" | "SUN" | "SPOT" | "AREA", energy: number, location?: [x,y,z] }
- blender_add_light_rig   {}  — adds key, fill, and rim lights in one step
- blender_render          { output_path: string }
- blender_delete_all      {}  — clears the entire scene
- blender_apply_modifier  { modifier: "SUBSURF" | "SOLIDIFY" | "BEVEL" | "ARRAY", settings?: object }
- blender_set_camera      { lens: number (18-200), location?: [x,y,z], look_at?: [x,y,z] }
- blender_set_background  { color: [r,g,b,a] | "transparent" }
- blender_export          { format: "fbx" | "obj" | "gltf", path: string }
- blender_keyframe        { property: string, frame: number, value: number }
- blender_get_scene_info  {}

Current context: Blender 3D

Rules:
1. Return ONLY valid JSON — no markdown, no explanation.
2. Pick the single most appropriate intent.
3. If nothing matches, use blender_add_mesh with type "cube".
4. JSON shape: { "intent": string, "params": object, "explanation": string }
   explanation is a one-sentence human-readable summary of what you chose and why.`
      : `You are the AI engine for "Resolve Bridge", a DaVinci Resolve automation tool.
Your job is to translate a user's natural language prompt into a single structured JSON command that the bridge can execute.

Available intents and their params:
- mask_blur          { shape: "Circle" | "Rectangle" }            — adds a mask + blur node in Fusion
- tracker            {}                                            — adds a tracker node in Fusion
- master_track       { prompt: string }                           — YOLO v8 mask for a named object (e.g. "person", "face")
- yolo_world         { prompt: string }                           — open-vocabulary YOLO-World mask (any object)
- beauty_mode        {}                                           — ColorCorrector + SoftGlow pipeline
- fusion_effect      { effect: "glitch" | "saber_glow" | "3d_text" }
- apply_look         { look: "teal_orange" | "skin_fix" | "cinematic" | "white_balance" }
- edit_action        { action: "smart_cut" | "captions" }
- audio_action       { action: "isolate" | "de_esser" }
- switch_page        { page: "color" | "edit" | "fusion" | "deliver" | "fairlight" }
- go_to_start        {}
- go_to_end          {}
- render_current_timeline {}
- get_project_info   {}

Current Resolve context: ${context}

Rules:
1. Return ONLY valid JSON — no markdown, no explanation, nothing else.
2. Pick the single most appropriate intent from the list above.
3. If nothing matches, use yolo_world with prompt set to the user's text.
4. JSON shape: { "intent": string, "params": object, "explanation": string }
   explanation is a one-sentence human-readable summary of what you chose and why.`;

    try {
      const message = await anthropic.messages.create({
        model: "claude-haiku-4-5",
        max_tokens: 256,
        messages: [{ role: "user", content: prompt }],
        system: SYSTEM,
      });

      const raw = message.content[0]?.type === "text" ? message.content[0].text.trim() : "";

      let parsed: { intent: string; params: Record<string, any>; explanation: string };
      try {
        parsed = JSON.parse(raw);
      } catch {
        // Fallback: treat as yolo_world prompt
        parsed = { intent: "yolo_world", params: { prompt }, explanation: "Falling back to YOLO-World open-vocabulary search." };
      }

      res.json({ intent: parsed.intent, params: parsed.params ?? {}, explanation: parsed.explanation ?? "" });
    } catch (err: any) {
      console.error("[magic-bar] Claude error:", err.message);
      // Graceful fallback
      const fallbackIntent = context === "blender" ? "blender_get_scene_info" : "yolo_world";
      const fallbackParams = context === "blender" ? {} : { prompt };
      res.json({ intent: fallbackIntent, params: fallbackParams, explanation: "AI unavailable, using fallback." });
    }
  });

  // --- BLENDER PROXY ---
  app.get("/api/blender/state", async (_req, res) => {
    const settings = await storage.getBridgeSettings();
    const bridgeUrl = settings.bridgeUrl;
    if (!bridgeUrl) return res.json({ connected: false });
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      const response = await fetch(`${bridgeUrl}/blender/state`, { signal: controller.signal });
      clearTimeout(timeout);
      const data = await response.json();
      res.json({ connected: true, ...data });
    } catch {
      res.json({ connected: false });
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

  app.get("/api/bridge/ping", async (_req, res) => {
    const settings = await storage.getBridgeSettings();
    const bridgeUrl = settings.bridgeUrl;

    if (!bridgeUrl) {
      return res.json({ status: "offline", latency: null, message: "No bridge URL configured" });
    }

    const start = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      await fetch(`${bridgeUrl}/health`, { signal: controller.signal });
      const latency = Date.now() - start;
      const status = latency >= 500 ? "degraded" : "online";
      res.json({ status, latency });
    } catch {
      res.json({ status: "offline", latency: null, message: `Cannot reach ${bridgeUrl}` });
    } finally {
      clearTimeout(timeout);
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

  // --- RESOLVE STATE ---

  // Proxies to bridge /resolve/state — returns current project, timeline, page
  app.get("/api/resolve/state", async (_req, res) => {
    const settings = await storage.getBridgeSettings();
    const bridgeUrl = settings.bridgeUrl;
    if (!bridgeUrl) return res.json({ connected: false });

    try {
      const response = await fetch(`${bridgeUrl}/resolve/state`, {
        signal: AbortSignal.timeout(4000),
      });
      const data = await response.json();
      res.json({ connected: true, ...data });
    } catch {
      res.json({ connected: false });
    }
  });

  // --- FACE SWAP ---

  app.get("/api/face-swap/jobs", async (req, res) => {
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
    const jobs = await storage.listFaceSwapJobs(limit);
    res.json(jobs);
  });

  app.post("/api/face-swap/trigger", async (req, res) => {
    const { sourcePath, targetPath, options } = req.body;
    if (!sourcePath || !targetPath) {
      return res.status(400).json({ message: "sourcePath and targetPath are required" });
    }

    const settings = await storage.getBridgeSettings();
    const bridgeUrl = settings.bridgeUrl;

    const job = await storage.createFaceSwapJob({
      sourcePath,
      targetPath,
      status: "pending",
      options: options || {},
    });

    if (!bridgeUrl) {
      await storage.updateFaceSwapJob(job.id, { status: "failed", error: "No bridge URL configured" });
      return res.status(400).json({ message: "No bridge URL configured" });
    }

    // Fire-and-forget: proxy to bridge, update DB on completion
    (async () => {
      try {
        await storage.updateFaceSwapJob(job.id, { status: "running" });

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 600000); // 10 min

        const response = await fetch(`${bridgeUrl}/face-swap/trigger`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ source_path: sourcePath, target_path: targetPath, options: options || {}, job_id: job.id }),
          signal: controller.signal,
        });

        clearTimeout(timeout);
        const data = await response.json();

        if (data.success) {
          await storage.updateFaceSwapJob(job.id, {
            status: "done",
            outputPath: data.output_path || null,
          });
        } else {
          await storage.updateFaceSwapJob(job.id, {
            status: "failed",
            error: data.error || "Face swap failed",
          });
        }
      } catch (err: any) {
        const error = err.name === "AbortError" ? "Timed out after 10 minutes" : err.message;
        await storage.updateFaceSwapJob(job.id, { status: "failed", error });
      }
    })();

    res.status(201).json(job);
  });

  // --- GITHUB SKILLS ---

  // List all files in the repo root
  app.get("/api/github/skills", async (_req, res) => {
    try {
      const contents = await githubApiGet("contents");
      res.json(contents);
    } catch (err: any) {
      res.status(502).json({ message: err.message });
    }
  });

  // Get a single file's content (decoded from base64)
  app.get("/api/github/file", async (req, res) => {
    const filePath = req.query.path as string;
    if (!filePath) return res.status(400).json({ message: "path is required" });
    try {
      const data = await githubApiGet(`contents/${filePath}`);
      const content = data.encoding === "base64"
        ? Buffer.from(data.content, "base64").toString("utf-8")
        : data.content;
      res.json({ content, name: data.name, size: data.size });
    } catch (err: any) {
      res.status(502).json({ message: err.message });
    }
  });

  // Sync all .py files from repo into attached_assets/
  app.post("/api/github/sync", async (_req, res) => {
    const synced: string[] = [];
    const failed: string[] = [];
    const skipped: string[] = [];

    try {
      const contents = await githubApiGet("contents");
      const pyFiles = contents.filter((f: any) => f.type === "file" && f.name.endsWith(".py"));

      for (const file of pyFiles) {
        try {
          const data = await githubApiGet(`contents/${file.path}`);
          const content = Buffer.from(data.content, "base64").toString("utf-8");
          const dest = path.join(SKILLS_DIR, file.name);
          fs.writeFileSync(dest, content, "utf-8");
          synced.push(file.name);
        } catch {
          failed.push(file.name);
        }
      }

      res.json({ synced, failed, skipped });
    } catch (err: any) {
      res.status(502).json({ message: err.message, synced, failed, skipped });
    }
  });

  // Sync a single file by path
  app.post("/api/github/sync/:filePath", async (req, res) => {
    const filePath = req.params.filePath;
    const safeName = path.basename(filePath);

    // Only allow .py and .md files, block any path traversal attempts
    if (!/^[\w\-. ]+\.(py|md)$/i.test(safeName)) {
      return res.status(400).json({ message: "Invalid file name. Only .py and .md files are permitted." });
    }

    const dest = path.resolve(SKILLS_DIR, safeName);

    // Defense-in-depth: ensure resolved path stays inside SKILLS_DIR
    if (!dest.startsWith(path.resolve(SKILLS_DIR) + path.sep)) {
      return res.status(400).json({ message: "Path traversal detected." });
    }

    try {
      const data = await githubApiGet(`contents/${filePath}`);
      const content = Buffer.from(data.content, "base64").toString("utf-8");
      fs.writeFileSync(dest, content, "utf-8");
      res.json({ synced: [safeName], failed: [], skipped: [] });
    } catch (err: any) {
      res.status(502).json({ message: err.message });
    }
  });

  // Webhook status
  app.get("/api/github/webhook/status", (_req, res) => {
    res.json({
      enabled: !!GITHUB_SECRET,
      repo: GITHUB_REPO,
      events: ["push"],
      lastPing: webhookLastPing,
    });
  });

  // GitHub webhook receiver
  // Handles: ping, push
  // On push: syncs .py files, optionally triggers pipeline if commit message contains [pipeline]
  app.post("/api/github/webhook", async (req, res) => {
    const signature = req.headers["x-hub-signature-256"] as string || "";
    const event = req.headers["x-github-event"] as string || "";
    const rawBody = JSON.stringify(req.body);

    if (GITHUB_SECRET && !verifyGithubSignature(rawBody, signature)) {
      return res.status(401).json({ message: "Invalid signature" });
    }

    // Ping event — GitHub sends this when the webhook is first set up
    if (event === "ping") {
      webhookLastPing = new Date().toISOString();
      console.log("[github webhook] ping received from", GITHUB_REPO);
      return res.json({ message: "pong" });
    }

    if (event === "push") {
      webhookLastPing = new Date().toISOString();
      const payload = req.body;
      const commitMessage: string = payload?.head_commit?.message || "";
      const pusher = payload?.pusher?.name || "unknown";
      console.log(`[github webhook] push from ${pusher}: ${commitMessage.slice(0, 80)}`);

      // 1. Auto-sync all .py files from the repo
      const synced: string[] = [];
      const failed: string[] = [];
      try {
        const contents = await githubApiGet("contents");
        const pyFiles = contents.filter((f: any) => f.type === "file" && f.name.endsWith(".py"));
        for (const file of pyFiles) {
          const safeName = path.basename(file.name);
          const dest = path.resolve(SKILLS_DIR, safeName);
          // Skip any file that would escape SKILLS_DIR
          if (!dest.startsWith(path.resolve(SKILLS_DIR) + path.sep)) {
            failed.push(file.name);
            continue;
          }
          try {
            const data = await githubApiGet(`contents/${file.path}`);
            const content = Buffer.from(data.content, "base64").toString("utf-8");
            fs.writeFileSync(dest, content, "utf-8");
            synced.push(safeName);
          } catch {
            failed.push(file.name);
          }
        }
        console.log(`[github webhook] synced: ${synced.join(", ")}`);
      } catch (err: any) {
        console.error("[github webhook] sync error:", err.message);
      }

      // 2. If commit message contains [pipeline], trigger a pipeline job
      if (commitMessage.toLowerCase().includes("[pipeline]")) {
        const title = commitMessage.replace("[pipeline]", "").trim() || "GitHub Push Render";
        try {
          const job = await storage.createPipelineJob({ title, composition: "HelloWorld", status: "pending", progress: 0 });
          const settings = await storage.getBridgeSettings();
          if (settings.bridgeUrl) {
            fetch(`${settings.bridgeUrl}/pipeline/trigger`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ title, job_id: job.id }),
            }).catch(() => {});
          }
          console.log(`[github webhook] pipeline triggered: ${title}`);
        } catch (err: any) {
          console.error("[github webhook] pipeline trigger error:", err.message);
        }
      }

      // 3. Reload skills — invalidation happens naturally via client polling
      // 4. Signal handled — client will refetch /api/github/skills on next poll

      return res.json({
        message: "Push processed",
        synced,
        failed,
        pipeline_triggered: commitMessage.toLowerCase().includes("[pipeline]"),
      });
    }

    res.json({ message: `Event '${event}' received but not handled` });
  });

  // --- TEST RUNNER (SSE) ---

  // Fetch test run history
  app.get("/api/tests/runs", async (req, res) => {
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
    const runs = await storage.listTestRuns(limit);
    res.json(runs);
  });

  // Fetch individual run results for replay
  app.get("/api/tests/runs/:id", async (req, res) => {
    const results = await storage.getTestResults(req.params.id);
    res.json(results);
  });

  app.post("/api/tests/run", async (req, res) => {
    const settings = await storage.getBridgeSettings();
    const overrideUrl = (req.body?.bridgeUrl as string | undefined)?.trim();
    const bridgeUrl = overrideUrl || settings.bridgeUrl || "http://localhost:5050";
    const stress = req.body?.stress === true;

    const scriptPath = path.join(SKILLS_DIR, "test_runner.py");
    if (!fs.existsSync(scriptPath)) {
      return res.status(404).json({ message: "test_runner.py not found in attached_assets/" });
    }

    // Set up SSE headers
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();

    const args = ["--url", bridgeUrl];
    if (stress) args.push("--stress");

    const child = spawn("python3", [scriptPath, ...args], {
      cwd: SKILLS_DIR,
      env: { ...process.env },
    });

    const sendEvent = (data: string) => {
      res.write(`data: ${data}\n\n`);
    };

    let buffer = "";
    const collectedResults: Array<{ testId: string; name: string; status: string; durationMs: number; message: string }> = [];
    let collectedSummary: { total: number; passed: number; failed: number; avg_latency_ms: number | null; critical_failures: string[] } | null = null;

    const processLine = (trimmed: string) => {
      try {
        const obj = JSON.parse(trimmed);
        if (obj.type === "test_result") {
          collectedResults.push({
            testId: obj.test_id,
            name: obj.name,
            status: obj.status,
            durationMs: obj.duration_ms,
            message: obj.message ?? "",
          });
        } else if (obj.type === "summary") {
          collectedSummary = {
            total: obj.total,
            passed: obj.passed,
            failed: obj.failed,
            avg_latency_ms: obj.avg_latency_ms ?? null,
            critical_failures: obj.critical_failures ?? [],
          };
        }
      } catch {
        // non-JSON line — ignore
      }
    };

    child.stdout.on("data", (chunk: Buffer) => {
      buffer += chunk.toString();
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed) {
          processLine(trimmed);
          sendEvent(trimmed);
        }
      }
    });

    child.stderr.on("data", (chunk: Buffer) => {
      const msg = chunk.toString().trim();
      if (msg) {
        sendEvent(JSON.stringify({ type: "log", level: "stderr", message: msg }));
      }
    });

    child.on("close", async (code) => {
      if (buffer.trim()) {
        processLine(buffer.trim());
        sendEvent(buffer.trim());
      }
      sendEvent(JSON.stringify({ type: "done", exit_code: code }));
      res.end();

      // Persist the run atomically if we got a summary
      if (collectedSummary) {
        try {
          await storage.saveTestRun(
            {
              stress,
              total: collectedSummary.total,
              passed: collectedSummary.passed,
              failed: collectedSummary.failed,
              avgLatencyMs: collectedSummary.avg_latency_ms != null ? Math.round(collectedSummary.avg_latency_ms) : null,
              criticalFailures: collectedSummary.critical_failures,
            },
            collectedResults.map((r) => ({
              runId: "",
              testId: r.testId,
              name: r.name,
              status: r.status,
              durationMs: r.durationMs,
              message: r.message,
            })),
          );
        } catch (err: any) {
          console.error("[tests/run] Failed to persist run:", err.message);
        }
      }
    });

    child.on("error", (err) => {
      sendEvent(JSON.stringify({ type: "error", message: err.message }));
      res.end();
    });

    req.on("close", () => {
      child.kill("SIGTERM");
    });
  });

  // ── HIGGSFIELD AI REEL PIPELINE ────────────────────────────────────────────

  async function higgsCall(token: string, toolName: string, args: Record<string, any> = {}): Promise<any> {
    const mcpUrl = process.env.HIGGSFIELD_MCP_URL || "https://mcp.higgsfield.ai/mcp";
    const payload = {
      jsonrpc: "2.0",
      id: Date.now(),
      method: "tools/call",
      params: { name: toolName, arguments: args },
    };
    const resp = await fetch(mcpUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // Higgsfield MCP requires both content types declared — it streams back SSE events
        "Accept": "application/json, text/event-stream",
        "Authorization": `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const rawText = await resp.text();
    console.log(`[Higgsfield] ${toolName} → HTTP ${resp.status}: ${rawText.slice(0, 400)}`);
    if (!resp.ok) throw new Error(`Higgsfield HTTP ${resp.status}: ${rawText.slice(0, 400)}`);

    // The response may be plain JSON or SSE lines ("data: {...}\n\n")
    // Try plain JSON first, then walk SSE lines
    let parsed: any = null;
    const trimmed = rawText.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try { parsed = JSON.parse(trimmed); } catch { /* fall through to SSE */ }
    }
    if (!parsed) {
      // Parse SSE: find the last "data: {...}" line that contains a JSON-RPC result
      for (const line of trimmed.split("\n").reverse()) {
        const m = line.match(/^data:\s*(\{.*\})\s*$/);
        if (m) {
          try { parsed = JSON.parse(m[1]); break; } catch { continue; }
        }
      }
    }
    if (!parsed) throw new Error(`Unparseable response: ${rawText.slice(0, 200)}`);
    if (parsed.error) throw new Error(`API error: ${JSON.stringify(parsed.error)}`);

    // MCP result wraps content in result.content[] array of text blocks
    const result = parsed.result ?? parsed;
    if (result?.content && Array.isArray(result.content)) {
      const text = result.content
        .filter((b: any) => b.type === "text" && b.text)
        .map((b: any) => b.text)
        .join("\n");
      return text || result;
    }
    return result;
  }

  function extractUrls(raw: any): string[] {
    const text = typeof raw === "string" ? raw : JSON.stringify(raw);
    const matches = text.match(/https:\/\/[^\s'"<>]+\.(?:jpg|jpeg|png|webp|mp4|mov)/gi) ?? [];
    return [...new Set(matches)];
  }

  function extractIds(raw: any): string[] {
    const text = typeof raw === "string" ? raw : JSON.stringify(raw);
    return text.match(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi) ?? [];
  }

  async function pollUrls(
    token: string,
    type: "image" | "video",
    expected: number,
    baseline: Set<string>,
    timeout = 300,
    interval = 8,
    onProgress?: (msg: string) => void,
  ): Promise<string[]> {
    const deadline = Date.now() + timeout * 1000;
    while (Date.now() < deadline) {
      const raw = await higgsCall(token, "show_generations", { size: 32, type });
      const all = extractUrls(raw);
      const fresh = all.filter(u => !baseline.has(u));
      if (fresh.length >= expected) return fresh.slice(0, expected);
      const left = Math.round((deadline - Date.now()) / 1000);
      onProgress?.(`Waiting for generation… ${fresh.length}/${expected} ready, ${left}s left`);
      await new Promise(r => setTimeout(r, interval * 1000));
    }
    throw new Error(`Generation did not complete within ${timeout}s`);
  }

  app.get("/api/higgsfield/status", async (_req, res) => {
    const token = process.env.HIGGSFIELD_TOKEN;
    if (!token) return res.json({ configured: false });
    try {
      const bal = await higgsCall(token, "balance");
      const text = typeof bal === "string" ? bal : JSON.stringify(bal);
      const match = text.match(/[\d,]+\s*credit/i);
      res.json({ configured: true, balance: match ? match[0] : "Credits OK" });
    } catch {
      res.json({ configured: true, balance: null });
    }
  });

  app.post("/api/higgsfield/reel", async (req, res) => {
    // Accept session token from request body (overrides env secret — for short-lived JWTs)
    const token = req.body?.sessionToken?.trim() || process.env.HIGGSFIELD_TOKEN;
    if (!token) return res.status(400).json({ error: "No Higgsfield token. Paste your session token or set HIGGSFIELD_TOKEN in Secrets." });

    const { brief = {} } = req.body as { brief: Record<string, string>; sessionToken?: string };
    const character = brief.character || "Real woman late 20s. Long thick curly dark brown hair loosely down, natural volume. Light brown skin, curvy fuller figure. Minimal or no makeup.";

    const SOUL_PROMPT = `${character} Relaxed natural expression — slightly tired, not performing. Oversized casual top. Neutral background. Soft directional light. Close portrait, 9:16 vertical.`;
    const NB2_PROMPT = `Hyper-realistic iPhone selfie caught in a real private moment. ${character} Late Friday night, alone in bedroom. Oversized t-shirt, no makeup, natural tired eyes. Holding phone slightly above eye level. One warm lamp in background. Real bedroom visible behind her. Wide angle phone lens with mild barrel distortion. No beauty filter. Shot on iPhone 15 Pro. Ultra-detailed: real skin pores, individual hair curls. 9:16 vertical. Photorealistic.`;
    const SEEDANCE_PROMPT = `Quiet natural breathing, chest barely rising. Micro hand-shift like arm getting tired holding phone. One slow involuntary blink. Tiny head micro-tilt to one side. Slight camera drift. Not performing. Not reacting. Just existing in a quiet room alone at night. Late night stillness. Duration: 9 seconds. 9:16.`;

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const send = (ev: Record<string, any>) => {
      if (!res.writableEnded) res.write(`data: ${JSON.stringify(ev)}\n\n`);
    };

    try {
      // ── Step 1: Soul 2.0 ──────────────────────────────────────────────────
      send({ type: "soul_start", step: "soul" });
      const preSoul = new Set(extractUrls((await higgsCall(token, "show_generations", { size: 32, type: "image" }))));
      await higgsCall(token, "generate_image", { params: { model: "soul_2_0", prompt: SOUL_PROMPT, aspect_ratio: "9:16", count: 1 } });
      const soulUrls = await pollUrls(token, "image", 1, preSoul, 180, 8,
        msg => send({ type: "soul_start", message: msg }));
      const soulUrl = soulUrls[0];

      // Try to upload soul ref for character transfer
      let soulMediaRef: string = soulUrl;
      try {
        const up = await higgsCall(token, "media_upload", { file_path: soulUrl });
        const ids = extractIds(up);
        if (ids.length) soulMediaRef = ids[0];
      } catch { /* use URL fallback */ }

      send({ type: "soul_done", step: "soul", urls: [soulUrl], message: "Soul reference ready" });

      // ── Step 2: NanoBanana 2 ──────────────────────────────────────────────
      send({ type: "nb2_start", step: "nb2" });
      const preNb2 = new Set(extractUrls((await higgsCall(token, "show_generations", { size: 32, type: "image" }))));
      await higgsCall(token, "generate_image", { params: { model: "nano_banana_2", prompt: NB2_PROMPT, aspect_ratio: "9:16", count: 4, medias: [soulMediaRef] } });
      const nb2Urls = await pollUrls(token, "image", 4, preNb2, 300, 8,
        msg => send({ type: "nb2_progress", message: msg }));
      send({ type: "nb2_done", step: "nb2", urls: nb2Urls });

      // ── Step 3: Claude Vision selection ───────────────────────────────────
      send({ type: "vision_start", step: "vision" });
      let selectedIdx = 0;
      try {
        const content: any[] = [];
        for (let i = 0; i < Math.min(nb2Urls.length, 4); i++) {
          content.push({ type: "image", source: { type: "url", url: nb2Urls[i] } });
          content.push({ type: "text", text: `Image ${i + 1}` });
        }
        content.push({ type: "text", text: "Pick the single most authentic-looking late-night phone selfie. Reply with ONLY the image number (1, 2, 3, or 4)." });
        const msg = await anthropic.messages.create({
          model: "claude-opus-4-5",
          max_tokens: 16,
          messages: [{ role: "user", content }],
        });
        const pick = parseInt((msg.content[0] as any).text?.trim() ?? "1", 10);
        if (pick >= 1 && pick <= nb2Urls.length) selectedIdx = pick - 1;
      } catch { /* fallback to index 0 */ }
      send({ type: "vision_done", step: "vision", selected: selectedIdx });

      // ── Step 4: Seedance 2.0 animation ────────────────────────────────────
      send({ type: "animate_start", step: "seedance" });
      let bestMediaRef = nb2Urls[selectedIdx];
      try {
        const up2 = await higgsCall(token, "media_upload", { file_path: nb2Urls[selectedIdx] });
        const ids2 = extractIds(up2);
        if (ids2.length) bestMediaRef = ids2[0];
      } catch { /* use URL fallback */ }

      const preVideo = new Set(extractUrls((await higgsCall(token, "show_generations", { size: 32, type: "video" }))));
      await higgsCall(token, "generate_video", { params: { model: "seedance_2_0", prompt: SEEDANCE_PROMPT, aspect_ratio: "9:16", duration: 9, count: 1, medias: [bestMediaRef] } });
      const videoUrls = await pollUrls(token, "video", 1, preVideo, 600, 10,
        msg => send({ type: "animate_progress", message: msg }));
      send({ type: "animate_done", step: "seedance", message: "Video generated" });

      // ── Step 5: Done ──────────────────────────────────────────────────────
      send({ type: "download_start", step: "final" });
      send({ type: "download_done", step: "final", video_url: videoUrls[0] });

    } catch (err: any) {
      send({ type: "error", error: err.message });
    } finally {
      if (!res.writableEnded) res.end();
    }
  });

  return httpServer;
}
