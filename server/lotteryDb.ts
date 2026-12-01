import { createHash, randomInt } from "crypto";
import { and, asc, desc, eq, gt, ilike, or, sql } from "drizzle-orm";
import {
  adminAccounts,
  appSettings,
  drawRecords,
  prizes,
  serialCodes,
  type InsertPrize,
} from "../drizzle/schema";
import {
  calculateEffectiveProbabilities,
  type ClaimStatus,
  type ParticipationMode,
  type PrizeCategory,
  type PrizeItem,
  type SerialCodeStatus,
} from "../shared/lottery";
import {
  generateRandomSecret,
  hashPassword,
  parseAdminToken,
  verifyPassword,
} from "./adminAuth";
import { getDb, getDbSchema, getPgPool } from "./db";

const SEED_VERSION = "v1";
const DEFAULT_ADMIN_PASSWORD = "admin1234";
const DEFAULT_ADMIN_USERNAME = "admin";

const SETTING_KEYS = {
  seedVersion: "seed_version",
  adminPasswordHash: "admin_password_hash",
  adminJwtSecret: "admin_jwt_secret",
  adminSessionVersion: "admin_session_version",
  participationMode: "participation_mode",
  eventTitle: "event_title",
  eventSubtitle: "event_subtitle",
  eventPeriod: "event_period",
} as const;

export const GALA_DEFAULT_PRIZES: Omit<InsertPrize, "id" | "createdAt" | "updatedAt">[] = [
  {
    name: "頭獎｜勞力士黑水鬼",
    tierLabel: "頭獎",
    description: "實體頂級奢華名錶・中獎後請聯繫專屬代理核對寄送資訊",
    category: "physical",
    probability: 5,
    totalStock: 1,
    remainingStock: 1,
    isFallback: false,
    isWinning: true,
    sortOrder: 1,
  },
  {
    name: "貳獎｜金條二兩",
    tierLabel: "貳獎",
    description: "實體 9999 純金二兩金條・聯繫專屬代理核對寄送資訊",
    category: "physical",
    probability: 10,
    totalStock: 5,
    remainingStock: 5,
    isFallback: false,
    isWinning: true,
    sortOrder: 2,
  },
  {
    name: "參獎｜東京雙人來回機票",
    tierLabel: "參獎",
    description: "雙人尊榮來回機票・聯繫專屬代理核對寄送與兌換資訊",
    category: "physical",
    probability: 15,
    totalStock: 20,
    remainingStock: 20,
    isFallback: false,
    isWinning: true,
    sortOrder: 3,
  },
  {
    name: "現金特獎｜$8,888 彩金",
    tierLabel: "現金獎",
    description: "憑中獎畫面與兌獎碼聯繫代理派彩・綁定 1 倍流水即可申請託售",
    category: "cash",
    probability: 5,
    totalStock: 10,
    remainingStock: 10,
    isFallback: false,
    isWinning: true,
    sortOrder: 4,
  },
  {
    name: "現金大獎｜$5,888 彩金",
    tierLabel: "現金獎",
    description: "憑中獎畫面與兌獎碼聯繫代理派彩・綁定 1 倍流水即可申請託售",
    category: "cash",
    probability: 5,
    totalStock: 20,
    remainingStock: 20,
    isFallback: false,
    isWinning: true,
    sortOrder: 5,
  },
  {
    name: "現金獎｜$3,888 彩金",
    tierLabel: "現金獎",
    description: "憑中獎畫面與兌獎碼聯繫代理派彩・綁定 1 倍流水即可申請託售",
    category: "cash",
    probability: 5,
    totalStock: 30,
    remainingStock: 30,
    isFallback: false,
    isWinning: true,
    sortOrder: 6,
  },
  {
    name: "現金獎｜$888 彩金",
    tierLabel: "現金獎",
    description: "憑中獎畫面與兌獎碼聯繫代理派彩・綁定 1 倍流水即可申請託售",
    category: "cash",
    probability: 10,
    totalStock: 50,
    remainingStock: 50,
    isFallback: false,
    isWinning: true,
    sortOrder: 7,
  },
  {
    name: "現金獎｜$388 彩金",
    tierLabel: "現金獎",
    description: "憑中獎畫面與兌獎碼聯繫代理派彩・綁定 1 倍流水即可申請託售",
    category: "cash",
    probability: 10,
    totalStock: 100,
    remainingStock: 100,
    isFallback: false,
    isWinning: true,
    sortOrder: 8,
  },
  {
    name: "現金獎｜$188 彩金",
    tierLabel: "現金獎",
    description: "憑中獎畫面與兌獎碼聯繫代理派彩・綁定 1 倍流水即可申請託售",
    category: "cash",
    probability: 15,
    totalStock: -1,
    remainingStock: -1,
    isFallback: false,
    isWinning: true,
    sortOrder: 9,
  },
  {
    name: "幸運現金獎｜$88 彩金",
    tierLabel: "現金獎",
    description: "張張有獎保底彩金・憑兌獎碼聯繫代理派彩（綁定 1 倍流水）",
    category: "cash",
    probability: 20,
    totalStock: -1,
    remainingStock: -1,
    isFallback: true,
    isWinning: true,
    sortOrder: 10,
  },
];

export const SIMPLE_FOUR_PRIZES: Omit<InsertPrize, "id" | "createdAt" | "updatedAt">[] = [
  {
    name: "頭獎｜勞力士黑水鬼",
    tierLabel: "頭獎",
    description: "限量 1 名・聯繫專屬代理核對寄送資訊",
    category: "physical",
    probability: 5,
    totalStock: 1,
    remainingStock: 1,
    isFallback: false,
    isWinning: true,
    sortOrder: 1,
  },
  {
    name: "貳獎｜金條二兩",
    tierLabel: "貳獎",
    description: "限量 5 名・聯繫專屬代理核對寄送資訊",
    category: "physical",
    probability: 15,
    totalStock: 5,
    remainingStock: 5,
    isFallback: false,
    isWinning: true,
    sortOrder: 2,
  },
  {
    name: "參獎｜東京雙人來回機票",
    tierLabel: "參獎",
    description: "限量 20 名・聯繫專屬代理核對寄送資訊",
    category: "physical",
    probability: 30,
    totalStock: 20,
    remainingStock: 20,
    isFallback: false,
    isWinning: true,
    sortOrder: 3,
  },
  {
    name: "銘謝惠顧",
    tierLabel: "感謝參與",
    description: "感謝您的參與，歡迎明日再接再厲！",
    category: "none",
    probability: 50,
    totalStock: -1,
    remainingStock: -1,
    isFallback: true,
    isWinning: false,
    sortOrder: 4,
  },
];

let seedPromise: Promise<void> | null = null;

async function requireDb() {
  const db = await getDb();
  if (!db) {
    throw new Error("資料庫尚未連線，請確認環境設定。");
  }
  return db;
}

function generateRedemptionCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const block = () =>
    Array.from({ length: 4 }, () => alphabet[randomInt(0, alphabet.length)]).join("");
  return `VIP-${block()}-${block()}`;
}

function generateSerialCodeString(prefix: string): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const part = (len: number) =>
    Array.from({ length: len }, () => alphabet[randomInt(0, alphabet.length)]).join("");
  const cleanPrefix = prefix.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 6);
  return cleanPrefix ? `${cleanPrefix}-${part(4)}-${part(4)}` : `GC-${part(4)}-${part(4)}`;
}

function buildAdvisoryLockKey(scope: string, value: string): string {
  const schema = getDbSchema();
  const effectiveScope = schema ? `${schema}:${scope}` : scope;
  const digest = createHash("sha256").update(`${effectiveScope}:${value}`).digest("hex").slice(0, 32);
  return `gc_${effectiveScope}_${digest}`;
}

async function ensureTablesCreated(): Promise<void> {
  const pool = getPgPool();
  if (!pool) return;
  const schema = getDbSchema();
  if (schema) {
    await pool.query(`CREATE SCHEMA IF NOT EXISTS "${schema}"`);
  }
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      "openId" VARCHAR(64) NOT NULL UNIQUE,
      name TEXT,
      email VARCHAR(320),
      "loginMethod" VARCHAR(64),
      role VARCHAR(16) NOT NULL DEFAULT 'user',
      "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW(),
      "lastSignedIn" TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS prizes (
      id SERIAL PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      "tierLabel" VARCHAR(40) NOT NULL,
      description VARCHAR(255) NOT NULL DEFAULT '',
      category VARCHAR(16) NOT NULL DEFAULT 'cash',
      probability DOUBLE PRECISION NOT NULL,
      "totalStock" INTEGER NOT NULL,
      "remainingStock" INTEGER NOT NULL,
      "isFallback" BOOLEAN NOT NULL DEFAULT FALSE,
      "isWinning" BOOLEAN NOT NULL DEFAULT TRUE,
      "sortOrder" INTEGER NOT NULL DEFAULT 0,
      "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS draw_records (
      id SERIAL PRIMARY KEY,
      "participantId" VARCHAR(120) NOT NULL,
      "serialCode" VARCHAR(64),
      "deviceId" VARCHAR(128),
      "prizeId" INTEGER,
      "prizeName" VARCHAR(120) NOT NULL,
      "prizeTier" VARCHAR(40) NOT NULL,
      "prizeCategory" VARCHAR(16) NOT NULL DEFAULT 'cash',
      "isWinning" BOOLEAN NOT NULL DEFAULT TRUE,
      "redemptionCode" VARCHAR(32) NOT NULL UNIQUE,
      "isScratched" BOOLEAN NOT NULL DEFAULT FALSE,
      "claimStatus" VARCHAR(16) NOT NULL DEFAULT 'pending',
      "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
      "scratchedAt" TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS serial_codes (
      id SERIAL PRIMARY KEY,
      code VARCHAR(64) NOT NULL UNIQUE,
      "assignedMember" VARCHAR(120),
      status VARCHAR(16) NOT NULL DEFAULT 'unused',
      "usedBy" VARCHAR(120),
      "usedAt" TIMESTAMP,
      "drawRecordId" INTEGER,
      "createdAt" TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS app_settings (
      "settingKey" VARCHAR(64) PRIMARY KEY,
      "settingValue" TEXT NOT NULL,
      "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS admin_accounts (
      id SERIAL PRIMARY KEY,
      username VARCHAR(64) NOT NULL UNIQUE,
      "displayName" VARCHAR(80) NOT NULL,
      "passwordHash" TEXT NOT NULL,
      status VARCHAR(16) NOT NULL DEFAULT 'active',
      "sessionVersion" INTEGER NOT NULL DEFAULT 1,
      "lastLoginAt" TIMESTAMP,
      "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);
}

/**
 * One-time idempotent seed guarded by app_settings.seed_version.
 * Never overwrites subsequent admin edits on process restarts.
 */
export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      await ensureTablesCreated();
      const db = await requireDb();
      const existingSettings = await db.select().from(appSettings);
      const settingsMap = new Map(
        existingSettings.map(row => [row.settingKey, row.settingValue])
      );

      const seedDefaultSetting = async (settingKey: string, settingValue: string) => {
        if (!settingsMap.has(settingKey)) {
          await db
            .insert(appSettings)
            .values({ settingKey, settingValue })
            .onConflictDoNothing({ target: appSettings.settingKey });
        }
      };

      await seedDefaultSetting(
        SETTING_KEYS.adminPasswordHash,
        hashPassword(DEFAULT_ADMIN_PASSWORD)
      );
      await seedDefaultSetting(SETTING_KEYS.adminJwtSecret, generateRandomSecret());
      await seedDefaultSetting(SETTING_KEYS.adminSessionVersion, "1");
      await seedDefaultSetting(SETTING_KEYS.participationMode, "serial_code");
      await seedDefaultSetting(SETTING_KEYS.eventTitle, "歲末狂歡刮刮樂");
      await seedDefaultSetting(SETTING_KEYS.eventSubtitle, "張張有獎・絕無銘謝惠顧");
      await seedDefaultSetting(SETTING_KEYS.eventPeriod, "12/1 ~ 12/15");

      // Always ensure at least one admin account exists (migrates prior password hash if set)
      const existingAdmins = await db
        .select({ id: adminAccounts.id })
        .from(adminAccounts)
        .limit(1);
      if (existingAdmins.length === 0) {
        const migratedHash =
          settingsMap.get(SETTING_KEYS.adminPasswordHash) ??
          hashPassword(DEFAULT_ADMIN_PASSWORD);
        await db
          .insert(adminAccounts)
          .values({
            username: DEFAULT_ADMIN_USERNAME,
            displayName: "系統總管理員",
            passwordHash: migratedHash,
            status: "active",
            sessionVersion: 1,
          })
          .onConflictDoNothing({ target: adminAccounts.username });
      }

      if (settingsMap.get(SETTING_KEYS.seedVersion) === SEED_VERSION) {
        return;
      }

      const existingPrizes = await db.select({ id: prizes.id }).from(prizes).limit(1);
      if (existingPrizes.length === 0) {
        await db.insert(prizes).values(GALA_DEFAULT_PRIZES);
      }

      const existingCodes = await db
        .select({ id: serialCodes.id })
        .from(serialCodes)
        .limit(1);
      if (existingCodes.length === 0) {
        const defaultCodes = Array.from({ length: 8 }, (_, idx) => ({
          code: `VIP2026-00${idx + 1}`,
          assignedMember: null,
          status: "unused" as const,
        }));
        await db.insert(serialCodes).values(defaultCodes);
      }

      await db
        .insert(appSettings)
        .values({
          settingKey: SETTING_KEYS.seedVersion,
          settingValue: SEED_VERSION,
        })
        .onConflictDoUpdate({
          target: appSettings.settingKey,
          set: { settingValue: SEED_VERSION, updatedAt: new Date() },
        });
    })().catch(error => {
      seedPromise = null;
      throw error;
    });
  }
  return seedPromise;
}

export async function getAdminAuthMeta(): Promise<{
  jwtSecret: string;
  sessionVersion: number;
}> {
  await ensureSeeded();
  const db = await requireDb();
  const rows = await db
    .select()
    .from(appSettings)
    .where(
      or(
        eq(appSettings.settingKey, SETTING_KEYS.adminJwtSecret),
        eq(appSettings.settingKey, SETTING_KEYS.adminSessionVersion)
      )
    );
  const map = new Map(rows.map(r => [r.settingKey, r.settingValue]));
  const jwtSecret = map.get(SETTING_KEYS.adminJwtSecret) ?? generateRandomSecret();
  const sessionVersion = Number(map.get(SETTING_KEYS.adminSessionVersion) ?? "1") || 1;
  return { jwtSecret, sessionVersion };
}

export async function verifyAdminSessionFromToken(
  token: string | undefined
): Promise<{ id: number; username: string; displayName: string } | null> {
  if (!token) return null;
  const { jwtSecret } = await getAdminAuthMeta();
  const parsed = await parseAdminToken(token, jwtSecret);
  if (!parsed) return null;

  const db = await requireDb();
  const rows = await db
    .select()
    .from(adminAccounts)
    .where(eq(adminAccounts.id, parsed.adminId))
    .limit(1);

  const account = rows[0];
  if (!account) return null;
  if (account.status !== "active") return null;
  if (account.sessionVersion !== parsed.sessionVersion) return null;

  return {
    id: account.id,
    username: account.username,
    displayName: account.displayName,
  };
}

export async function authenticateAdminCredentials(
  username: string,
  password: string
): Promise<{
  id: number;
  username: string;
  displayName: string;
  sessionVersion: number;
  jwtSecret: string;
}> {
  await ensureSeeded();
  const db = await requireDb();
  const cleanUsername = username.trim().toLowerCase();
  if (!cleanUsername) {
    throw new Error("請輸入管理員帳號。");
  }

  const rows = await db
    .select()
    .from(adminAccounts)
    .where(eq(adminAccounts.username, cleanUsername))
    .limit(1);

  const account = rows[0];
  if (!account || !verifyPassword(password, account.passwordHash)) {
    throw new Error("管理員帳號或密碼錯誤，請重新輸入。");
  }
  if (account.status !== "active") {
    throw new Error("此管理員帳號已被停用，無法登入後台。");
  }

  await db
    .update(adminAccounts)
    .set({ lastLoginAt: new Date() })
    .where(eq(adminAccounts.id, account.id));

  const { jwtSecret } = await getAdminAuthMeta();
  return {
    id: account.id,
    username: account.username,
    displayName: account.displayName,
    sessionVersion: account.sessionVersion,
    jwtSecret,
  };
}

export async function updateAdminAccountPassword(
  adminId: number,
  currentPassword: string,
  newPassword: string
): Promise<{
  id: number;
  username: string;
  displayName: string;
  sessionVersion: number;
  jwtSecret: string;
}> {
  await ensureSeeded();
  const db = await requireDb();
  const rows = await db
    .select()
    .from(adminAccounts)
    .where(eq(adminAccounts.id, adminId))
    .limit(1);
  const account = rows[0];
  if (!account || !verifyPassword(currentPassword, account.passwordHash)) {
    throw new Error("目前管理員密碼不正確。");
  }

  const nextVersion = account.sessionVersion + 1;
  await db
    .update(adminAccounts)
    .set({
      passwordHash: hashPassword(newPassword),
      sessionVersion: nextVersion,
    })
    .where(eq(adminAccounts.id, adminId));

  const { jwtSecret } = await getAdminAuthMeta();
  return {
    id: account.id,
    username: account.username,
    displayName: account.displayName,
    sessionVersion: nextVersion,
    jwtSecret,
  };
}

export async function listAdminAccounts() {
  await ensureSeeded();
  const db = await requireDb();
  return db
    .select({
      id: adminAccounts.id,
      username: adminAccounts.username,
      displayName: adminAccounts.displayName,
      status: adminAccounts.status,
      lastLoginAt: adminAccounts.lastLoginAt,
      createdAt: adminAccounts.createdAt,
    })
    .from(adminAccounts)
    .orderBy(asc(adminAccounts.id));
}

export async function createAdminAccount(input: {
  username: string;
  displayName: string;
  password: string;
}) {
  await ensureSeeded();
  const db = await requireDb();
  const cleanUsername = input.username.trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,32}$/.test(cleanUsername)) {
    throw new Error("管理員帳號須為 3~32 碼英文字母、數字、點、底線或連字號。");
  }
  const existing = await db
    .select({ id: adminAccounts.id })
    .from(adminAccounts)
    .where(eq(adminAccounts.username, cleanUsername))
    .limit(1);
  if (existing.length > 0) {
    throw new Error("此管理員帳號已存在，請改用其他帳號名稱。");
  }

  const [res] = await db
    .insert(adminAccounts)
    .values({
      username: cleanUsername,
      displayName: input.displayName.trim() || cleanUsername,
      passwordHash: hashPassword(input.password),
      status: "active",
      sessionVersion: 1,
    })
    .returning({ id: adminAccounts.id });
  return { id: Number(res.id) };
}

export async function setAdminAccountStatus(
  targetId: number,
  actorId: number,
  status: "active" | "disabled"
) {
  await ensureSeeded();
  if (targetId === actorId && status === "disabled") {
    throw new Error("無法停用目前登入中的管理員帳號。");
  }
  const db = await requireDb();
  await db
    .update(adminAccounts)
    .set({
      status,
      // Incrementing sessionVersion immediately revokes any open session when disabled
      sessionVersion: sql`${adminAccounts.sessionVersion} + 1`,
    })
    .where(eq(adminAccounts.id, targetId));
  return { success: true };
}

export async function resetAdminAccountPassword(
  targetId: number,
  newPassword: string
) {
  await ensureSeeded();
  const db = await requireDb();
  await db
    .update(adminAccounts)
    .set({
      passwordHash: hashPassword(newPassword),
      sessionVersion: sql`${adminAccounts.sessionVersion} + 1`,
    })
    .where(eq(adminAccounts.id, targetId));
  return { success: true };
}

export async function deleteAdminAccount(targetId: number, actorId: number) {
  await ensureSeeded();
  if (targetId === actorId) {
    throw new Error("無法刪除目前登入中的管理員帳號。");
  }
  const db = await requireDb();
  const activeAdmins = await db
    .select({ id: adminAccounts.id })
    .from(adminAccounts)
    .where(eq(adminAccounts.status, "active"));
  if (activeAdmins.length <= 1 && activeAdmins.some(a => a.id === targetId)) {
    throw new Error("系統至少須保留 1 組啟用中的管理員帳號。");
  }
  await db.delete(adminAccounts).where(eq(adminAccounts.id, targetId));
  return { success: true };
}

export async function getPublicSettings() {
  await ensureSeeded();
  const db = await requireDb();
  const rows = await db.select().from(appSettings);
  const map = new Map(rows.map(r => [r.settingKey, r.settingValue]));
  const rawMode = map.get(SETTING_KEYS.participationMode) ?? "serial_code";
  const participationMode: ParticipationMode =
    rawMode === "device_once" ||
    rawMode === "member_once" ||
    rawMode === "serial_code" ||
    rawMode === "unlimited"
      ? rawMode
      : "serial_code";

  return {
    participationMode,
    eventTitle: map.get(SETTING_KEYS.eventTitle) ?? "歲末狂歡刮刮樂",
    eventSubtitle: map.get(SETTING_KEYS.eventSubtitle) ?? "張張有獎・絕無銘謝惠顧",
    eventPeriod: map.get(SETTING_KEYS.eventPeriod) ?? "12/1 ~ 12/15",
  };
}

export async function verifyAdminLoginPassword(password: string): Promise<boolean> {
  await ensureSeeded();
  const db = await requireDb();
  const rows = await db
    .select()
    .from(appSettings)
    .where(eq(appSettings.settingKey, SETTING_KEYS.adminPasswordHash))
    .limit(1);
  if (rows.length === 0) return false;
  return verifyPassword(password, rows[0].settingValue);
}

export async function updateAdminPassword(
  currentPassword: string,
  newPassword: string
): Promise<{ sessionVersion: number; jwtSecret: string }> {
  const valid = await verifyAdminLoginPassword(currentPassword);
  if (!valid) {
    throw new Error("目前管理員密碼不正確。");
  }
  const db = await requireDb();
  const meta = await getAdminAuthMeta();
  const nextVersion = meta.sessionVersion + 1;

  await db
    .insert(appSettings)
    .values({
      settingKey: SETTING_KEYS.adminPasswordHash,
      settingValue: hashPassword(newPassword),
    })
    .onConflictDoUpdate({
      target: appSettings.settingKey,
      set: { settingValue: hashPassword(newPassword), updatedAt: new Date() },
    });

  // Bump sessionVersion so all previously issued admin JWT tokens are revoked immediately
  await db
    .insert(appSettings)
    .values({
      settingKey: SETTING_KEYS.adminSessionVersion,
      settingValue: String(nextVersion),
    })
    .onConflictDoUpdate({
      target: appSettings.settingKey,
      set: { settingValue: String(nextVersion), updatedAt: new Date() },
    });

  return { sessionVersion: nextVersion, jwtSecret: meta.jwtSecret };
}

export async function updateAppSettings(input: {
  participationMode?: ParticipationMode;
  eventTitle?: string;
  eventSubtitle?: string;
  eventPeriod?: string;
}) {
  await ensureSeeded();
  const db = await requireDb();
  const entries: Array<[string, string]> = [];
  if (input.participationMode !== undefined) {
    entries.push([SETTING_KEYS.participationMode, input.participationMode]);
  }
  if (input.eventTitle !== undefined) {
    entries.push([SETTING_KEYS.eventTitle, input.eventTitle.trim()]);
  }
  if (input.eventSubtitle !== undefined) {
    entries.push([SETTING_KEYS.eventSubtitle, input.eventSubtitle.trim()]);
  }
  if (input.eventPeriod !== undefined) {
    entries.push([SETTING_KEYS.eventPeriod, input.eventPeriod.trim()]);
  }

  for (const [settingKey, settingValue] of entries) {
    await db
      .insert(appSettings)
      .values({ settingKey, settingValue })
      .onConflictDoUpdate({
        target: appSettings.settingKey,
        set: { settingValue, updatedAt: new Date() },
      });
  }
  return getPublicSettings();
}

export async function listPrizes(): Promise<PrizeItem[]> {
  await ensureSeeded();
  const db = await requireDb();
  const rows = await db
    .select()
    .from(prizes)
    .orderBy(asc(prizes.sortOrder), asc(prizes.id));
  return rows.map(r => ({
    id: r.id,
    name: r.name,
    tierLabel: r.tierLabel,
    description: r.description,
    category: r.category as PrizeCategory,
    probability: Number(r.probability),
    totalStock: r.totalStock,
    remainingStock: r.remainingStock,
    isFallback: r.isFallback,
    isWinning: r.isWinning,
    sortOrder: r.sortOrder,
  }));
}

export async function createPrize(input: {
  name: string;
  tierLabel: string;
  description?: string;
  category: PrizeCategory;
  probability: number;
  totalStock: number;
  isFallback: boolean;
  isWinning: boolean;
  sortOrder?: number;
}) {
  await ensureSeeded();
  const db = await requireDb();
  return db.transaction(async tx => {
    if (input.isFallback) {
      await tx.update(prizes).set({ isFallback: false });
    }
    const totalStock = input.totalStock < 0 ? -1 : Math.floor(input.totalStock);
    const [result] = await tx
      .insert(prizes)
      .values({
        name: input.name.trim(),
        tierLabel: input.tierLabel.trim(),
        description: (input.description ?? "").trim(),
        category: input.category,
        probability: input.probability,
        totalStock,
        remainingStock: totalStock,
        isFallback: input.isFallback,
        isWinning: input.isWinning,
        sortOrder: input.sortOrder ?? 99,
      })
      .returning({ id: prizes.id });
    return { id: Number(result.id) };
  });
}

export async function updatePrize(
  id: number,
  input: {
    name: string;
    tierLabel: string;
    description?: string;
    category: PrizeCategory;
    probability: number;
    totalStock: number;
    remainingStock?: number;
    isFallback: boolean;
    isWinning: boolean;
    sortOrder?: number;
  }
) {
  await ensureSeeded();
  const db = await requireDb();
  return db.transaction(async tx => {
    // Lock target row inside transaction so concurrent draws cannot be overwritten
    const existing = await tx
      .select()
      .from(prizes)
      .where(eq(prizes.id, id))
      .for("update")
      .limit(1);
    if (existing.length === 0) {
      throw new Error("找不到指定的獎項。");
    }
    const prev = existing[0];
    if (input.isFallback) {
      await tx.update(prizes).set({ isFallback: false });
    }

    const nextTotalStock = input.totalStock < 0 ? -1 : Math.floor(input.totalStock);
    let nextRemainingStock: number;
    if (nextTotalStock === -1) {
      nextRemainingStock = -1;
    } else if (input.remainingStock !== undefined) {
      // Only applied when admin explicitly edited remainingStock
      nextRemainingStock = Math.max(
        0,
        Math.min(nextTotalStock, Math.floor(input.remainingStock))
      );
    } else if (prev.totalStock === -1) {
      nextRemainingStock = nextTotalStock;
    } else {
      // Preserve live draws by shifting remainingStock strictly by totalStock delta
      const delta = nextTotalStock - prev.totalStock;
      nextRemainingStock = Math.max(
        0,
        Math.min(nextTotalStock, prev.remainingStock + delta)
      );
    }

    await tx
      .update(prizes)
      .set({
        name: input.name.trim(),
        tierLabel: input.tierLabel.trim(),
        description: (input.description ?? "").trim(),
        category: input.category,
        probability: input.probability,
        totalStock: nextTotalStock,
        remainingStock: nextRemainingStock,
        isFallback: input.isFallback,
        isWinning: input.isWinning,
        sortOrder: input.sortOrder ?? prev.sortOrder,
      })
      .where(eq(prizes.id, id));
  });
}

export async function deletePrize(id: number) {
  await ensureSeeded();
  const db = await requireDb();
  const all = await db.select().from(prizes);
  if (all.length <= 1) {
    throw new Error("系統至少須保留 1 個獎項，無法刪除最後一個獎項。");
  }
  await db.delete(prizes).where(eq(prizes.id, id));
}

export async function loadPrizePreset(preset: "gala" | "simple4") {
  await ensureSeeded();
  const db = await requireDb();
  const template = preset === "simple4" ? SIMPLE_FOUR_PRIZES : GALA_DEFAULT_PRIZES;
  await db.transaction(async tx => {
    await tx.delete(prizes);
    await tx.insert(prizes).values(template);
  });
  return listPrizes();
}

/**
 * Atomic, race-condition-safe draw engine.
 * - Acquires MySQL advisory lock for member_once / device_once eligibility keys to prevent double-draws.
 * - Locks prize rows FOR UPDATE inside the transaction and atomically decrements remainingStock
 *   with WHERE remainingStock > 0 on BOTH primary and fallback limited prizes so zero overselling is possible.
 */
export async function executeAtomicDraw(input: {
  participantId?: string;
  serialCode?: string;
  deviceId?: string;
}) {
  await ensureSeeded();
  const db = await requireDb();
  const settings = await getPublicSettings();

  const cleanParticipant = (input.participantId ?? "").trim();
  const cleanSerial = (input.serialCode ?? "").trim().toUpperCase();
  const cleanDevice = (input.deviceId ?? "").trim();

  if (settings.participationMode === "member_once" && !cleanParticipant) {
    throw new Error("請先輸入「會員帳號 / 手機號碼或姓名」以完成資格驗證。");
  }
  if (settings.participationMode === "serial_code") {
    if (!cleanParticipant) {
      throw new Error("請輸入「會員帳號」。");
    }
    if (!cleanSerial) {
      throw new Error("請輸入「刮卡序號」。");
    }
  }
  if (settings.participationMode === "device_once" && !cleanDevice) {
    throw new Error("無法識別裝置資訊，請重新整理頁面後再試。");
  }

  const effectiveParticipant = cleanParticipant || "VIP貴賓";
  const lockName =
    settings.participationMode === "member_once"
      ? buildAdvisoryLockKey("member", cleanParticipant.toLowerCase())
      : settings.participationMode === "device_once"
        ? buildAdvisoryLockKey("device", cleanDevice)
        : null;

  return db.transaction(async tx => {
    if (lockName) {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${lockName}))`);
    }

    try {
      // 1. Validate participation constraints under advisory lock
      if (settings.participationMode === "member_once") {
        const existing = await tx
          .select({ id: drawRecords.id })
          .from(drawRecords)
          .where(eq(drawRecords.participantId, cleanParticipant))
          .limit(1);
        if (existing.length > 0) {
          throw new Error("此會員帳號／手機號碼已完成抽獎，每人限參加 1 次。");
        }
      }

      if (settings.participationMode === "device_once") {
        const existing = await tx
          .select({ id: drawRecords.id })
          .from(drawRecords)
          .where(eq(drawRecords.deviceId, cleanDevice))
          .limit(1);
        if (existing.length > 0) {
          throw new Error("此裝置已完成抽獎，每台裝置限刮 1 次。");
        }
      }

      let consumedSerialId: number | null = null;
      if (settings.participationMode === "serial_code" || cleanSerial.length > 0) {
        const foundSerialRows = await tx
          .select()
          .from(serialCodes)
          .where(eq(serialCodes.code, cleanSerial))
          .for("update")
          .limit(1);

        const foundSerial = foundSerialRows[0];
        if (!foundSerial) {
          throw new Error("刮卡序號無效，請確認輸入是否正確。");
        }
        if (foundSerial.status === "used") {
          throw new Error("此刮卡序號已被使用，每組序號僅限抽獎一次。");
        }
        if (foundSerial.status === "disabled") {
          throw new Error("此刮卡序號已停用，請聯繫專屬代理。");
        }
        if (
          foundSerial.assignedMember &&
          foundSerial.assignedMember.trim().length > 0 &&
          foundSerial.assignedMember.trim().toLowerCase() !==
            effectiveParticipant.toLowerCase()
        ) {
          throw new Error("此刮卡序號與綁定的會員帳號不符，請確認會員帳號是否正確。");
        }

        const [serialResult] = await tx
          .update(serialCodes)
          .set({
            status: "used",
            usedBy: effectiveParticipant,
            usedAt: new Date(),
          })
          .where(
            and(eq(serialCodes.id, foundSerial.id), eq(serialCodes.status, "unused"))
          )
          .returning({ id: serialCodes.id });

        if (!serialResult) {
          throw new Error("刮卡序號無效、已停用或已被使用，請確認序號或聯繫專屬代理。");
        }
        consumedSerialId = foundSerial.id;
      }

      // 2. Lock live prizes FOR UPDATE and compute effective weights
      const rawPrizes = await tx
        .select()
        .from(prizes)
        .orderBy(asc(prizes.sortOrder), asc(prizes.id))
        .for("update");

      if (rawPrizes.length === 0) {
        throw new Error("獎池尚未設定獎項，請聯繫活動管理員。");
      }

      const prizeItems: PrizeItem[] = rawPrizes.map(r => ({
        id: r.id,
        name: r.name,
        tierLabel: r.tierLabel,
        description: r.description,
        category: r.category as PrizeCategory,
        probability: Number(r.probability),
        totalStock: r.totalStock,
        remainingStock: r.remainingStock,
        isFallback: r.isFallback,
        isWinning: r.isWinning,
        sortOrder: r.sortOrder,
      }));

      const summary = calculateEffectiveProbabilities(prizeItems);
      const eligible = prizeItems.filter(
        p => (summary.byPrizeId[p.id]?.effectiveProbability ?? 0) > 0
      );

      if (eligible.length === 0) {
        throw new Error("所有獎項庫存皆已派發完畢，感謝您的熱情參與！");
      }

      const totalWeight = eligible.reduce(
        (acc, p) => acc + (summary.byPrizeId[p.id]?.effectiveProbability ?? 0),
        0
      );
      const SCALE = 100_000;
      const maxRoll = Math.max(1, Math.round(totalWeight * SCALE));
      const roll = randomInt(0, maxRoll);

      let cumulative = 0;
      let selectedPrize = eligible[eligible.length - 1];
      for (const prize of eligible) {
        cumulative += Math.round(
          (summary.byPrizeId[prize.id]?.effectiveProbability ?? 0) * SCALE
        );
        if (roll < cumulative) {
          selectedPrize = prize;
          break;
        }
      }

      // 3. Atomic anti-oversell stock deduction (applies to fallback too if limited)
      const tryDeduct = async (target: PrizeItem): Promise<boolean> => {
        if (target.totalStock === -1) return true;
        const updated = await tx
          .update(prizes)
          .set({ remainingStock: sql`${prizes.remainingStock} - 1` })
          .where(and(eq(prizes.id, target.id), gt(prizes.remainingStock, 0)))
          .returning({ id: prizes.id });
        return updated.length === 1;
      };

      const deducted = await tryDeduct(selectedPrize);
      if (!deducted) {
        // Fallback candidate must be distinct and also pass atomic stock check
        const fallbackCandidates = [
          prizeItems.find(p => p.id === summary.fallbackPrizeId && p.id !== selectedPrize.id),
          prizeItems.find(p => p.totalStock === -1 && p.id !== selectedPrize.id),
        ].filter((p): p is PrizeItem => Boolean(p));

        let awardedFallback: PrizeItem | null = null;
        for (const candidate of fallbackCandidates) {
          if (await tryDeduct(candidate)) {
            awardedFallback = candidate;
            break;
          }
        }
        if (!awardedFallback) {
          throw new Error("該獎項剛剛已全數抽出，請重新嘗試開刮！");
        }
        selectedPrize = awardedFallback;
      }

      // 4. Persist draw record with unique redemption code
      const redemptionCode = generateRedemptionCode();
      const [inserted] = await tx
        .insert(drawRecords)
        .values({
          participantId: effectiveParticipant,
          serialCode: cleanSerial || null,
          deviceId: cleanDevice || null,
          prizeId: selectedPrize.id,
          prizeName: selectedPrize.name,
          prizeTier: selectedPrize.tierLabel,
          prizeCategory: selectedPrize.category,
          isWinning: selectedPrize.isWinning,
          redemptionCode,
          isScratched: false,
          claimStatus: selectedPrize.isWinning ? "pending" : "claimed",
        })
        .returning({ id: drawRecords.id });

      const recordId = Number(inserted.id);

      if (consumedSerialId) {
        await tx
          .update(serialCodes)
          .set({ drawRecordId: recordId })
          .where(eq(serialCodes.id, consumedSerialId));
      }

      return {
        recordId,
        participantId: effectiveParticipant,
        serialCode: cleanSerial || null,
        prizeId: selectedPrize.id,
        prizeName: selectedPrize.name,
        prizeTier: selectedPrize.tierLabel,
        prizeDescription: selectedPrize.description,
        prizeCategory: selectedPrize.category,
        isWinning: selectedPrize.isWinning,
        redemptionCode,
      };
    } finally {
      // pg_advisory_xact_lock automatically releases on transaction commit/rollback
    }
  });
}

/**
 * Requires both recordId and its unique redemptionCode to prove ownership before marking revealed.
 */
export async function markDrawRevealed(recordId: number, redemptionCode: string) {
  await ensureSeeded();
  const db = await requireDb();
  await db
    .update(drawRecords)
    .set({
      isScratched: true,
      scratchedAt: new Date(),
    })
    .where(
      and(
        eq(drawRecords.id, recordId),
        eq(drawRecords.redemptionCode, redemptionCode)
      )
    );
  return { success: true };
}

function maskParticipantId(raw: string): string {
  const s = raw.trim();
  if (s.length <= 2) return `${s[0] ?? "V"}*`;
  if (s.length <= 5) return `${s.slice(0, 2)}***`;
  return `${s.slice(0, 2)}***${s.slice(-2)}`;
}

export async function getRecentPublicWinners(limit = 12) {
  await ensureSeeded();
  const db = await requireDb();
  const rows = await db
    .select({
      id: drawRecords.id,
      participantId: drawRecords.participantId,
      prizeName: drawRecords.prizeName,
      prizeTier: drawRecords.prizeTier,
      prizeCategory: drawRecords.prizeCategory,
      createdAt: drawRecords.createdAt,
    })
    .from(drawRecords)
    .where(and(eq(drawRecords.isWinning, true), eq(drawRecords.isScratched, true)))
    .orderBy(desc(drawRecords.createdAt))
    .limit(limit);

  return rows.map(row => ({
    id: row.id,
    maskedParticipant: maskParticipantId(row.participantId),
    prizeName: row.prizeName,
    prizeTier: row.prizeTier,
    prizeCategory: row.prizeCategory,
    createdAt: row.createdAt,
  }));
}

export async function listDrawRecordsAdmin(input: {
  search?: string;
  claimStatus?: ClaimStatus | "all";
  limit?: number;
}) {
  await ensureSeeded();
  const db = await requireDb();
  const conditions = [];

  if (input.claimStatus && input.claimStatus !== "all") {
    conditions.push(eq(drawRecords.claimStatus, input.claimStatus));
  }

  const cleanSearch = input.search?.trim();
  if (cleanSearch) {
    const pattern = `%${cleanSearch}%`;
    conditions.push(
      or(
        ilike(drawRecords.participantId, pattern),
        ilike(drawRecords.redemptionCode, pattern),
        ilike(drawRecords.prizeName, pattern),
        ilike(drawRecords.serialCode, pattern)
      )
    );
  }

  const query = db.select().from(drawRecords);
  const filtered =
    conditions.length > 0 ? query.where(and(...conditions)) : query;

  return filtered
    .orderBy(desc(drawRecords.createdAt))
    .limit(Math.min(input.limit ?? 200, 500));
}

export async function updateDrawClaimStatus(id: number, claimStatus: ClaimStatus) {
  await ensureSeeded();
  const db = await requireDb();
  await db
    .update(drawRecords)
    .set({ claimStatus })
    .where(eq(drawRecords.id, id));
  return { success: true };
}

export async function listSerialCodesAdmin() {
  await ensureSeeded();
  const db = await requireDb();
  return db.select().from(serialCodes).orderBy(desc(serialCodes.id)).limit(300);
}

export async function batchCreateSerialCodes(input: {
  memberAccount: string;
  count: number;
  prefix?: string;
}) {
  await ensureSeeded();
  const db = await requireDb();
  const cleanMember = input.memberAccount.trim();
  if (!cleanMember) {
    throw new Error("請輸入要綁定的會員帳號。");
  }
  const safeCount = Math.max(1, Math.min(50, Math.floor(input.count)));
  const prefix = input.prefix?.trim() || "GC";
  const created: string[] = [];

  for (let i = 0; i < safeCount; i++) {
    let inserted = false;
    for (let attempt = 0; attempt < 10 && !inserted; attempt++) {
      const code = generateSerialCodeString(prefix);
      try {
        await db.insert(serialCodes).values({
          code,
          assignedMember: cleanMember,
          status: "unused",
        });
        created.push(code);
        inserted = true;
      } catch {
        // Retry on unique collision to guarantee non-repeating codes
      }
    }
  }
  return { memberAccount: cleanMember, created };
}

export async function updateSerialCodeStatus(id: number, status: SerialCodeStatus) {
  await ensureSeeded();
  const db = await requireDb();
  await db.update(serialCodes).set({ status }).where(eq(serialCodes.id, id));
  return { success: true };
}

export async function getAdminStats() {
  await ensureSeeded();
  const db = await requireDb();
  const [prizeRows, recordRows, serialRows] = await Promise.all([
    listPrizes(),
    db.select().from(drawRecords),
    db.select().from(serialCodes),
  ]);

  const probSummary = calculateEffectiveProbabilities(prizeRows);
  const totalDraws = recordRows.length;
  const totalWins = recordRows.filter(r => r.isWinning).length;
  const pendingClaims = recordRows.filter(
    r => r.isWinning && r.claimStatus === "pending"
  ).length;
  const depletedPrizes = prizeRows.filter(
    p => p.totalStock !== -1 && p.remainingStock <= 0
  ).length;
  const unusedSerials = serialRows.filter(s => s.status === "unused").length;

  return {
    totalDraws,
    totalWins,
    pendingClaims,
    depletedPrizes,
    totalPrizes: prizeRows.length,
    unusedSerials,
    totalSerials: serialRows.length,
    probabilitySummary: probSummary,
  };
}
