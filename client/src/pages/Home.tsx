import { GoldConfetti } from "@/components/GoldConfetti";
import { GoldDustCanvas } from "@/components/GoldDustCanvas";
import { ArtDecoDivider, CrownEmblem } from "@/components/LuxuryIcons";
import { type ActiveScratchPrize, ScratchCard } from "@/components/ScratchCard";
import { trpc } from "@/lib/trpc";
import { PARTICIPATION_MODE_META } from "@shared/lottery";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Coins,
  Crown,
  Gift,
  KeyRound,
  MessageCircle,
  Plane,
  RefreshCw,
  Sparkles,
  Ticket,
  Trophy,
  User,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

const BRAND_CREST_URL = "/images/brand-crest.webp";
const HERO_BACKDROP_URL = "/images/hero-backdrop.webp";
const PRIZE_PHOTO_ROLEX = "/images/prize-rolex.jpg";
const PRIZE_PHOTO_GOLD_BAR = "/images/prize-gold-bar.webp";
const PRIZE_PHOTO_TOKYO = "/images/prize-tokyo.webp";

function resolvePhysicalPrizePhoto(
  name: string,
  tierLabel: string,
  idx: number
): string | null {
  const combined = `${tierLabel} ${name}`;
  if (/勞力士|黑水鬼|名錶|rolex/i.test(combined)) return PRIZE_PHOTO_ROLEX;
  if (/金條|純金|黃金|gold/i.test(combined)) return PRIZE_PHOTO_GOLD_BAR;
  if (/東京|機票|日本|tokyo/i.test(combined)) return PRIZE_PHOTO_TOKYO;
  if (idx === 0) return PRIZE_PHOTO_ROLEX;
  if (idx === 1) return PRIZE_PHOTO_GOLD_BAR;
  if (idx === 2) return PRIZE_PHOTO_TOKYO;
  return null;
}

const DEVICE_ID_STORAGE_KEY = "goldcard_device_uid_v1";
const DEVICE_DRAWN_STORAGE_KEY = "goldcard_device_drawn_record_v1";

function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing) return existing;
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `dev-ephemeral-${Date.now()}`;
  }
}

function loadLocalDeviceRecord(): ActiveScratchPrize | null {
  try {
    const raw = localStorage.getItem(DEVICE_DRAWN_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ActiveScratchPrize;
  } catch {
    return null;
  }
}

export default function Home() {
  const utils = trpc.useUtils();
  const { data, isLoading } = trpc.lottery.getPublicData.useQuery();

  const [participantId, setParticipantId] = useState("");
  const [serialCode, setSerialCode] = useState("");
  const [activePrize, setActivePrize] = useState<ActiveScratchPrize | null>(null);
  const [isCardUnlocked, setIsCardUnlocked] = useState(false);
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const [deviceId, setDeviceId] = useState("");
  const [savedDevicePrize, setSavedDevicePrize] = useState<ActiveScratchPrize | null>(null);

  useEffect(() => {
    setDeviceId(getOrCreateDeviceId());
    setSavedDevicePrize(loadLocalDeviceRecord());
  }, []);

  const drawMutation = trpc.lottery.draw.useMutation({
    onSuccess: result => {
      setActivePrize(result);
      setIsCardUnlocked(true);
      if (data?.settings.participationMode === "device_once") {
        try {
          localStorage.setItem(DEVICE_DRAWN_STORAGE_KEY, JSON.stringify(result));
          setSavedDevicePrize(result);
        } catch {
          // ignore storage quota errors
        }
      }
      toast.success("香檳金刮刮卡已解鎖，請用手指或滑鼠刮除塗層！");
    },
    onError: error => {
      toast.error(error.message || "無法開始抽獎，請確認輸入資訊。");
    },
  });

  const revealMutation = trpc.lottery.markRevealed.useMutation({
    onSuccess: () => {
      utils.lottery.getPublicData.invalidate();
    },
  });

  const mode = data?.settings.participationMode ?? "serial_code";
  const isDeviceLockedOut = mode === "device_once" && savedDevicePrize !== null && !isCardUnlocked;

  const physicalPrizes = useMemo(
    () => (data?.prizes ?? []).filter(p => p.category === "physical"),
    [data?.prizes]
  );
  const cashPrizes = useMemo(
    () => (data?.prizes ?? []).filter(p => p.category === "cash"),
    [data?.prizes]
  );

  const handleStartScratch = () => {
    if (drawMutation.isPending) return;

    if (mode === "device_once" && savedDevicePrize) {
      toast.error("此裝置已完成抽獎，每台裝置限刮 1 次。");
      return;
    }

    if (mode === "member_once" && !participantId.trim()) {
      toast.error("請輸入您的「會員帳號 / 手機號碼或姓名」。");
      return;
    }

    if (mode === "serial_code") {
      if (!participantId.trim()) {
        toast.error("請先輸入「會員帳號」。");
        return;
      }
      if (!serialCode.trim()) {
        toast.error("請輸入您的「刮卡序號」。");
        return;
      }
    }

    drawMutation.mutate({
      participantId: participantId.trim() || undefined,
      serialCode: serialCode.trim() || undefined,
      deviceId: deviceId || undefined,
    });
  };

  const handleCardRevealed = (revealedPrize: ActiveScratchPrize) => {
    if (revealedPrize.isWinning) {
      setConfettiTrigger(prev => prev + 1);
      toast.success(`恭喜您獲得【${revealedPrize.prizeName}】！`, {
        duration: 5000,
      });
    } else {
      toast("感謝您的參與，祝您下次好運！");
    }
    revealMutation.mutate({
      recordId: revealedPrize.recordId,
      redemptionCode: revealedPrize.redemptionCode,
    });
  };

  const handleResetForNext = () => {
    setActivePrize(null);
    setIsCardUnlocked(false);
    if (mode === "serial_code") {
      setSerialCode("");
    }
  };

  const lockHintText = useMemo(() => {
    if (mode === "serial_code") return "輸入會員帳號與刮卡序號\n點擊立即開刮";
    if (mode === "member_once") return "驗證會員身分\n解鎖專屬刮刮卡";
    if (mode === "device_once") return "點擊領取本裝置專屬刮刮卡";
    return "點擊領取香檳金刮刮卡\n立即開刮";
  }, [mode]);

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#060608] text-[#f5eedc]">
      {/* Atmospheric Obsidian & Dark Gold Radial Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            "radial-gradient(ellipse 85% 55% at 50% -6%, rgba(212, 175, 55, 0.22) 0%, rgba(112, 78, 16, 0.1) 38%, rgba(6, 6, 8, 0.98) 76%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[560px] opacity-25 mix-blend-screen"
        style={{
          backgroundImage: `url(${HERO_BACKDROP_URL})`,
          backgroundSize: "cover",
          backgroundPosition: "center top",
          maskImage: "linear-gradient(to bottom, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0) 100%)",
          WebkitMaskImage: "linear-gradient(to bottom, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0) 100%)",
        }}
      />

      {/* Ambient Floating Gold Dust Particles */}
      <GoldDustCanvas />

      {/* Full-screen Gold Confetti Celebration */}
      <GoldConfetti triggerKey={confettiTrigger} />

      {/* Top Subtle Gala Navigation */}
      <header className="relative z-20 border-b border-[#d4af37]/15 bg-[#060608]/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <img
              src={BRAND_CREST_URL}
              alt="VIP 尊榮徽章"
              className="h-8 w-8 rounded-full border border-[#d4af37]/50 object-cover shadow-[0_0_14px_rgba(212,175,55,0.3)]"
            />
            <div className="leading-tight">
              <div className="font-luxury-en text-[10px] tracking-[0.26em] text-[#d4af37]">
                ROYAL GALA EDITION
              </div>
              <div className="font-luxury-serif text-sm font-bold text-[#fbf1c7]">
                {data?.settings.eventTitle ?? "歲末狂歡刮刮樂"}
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-4xl px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
        {/* Hero Title & Gala Header */}
        <section className="text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#d4af37]/40 bg-[#14110a]/80 px-4 py-1.5 text-xs font-medium tracking-[0.16em] text-[#f3d98b] shadow-[0_0_24px_rgba(212,175,55,0.16)] backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5 text-[#f7e3a1]" />
            <span>VIP 年度尊榮盛典</span>
            <span className="text-[#d4af37]/50">|</span>
            <span>{data?.settings.eventPeriod ?? "12/1 ~ 12/31"}</span>
          </div>

          <h1 className="font-luxury-serif gold-foil-text text-4xl font-black tracking-[0.08em] sm:text-6xl leading-[1.18]">
            {data?.settings.eventTitle ?? "歲末狂歡刮刮樂"}
          </h1>

          <p className="mt-3 font-luxury-serif text-base sm:text-xl font-bold tracking-[0.2em] text-[#ecd59a]">
            {data?.settings.eventSubtitle ?? "張張有獎・絕無銘謝惠顧"}
          </p>

          <ArtDecoDivider className="my-5" />

          {/* Key Campaign Metadata Pills */}
          <div className="mx-auto grid max-w-2xl grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="gilded-subcard flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm">
              <Calendar className="h-4 w-4 shrink-0 text-[#e8c975]" />
              <span className="text-[#a8956d]">活動時間</span>
              <strong className="font-semibold text-[#fbf1c7]">
                {data?.settings.eventPeriod ?? "12/1 ~ 12/31"}
              </strong>
            </div>
            <div className="gilded-subcard flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm">
              <MessageCircle className="h-4 w-4 shrink-0 text-[#e8c975]" />
              <span className="text-[#a8956d]">申請方式</span>
              <strong className="font-semibold text-[#fbf1c7]">聯繫所屬代理派發</strong>
            </div>
            <div className="gilded-subcard flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm">
              <RefreshCw className="h-4 w-4 shrink-0 text-[#e8c975]" />
              <span className="text-[#a8956d]">流水倍數</span>
              <strong className="font-semibold text-[#fbf1c7]">彩金 1 倍</strong>
            </div>
          </div>
        </section>

        {/* Centerpiece Scratch Stage */}
        <section className="mt-8 sm:mt-10" aria-label="尊榮刮刮樂開獎區">
          <div className="gilded-subcard mx-auto max-w-xl rounded-2xl p-4 sm:p-6">
            {/* Verification Inputs adapted to active participation mode */}
            {!isCardUnlocked && !isDeviceLockedOut && (
              <form
                className="mb-5 space-y-3.5"
                onSubmit={e => {
                  e.preventDefault();
                  handleStartScratch();
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#e8c975]">
                    <Ticket className="h-3.5 w-3.5" />
                    {mode === "serial_code"
                      ? "輸入會員帳號與刮卡序號・立即開刮"
                      : PARTICIPATION_MODE_META[mode].shortLabel}
                  </span>
                  {mode === "serial_code" && (
                    <span className="text-[11px] text-[#a8956d]">
                      每組序號限刮 1 次・100% 必中
                    </span>
                  )}
                </div>

                <div
                  className={`grid gap-3 ${
                    mode === "serial_code" || mode === "unlimited"
                      ? "grid-cols-1 sm:grid-cols-2"
                      : "grid-cols-1"
                  }`}
                >
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#d9c48f]">
                      會員帳號
                      {(mode === "serial_code" || mode === "member_once") && (
                        <span className="ml-1 text-[#f3d474]">*</span>
                      )}
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#b89748]" />
                      <input
                        type="text"
                        value={participantId}
                        onChange={e => setParticipantId(e.target.value)}
                        placeholder={
                          mode === "member_once"
                            ? "請輸入會員帳號 / 手機或姓名"
                            : mode === "serial_code"
                              ? "請輸入會員帳號"
                              : "會員帳號（選填）"
                        }
                        className="w-full rounded-xl border border-[#d4af37]/35 bg-[#0b0a0e] py-2.5 pl-10 pr-3.5 text-sm text-[#fbf1c7] placeholder:text-[#7c6d4d] transition focus:border-[#f3d474] focus:outline-none focus:ring-2 focus:ring-[#d4af37]/25"
                      />
                    </div>
                  </div>

                  {(mode === "serial_code" || mode === "unlimited") && (
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#d9c48f]">
                        刮卡序號
                        {mode === "serial_code" && (
                          <span className="ml-1 text-[#f3d474]">*</span>
                        )}
                      </label>
                      <div className="relative">
                        <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#b89748]" />
                        <input
                          type="text"
                          value={serialCode}
                          onChange={e => setSerialCode(e.target.value.toUpperCase())}
                          placeholder={
                            mode === "serial_code"
                              ? "請輸入刮卡序號"
                              : "刮卡序號（選填）"
                          }
                          className="w-full rounded-xl border border-[#d4af37]/35 bg-[#0b0a0e] py-2.5 pl-10 pr-3.5 font-mono text-sm uppercase tracking-wider text-[#fbf1c7] placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-[#7c6d4d] transition focus:border-[#f3d474] focus:outline-none focus:ring-2 focus:ring-[#d4af37]/25"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={drawMutation.isPending || isLoading}
                  className="gold-btn flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm sm:text-base font-bold tracking-[0.12em]"
                >
                  <Sparkles className="h-4 w-4" />
                  {drawMutation.isPending
                    ? "正在驗證序號並核發刮刮卡..."
                    : mode === "serial_code"
                      ? "驗證序號・立即開刮"
                      : "立即領卡・開刮抽大獎"}
                </button>
              </form>
            )}

            {/* If Device Once mode already completed on this browser */}
            {isDeviceLockedOut && savedDevicePrize ? (
              <div className="space-y-4 text-center py-4">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/10 px-3.5 py-1 text-xs font-medium text-amber-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  此裝置已完成本活動抽獎（每台裝置限刮 1 次）
                </div>
                <div className="gilded-card rounded-2xl p-6">
                  <div className="text-xs tracking-[0.2em] text-[#c7a960]">
                    您的中獎紀錄・{savedDevicePrize.prizeTier}
                  </div>
                  <div className="mt-2 font-luxury-serif gold-foil-text text-2xl sm:text-3xl font-black">
                    {savedDevicePrize.prizeName}
                  </div>
                  <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[#d4af37]/35 bg-black/50 px-4 py-2 font-mono text-sm text-[#fff2c2]">
                    兌獎碼：{savedDevicePrize.redemptionCode}
                  </div>
                </div>
              </div>
            ) : (
              <ScratchCard
                prize={activePrize}
                isLocked={!isCardUnlocked}
                isUnlocking={drawMutation.isPending}
                lockHint={lockHintText}
                canPlayAgain={mode === "unlimited" || mode === "serial_code"}
                onRequestUnlock={handleStartScratch}
                onRevealed={handleCardRevealed}
                onResetForNext={handleResetForNext}
              />
            )}
          </div>
        </section>

        {/* 🏆 Luxury Prize Pool Showcase */}
        <section className="mt-12 sm:mt-16" aria-label="豪華獎池一覽">
          <div className="text-center">
            <span className="font-luxury-en text-[11px] tracking-[0.3em] text-[#c7a143]">
              GRAND PRIZE COLLECTION
            </span>
            <h2 className="mt-1 font-luxury-serif gold-foil-text text-2xl sm:text-3xl font-black tracking-wider">
              豪華獎池一覽
            </h2>
            <ArtDecoDivider className="my-4" />
          </div>

          {/* Physical Grand Prizes */}
          {physicalPrizes.length > 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {physicalPrizes.map((prize, idx) => {
                const IconComponent =
                  idx === 0 ? Crown : idx === 1 ? Trophy : Plane;
                const prizePhoto = resolvePhysicalPrizePhoto(
                  prize.name,
                  prize.tierLabel,
                  idx
                );
                const cleanPrizeTitle = prize.name.replace(/^[^｜]+｜/, "");
                return (
                  <div
                    key={prize.id}
                    className="gilded-card group relative flex flex-col overflow-hidden rounded-2xl transition duration-300 hover:-translate-y-0.5"
                  >
                    {/* Luxury Studio Prize Showcase Photo */}
                    {prizePhoto ? (
                      <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-[#d4af37]/25 bg-[#08070a]">
                        <img
                          src={prizePhoto}
                          alt={cleanPrizeTitle}
                          loading="lazy"
                          className="h-full w-full object-cover object-center transition duration-500 group-hover:scale-105"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b0907] via-transparent to-black/30"
                        />
                        <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-[#e8c975]/55 bg-[#0c0905]/82 px-3 py-1 text-xs font-bold tracking-widest text-[#fbf1c7] shadow-[0_2px_12px_rgba(0,0,0,0.65)] backdrop-blur-md">
                          <IconComponent className="h-3.5 w-3.5 text-[#f7e3a1]" />
                          {prize.tierLabel}
                        </span>
                      </div>
                    ) : (
                      <div className="px-5 pt-5">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e8c975]/50 bg-[#d4af37]/15 px-3 py-0.5 text-xs font-bold tracking-widest text-[#fbf1c7]">
                          <IconComponent className="h-3.5 w-3.5 text-[#f7e3a1]" />
                          {prize.tierLabel}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-1 flex-col p-4 sm:p-5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d4af37]/40 bg-gradient-to-br from-[#2a2110] to-[#0e0c0a] shadow-[0_0_20px_rgba(212,175,55,0.2)]">
                          {idx === 0 ? (
                            <CrownEmblem className="h-6 w-6" />
                          ) : (
                            <IconComponent className="h-4.5 w-4.5 text-[#f5d97e]" />
                          )}
                        </div>
                        <h3 className="font-luxury-serif text-lg font-bold text-[#fff3cc] leading-snug">
                          {cleanPrizeTitle}
                        </h3>
                      </div>

                      {prize.description && (
                        <p className="mt-2.5 text-xs leading-relaxed text-[#b9a67d]">
                          {prize.description}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Cash Prize Pool Strip */}
          {cashPrizes.length > 0 && (
            <div className="gilded-subcard mt-5 rounded-2xl p-5">
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Coins className="h-5 w-5 text-[#f3d474]" />
                  <h3 className="font-luxury-serif text-base sm:text-lg font-bold text-[#fbf1c7]">
                    尊榮現金彩金獎池
                  </h3>
                </div>
                <span className="text-xs text-[#bfa773]">
                  彩金僅綁定 1 倍流水・憑兌獎碼由代理派發
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-7">
                {cashPrizes.map(prize => (
                  <div
                    key={prize.id}
                    className="flex flex-col items-center justify-center rounded-xl border border-[#d4af37]/30 bg-gradient-to-b from-[#1d1810] to-[#0e0c0f] px-2.5 py-3.5 text-center transition hover:border-[#f3d474]/60"
                  >
                    <span className="text-[10px] tracking-wider text-[#b99c58]">
                      {prize.tierLabel}
                    </span>
                    <span className="mt-1 font-luxury-serif text-sm sm:text-base font-black text-[#fff1c2]">
                      {prize.name.replace(/^[^｜]+｜/, "").replace(/\s*彩金$/, "")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* ⚡️ Three Steps to Scratch */}
        <section className="mt-12 sm:mt-16" aria-label="三步驟立即開刮">
          <div className="text-center">
            <span className="font-luxury-en text-[11px] tracking-[0.3em] text-[#c7a143]">
              HOW TO PARTICIPATE
            </span>
            <h2 className="mt-1 font-luxury-serif gold-foil-text text-2xl sm:text-3xl font-black tracking-wider">
              三步驟立即開刮（每日最高 9 張）
            </h2>
            <ArtDecoDivider className="my-4" />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="gilded-subcard relative rounded-2xl p-5">
              <div className="font-luxury-en text-xs font-bold tracking-[0.22em] text-[#d4af37]">
                STEP 1
              </div>
              <h3 className="mt-1.5 font-luxury-serif text-lg font-bold text-[#fbf1c7]">
                雙重任務拿序號
              </h3>
              <div className="mt-2.5 space-y-2.5 text-xs sm:text-sm leading-relaxed text-[#c6b58f]">
                <div>
                  <span className="font-semibold text-[#f7e3a1]">【儲值任務】</span>
                  單日累積有效儲值每滿 10,000 元，即贈 1 組抽獎序號（可累積，每日上限 6 組）。
                </div>
                <div>
                  <span className="font-semibold text-[#f7e3a1]">【流水任務】</span>
                  單日累積有效流水達標，再加碼贈送序號（每日上限 3 組，依最高門檻計算）：
                  <ul className="mt-1.5 space-y-1 pl-3 text-[#d8c8a2]">
                    <li>• 流水滿 10 萬：加贈 1 組</li>
                    <li>• 流水滿 20 萬：加贈 2 組</li>
                    <li>• 流水滿 30 萬：加贈 3 組</li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="gilded-subcard relative rounded-2xl p-5">
              <div className="font-luxury-en text-xs font-bold tracking-[0.22em] text-[#d4af37]">
                STEP 2
              </div>
              <h3 className="mt-1.5 font-luxury-serif text-lg font-bold text-[#fbf1c7]">
                領取序號
              </h3>
              <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-[#c6b58f]">
                達標後提供平台儲值與流水紀錄給專屬代理，核對無誤即發放抽獎序號。
              </p>
            </div>

            <div className="gilded-subcard relative rounded-2xl p-5">
              <div className="font-luxury-en text-xs font-bold tracking-[0.22em] text-[#d4af37]">
                STEP 3
              </div>
              <h3 className="mt-1.5 font-luxury-serif text-lg font-bold text-[#fbf1c7]">
                立即抽獎
              </h3>
              <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-[#c6b58f]">
                於本頁面輸入「會員帳號」與「抽獎序號」即可進行刮獎，100% 必中！
              </p>
            </div>
          </div>
        </section>

        {/* 🎁 Claiming Rules & ⚠️ Notices */}
        <section className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-2" aria-label="領獎規則與注意事項">
          <div className="gilded-subcard rounded-2xl p-5 sm:p-6">
            <div className="mb-3 flex items-center gap-2">
              <Gift className="h-5 w-5 text-[#f3d474]" />
              <h3 className="font-luxury-serif text-lg font-bold text-[#fbf1c7]">
                領獎與流水規則
              </h3>
            </div>
            <div className="space-y-3 text-xs sm:text-sm leading-relaxed text-[#d3c39e]">
              <div className="rounded-xl border border-[#d4af37]/20 bg-black/35 p-3.5">
                <div className="font-semibold text-[#f7e3a1]">【現金彩金】</div>
                <p className="mt-1 text-[#c5b48e]">
                  憑中獎畫面與兌獎碼聯繫代理派彩，綁定 1 倍流水即可申請託售。
                </p>
              </div>
              <div className="rounded-xl border border-[#d4af37]/20 bg-black/35 p-3.5">
                <div className="font-semibold text-[#f7e3a1]">【實體大獎】</div>
                <p className="mt-1 text-[#c5b48e]">
                  抽中頭獎（勞力士黑水鬼）、貳獎（金條二兩）、參獎（東京雙人來回機票）請聯繫專屬代理核對寄送資訊。
                </p>
              </div>
            </div>
          </div>

          <div className="gilded-subcard rounded-2xl p-5 sm:p-6">
            <div className="mb-3 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-[#f3d474]" />
              <h3 className="font-luxury-serif text-lg font-bold text-[#fbf1c7]">
                注意事項
              </h3>
            </div>
            <ol className="space-y-2.5 text-xs sm:text-sm leading-relaxed text-[#c5b48e] list-decimal list-inside">
              <li>
                單日儲值與流水金額皆以當日 00:00 ~ 23:59 為準，跨日不累積；儲值任務每日上限 6 組、流水任務每日上限 3 組（每人每日合計最高 9 組），隔日重置。
              </li>
              <li>
                流水任務採「階梯制」擇優派發，當日達標 30 萬即領取最高 3 組，不可與 10 萬、20 萬門檻重複疊加。
              </li>
              <li>
                每筆紀錄與序號僅限兌換一次，嚴禁重複申請、偽造截圖或任何套利行為，經查證屬實一律取消活動資格。
              </li>
              <li>
                本平台與代理保有活動最終解釋、修改及終止之權利。
              </li>
            </ol>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-[#d4af37]/15 py-6 text-center text-xs text-[#8a7a58]">
        <p>歲末狂歡刮刮樂｜頂級黑金奢華盛典・所有抽獎紀錄皆由伺服器安全加密核銷</p>
      </footer>
    </div>
  );
}
