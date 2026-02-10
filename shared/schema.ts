import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, timestamp } from "drizzle-orm/pg-core";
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

export const insertScriptSchema = createInsertSchema(scripts).omit({ id: true });
export const insertCommandHistorySchema = createInsertSchema(commandHistory).omit({ id: true, createdAt: true });
export const insertBridgeSettingsSchema = createInsertSchema(bridgeSettings).omit({ id: true });

export type InsertScript = z.infer<typeof insertScriptSchema>;
export type Script = typeof scripts.$inferSelect;

export type InsertCommandHistory = z.infer<typeof insertCommandHistorySchema>;
export type CommandHistory = typeof commandHistory.$inferSelect;

export type InsertBridgeSettings = z.infer<typeof insertBridgeSettingsSchema>;
export type BridgeSettings = typeof bridgeSettings.$inferSelect;
