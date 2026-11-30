import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import type { User } from "../../drizzle/schema";
import { extractAdminToken } from "../adminAuth";
import { verifyAdminSessionFromToken } from "../lotteryDb";

export interface AuthenticatedAdmin {
  id: number;
  username: string;
  displayName: string;
}

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: User | null;
  isAdmin: boolean;
  adminAccount: AuthenticatedAdmin | null;
};

export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  const token = extractAdminToken(opts.req);
  const adminAccount = await verifyAdminSessionFromToken(token).catch(() => null);

  return {
    req: opts.req,
    res: opts.res,
    user: null,
    isAdmin: adminAccount !== null,
    adminAccount,
  };
}
