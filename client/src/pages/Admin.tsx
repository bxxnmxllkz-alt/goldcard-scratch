import {
  clearStoredAdminToken,
  setStoredAdminToken,
} from "@/lib/adminToken";
import { trpc } from "@/lib/trpc";
import {
  PARTICIPATION_MODE_META,
  roundProbability,
  type ClaimStatus,
  type ParticipationMode,
  type PrizeCategory,
  type PrizeItem,
} from "@shared/lottery";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trash2,
  Trophy,
  User,
  UserPlus,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

type AdminTab = "prizes" | "records" | "serials" | "settings";

interface PrizeFormState {
  id: number | null;
  name: string;
  tierLabel: string;
  description: string;
  category: PrizeCategory;
  probability: string;
  isUnlimited: boolean;
  totalStock: string;
  remainingStock: string;
  initialRemainingStock: string;
  isFallback: boolean;
  isWinning: boolean;
  sortOrder: string;
}

const EMPTY_PRIZE_FORM: PrizeFormState = {
  id: null,
  name: "",
  tierLabel: "特獎",
  description: "",
  category: "cash",
  probability: "10",
  isUnlimited: false,
  totalStock: "10",
  remainingStock: "10",
  initialRemainingStock: "10",
  isFallback: false,
  isWinning: true,
  sortOrder: "10",
};

const CATEGORY_LABELS: Record<PrizeCategory, string> = {
  physical: "實體大獎",
  cash: "現金彩金",
  none: "銘謝惠顧",
};

const CLAIM_STATUS_LABELS: Record<ClaimStatus, { label: string; cls: string }> = {
  pending: {
    label: "待派彩",
    cls: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  },
  claimed: {
    label: "已派彩",
    cls: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  },
  void: {
    label: "已作廢",
    cls: "border-red-500/40 bg-red-500/15 text-red-300",
  },
};

export default function Admin() {
  const utils = trpc.useUtils();
  const meQuery = trpc.admin.me.useQuery();
  const isAuthenticated = meQuery.data?.authenticated ?? false;
  const currentAccount = meQuery.data?.account ?? null;

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>("prizes");

  // Prize editor modal state
  const [prizeModalOpen, setPrizeModalOpen] = useState(false);
  const [prizeForm, setPrizeForm] = useState<PrizeFormState>(EMPTY_PRIZE_FORM);

  // Records filters
  const [recordSearch, setRecordSearch] = useState("");
  const [recordStatusFilter, setRecordStatusFilter] = useState<ClaimStatus | "all">("all");

  // Serial batch generator
  const [serialMemberAccount, setSerialMemberAccount] = useState("");
  const [serialCount, setSerialCount] = useState("1");
  const [serialSearch, setSerialSearch] = useState("");
  const [lastGeneratedBatch, setLastGeneratedBatch] = useState<{
    memberAccount: string;
    codes: string[];
  } | null>(null);

  // Settings local edits
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");

  // New admin account creation form
  const [newAdminUsername, setNewAdminUsername] = useState("");
  const [newAdminDisplayName, setNewAdminDisplayName] = useState("");
  const [newAdminPassword, setNewAdminPassword] = useState("");

  const dashboardQuery = trpc.admin.getDashboard.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  const recordsQuery = trpc.admin.listRecords.useQuery(
    {
      search: recordSearch || undefined,
      claimStatus: recordStatusFilter,
      limit: 200,
    },
    { enabled: isAuthenticated && activeTab === "records" }
  );

  const serialsQuery = trpc.admin.listSerialCodes.useQuery(undefined, {
    enabled: isAuthenticated && activeTab === "serials",
  });

  const accountsQuery = trpc.admin.listAccounts.useQuery(undefined, {
    enabled: isAuthenticated && activeTab === "settings",
  });

  const loginMutation = trpc.admin.login.useMutation({
    onSuccess: res => {
      setStoredAdminToken(res.token);
      setUsername("");
      setPassword("");
      utils.admin.me.invalidate();
      utils.admin.getDashboard.invalidate();
      toast.success(`歡迎回來，${res.account.displayName}！`);
    },
    onError: err => {
      toast.error(err.message || "管理員帳號或密碼錯誤，請再試一次。");
    },
  });

  const logoutMutation = trpc.admin.logout.useMutation({
    onSuccess: () => {
      clearStoredAdminToken();
      utils.admin.me.invalidate();
      toast.info("已安全登出後台。");
    },
  });

  const refreshAllAdmin = () => {
    utils.admin.getDashboard.invalidate();
    utils.lottery.getPublicData.invalidate();
  };

  const createPrizeMutation = trpc.admin.createPrize.useMutation({
    onSuccess: () => {
      toast.success("已成功新增獎項！");
      setPrizeModalOpen(false);
      refreshAllAdmin();
    },
    onError: err => toast.error(err.message),
  });

  const updatePrizeMutation = trpc.admin.updatePrize.useMutation({
    onSuccess: () => {
      toast.success("已更新獎項設定！");
      setPrizeModalOpen(false);
      refreshAllAdmin();
    },
    onError: err => toast.error(err.message),
  });

  const deletePrizeMutation = trpc.admin.deletePrize.useMutation({
    onSuccess: () => {
      toast.success("已刪除獎項。");
      refreshAllAdmin();
    },
    onError: err => toast.error(err.message),
  });

  const loadPresetMutation = trpc.admin.loadPreset.useMutation({
    onSuccess: () => {
      toast.success("已套用預設獎池範本！");
      refreshAllAdmin();
    },
    onError: err => toast.error(err.message),
  });

  const updateSettingsMutation = trpc.admin.updateSettings.useMutation({
    onSuccess: () => {
      toast.success("系統活動設定已更新！");
      refreshAllAdmin();
    },
    onError: err => toast.error(err.message),
  });

  const changePasswordMutation = trpc.admin.changePassword.useMutation({
    onSuccess: res => {
      if (res.token) {
        setStoredAdminToken(res.token);
      }
      toast.success("管理員密碼已更新，下次登入請使用新密碼！");
      setCurrentPwd("");
      setNewPwd("");
      setConfirmPwd("");
    },
    onError: err => toast.error(err.message),
  });

  const updateRecordStatusMutation = trpc.admin.updateRecordStatus.useMutation({
    onSuccess: () => {
      toast.success("派彩狀態已更新。");
      utils.admin.listRecords.invalidate();
      utils.admin.getDashboard.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const batchCreateSerialsMutation = trpc.admin.batchCreateSerialCodes.useMutation({
    onSuccess: res => {
      toast.success(
        `已為會員「${res.memberAccount}」自動生成 ${res.created.length} 組不重複刮卡序號！`
      );
      setLastGeneratedBatch({
        memberAccount: res.memberAccount,
        codes: res.created,
      });
      utils.admin.listSerialCodes.invalidate();
      utils.admin.getDashboard.invalidate();
      setSerialMemberAccount("");
      setSerialCount("1");
    },
    onError: err => toast.error(err.message),
  });

  const toggleSerialMutation = trpc.admin.updateSerialCodeStatus.useMutation({
    onSuccess: () => {
      toast.success("序號狀態已更新。");
      utils.admin.listSerialCodes.invalidate();
      utils.admin.getDashboard.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const createAccountMutation = trpc.admin.createAccount.useMutation({
    onSuccess: () => {
      toast.success("已成功建立新管理員帳號！");
      setNewAdminUsername("");
      setNewAdminDisplayName("");
      setNewAdminPassword("");
      utils.admin.listAccounts.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const toggleAccountStatusMutation = trpc.admin.toggleAccountStatus.useMutation({
    onSuccess: () => {
      toast.success("管理員帳號狀態已更新（停用將立即失效該帳號連線）。");
      utils.admin.listAccounts.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const resetAccountPasswordMutation = trpc.admin.resetAccountPassword.useMutation({
    onSuccess: () => {
      toast.success("已重設該管理員密碼，對方舊連線已立即失效。");
    },
    onError: err => toast.error(err.message),
  });

  const deleteAccountMutation = trpc.admin.deleteAccount.useMutation({
    onSuccess: () => {
      toast.success("已刪除該管理員帳號。");
      utils.admin.listAccounts.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const prizesList = dashboardQuery.data?.prizes ?? [];
  const probSummary = dashboardQuery.data?.probabilitySummary;
  const stats = dashboardQuery.data?.stats;
  const settings = dashboardQuery.data?.settings;

  // Live preview of probability sum inside the Add/Edit modal
  const projectedModalTotal = useMemo(() => {
    const val = Number(prizeForm.probability);
    const safeVal = Number.isFinite(val) ? Math.max(0, val) : 0;
    const otherSum = prizesList
      .filter(p => p.id !== prizeForm.id)
      .reduce((acc, p) => acc + p.probability, 0);
    return roundProbability(otherSum + safeVal);
  }, [prizeForm.id, prizeForm.probability, prizesList]);

  const openCreateModal = () => {
    setPrizeForm({
      ...EMPTY_PRIZE_FORM,
      sortOrder: String(prizesList.length + 1),
    });
    setPrizeModalOpen(true);
  };

  const openEditModal = (prize: PrizeItem) => {
    const remStr = prize.remainingStock === -1 ? "10" : String(prize.remainingStock);
    setPrizeForm({
      id: prize.id,
      name: prize.name,
      tierLabel: prize.tierLabel,
      description: prize.description,
      category: prize.category,
      probability: String(prize.probability),
      isUnlimited: prize.totalStock === -1,
      totalStock: prize.totalStock === -1 ? "10" : String(prize.totalStock),
      remainingStock: remStr,
      initialRemainingStock: remStr,
      isFallback: prize.isFallback,
      isWinning: prize.isWinning,
      sortOrder: String(prize.sortOrder),
    });
    setPrizeModalOpen(true);
  };

  const handleSavePrize = (e: React.FormEvent) => {
    e.preventDefault();
    const prob = Number(prizeForm.probability);
    if (!Number.isFinite(prob) || prob < 0 || prob > 100) {
      toast.error("請輸入 0 ~ 100 之間的有效機率數值。");
      return;
    }
    const totalStock = prizeForm.isUnlimited ? -1 : Math.max(0, Math.floor(Number(prizeForm.totalStock) || 0));
    const remainingStock = prizeForm.isUnlimited
      ? -1
      : Math.max(0, Math.min(totalStock, Math.floor(Number(prizeForm.remainingStock) || 0)));

    if (prizeForm.id === null) {
      createPrizeMutation.mutate({
        name: prizeForm.name,
        tierLabel: prizeForm.tierLabel,
        description: prizeForm.description,
        category: prizeForm.category,
        probability: prob,
        totalStock,
        isFallback: prizeForm.isFallback,
        isWinning: prizeForm.isWinning,
        sortOrder: Number(prizeForm.sortOrder) || 99,
      });
    } else {
      updatePrizeMutation.mutate({
        id: prizeForm.id,
        name: prizeForm.name,
        tierLabel: prizeForm.tierLabel,
        description: prizeForm.description,
        category: prizeForm.category,
        probability: prob,
        totalStock,
        remainingStock:
          !prizeForm.isUnlimited &&
          prizeForm.remainingStock !== prizeForm.initialRemainingStock
            ? remainingStock
            : undefined,
        isFallback: prizeForm.isFallback,
        isWinning: prizeForm.isWinning,
        sortOrder: Number(prizeForm.sortOrder) || 99,
      });
    }
  };

  const handleExportCsv = () => {
    const rows = recordsQuery.data ?? [];
    if (rows.length === 0) {
      toast.info("目前沒有可匯出的抽獎紀錄。");
      return;
    }
    const header = [
      "ID",
      "抽獎時間",
      "會員帳號",
      "抽獎序號",
      "獎項等級",
      "中獎獎項",
      "專屬兌獎碼",
      "是否已刮開",
      "派彩狀態",
    ];
    const csvLines = [
      header.join(","),
      ...rows.map(r =>
        [
          r.id,
          new Date(r.createdAt).toLocaleString("zh-TW"),
          `"${(r.participantId ?? "").replace(/"/g, '""')}"`,
          `"${(r.serialCode ?? "").replace(/"/g, '""')}"`,
          `"${r.prizeTier}"`,
          `"${r.prizeName.replace(/"/g, '""')}"`,
          r.redemptionCode,
          r.isScratched ? "已刮開" : "未刮開",
          CLAIM_STATUS_LABELS[r.claimStatus as ClaimStatus]?.label ?? r.claimStatus,
        ].join(",")
      ),
    ];
    const blob = new Blob(["\uFEFF" + csvLines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `goldcard-records-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Loading state
  if (meQuery.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#060608] text-[#e8c975]">
        <RefreshCw className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  // Password Login Gate
  if (!isAuthenticated) {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-[#060608] px-4 py-12 text-[#f5eedc]">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0"
          style={{
            background:
              "radial-gradient(circle at 50% 20%, rgba(212,175,55,0.18) 0%, rgba(6,6,8,0.98) 65%)",
          }}
        />
        <div className="gilded-card relative z-10 w-full max-w-md rounded-2xl p-7 sm:p-9">
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#d4af37]/50 bg-[#1a150b] shadow-[0_0_28px_rgba(212,175,55,0.28)]">
              <Lock className="h-6 w-6 text-[#f5d97e]" />
            </div>
            <div className="font-luxury-en text-[11px] tracking-[0.28em] text-[#c7a143]">
              ADMIN CONSOLE
            </div>
            <h1 className="mt-1 font-luxury-serif gold-foil-text text-2xl sm:text-3xl font-black">
              後台管理系統登入
            </h1>
            <p className="mt-2 text-xs text-[#a8956d]">
              請輸入管理員帳號與密碼以管理獎項機率、限量庫存與抽獎紀錄
            </p>
          </div>

          <form
            className="mt-6 space-y-4"
            onSubmit={e => {
              e.preventDefault();
              loginMutation.mutate({ username, password });
            }}
          >
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#e8c975]">
                管理員帳號
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#b89748]" />
                <input
                  type="text"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  placeholder="請輸入管理員帳號"
                  autoComplete="username"
                  autoFocus
                  className="w-full rounded-xl border border-[#d4af37]/35 bg-[#0b0a0e] py-3 pl-10 pr-3.5 text-sm text-[#fbf1c7] placeholder:text-[#6f6145] focus:border-[#f3d474] focus:outline-none focus:ring-2 focus:ring-[#d4af37]/25"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#e8c975]">
                管理員密碼
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#b89748]" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="請輸入管理員密碼"
                  autoComplete="current-password"
                  className="w-full rounded-xl border border-[#d4af37]/35 bg-[#0b0a0e] py-3 pl-10 pr-10 text-sm text-[#fbf1c7] placeholder:text-[#6f6145] focus:border-[#f3d474] focus:outline-none focus:ring-2 focus:ring-[#d4af37]/25"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#a8956d] hover:text-[#f5d97e]"
                  aria-label="顯示或隱藏密碼"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loginMutation.isPending || !username.trim() || !password}
              className="gold-btn flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold tracking-widest"
            >
              <ShieldCheck className="h-4 w-4" />
              {loginMutation.isPending ? "驗證中..." : "登入管理後台"}
            </button>
          </form>

          <div className="mt-6 flex items-center justify-between border-t border-[#d4af37]/15 pt-4 text-xs text-[#9c8a62]">
            <Link href="/" className="inline-flex items-center gap-1 hover:text-[#f3d474]">
              <ArrowLeft className="h-3.5 w-3.5" />
              返回前台抽獎頁
            </Link>
            <span>受加密驗證保護</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#07070a] text-[#f5eedc]">
      {/* Sticky Top Admin Header */}
      <header className="sticky top-0 z-30 border-b border-[#d4af37]/20 bg-[#0a090d]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#d4af37]/50 bg-[#1a150b]">
              <ShieldCheck className="h-5 w-5 text-[#f5d97e]" />
            </div>
            <div>
              <h1 className="font-luxury-serif text-base sm:text-lg font-bold text-[#fbf1c7]">
                歲末狂歡刮刮樂・後台管理中心
              </h1>
              <p className="text-[11px] text-[#a8956d]">
                真實 MySQL 資料庫即時同步・自動防超發庫存機率引擎
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {currentAccount && (
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#d4af37]/25 bg-[#141218] px-3 py-1.5 text-xs text-[#e8d5a3]">
                <User className="h-3.5 w-3.5 text-[#f3d474]" />
                {currentAccount.displayName}（{currentAccount.username}）
              </span>
            )}
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d4af37]/30 bg-[#141218] px-3 py-1.5 text-xs font-medium text-[#e8c975] transition hover:bg-[#1f1a10]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              前往前台抽獎頁
            </Link>
            <button
              type="button"
              onClick={() => logoutMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              登出
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {/* KPI Stat Row */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="gilded-subcard rounded-2xl p-4">
            <div className="text-xs text-[#a8956d]">設定機率總和</div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span
                className={`font-mono text-2xl font-bold ${
                  probSummary?.isConfiguredValid ? "text-emerald-400" : "text-red-400"
                }`}
              >
                {probSummary ? `${probSummary.configuredTotal}%` : "--"}
              </span>
              <span className="text-[11px] text-[#a8956d]">
                {probSummary?.isConfiguredValid ? "正常（100%）" : "請修正為 100%"}
              </span>
            </div>
          </div>

          <div className="gilded-subcard rounded-2xl p-4">
            <div className="text-xs text-[#a8956d]">總抽獎 / 中獎次數</div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-[#fbf1c7]">
                {stats?.totalDraws ?? 0}
              </span>
              <span className="text-xs text-[#e8c975]">
                中獎 {stats?.totalWins ?? 0} 筆
              </span>
            </div>
          </div>

          <div className="gilded-subcard rounded-2xl p-4">
            <div className="text-xs text-[#a8956d]">待派彩獎項紀錄</div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-amber-300">
                {stats?.pendingClaims ?? 0}
              </span>
              <span className="text-xs text-[#a8956d]">筆等待核銷</span>
            </div>
          </div>

          <div className="gilded-subcard rounded-2xl p-4">
            <div className="text-xs text-[#a8956d]">售罄自動歸零 / 可用序號</div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-[#f3d474]">
                {stats?.depletedPrizes ?? 0}
              </span>
              <span className="text-xs text-[#a8956d]">
                已售罄・序號餘 {stats?.unusedSerials ?? 0}
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-6 flex flex-wrap gap-2 border-b border-[#d4af37]/20 pb-3">
          {[
            { id: "prizes" as const, label: "獎項與機率庫存", icon: Trophy },
            { id: "records" as const, label: "抽獎紀錄查詢", icon: Sparkles },
            { id: "serials" as const, label: "抽獎序號管理", icon: Ticket },
            { id: "settings" as const, label: "參加限制與安全設定", icon: Settings },
          ].map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition ${
                  active
                    ? "gold-btn"
                    : "border border-[#d4af37]/25 bg-[#121016] text-[#d5c39a] hover:border-[#d4af37]/50 hover:text-[#fbf1c7]"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: PRIZES, PROBABILITIES & STOCK */}
        {activeTab === "prizes" && (
          <div className="mt-5 space-y-4">
            {/* Probability Sum Warning Guard */}
            {probSummary && !probSummary.isConfiguredValid && (
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-red-500/50 bg-red-950/50 p-4 text-sm text-red-200">
                <AlertTriangle className="h-5 w-5 shrink-0 text-red-400" />
                <div>
                  <strong className="font-bold text-red-100">
                    防呆警告：所有獎項設定機率總和目前為 {probSummary.configuredTotal}%，不等於 100%！
                  </strong>
                  <p className="mt-0.5 text-xs text-red-200/85">
                    目前差距為 {roundProbability(100 - probSummary.configuredTotal)}%，請調整獎項機率使總和精準等於 100%，確保開獎機率分配符合預期。
                  </p>
                </div>
              </div>
            )}

            {/* Stock Depletion Auto-Redistribution Status */}
            {probSummary && probSummary.redistributedTotal > 0 && (
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-500/40 bg-amber-950/35 p-4 text-sm text-amber-100">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-amber-300" />
                <div>
                  <strong className="font-semibold">
                    防超發機制運作中：已自動將售罄獎項的 {probSummary.redistributedTotal}% 機率歸零並轉移給保底承接獎項
                  </strong>
                  <p className="mt-0.5 text-xs text-amber-200/80">
                    剩餘庫存為 0 的獎項實際開獎機率將強制為 0%，確保限量大獎絕對不會超發。
                  </p>
                </div>
              </div>
            )}

            {/* Action Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={openCreateModal}
                className="gold-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold"
              >
                <Plus className="h-4 w-4" />
                新增獎項
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={loadPresetMutation.isPending}
                  onClick={() => {
                    if (
                      window.confirm(
                        "確定要將獎池重置為「經典 4 獎項測試範本（頭獎5%限1、貳獎15%限5、參獎30%限20、銘謝惠顧50%不限量）」嗎？現有獎項設定將被取代。"
                      )
                    ) {
                      loadPresetMutation.mutate({ preset: "simple4" });
                    }
                  }}
                  className="rounded-xl border border-[#d4af37]/30 bg-[#141218] px-3 py-2 text-xs text-[#e8c975] transition hover:bg-[#1e190f]"
                >
                  套用 4 獎項範本（含銘謝惠顧）
                </button>
                <button
                  type="button"
                  disabled={loadPresetMutation.isPending}
                  onClick={() => {
                    if (
                      window.confirm(
                        "確定要還原為「歲末狂歡 10 獎項豪華完整範本（勞力士黑水鬼＋金條＋機票＋7階現金獎）」嗎？"
                      )
                    ) {
                      loadPresetMutation.mutate({ preset: "gala" });
                    }
                  }}
                  className="rounded-xl border border-[#d4af37]/30 bg-[#141218] px-3 py-2 text-xs text-[#e8c975] transition hover:bg-[#1e190f]"
                >
                  套用歲末豪華 10 獎項範本
                </button>
              </div>
            </div>

            {/* Prizes Table */}
            <div className="gilded-subcard overflow-hidden rounded-2xl">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[#d4af37]/20 bg-[#141218] text-[#cbb88b]">
                      <th className="px-4 py-3 font-semibold">獎項名稱與等級</th>
                      <th className="px-3 py-3 font-semibold">分類</th>
                      <th className="px-3 py-3 font-semibold text-right">設定機率</th>
                      <th className="px-3 py-3 font-semibold text-right">實際有效機率</th>
                      <th className="px-3 py-3 font-semibold text-right">庫存（剩餘 / 總量）</th>
                      <th className="px-3 py-3 font-semibold text-center">保底承接</th>
                      <th className="px-4 py-3 font-semibold text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d4af37]/12">
                    {prizesList.map(prize => {
                      const eff = probSummary?.byPrizeId[prize.id];
                      const isDepleted = eff?.isDepleted ?? false;
                      return (
                        <tr
                          key={prize.id}
                          className={`transition hover:bg-[#1a1610]/70 ${
                            isDepleted ? "bg-red-950/15" : ""
                          }`}
                        >
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-2">
                              <span className="rounded bg-[#d4af37]/15 px-2 py-0.5 text-[11px] font-semibold text-[#f3d474]">
                                {prize.tierLabel}
                              </span>
                              <span className="font-semibold text-[#fbf1c7]">
                                {prize.name}
                              </span>
                            </div>
                            {prize.description && (
                              <div className="mt-0.5 text-[11px] text-[#9b8964] line-clamp-1">
                                {prize.description}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3.5">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                                prize.category === "physical"
                                  ? "bg-amber-500/20 text-amber-200"
                                  : prize.category === "cash"
                                    ? "bg-emerald-500/15 text-emerald-300"
                                    : "bg-zinc-700/60 text-zinc-300"
                              }`}
                            >
                              {CATEGORY_LABELS[prize.category]}
                            </span>
                          </td>
                          <td className="px-3 py-3.5 text-right font-mono font-semibold text-[#e8d5a3]">
                            {prize.probability}%
                          </td>
                          <td className="px-3 py-3.5 text-right font-mono">
                            {isDepleted ? (
                              <span className="inline-flex items-center gap-1 rounded bg-red-950/70 px-2 py-0.5 text-xs font-bold text-red-300">
                                0%（已歸零）
                              </span>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <span className="font-bold text-emerald-400">
                                  {eff?.effectiveProbability ?? prize.probability}%
                                </span>
                                {(eff?.absorbedProbability ?? 0) > 0 && (
                                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                                    +{eff?.absorbedProbability}%
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3.5 text-right font-mono">
                            {prize.totalStock === -1 ? (
                              <span className="text-[#c7b385]">不限量</span>
                            ) : (
                              <span
                                className={
                                  prize.remainingStock <= 0
                                    ? "font-bold text-red-400"
                                    : "text-[#fbf1c7]"
                                }
                              >
                                {prize.remainingStock} / {prize.totalStock}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3.5 text-center">
                            {eff?.isDesignatedFallback ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#d4af37]/45 bg-[#d4af37]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#fbf1c7]">
                                機率承接點
                              </span>
                            ) : (
                              <span className="text-[#5e523a]">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditModal(prize)}
                                className="rounded-lg border border-[#d4af37]/30 bg-[#181512] p-1.5 text-[#e8c975] transition hover:bg-[#2a2214]"
                                title="編輯獎項"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`確定要刪除獎項「${prize.name}」嗎？`)) {
                                    deletePrizeMutation.mutate({ id: prize.id });
                                  }
                                }}
                                className="rounded-lg border border-red-500/30 bg-red-950/30 p-1.5 text-red-300 transition hover:bg-red-900/50"
                                title="刪除獎項"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-[#d4af37]/25 bg-[#121015] font-semibold">
                      <td colSpan={2} className="px-4 py-3 text-[#cbb88b]">
                        獎池總計（共 {prizesList.length} 個獎項）
                      </td>
                      <td
                        className={`px-3 py-3 text-right font-mono ${
                          probSummary?.isConfiguredValid ? "text-emerald-400" : "text-red-400"
                        }`}
                      >
                        {probSummary?.configuredTotal ?? 0}%
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-emerald-400">
                        {probSummary?.effectiveTotal ?? 0}%
                      </td>
                      <td colSpan={3} className="px-4 py-3 text-right text-xs text-[#9c8a62]">
                        {probSummary?.isConfiguredValid
                          ? "機率加總檢核通過（100%）"
                          : "警告：設定機率總和不等於 100%"}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: DRAW RECORDS */}
        {activeTab === "records" && (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#a8956d]" />
                  <input
                    type="text"
                    value={recordSearch}
                    onChange={e => setRecordSearch(e.target.value)}
                    placeholder="搜尋帳號 / 兌獎碼 / 獎項 / 序號"
                    className="w-64 rounded-xl border border-[#d4af37]/30 bg-[#121016] py-2 pl-9 pr-3 text-xs sm:text-sm text-[#fbf1c7] placeholder:text-[#7c6d4d] focus:border-[#f3d474] focus:outline-none"
                  />
                </div>
                <select
                  value={recordStatusFilter}
                  onChange={e =>
                    setRecordStatusFilter(e.target.value as ClaimStatus | "all")
                  }
                  className="rounded-xl border border-[#d4af37]/30 bg-[#121016] px-3 py-2 text-xs sm:text-sm text-[#fbf1c7]"
                >
                  <option value="all">全部派彩狀態</option>
                  <option value="pending">待派彩</option>
                  <option value="claimed">已派彩</option>
                  <option value="void">已作廢</option>
                </select>
              </div>

              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#d4af37]/40 bg-[#171410] px-3.5 py-2 text-xs font-semibold text-[#f3d474] transition hover:bg-[#241e12]"
              >
                <Download className="h-3.5 w-3.5" />
                匯出 CSV 報表
              </button>
            </div>

            <div className="gilded-subcard overflow-hidden rounded-2xl">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[#d4af37]/20 bg-[#141218] text-[#cbb88b]">
                      <th className="px-4 py-3 font-semibold">抽獎時間</th>
                      <th className="px-3 py-3 font-semibold">會員帳號</th>
                      <th className="px-3 py-3 font-semibold">抽獎序號</th>
                      <th className="px-3 py-3 font-semibold">中獎獎項</th>
                      <th className="px-3 py-3 font-semibold">專屬兌獎碼</th>
                      <th className="px-3 py-3 font-semibold">刮開狀態</th>
                      <th className="px-4 py-3 font-semibold text-right">派彩狀態</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d4af37]/12">
                    {(recordsQuery.data ?? []).length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-10 text-center text-sm text-[#9c8a62]"
                        >
                          目前尚無符合條件的抽獎紀錄。
                        </td>
                      </tr>
                    ) : (
                      (recordsQuery.data ?? []).map(rec => (
                        <tr key={rec.id} className="hover:bg-[#1a1610]/70">
                          <td className="px-4 py-3 font-mono text-xs text-[#b8a57c]">
                            {new Date(rec.createdAt).toLocaleString("zh-TW")}
                          </td>
                          <td className="px-3 py-3 font-medium text-[#fbf1c7]">
                            {rec.participantId}
                          </td>
                          <td className="px-3 py-3 font-mono text-xs text-[#bfa773]">
                            {rec.serialCode || "—"}
                          </td>
                          <td className="px-3 py-3">
                            <span className="font-semibold text-[#f7e3a1]">
                              {rec.prizeName}
                            </span>
                          </td>
                          <td className="px-3 py-3 font-mono text-xs text-[#fff1c2]">
                            {rec.redemptionCode}
                          </td>
                          <td className="px-3 py-3">
                            {rec.isScratched ? (
                              <span className="text-xs text-emerald-400">已刮開</span>
                            ) : (
                              <span className="text-xs text-zinc-400">待刮開</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <select
                              value={rec.claimStatus}
                              onChange={e =>
                                updateRecordStatusMutation.mutate({
                                  id: rec.id,
                                  claimStatus: e.target.value as ClaimStatus,
                                })
                              }
                              className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                                CLAIM_STATUS_LABELS[rec.claimStatus as ClaimStatus]?.cls ??
                                "border-zinc-700 bg-zinc-900"
                              }`}
                            >
                              <option value="pending" className="bg-[#121016] text-amber-300">
                                待派彩
                              </option>
                              <option value="claimed" className="bg-[#121016] text-emerald-300">
                                已派彩
                              </option>
                              <option value="void" className="bg-[#121016] text-red-300">
                                已作廢
                              </option>
                            </select>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SERIAL CODES */}
        {activeTab === "serials" && (
          <div className="mt-5 space-y-5">
            <div className="gilded-subcard rounded-2xl p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-luxury-serif text-base font-bold text-[#fbf1c7]">
                    生成會員專屬「刮卡序號」
                  </h2>
                  <p className="mt-1 text-xs text-[#a8956d]">
                    輸入「會員帳號」與「生成數量」，系統自動產生不重複的專屬代碼並綁定該會員帳號，每組序號核銷後自動失效。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const unused = (serialsQuery.data ?? [])
                      .filter(s => s.status === "unused")
                      .map(s => s.code);
                    if (unused.length === 0) {
                      toast.info("目前沒有未使用的刮卡序號。");
                      return;
                    }
                    await navigator.clipboard.writeText(unused.join("\n"));
                    toast.success(`已複製全部 ${unused.length} 組未使用刮卡序號！`);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#d4af37]/40 bg-[#1a160f] px-3.5 py-2 text-xs font-semibold text-[#f3d474] transition hover:bg-[#261f12]"
                >
                  <Copy className="h-3.5 w-3.5" />
                  複製全部未使用序號
                </button>
              </div>
              <form
                className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end"
                onSubmit={e => {
                  e.preventDefault();
                  if (!serialMemberAccount.trim()) {
                    toast.error("請輸入會員帳號。");
                    return;
                  }
                  batchCreateSerialsMutation.mutate({
                    memberAccount: serialMemberAccount.trim(),
                    count: Math.max(1, Math.min(50, Number(serialCount) || 1)),
                  });
                }}
              >
                <div className="sm:col-span-5">
                  <label className="mb-1.5 block text-xs font-medium text-[#cbb88b]">
                    會員帳號 *
                  </label>
                  <input
                    type="text"
                    required
                    value={serialMemberAccount}
                    onChange={e => setSerialMemberAccount(e.target.value)}
                    placeholder="請輸入會員帳號（例：vip888）"
                    className="w-full rounded-xl border border-[#d4af37]/35 bg-[#0b0a0e] px-3.5 py-2.5 text-sm text-[#fbf1c7] placeholder:text-[#6f6145] focus:border-[#f3d474] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1.5 block text-xs font-medium text-[#cbb88b]">
                    生成數量（1 ~ 50）*
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      required
                      min={1}
                      max={50}
                      value={serialCount}
                      onChange={e => setSerialCount(e.target.value)}
                      className="w-full rounded-xl border border-[#d4af37]/35 bg-[#0b0a0e] px-3.5 py-2.5 font-mono text-sm text-[#fbf1c7] focus:border-[#f3d474] focus:outline-none"
                    />
                    <div className="flex shrink-0 gap-1">
                      {[1, 3, 6].map(preset => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setSerialCount(String(preset))}
                          className={`rounded-lg border px-2.5 py-2 text-xs font-mono transition ${
                            serialCount === String(preset)
                              ? "border-[#f3d474] bg-[#d4af37]/25 text-[#fff4c2]"
                              : "border-[#d4af37]/25 bg-[#121016] text-[#bfa773] hover:border-[#d4af37]/50"
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={batchCreateSerialsMutation.isPending}
                  className="gold-btn sm:col-span-3 rounded-xl px-4 py-2.5 text-sm font-bold"
                >
                  {batchCreateSerialsMutation.isPending ? "生成中..." : "自動生成序號"}
                </button>
              </form>

              {lastGeneratedBatch && lastGeneratedBatch.codes.length > 0 && (
                <div className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-emerald-300">
                      已為會員「{lastGeneratedBatch.memberAccount}」生成{" "}
                      {lastGeneratedBatch.codes.length} 組不重複序號（點擊任一序號即可單獨複製）：
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(
                          lastGeneratedBatch.codes.join("\n")
                        );
                        toast.success(
                          lastGeneratedBatch.codes.length === 1
                            ? `已複製序號 ${lastGeneratedBatch.codes[0]}`
                            : `已複製全部 ${lastGeneratedBatch.codes.length} 組純序號！`
                        );
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/45 bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {lastGeneratedBatch.codes.length === 1
                        ? "一鍵複製序號"
                        : "一鍵複製全部純序號"}
                    </button>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {lastGeneratedBatch.codes.map(code => (
                      <button
                        key={code}
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(code);
                          toast.success(`已複製序號 ${code}`);
                        }}
                        title="點擊複製此組序號"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#d4af37]/40 bg-[#0d0c10] px-3 py-1.5 font-mono text-xs font-bold text-[#fff1c2] transition hover:border-[#f3d474] hover:bg-[#1e180d] active:scale-95"
                      >
                        <span>{code}</span>
                        <Copy className="h-3 w-3 text-[#d4af37]" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#a8956d]" />
                <input
                  type="text"
                  value={serialSearch}
                  onChange={e => setSerialSearch(e.target.value)}
                  placeholder="搜尋會員帳號或刮卡序號"
                  className="w-64 rounded-xl border border-[#d4af37]/30 bg-[#121016] py-2 pl-9 pr-3 text-xs sm:text-sm text-[#fbf1c7] placeholder:text-[#7c6d4d] focus:border-[#f3d474] focus:outline-none"
                />
              </div>
              <span className="text-xs text-[#a8956d]">
                共 {(serialsQuery.data ?? []).length} 組序號
              </span>
            </div>

            <div className="gilded-subcard overflow-hidden rounded-2xl">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[#d4af37]/20 bg-[#141218] text-[#cbb88b]">
                      <th className="px-4 py-3 font-semibold">刮卡序號</th>
                      <th className="px-3 py-3 font-semibold">綁定會員帳號</th>
                      <th className="px-3 py-3 font-semibold">狀態</th>
                      <th className="px-3 py-3 font-semibold">使用帳號 / 時間</th>
                      <th className="px-4 py-3 font-semibold text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d4af37]/12">
                    {(serialsQuery.data ?? [])
                      .filter(item => {
                        const q = serialSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          item.code.toLowerCase().includes(q) ||
                          (item.assignedMember ?? "").toLowerCase().includes(q) ||
                          (item.usedBy ?? "").toLowerCase().includes(q)
                        );
                      })
                      .map(item => (
                      <tr key={item.id} className="hover:bg-[#1a1610]/70">
                        <td className="px-4 py-3 font-mono font-bold text-[#fff1c2]">
                          {item.code}
                        </td>
                        <td className="px-3 py-3 text-xs font-medium text-[#e8d5a3]">
                          {item.assignedMember || "不限帳號（通用）"}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                              item.status === "unused"
                                ? "bg-emerald-500/15 text-emerald-300"
                                : item.status === "used"
                                  ? "bg-zinc-700/70 text-zinc-300"
                                  : "bg-red-500/15 text-red-300"
                            }`}
                          >
                            {item.status === "unused"
                              ? "未使用"
                              : item.status === "used"
                                ? "已核銷"
                                : "已停用"}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-xs text-[#a8956d]">
                          {item.usedBy
                            ? `${item.usedBy} (${item.usedAt ? new Date(item.usedAt).toLocaleString("zh-TW") : ""})`
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                await navigator.clipboard.writeText(item.code);
                                toast.success(`已複製序號 ${item.code}`);
                              }}
                              className="rounded-lg border border-[#d4af37]/30 px-2.5 py-1 text-xs text-[#e8c975] hover:bg-[#241e12]"
                            >
                              <Copy className="inline h-3 w-3 mr-1" />
                              複製
                            </button>
                            {item.status !== "used" && (
                              <button
                                type="button"
                                onClick={() =>
                                  toggleSerialMutation.mutate({
                                    id: item.id,
                                    status: item.status === "unused" ? "disabled" : "unused",
                                  })
                                }
                                className="rounded-lg border border-zinc-700 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
                              >
                                {item.status === "unused" ? "停用" : "啟用"}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: PARTICIPATION LIMIT & SECURITY SETTINGS */}
        {activeTab === "settings" && (
          <div className="mt-5 space-y-5">
            {/* Admin Account Management Panel */}
            <div className="gilded-subcard rounded-2xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-luxury-serif text-lg font-bold text-[#fbf1c7]">
                    管理員帳號管理
                  </h2>
                  <p className="mt-1 text-xs text-[#a8956d]">
                    新增或管理可登入後台的管理員帳號；停用或重設密碼後，該帳號既有連線會立即強制登出失效。
                  </p>
                </div>
              </div>

              <form
                className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4"
                onSubmit={e => {
                  e.preventDefault();
                  createAccountMutation.mutate({
                    username: newAdminUsername,
                    displayName: newAdminDisplayName,
                    password: newAdminPassword,
                  });
                }}
              >
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={32}
                  value={newAdminUsername}
                  onChange={e => setNewAdminUsername(e.target.value)}
                  placeholder="新管理員帳號（英文/數字）"
                  className="rounded-xl border border-[#d4af37]/30 bg-[#0b0a0e] px-3.5 py-2.5 text-sm text-[#fbf1c7]"
                />
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={newAdminDisplayName}
                  onChange={e => setNewAdminDisplayName(e.target.value)}
                  placeholder="顯示名稱（例：活動代理 A）"
                  className="rounded-xl border border-[#d4af37]/30 bg-[#0b0a0e] px-3.5 py-2.5 text-sm text-[#fbf1c7]"
                />
                <input
                  type="password"
                  required
                  minLength={4}
                  maxLength={64}
                  value={newAdminPassword}
                  onChange={e => setNewAdminPassword(e.target.value)}
                  placeholder="初始密碼（至少 4 碼）"
                  className="rounded-xl border border-[#d4af37]/30 bg-[#0b0a0e] px-3.5 py-2.5 text-sm text-[#fbf1c7]"
                />
                <button
                  type="submit"
                  disabled={createAccountMutation.isPending}
                  className="gold-btn inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold"
                >
                  <UserPlus className="h-4 w-4" />
                  {createAccountMutation.isPending ? "建立中..." : "新增管理員"}
                </button>
              </form>

              <div className="mt-4 overflow-x-auto rounded-xl border border-[#d4af37]/20">
                <table className="w-full min-w-[640px] text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[#d4af37]/20 bg-[#141218] text-[#cbb88b]">
                      <th className="px-4 py-2.5 font-semibold">帳號</th>
                      <th className="px-3 py-2.5 font-semibold">顯示名稱</th>
                      <th className="px-3 py-2.5 font-semibold">狀態</th>
                      <th className="px-3 py-2.5 font-semibold">最近登入</th>
                      <th className="px-4 py-2.5 font-semibold text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d4af37]/12">
                    {(accountsQuery.data ?? []).map(acc => {
                      const isSelf = currentAccount?.id === acc.id;
                      return (
                        <tr key={acc.id} className="hover:bg-[#1a1610]/70">
                          <td className="px-4 py-3 font-mono font-semibold text-[#fff1c2]">
                            {acc.username}
                            {isSelf && (
                              <span className="ml-2 rounded bg-[#d4af37]/20 px-1.5 py-0.5 font-sans text-[10px] text-[#f3d474]">
                                目前登入
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-[#e8d5a3]">{acc.displayName}</td>
                          <td className="px-3 py-3">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                                acc.status === "active"
                                  ? "bg-emerald-500/15 text-emerald-300"
                                  : "bg-red-500/15 text-red-300"
                              }`}
                            >
                              {acc.status === "active" ? "啟用中" : "已停用"}
                            </span>
                          </td>
                          <td className="px-3 py-3 font-mono text-xs text-[#a8956d]">
                            {acc.lastLoginAt
                              ? new Date(acc.lastLoginAt).toLocaleString("zh-TW")
                              : "尚未登入"}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  const pwd = window.prompt(
                                    `請輸入管理員「${acc.username}」的新密碼（至少 4 碼）：`
                                  );
                                  if (pwd && pwd.trim().length >= 4) {
                                    resetAccountPasswordMutation.mutate({
                                      id: acc.id,
                                      newPassword: pwd.trim(),
                                    });
                                  } else if (pwd !== null) {
                                    toast.error("新密碼至少需 4 個字元。");
                                  }
                                }}
                                className="rounded-lg border border-[#d4af37]/30 px-2.5 py-1 text-xs text-[#e8c975] hover:bg-[#241e12]"
                              >
                                重設密碼
                              </button>
                              {!isSelf && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      toggleAccountStatusMutation.mutate({
                                        id: acc.id,
                                        status:
                                          acc.status === "active"
                                            ? "disabled"
                                            : "active",
                                      })
                                    }
                                    className="rounded-lg border border-zinc-700 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
                                  >
                                    {acc.status === "active" ? "停用" : "啟用"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (
                                        window.confirm(
                                          `確定要刪除管理員帳號「${acc.username}」嗎？`
                                        )
                                      ) {
                                        deleteAccountMutation.mutate({ id: acc.id });
                                      }
                                    }}
                                    className="rounded-lg border border-red-500/30 px-2.5 py-1 text-xs text-red-300 hover:bg-red-950/50"
                                  >
                                    刪除
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Participation Mode Selector */}
            <div className="gilded-subcard rounded-2xl p-5 sm:p-6">
              <h2 className="font-luxury-serif text-lg font-bold text-[#fbf1c7]">
                前台參加限制模式
              </h2>
              <p className="mt-1 text-xs text-[#a8956d]">
                點擊即可即時切換前台抽獎頁的參加門檻與防重覆機制。
              </p>

              <div className="mt-4 space-y-2.5">
                {(Object.keys(PARTICIPATION_MODE_META) as ParticipationMode[]).map(
                  modeKey => {
                    const meta = PARTICIPATION_MODE_META[modeKey];
                    const selected = settings?.participationMode === modeKey;
                    return (
                      <button
                        key={modeKey}
                        type="button"
                        onClick={() =>
                          updateSettingsMutation.mutate({ participationMode: modeKey })
                        }
                        className={`w-full rounded-xl border p-3.5 text-left transition ${
                          selected
                            ? "border-[#f3d474] bg-[#241d0f] shadow-[0_0_20px_rgba(212,175,55,0.16)]"
                            : "border-[#d4af37]/20 bg-[#0d0c10] hover:border-[#d4af37]/45"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[#fbf1c7]">
                            {meta.label}
                          </span>
                          {selected && (
                            <span className="rounded-full bg-[#d4af37] px-2 py-0.5 text-[10px] font-bold text-[#140e04]">
                              使用中
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#b4a178]">
                          {meta.description}
                        </p>
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            {/* Password Security */}
            <div className="gilded-subcard rounded-2xl p-5 sm:p-6">
              <h2 className="font-luxury-serif text-lg font-bold text-[#fbf1c7]">
                變更管理員登入密碼
              </h2>
              <p className="mt-1 text-xs text-[#a8956d]">
                密碼皆以高強度 scrypt 加鹽雜湊儲存於資料庫，建議正式上線前更換預設密碼。
              </p>

              <form
                className="mt-4 space-y-3.5"
                onSubmit={e => {
                  e.preventDefault();
                  if (newPwd !== confirmPwd) {
                    toast.error("兩次輸入的新密碼不一致。");
                    return;
                  }
                  changePasswordMutation.mutate({
                    currentPassword: currentPwd,
                    newPassword: newPwd,
                  });
                }}
              >
                <div>
                  <label className="mb-1 block text-xs text-[#cbb88b]">目前密碼</label>
                  <input
                    type="password"
                    value={currentPwd}
                    onChange={e => setCurrentPwd(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#d4af37]/30 bg-[#0b0a0e] px-3.5 py-2.5 text-sm text-[#fbf1c7]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#cbb88b]">
                    新密碼（至少 4 碼）
                  </label>
                  <input
                    type="password"
                    value={newPwd}
                    onChange={e => setNewPwd(e.target.value)}
                    required
                    minLength={4}
                    className="w-full rounded-xl border border-[#d4af37]/30 bg-[#0b0a0e] px-3.5 py-2.5 text-sm text-[#fbf1c7]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#cbb88b]">確認新密碼</label>
                  <input
                    type="password"
                    value={confirmPwd}
                    onChange={e => setConfirmPwd(e.target.value)}
                    required
                    minLength={4}
                    className="w-full rounded-xl border border-[#d4af37]/30 bg-[#0b0a0e] px-3.5 py-2.5 text-sm text-[#fbf1c7]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={changePasswordMutation.isPending}
                  className="gold-btn w-full rounded-xl py-2.5 text-sm font-bold"
                >
                  {changePasswordMutation.isPending ? "更新中..." : "更新我的登入密碼"}
                </button>
              </form>
            </div>
            </div>
          </div>
        )}
      </main>

      {/* Add / Edit Prize Modal */}
      {prizeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="gilded-card max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl p-6">
            <h2 className="font-luxury-serif text-xl font-bold text-[#fbf1c7]">
              {prizeForm.id === null ? "新增獎項" : "編輯獎項設定"}
            </h2>

            <form className="mt-4 space-y-3.5" onSubmit={handleSavePrize}>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs text-[#cbb88b]">獎品名稱 *</label>
                  <input
                    type="text"
                    required
                    value={prizeForm.name}
                    onChange={e => setPrizeForm(f => ({ ...f, name: e.target.value }))}
                    placeholder="例：頭獎｜勞力士黑水鬼"
                    className="w-full rounded-xl border border-[#d4af37]/30 bg-[#0b0a0e] px-3 py-2 text-sm text-[#fbf1c7]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#cbb88b]">等級標籤 *</label>
                  <input
                    type="text"
                    required
                    value={prizeForm.tierLabel}
                    onChange={e => setPrizeForm(f => ({ ...f, tierLabel: e.target.value }))}
                    placeholder="頭獎 / 現金獎"
                    className="w-full rounded-xl border border-[#d4af37]/30 bg-[#0b0a0e] px-3 py-2 text-sm text-[#fbf1c7]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-[#cbb88b]">獎項分類</label>
                  <select
                    value={prizeForm.category}
                    onChange={e => {
                      const nextCat = e.target.value as PrizeCategory;
                      setPrizeForm(f => ({
                        ...f,
                        category: nextCat,
                        isWinning: nextCat !== "none",
                      }));
                    }}
                    className="w-full rounded-xl border border-[#d4af37]/30 bg-[#0b0a0e] px-3 py-2 text-sm text-[#fbf1c7]"
                  >
                    <option value="physical">實體大獎</option>
                    <option value="cash">現金彩金</option>
                    <option value="none">銘謝惠顧（未中獎）</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-[#cbb88b]">
                    中獎機率（%）*
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    required
                    value={prizeForm.probability}
                    onChange={e =>
                      setPrizeForm(f => ({ ...f, probability: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#d4af37]/30 bg-[#0b0a0e] px-3 py-2 font-mono text-sm text-[#fbf1c7]"
                  />
                </div>
              </div>

              {/* Live Probability Total Preview in Modal */}
              <div
                className={`rounded-xl border px-3.5 py-2 text-xs ${
                  Math.abs(projectedModalTotal - 100) < 0.01
                    ? "border-emerald-500/35 bg-emerald-950/35 text-emerald-300"
                    : "border-amber-500/45 bg-amber-950/40 text-amber-200"
                }`}
              >
                儲存後所有獎項機率總和將為 <strong>{projectedModalTotal}%</strong>
                {Math.abs(projectedModalTotal - 100) >= 0.01 &&
                  `（目前不等於 100%，儲存後請同步微調其他獎項機率）`}
              </div>

              <div>
                <label className="mb-1 block text-xs text-[#cbb88b]">獎品說明文字</label>
                <input
                  type="text"
                  value={prizeForm.description}
                  onChange={e =>
                    setPrizeForm(f => ({ ...f, description: e.target.value }))
                  }
                  placeholder="例：聯繫專屬代理核對寄送資訊"
                  className="w-full rounded-xl border border-[#d4af37]/30 bg-[#0b0a0e] px-3 py-2 text-sm text-[#fbf1c7]"
                />
              </div>

              {/* Stock Controls */}
              <div className="rounded-xl border border-[#d4af37]/20 bg-black/35 p-3.5 space-y-3">
                <label className="flex items-center gap-2 text-xs font-medium text-[#f3d474]">
                  <input
                    type="checkbox"
                    checked={prizeForm.isUnlimited}
                    onChange={e =>
                      setPrizeForm(f => ({ ...f, isUnlimited: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#d4af37]"
                  />
                  設為「不限量」庫存
                </label>

                {!prizeForm.isUnlimited && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs text-[#cbb88b]">
                        總限量庫存數量
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={prizeForm.totalStock}
                        onChange={e =>
                          setPrizeForm(f => ({
                            ...f,
                            totalStock: e.target.value,
                            remainingStock:
                              f.id === null ? e.target.value : f.remainingStock,
                          }))
                        }
                        className="w-full rounded-xl border border-[#d4af37]/30 bg-[#0b0a0e] px-3 py-2 font-mono text-sm text-[#fbf1c7]"
                      />
                    </div>
                    {prizeForm.id !== null && (
                      <div>
                        <label className="mb-1 block text-xs text-[#cbb88b]">
                          目前剩餘庫存（調為 0 即自動歸零機率）
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={prizeForm.remainingStock}
                          onChange={e =>
                            setPrizeForm(f => ({
                              ...f,
                              remainingStock: e.target.value,
                            }))
                          }
                          className="w-full rounded-xl border border-[#d4af37]/30 bg-[#0b0a0e] px-3 py-2 font-mono text-sm text-[#fbf1c7]"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Flags */}
              <div className="space-y-2 text-xs text-[#d3c39e]">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={prizeForm.isWinning}
                    onChange={e =>
                      setPrizeForm(f => ({ ...f, isWinning: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#d4af37]"
                  />
                  屬於中獎獎項（揭曉時發放兌獎碼並觸發滿版金色紙屑慶祝動畫）
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={prizeForm.isFallback}
                    onChange={e =>
                      setPrizeForm(f => ({ ...f, isFallback: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#d4af37]"
                  />
                  指定為「庫存歸零機率承接獎項」（其他限量獎售罄時自動承接其機率）
                </label>
              </div>

              <div className="flex justify-end gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setPrizeModalOpen(false)}
                  className="rounded-xl border border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={
                    createPrizeMutation.isPending || updatePrizeMutation.isPending
                  }
                  className="gold-btn rounded-xl px-5 py-2 text-xs sm:text-sm font-bold"
                >
                  {createPrizeMutation.isPending || updatePrizeMutation.isPending
                    ? "儲存中..."
                    : "儲存獎項設定"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
