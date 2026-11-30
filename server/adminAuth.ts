import { randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { parse as parseCookieHeader } from "cookie";
import type { Request, Response } from "express";
import { SignJWT, jwtVerify } from "jose";
import { ENV } from "./_core/env";

export const ADMIN_COOKIE_NAME = "goldcard_admin_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

const PROCESS_EPHEMERAL_SECRET = randomBytes(32).toString("hex");

export interface AdminTokenPayload {
  adminId: number;
  username: string;
  sessionVersion: number;
}

function resolveJwtSecretKey(overrideSecret?: string): Uint8Array {
  const candidate =
    overrideSecret && overrideSecret.length >= 32
      ? overrideSecret
      : ENV.cookieSecret && ENV.cookieSecret.length >= 16
        ? ENV.cookieSecret
        : PROCESS_EPHEMERAL_SECRET;
  return new TextEncoder().encode(candidate);
}

export function generateRandomSecret(): string {
  return randomBytes(32).toString("hex");
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }
  const [, salt, hexHash] = parts;
  const expected = Buffer.from(hexHash, "hex");
  const actual = scryptSync(password, salt, 64);
  if (expected.length !== actual.length) {
    return false;
  }
  return timingSafeEqual(expected, actual);
}

export async function signAdminToken(
  payload: AdminTokenPayload,
  overrideSecret?: string
): Promise<string> {
  return new SignJWT({
    role: "admin",
    scope: "goldcard_admin",
    sub: String(payload.adminId),
    username: payload.username,
    sv: payload.sessionVersion,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(resolveJwtSecretKey(overrideSecret));
}

export async function parseAdminToken(
  token: string | undefined,
  overrideSecret?: string
): Promise<AdminTokenPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, resolveJwtSecretKey(overrideSecret), {
      algorithms: ["HS256"],
    });
    if (payload.role !== "admin" || payload.scope !== "goldcard_admin") {
      return null;
    }
    const adminId = Number(payload.sub);
    const sessionVersion = Number(payload.sv);
    const username = typeof payload.username === "string" ? payload.username : "";
    if (!Number.isInteger(adminId) || adminId <= 0 || !Number.isInteger(sessionVersion) || !username) {
      return null;
    }
    return { adminId, username, sessionVersion };
  } catch {
    return null;
  }
}

export function extractAdminToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }

  const rawCookie = req.headers.cookie;
  if (typeof rawCookie === "string" && rawCookie.length > 0) {
    const parsed = parseCookieHeader(rawCookie);
    if (parsed[ADMIN_COOKIE_NAME]) {
      return parsed[ADMIN_COOKIE_NAME];
    }
  }

  return undefined;
}

export function setAdminSessionCookie(res: Response, token: string): void {
  // Always use SameSite=None; Secure so cross-site HTTPS Preview iframes retain cookies.
  res.cookie(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    path: "/",
    sameSite: "none",
    secure: true,
    maxAge: SESSION_MAX_AGE_SECONDS * 1000,
  });
}

export function clearAdminSessionCookie(res: Response): void {
  res.clearCookie(ADMIN_COOKIE_NAME, {
    httpOnly: true,
    path: "/",
    sameSite: "none",
    secure: true,
    maxAge: -1,
  });
}
