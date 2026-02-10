import { 
  type Script, type InsertScript,
  type CommandHistory, type InsertCommandHistory,
  type BridgeSettings, type InsertBridgeSettings,
  scripts, commandHistory, bridgeSettings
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
}

export const storage = new DatabaseStorage();
