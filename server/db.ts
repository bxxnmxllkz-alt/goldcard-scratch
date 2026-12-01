import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { type InsertUser, users } from "../drizzle/schema";
import { ENV } from "./_core/env";

let _pool: Pool | null = null;
let _db: ReturnType<typeof drizzle> | null = null;

function resolveSslOption(uri: string) {
  if (uri.includes("sslmode=disable")) return false;
  if (uri.includes("sslmode=require") || uri.includes(".render.com")) {
    return { rejectUnauthorized: false };
  }
  if (uri.includes("dpg-") && !uri.includes(".render.com")) {
    return false;
  }
  return process.env.NODE_ENV === "production"
    ? { rejectUnauthorized: false }
    : false;
}

export function getDbSchema(): string | null {
  const raw = process.env.DB_SCHEMA?.trim();
  if (!raw || raw === "public") return null;
  if (!/^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(raw)) {
    throw new Error(`Invalid DB_SCHEMA: ${raw}`);
  }
  return raw;
}

export function getPgPool(): Pool | null {
  if (!_pool && process.env.DATABASE_URL) {
    const schema = getDbSchema();
    _pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 15_000,
      ssl: resolveSslOption(process.env.DATABASE_URL),
      ...(schema ? { options: `-c search_path=${schema}` } : {}),
    });
  }
  return _pool;
}

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      const pool = getPgPool();
      if (pool) {
        _db = drizzle(pool);
      }
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    throw new Error("Database is not available");
  }

  const values: InsertUser = {
    openId: user.openId,
    name: user.name ?? null,
    email: user.email ?? null,
    loginMethod: user.loginMethod ?? null,
    role: user.role ?? (user.openId === ENV.ownerOpenId ? "admin" : "user"),
    lastSignedIn: user.lastSignedIn ?? new Date(),
  };

  await db
    .insert(users)
    .values(values)
    .onConflictDoUpdate({
      target: users.openId,
      set: {
        name: values.name,
        email: values.email,
        loginMethod: values.loginMethod,
        role: values.role,
        lastSignedIn: values.lastSignedIn,
        updatedAt: new Date(),
      },
    });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(users)
    .where(eq(users.openId, openId))
    .limit(1);
  return result[0];
}
