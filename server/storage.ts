import { 
  type Script, type InsertScript,
  type CommandHistory, type InsertCommandHistory,
  type BridgeSettings, type InsertBridgeSettings,
  type PipelineJob, type InsertPipelineJob,
  type PipelineEvent, type InsertPipelineEvent,
  type FaceSwapJob, type InsertFaceSwapJob,
  type TestRun, type InsertTestRun,
  type TestResult2, type InsertTestResult,
  scripts, commandHistory, bridgeSettings, pipelineJobs, pipelineEvents, faceSwapJobs,
  testRuns, testResults,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, ilike, or } from "drizzle-orm";

export interface IStorage {
  getScripts(): Promise<Script[]>;
  getScriptsByContext(context: string): Promise<Script[]>;
  getScript(id: string): Promise<Script | undefined>;
  searchScripts(query: string): Promise<Script[]>;
  createScript(script: InsertScript): Promise<Script>;
  updateScript(id: string, data: Partial<InsertScript>): Promise<Script | undefined>;
  deleteScript(id: string): Promise<void>;
  toggleFavorite(id: string): Promise<Script | undefined>;

  getCommandHistory(limit?: number): Promise<CommandHistory[]>;
  createCommandHistory(entry: InsertCommandHistory): Promise<CommandHistory>;
  clearCommandHistory(): Promise<void>;

  getBridgeSettings(): Promise<BridgeSettings>;
  updateBridgeSettings(settings: InsertBridgeSettings): Promise<BridgeSettings>;

  getPipelineJobs(limit?: number): Promise<PipelineJob[]>;
  getPipelineJob(id: string): Promise<PipelineJob | undefined>;
  createPipelineJob(job: InsertPipelineJob): Promise<PipelineJob>;
  updatePipelineJob(id: string, data: Partial<InsertPipelineJob>): Promise<PipelineJob | undefined>;
  getPipelineEvents(jobId: string): Promise<PipelineEvent[]>;
  createPipelineEvent(event: InsertPipelineEvent): Promise<PipelineEvent>;
  clearPipelineJobs(): Promise<void>;

  listFaceSwapJobs(limit?: number): Promise<FaceSwapJob[]>;
  createFaceSwapJob(job: InsertFaceSwapJob): Promise<FaceSwapJob>;
  updateFaceSwapJob(id: string, data: Partial<InsertFaceSwapJob>): Promise<FaceSwapJob | undefined>;

  listTestRuns(limit?: number): Promise<TestRun[]>;
  saveTestRun(run: InsertTestRun, results: InsertTestResult[]): Promise<TestRun>;
  getTestResults(runId: string): Promise<TestResult2[]>;
}

export class DatabaseStorage implements IStorage {
  async getScripts(): Promise<Script[]> {
    return db.select().from(scripts).orderBy(scripts.sortOrder);
  }

  async getScriptsByContext(context: string): Promise<Script[]> {
    return db.select().from(scripts).where(eq(scripts.context, context)).orderBy(scripts.sortOrder);
  }

  async getScript(id: string): Promise<Script | undefined> {
    const [script] = await db.select().from(scripts).where(eq(scripts.id, id));
    return script;
  }

  async searchScripts(query: string): Promise<Script[]> {
    const pattern = `%${query}%`;
    return db.select().from(scripts).where(
      or(ilike(scripts.name, pattern), ilike(scripts.category, pattern))
    );
  }

  async createScript(script: InsertScript): Promise<Script> {
    const [created] = await db.insert(scripts).values(script).returning();
    return created;
  }

  async updateScript(id: string, data: Partial<InsertScript>): Promise<Script | undefined> {
    const [updated] = await db.update(scripts).set(data).where(eq(scripts.id, id)).returning();
    return updated;
  }

  async deleteScript(id: string): Promise<void> {
    await db.delete(scripts).where(eq(scripts.id, id));
  }

  async toggleFavorite(id: string): Promise<Script | undefined> {
    const script = await this.getScript(id);
    if (!script) return undefined;
    const [updated] = await db.update(scripts).set({ isFavorite: !script.isFavorite }).where(eq(scripts.id, id)).returning();
    return updated;
  }

  async getCommandHistory(limit = 50): Promise<CommandHistory[]> {
    return db.select().from(commandHistory).orderBy(desc(commandHistory.createdAt)).limit(limit);
  }

  async createCommandHistory(entry: InsertCommandHistory): Promise<CommandHistory> {
    const [created] = await db.insert(commandHistory).values(entry).returning();
    return created;
  }

  async clearCommandHistory(): Promise<void> {
    await db.delete(commandHistory);
  }

  async getBridgeSettings(): Promise<BridgeSettings> {
    const [settings] = await db.select().from(bridgeSettings).where(eq(bridgeSettings.id, "default"));
    if (!settings) {
      const [created] = await db.insert(bridgeSettings).values({ id: "default" } as any).returning();
      return created;
    }
    return settings;
  }

  async updateBridgeSettings(data: InsertBridgeSettings): Promise<BridgeSettings> {
    const [updated] = await db.update(bridgeSettings).set(data).where(eq(bridgeSettings.id, "default")).returning();
    if (!updated) {
      const [created] = await db.insert(bridgeSettings).values({ ...data, id: "default" } as any).returning();
      return created;
    }
    return updated;
  }

  // --- PIPELINE JOBS ---

  async getPipelineJobs(limit = 50): Promise<PipelineJob[]> {
    return db.select().from(pipelineJobs).orderBy(desc(pipelineJobs.createdAt)).limit(limit);
  }

  async getPipelineJob(id: string): Promise<PipelineJob | undefined> {
    const [job] = await db.select().from(pipelineJobs).where(eq(pipelineJobs.id, id));
    return job;
  }

  async createPipelineJob(job: InsertPipelineJob): Promise<PipelineJob> {
    const [created] = await db.insert(pipelineJobs).values(job).returning();
    return created;
  }

  async updatePipelineJob(id: string, data: Partial<InsertPipelineJob>): Promise<PipelineJob | undefined> {
    const [updated] = await db.update(pipelineJobs).set(data).where(eq(pipelineJobs.id, id)).returning();
    return updated;
  }

  async getPipelineEvents(jobId: string): Promise<PipelineEvent[]> {
    return db.select().from(pipelineEvents)
      .where(eq(pipelineEvents.jobId, jobId))
      .orderBy(pipelineEvents.createdAt);
  }

  async createPipelineEvent(event: InsertPipelineEvent): Promise<PipelineEvent> {
    const [created] = await db.insert(pipelineEvents).values(event).returning();
    return created;
  }

  async clearPipelineJobs(): Promise<void> {
    await db.delete(pipelineEvents);
    await db.delete(pipelineJobs);
  }

  async listFaceSwapJobs(limit = 50): Promise<FaceSwapJob[]> {
    return db.select().from(faceSwapJobs).orderBy(desc(faceSwapJobs.createdAt)).limit(limit);
  }

  async createFaceSwapJob(job: InsertFaceSwapJob): Promise<FaceSwapJob> {
    const [created] = await db.insert(faceSwapJobs).values(job).returning();
    return created;
  }

  async updateFaceSwapJob(id: string, data: Partial<InsertFaceSwapJob>): Promise<FaceSwapJob | undefined> {
    const [updated] = await db.update(faceSwapJobs).set(data).where(eq(faceSwapJobs.id, id)).returning();
    return updated;
  }

  async listTestRuns(limit = 50): Promise<TestRun[]> {
    return db.select().from(testRuns).orderBy(desc(testRuns.createdAt)).limit(limit);
  }

  async saveTestRun(run: InsertTestRun, results: InsertTestResult[]): Promise<TestRun> {
    return db.transaction(async (tx) => {
      const [created] = await tx.insert(testRuns).values(run).returning();
      if (results.length > 0) {
        const withRunId = results.map((r) => ({ ...r, runId: created.id }));
        await tx.insert(testResults).values(withRunId);
      }
      return created;
    });
  }

  async getTestResults(runId: string): Promise<TestResult2[]> {
    return db.select().from(testResults)
      .where(eq(testResults.runId, runId))
      .orderBy(testResults.testId);
  }
}

export const storage = new DatabaseStorage();
