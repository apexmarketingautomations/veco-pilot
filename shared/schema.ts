import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const scripts = pgTable("scripts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  intent: text("intent").notNull(),
  category: text("category").notNull(),
  context: text("context").notNull().default("fusion"),
  params: text("params").default("{}"),
  icon: text("icon").default("Command"),
  color: text("color").default("bg-blue-500/10 text-blue-500 hover:bg-blue-500/20 border-blue-500/20"),
  isFavorite: boolean("is_favorite").default(false),
  sortOrder: integer("sort_order").default(0),
});

export const commandHistory = pgTable("command_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  intent: text("intent").notNull(),
  params: text("params").default("{}"),
  prompt: text("prompt"),
  status: text("status").notNull().default("success"),
  message: text("message"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const bridgeSettings = pgTable("bridge_settings", {
  id: varchar("id").primaryKey().default(sql`'default'`),
  bridgeUrl: text("bridge_url").notNull().default("http://localhost:5000"),
  defaultContext: text("default_context").notNull().default("fusion"),
});

// Pipeline job tracking — mirrors the Python PipelineJob state
export const pipelineJobs = pgTable("pipeline_jobs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  composition: text("composition").default("HelloWorld"),
  status: text("status").notNull().default("pending"), // pending | running | complete | failed | cancelled
  progress: integer("progress").default(0),            // 0-100
  videoUrl: text("video_url"),
  error: text("error"),
  watchFolder: text("watch_folder"),
  outputFolder: text("output_folder"),
  createdAt: timestamp("created_at").defaultNow(),
  completedAt: timestamp("completed_at"),
});

// Individual events emitted during a pipeline run
export const pipelineEvents = pgTable("pipeline_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  jobId: text("job_id").notNull(),
  type: text("type").notNull(), // STEP_START | STEP_COMPLETE | STEP_FAIL | TOOL_CALL | TOOL_RESULT | RETRY
  step: text("step"),
  tool: text("tool"),
  input: text("input").default("{}"),
  output: text("output").default("{}"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Face Swap jobs — dispatched to local bridge running FaceFusion
export const faceSwapJobs = pgTable("face_swap_jobs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  status: text("status").notNull().default("pending"), // pending | running | done | failed
  sourcePath: text("source_path").notNull(),
  targetPath: text("target_path").notNull(),
  outputPath: text("output_path"),
  options: jsonb("options").$type<{ faceSelectorMode?: string; faceEnhancer?: boolean; outputQuality?: number; processorModel?: string }>().default({}),
  error: text("error"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Test run history — stores each test run's summary + per-test results
export const testRuns = pgTable("test_runs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  stress: boolean("stress").default(false),
  total: integer("total").notNull(),
  passed: integer("passed").notNull(),
  failed: integer("failed").notNull(),
  avgLatencyMs: integer("avg_latency_ms"),
  criticalFailures: text("critical_failures").array().default(sql`'{}'`),
  createdAt: timestamp("created_at").defaultNow(),
});

export const testResults = pgTable("test_results", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  runId: varchar("run_id").notNull(),
  testId: text("test_id").notNull(),
  name: text("name").notNull(),
  status: text("status").notNull(), // PASS | FAIL
  durationMs: integer("duration_ms").notNull(),
  message: text("message").notNull().default(""),
});

export const insertTestRunSchema = createInsertSchema(testRuns).omit({ id: true, createdAt: true });
export const insertTestResultSchema = createInsertSchema(testResults).omit({ id: true });

export type InsertTestRun = z.infer<typeof insertTestRunSchema>;
export type TestRun = typeof testRuns.$inferSelect;
export type InsertTestResult = z.infer<typeof insertTestResultSchema>;
export type TestResult2 = typeof testResults.$inferSelect;

export const insertScriptSchema = createInsertSchema(scripts).omit({ id: true });
export const insertCommandHistorySchema = createInsertSchema(commandHistory).omit({ id: true, createdAt: true });
export const insertBridgeSettingsSchema = createInsertSchema(bridgeSettings).omit({ id: true });
export const insertPipelineJobSchema = createInsertSchema(pipelineJobs).omit({ id: true, createdAt: true, completedAt: true });
export const insertPipelineEventSchema = createInsertSchema(pipelineEvents).omit({ id: true, createdAt: true });
export const insertFaceSwapJobSchema = createInsertSchema(faceSwapJobs).omit({ id: true, createdAt: true });

export type InsertScript = z.infer<typeof insertScriptSchema>;
export type Script = typeof scripts.$inferSelect;

export type InsertCommandHistory = z.infer<typeof insertCommandHistorySchema>;
export type CommandHistory = typeof commandHistory.$inferSelect;

export type InsertBridgeSettings = z.infer<typeof insertBridgeSettingsSchema>;
export type BridgeSettings = typeof bridgeSettings.$inferSelect;

export type InsertPipelineJob = z.infer<typeof insertPipelineJobSchema>;
export type PipelineJob = typeof pipelineJobs.$inferSelect;

export type InsertPipelineEvent = z.infer<typeof insertPipelineEventSchema>;
export type PipelineEvent = typeof pipelineEvents.$inferSelect;

export type InsertFaceSwapJob = z.infer<typeof insertFaceSwapJobSchema>;
export type FaceSwapJob = typeof faceSwapJobs.$inferSelect;

export * from "./models/chat";
