import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { calculateEffectiveProbabilities } from "@shared/lottery";
import {
  clearAdminSessionCookie,
  setAdminSessionCookie,
  signAdminToken,
} from "./adminAuth";
import {
  authenticateAdminCredentials,
  batchCreateSerialCodes,
  createAdminAccount,
  createPrize,
  deleteAdminAccount,
  deletePrize,
  executeAtomicDraw,
  getAdminStats,
  getPublicSettings,
  listAdminAccounts,
  listDrawRecordsAdmin,
  listPrizes,
  listSerialCodesAdmin,
  loadPrizePreset,
  markDrawRevealed,
  resetAdminAccountPassword,
  setAdminAccountStatus,
  updateAdminAccountPassword,
  updateAppSettings,
  updateDrawClaimStatus,
  updatePrize,
  updateSerialCodeStatus,
} from "./lotteryDb";
import { adminProcedure, publicProcedure, router } from "./_core/trpc";

const prizeCategorySchema = z.enum(["physical", "cash", "none"]);
const participationModeSchema = z.enum([
  "unlimited",
  "device_once",
  "member_once",
  "serial_code",
]);
const claimStatusSchema = z.enum(["pending", "claimed", "void"]);
const serialStatusSchema = z.enum(["unused", "used", "disabled"]);

export const appRouter = router({
  lottery: router({
    getPublicData: publicProcedure.query(async () => {
      const [settings, allPrizes] = await Promise.all([
        getPublicSettings(),
        listPrizes(),
      ]);

      return {
        settings,
        prizes: allPrizes.map(p => ({
          id: p.id,
          name: p.name,
          tierLabel: p.tierLabel,
          description: p.description,
          category: p.category,
          isWinning: p.isWinning,
          sortOrder: p.sortOrder,
        })),
      };
    }),

    draw: publicProcedure
      .input(
        z.object({
          participantId: z.string().max(120).optional(),
          serialCode: z.string().max(64).optional(),
          deviceId: z.string().max(128).optional(),
        })
      )
      .mutation(async ({ input }) => {
        try {
          return await executeAtomicDraw(input);
        } catch (error) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: error instanceof Error ? error.message : "抽獎失敗，請稍後再試。",
          });
        }
      }),

    markRevealed: publicProcedure
      .input(
        z.object({
          recordId: z.number().int().positive(),
          redemptionCode: z.string().min(4).max(32),
        })
      )
      .mutation(async ({ input }) => {
        return markDrawRevealed(input.recordId, input.redemptionCode);
      }),
  }),

  admin: router({
    me: publicProcedure.query(({ ctx }) => ({
      authenticated: ctx.isAdmin,
      account: ctx.adminAccount,
    })),

    login: publicProcedure
      .input(
        z.object({
          username: z.string().min(1, "請輸入管理員帳號").max(64),
          password: z.string().min(1, "請輸入管理員密碼").max(128),
        })
      )
      .mutation(async ({ input, ctx }) => {
        try {
          const auth = await authenticateAdminCredentials(
            input.username,
            input.password
          );
          const token = await signAdminToken(
            {
              adminId: auth.id,
              username: auth.username,
              sessionVersion: auth.sessionVersion,
            },
            auth.jwtSecret
          );
          setAdminSessionCookie(ctx.res, token);
          return {
            success: true,
            token,
            account: {
              id: auth.id,
              username: auth.username,
              displayName: auth.displayName,
            },
          };
        } catch (error) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message:
              error instanceof Error
                ? error.message
                : "管理員帳號或密碼錯誤，請重新輸入。",
          });
        }
      }),

    logout: publicProcedure.mutation(({ ctx }) => {
      clearAdminSessionCookie(ctx.res);
      return { success: true };
    }),

    getDashboard: adminProcedure.query(async () => {
      const [stats, settings, allPrizes] = await Promise.all([
        getAdminStats(),
        getPublicSettings(),
        listPrizes(),
      ]);
      return {
        stats,
        settings,
        prizes: allPrizes,
        probabilitySummary: calculateEffectiveProbabilities(allPrizes),
      };
    }),

    createPrize: adminProcedure
      .input(
        z.object({
          name: z.string().min(1, "請輸入獎品名稱").max(120),
          tierLabel: z.string().min(1, "請輸入獎項等級").max(40),
          description: z.string().max(255).optional(),
          category: prizeCategorySchema,
          probability: z.number().min(0, "機率不可小於 0").max(100, "機率不可大於 100"),
          totalStock: z.number().int().min(-1, "庫存請輸入 -1（不限量）或大於等於 0 的整數"),
          isFallback: z.boolean(),
          isWinning: z.boolean(),
          sortOrder: z.number().int().min(0).max(999).optional(),
        })
      )
      .mutation(async ({ input }) => {
        return createPrize(input);
      }),

    updatePrize: adminProcedure
      .input(
        z.object({
          id: z.number().int().positive(),
          name: z.string().min(1, "請輸入獎品名稱").max(120),
          tierLabel: z.string().min(1, "請輸入獎項等級").max(40),
          description: z.string().max(255).optional(),
          category: prizeCategorySchema,
          probability: z.number().min(0).max(100),
          totalStock: z.number().int().min(-1),
          remainingStock: z.number().int().min(-1).optional(),
          isFallback: z.boolean(),
          isWinning: z.boolean(),
          sortOrder: z.number().int().min(0).max(999).optional(),
        })
      )
      .mutation(async ({ input }) => {
        const { id, ...rest } = input;
        await updatePrize(id, rest);
        return { success: true };
      }),

    deletePrize: adminProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ input }) => {
        try {
          await deletePrize(input.id);
          return { success: true };
        } catch (error) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: error instanceof Error ? error.message : "刪除獎項失敗。",
          });
        }
      }),

    loadPreset: adminProcedure
      .input(z.object({ preset: z.enum(["gala", "simple4"]) }))
      .mutation(async ({ input }) => {
        const updated = await loadPrizePreset(input.preset);
        return { success: true, count: updated.length };
      }),

    updateSettings: adminProcedure
      .input(
        z.object({
          participationMode: participationModeSchema.optional(),
          eventTitle: z.string().min(1).max(80).optional(),
          eventSubtitle: z.string().min(1).max(120).optional(),
          eventPeriod: z.string().min(1).max(60).optional(),
        })
      )
      .mutation(async ({ input }) => {
        return updateAppSettings(input);
      }),

    changePassword: adminProcedure
      .input(
        z.object({
          currentPassword: z.string().min(1),
          newPassword: z.string().min(4, "新密碼至少需 4 個字元").max(64),
        })
      )
      .mutation(async ({ input, ctx }) => {
        try {
          const updated = await updateAdminAccountPassword(
            ctx.adminAccount.id,
            input.currentPassword,
            input.newPassword
          );
          const token = await signAdminToken(
            {
              adminId: updated.id,
              username: updated.username,
              sessionVersion: updated.sessionVersion,
            },
            updated.jwtSecret
          );
          setAdminSessionCookie(ctx.res, token);
          return { success: true, token };
        } catch (error) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: error instanceof Error ? error.message : "密碼更新失敗。",
          });
        }
      }),

    listAccounts: adminProcedure.query(async () => {
      return listAdminAccounts();
    }),

    createAccount: adminProcedure
      .input(
        z.object({
          username: z.string().min(3, "帳號至少需 3 個字元").max(32),
          displayName: z.string().min(1, "請輸入顯示名稱").max(80),
          password: z.string().min(4, "密碼至少需 4 個字元").max(64),
        })
      )
      .mutation(async ({ input }) => {
        try {
          return await createAdminAccount(input);
        } catch (error) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: error instanceof Error ? error.message : "新增管理員失敗。",
          });
        }
      }),

    toggleAccountStatus: adminProcedure
      .input(
        z.object({
          id: z.number().int().positive(),
          status: z.enum(["active", "disabled"]),
        })
      )
      .mutation(async ({ input, ctx }) => {
        try {
          return await setAdminAccountStatus(
            input.id,
            ctx.adminAccount.id,
            input.status
          );
        } catch (error) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: error instanceof Error ? error.message : "更新帳號狀態失敗。",
          });
        }
      }),

    resetAccountPassword: adminProcedure
      .input(
        z.object({
          id: z.number().int().positive(),
          newPassword: z.string().min(4, "新密碼至少需 4 個字元").max(64),
        })
      )
      .mutation(async ({ input }) => {
        return resetAdminAccountPassword(input.id, input.newPassword);
      }),

    deleteAccount: adminProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ input, ctx }) => {
        try {
          return await deleteAdminAccount(input.id, ctx.adminAccount.id);
        } catch (error) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: error instanceof Error ? error.message : "刪除管理員失敗。",
          });
        }
      }),

    listRecords: adminProcedure
      .input(
        z.object({
          search: z.string().max(100).optional(),
          claimStatus: z.enum(["all", "pending", "claimed", "void"]).optional(),
          limit: z.number().int().min(1).max(500).optional(),
        })
      )
      .query(async ({ input }) => {
        return listDrawRecordsAdmin(input);
      }),

    updateRecordStatus: adminProcedure
      .input(
        z.object({
          id: z.number().int().positive(),
          claimStatus: claimStatusSchema,
        })
      )
      .mutation(async ({ input }) => {
        return updateDrawClaimStatus(input.id, input.claimStatus);
      }),

    listSerialCodes: adminProcedure.query(async () => {
      return listSerialCodesAdmin();
    }),

    batchCreateSerialCodes: adminProcedure
      .input(
        z.object({
          memberAccount: z.string().min(1, "請輸入會員帳號").max(120),
          count: z.number().int().min(1, "數量至少為 1").max(50, "單次最多產生 50 組"),
          prefix: z.string().max(12).optional(),
        })
      )
      .mutation(async ({ input }) => {
        return batchCreateSerialCodes(input);
      }),

    updateSerialCodeStatus: adminProcedure
      .input(
        z.object({
          id: z.number().int().positive(),
          status: serialStatusSchema,
        })
      )
      .mutation(async ({ input }) => {
        return updateSerialCodeStatus(input.id, input.status);
      }),
  }),
});

export type AppRouter = typeof appRouter;
