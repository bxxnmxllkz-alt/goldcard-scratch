import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: varchar("role", { length: 16 }).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const prizes = pgTable("prizes", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  tierLabel: varchar("tierLabel", { length: 40 }).notNull(),
  description: varchar("description", { length: 255 }).default("").notNull(),
  category: varchar("category", { length: 16 }).default("cash").notNull(),
  probability: doublePrecision("probability").notNull(),
  totalStock: integer("totalStock").notNull(),
  remainingStock: integer("remainingStock").notNull(),
  isFallback: boolean("isFallback").default(false).notNull(),
  isWinning: boolean("isWinning").default(true).notNull(),
  sortOrder: integer("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export type Prize = typeof prizes.$inferSelect;
export type InsertPrize = typeof prizes.$inferInsert;

export const drawRecords = pgTable("draw_records", {
  id: serial("id").primaryKey(),
  participantId: varchar("participantId", { length: 120 }).notNull(),
  serialCode: varchar("serialCode", { length: 64 }),
  deviceId: varchar("deviceId", { length: 128 }),
  prizeId: integer("prizeId"),
  prizeName: varchar("prizeName", { length: 120 }).notNull(),
  prizeTier: varchar("prizeTier", { length: 40 }).notNull(),
  prizeCategory: varchar("prizeCategory", { length: 16 }).default("cash").notNull(),
  isWinning: boolean("isWinning").default(true).notNull(),
  redemptionCode: varchar("redemptionCode", { length: 32 }).notNull().unique(),
  isScratched: boolean("isScratched").default(false).notNull(),
  claimStatus: varchar("claimStatus", { length: 16 }).default("pending").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  scratchedAt: timestamp("scratchedAt"),
});

export type DrawRecord = typeof drawRecords.$inferSelect;
export type InsertDrawRecord = typeof drawRecords.$inferInsert;

export const serialCodes = pgTable("serial_codes", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 64 }).notNull().unique(),
  assignedMember: varchar("assignedMember", { length: 120 }),
  status: varchar("status", { length: 16 }).default("unused").notNull(),
  usedBy: varchar("usedBy", { length: 120 }),
  usedAt: timestamp("usedAt"),
  drawRecordId: integer("drawRecordId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type SerialCode = typeof serialCodes.$inferSelect;
export type InsertSerialCode = typeof serialCodes.$inferInsert;

export const appSettings = pgTable("app_settings", {
  settingKey: varchar("settingKey", { length: 64 }).primaryKey(),
  settingValue: text("settingValue").notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export type AppSetting = typeof appSettings.$inferSelect;

export const adminAccounts = pgTable("admin_accounts", {
  id: serial("id").primaryKey(),
  username: varchar("username", { length: 64 }).notNull().unique(),
  displayName: varchar("displayName", { length: 80 }).notNull(),
  passwordHash: text("passwordHash").notNull(),
  status: varchar("status", { length: 16 }).default("active").notNull(),
  sessionVersion: integer("sessionVersion").default(1).notNull(),
  lastLoginAt: timestamp("lastLoginAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export type AdminAccount = typeof adminAccounts.$inferSelect;
