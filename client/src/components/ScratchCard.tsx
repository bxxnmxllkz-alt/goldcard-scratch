import { Check, Copy, Lock, RotateCcw, Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { PrizeCategory } from "@shared/lottery";
import { CornerFiligree } from "./LuxuryIcons";

export interface ActiveScratchPrize {
  recordId: number;
  participantId: string;
  serialCode: string | null;
  prizeId: number;
  prizeName: string;
  prizeTier: string;
  prizeDescription: string;
  prizeCategory: PrizeCategory;
  isWinning: boolean;
  redemptionCode: string;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
}

interface ScratchCardProps {
  prize: ActiveScratchPrize | null;
  isLocked: boolean;
  isUnlocking: boolean;
  lockHint: string;
  canPlayAgain: boolean;
  onRequestUnlock: () => void;
  onRevealed: (prize: ActiveScratchPrize) => void;
  onResetForNext: () => void;
}

const SPARK_COLORS = ["#FFF7D6", "#F7DF8E", "#D4AF37", "#E6BE54", "#FFFFFF"];
const REVEAL_THRESHOLD = 0.5;
const LUXURY_FOIL_TEXTURE_URL = "/images/scratch-foil-3d.webp";

export function ScratchCard({
  prize,
  isLocked,
  isUnlocking,
  lockHint,
  canPlayAgain,
  onRequestUnlock,
  onRevealed,
  onResetForNext,
}: ScratchCardProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const foilCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sparkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const foilTextureRef = useRef<HTMLImageElement | null>(null);

  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const lastCheckTimeRef = useRef(0);
  const revealedRef = useRef(false);
  const hasScratchedRef = useRef(false);
  const sparksRef = useRef<SparkParticle[]>([]);
  const sparkRafRef = useRef<number | null>(null);

  const [scratchedPercent, setScratchedPercent] = useState(0);
  const [isRevealed, setIsRevealed] = useState(false);
  const [showBurst, setShowBurst] = useState(false);
  const [copied, setCopied] = useState(false);

  // Paint Champagne Gold Brushed Metal Foil with 3D Embossed Calligraphy
  const paintFoilLayer = useCallback(() => {
    const canvas = foilCanvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    const width = Math.max(280, Math.floor(rect.width));
    const height = Math.max(220, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const sparkCanvas = sparkCanvasRef.current;
    if (sparkCanvas) {
      sparkCanvas.width = Math.floor(width * dpr);
      sparkCanvas.height = Math.floor(height * dpr);
      sparkCanvas.style.width = `${width}px`;
      sparkCanvas.style.height = `${height}px`;
    }

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, width, height);

    // 1. Unified Studio-Lit 3D Gold-Embossed Metallic Plate (includes physically embossed typography)
    const tex = foilTextureRef.current;
    if (
      tex &&
      tex.dataset.url === LUXURY_FOIL_TEXTURE_URL &&
      tex.complete &&
      tex.naturalWidth > 0
    ) {
      const imgRatio = tex.naturalWidth / tex.naturalHeight;
      const canvasRatio = width / height;
      const drawW = width;
      const drawH = width / imgRatio;

      if (imgRatio > canvasRatio) {
        // Mobile / narrower viewports: keep 100% of full-width embossed typography visible
        // and seamlessly extend top/bottom brushed bronze-gold edges via C0 mirrored strips
        const topGap = Math.max(0, (height - drawH) * 0.28);
        const drawY = topGap;
        const bottomY = drawY + drawH;
        const bottomGap = Math.max(0, height - bottomY);

        if (topGap > 0) {
          const srcTopH = Math.min(
            tex.naturalHeight * 0.2,
            Math.max(12, (topGap / drawH) * tex.naturalHeight)
          );
          ctx.save();
          ctx.translate(0, drawY);
          ctx.scale(1, -1);
          ctx.drawImage(
            tex,
            0,
            0,
            tex.naturalWidth,
            srcTopH,
            0,
            0,
            drawW,
            topGap + 1
          );
          ctx.restore();
        }

        if (bottomGap > 0) {
          const srcBotH = Math.min(
            tex.naturalHeight * 0.26,
            Math.max(12, (bottomGap / drawH) * tex.naturalHeight)
          );
          ctx.save();
          ctx.translate(0, bottomY);
          ctx.scale(1, -1);
          ctx.drawImage(
            tex,
            0,
            tex.naturalHeight - srcBotH,
            tex.naturalWidth,
            srcBotH,
            0,
            -bottomGap - 1,
            drawW,
            bottomGap + 1
          );
          ctx.restore();
        }

        ctx.drawImage(tex, 0, drawY, drawW, drawH);
      } else {
        // Wider viewports: full-width fill shifted slightly upward to leave clean room for the lock button
        const drawY = (height - drawH) * 0.36;
        ctx.drawImage(tex, 0, drawY, drawW, drawH);
      }
      return;
    }

    // Fallback procedural luxury gold foil (only while bespoke master plate is loading)
    {
      // Rich silk-gold multi-stop fallback before bespoke texture finishes loading
      const baseGrad = ctx.createLinearGradient(0, 0, width, height);
      baseGrad.addColorStop(0.0, "#6E4B10");
      baseGrad.addColorStop(0.18, "#AC8024");
      baseGrad.addColorStop(0.38, "#D9B252");
      baseGrad.addColorStop(0.56, "#9A6E1A");
      baseGrad.addColorStop(0.78, "#C69938");
      baseGrad.addColorStop(1.0, "#5E3E0B");
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, width, height);

      // Fine satin-brushed micro-grain + subtle diagonal silk sheen
      ctx.save();
      for (let i = 0; i < 280; i++) {
        const y = (i / 280) * height;
        const isLight = i % 2 === 0;
        ctx.strokeStyle = isLight
          ? `rgba(255, 250, 224, ${0.03 + (i % 5) * 0.01})`
          : `rgba(54, 34, 4, ${0.03 + (i % 4) * 0.01})`;
        ctx.lineWidth = i % 9 === 0 ? 1 : 0.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y + (i % 3 === 0 ? 1.5 : -1));
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Refined Studio Depth Vignette + Soft Silk Metallic Specular Sweep
    ctx.save();
    const sheenGrad = ctx.createLinearGradient(width * 0.12, 0, width * 0.88, height);
    sheenGrad.addColorStop(0, "rgba(255,255,255,0)");
    sheenGrad.addColorStop(0.44, "rgba(255,250,224,0.10)");
    sheenGrad.addColorStop(0.51, "rgba(255,255,240,0.18)");
    sheenGrad.addColorStop(0.58, "rgba(255,250,224,0.06)");
    sheenGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(0, 0, width, height);

    const vignette = ctx.createRadialGradient(
      width / 2,
      height * 0.45,
      Math.min(width, height) * 0.25,
      width / 2,
      height * 0.5,
      Math.hypot(width, height) * 0.62
    );
    vignette.addColorStop(0, "rgba(18, 10, 2, 0.08)");
    vignette.addColorStop(0.62, "rgba(26, 15, 2, 0.18)");
    vignette.addColorStop(1, "rgba(20, 11, 1, 0.52)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    // 3. Delicate Haute-Horlogerie Notched Double Hairline Metallic Border
    ctx.save();
    const traceNotchedFrame = (pad: number, notch: number) => {
      const x0 = pad;
      const y0 = pad;
      const x1 = width - pad;
      const y1 = height - pad;
      ctx.beginPath();
      ctx.moveTo(x0 + notch, y0);
      ctx.lineTo(x1 - notch, y0);
      ctx.lineTo(x1, y0 + notch);
      ctx.lineTo(x1, y1 - notch);
      ctx.lineTo(x1 - notch, y1);
      ctx.lineTo(x0 + notch, y1);
      ctx.lineTo(x0, y1 - notch);
      ctx.lineTo(x0, y0 + notch);
      ctx.closePath();
    };

    ctx.strokeStyle = "rgba(38, 22, 3, 0.48)";
    ctx.lineWidth = 1.3;
    traceNotchedFrame(13, 12);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255, 249, 220, 0.48)";
    ctx.lineWidth = 0.85;
    traceNotchedFrame(18, 9);
    ctx.stroke();
    ctx.restore();

    // 4. Top Subtle Crest Label with Delicate Hairline Wings
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const subTopSize = width < 380 ? 9.5 : 10.5;
    ctx.font = `600 ${subTopSize}px "Cinzel", Georgia, serif`;
    const topLabelY = height * 0.26;
    ctx.shadowColor = "rgba(22, 12, 2, 0.65)";
    ctx.shadowBlur = 4;
    ctx.fillStyle = "rgba(255, 247, 214, 0.88)";
    ctx.fillText("ROYAL GALA  •  VIP EDITION", width / 2, topLabelY);

    // 6. Pure Hero-Matched Noto Serif TC 900 Bright Gold-Foil Title directly on Brushed Gold (No Box)
    const centerY = height * 0.465;
    const maxTextWidth = width - (width < 380 ? 74 : 96);
    const mainFontSize = Math.min(34, Math.max(20, Math.floor(maxTextWidth / 9.4)));
    const leftPhrase = "尊榮開獎";
    const rightPhrase = "刮出好運";
    ctx.font = `900 ${mainFontSize}px "Noto Serif TC", "Cinzel", Georgia, serif`;

    const leftW = ctx.measureText(leftPhrase).width;
    const rightW = ctx.measureText(rightPhrase).width;
    const dotGap = Math.round(mainFontSize * 0.78);
    const naturalTotalW = leftW + rightW + dotGap;
    const scaleX = naturalTotalW > maxTextWidth ? maxTextWidth / naturalTotalW : 1;
    const leftCenterX = -(dotGap / 2 + leftW / 2);
    const rightCenterX = dotGap / 2 + rightW / 2;

    // Uniform vertical 24K champagne-gold gradient so left & right halves gleam equally
    const goldFoilGrad = ctx.createLinearGradient(
      0,
      -mainFontSize * 0.56,
      0,
      mainFontSize * 0.56
    );
    goldFoilGrad.addColorStop(0.0, "#FFFDF2");
    goldFoilGrad.addColorStop(0.32, "#FCE89F");
    goldFoilGrad.addColorStop(0.62, "#DFB03E");
    goldFoilGrad.addColorStop(0.88, "#F7DC84");
    goldFoilGrad.addColorStop(1.0, "#CFA032");

    ctx.save();
    ctx.translate(width / 2, centerY);
    ctx.scale(scaleX, 1);

    // Layer 1: Crisp dark espresso-bronze micro-edge + tight relief shadow underneath fill
    // Ensures razor-sharp readability even over bright metallic reflections on the right
    ctx.save();
    ctx.lineJoin = "round";
    ctx.miterLimit = 2;
    ctx.strokeStyle = "rgba(28, 15, 2, 0.78)";
    ctx.lineWidth = 2.2;
    ctx.shadowColor = "rgba(18, 9, 1, 0.88)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2.5;
    ctx.strokeText(leftPhrase, leftCenterX, 0);
    ctx.strokeText(rightPhrase, rightCenterX, 0);
    ctx.restore();

    // Layer 2: Luminous 24K gold-foil letterforms on top
    ctx.fillStyle = goldFoilGrad;
    ctx.fillText(leftPhrase, leftCenterX, 0);
    ctx.fillText(rightPhrase, rightCenterX, 0);

    // Center sculpted miniature gold diamond separator
    const dSize = Math.max(3, Math.round(mainFontSize * 0.14));
    ctx.save();
    ctx.shadowColor = "rgba(18, 9, 1, 0.8)";
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -dSize);
    ctx.lineTo(dSize, 0);
    ctx.lineTo(0, dSize);
    ctx.lineTo(-dSize, 0);
    ctx.closePath();
    ctx.fillStyle = "#FFF7CF";
    ctx.fill();
    ctx.strokeStyle = "rgba(38, 20, 2, 0.55)";
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    ctx.restore();
  }, []);

  // Reset card whenever a new draw record arrives or returns to locked state
  useEffect(() => {
    revealedRef.current = false;
    hasScratchedRef.current = false;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    setScratchedPercent(0);
    setIsRevealed(false);
    setShowBurst(false);
    setCopied(false);

    const frame = requestAnimationFrame(() => {
      paintFoilLayer();
    });
    let cancelled = false;
    if (
      !foilTextureRef.current ||
      foilTextureRef.current.dataset.url !== LUXURY_FOIL_TEXTURE_URL
    ) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.dataset.url = LUXURY_FOIL_TEXTURE_URL;
      img.onload = () => {
        foilTextureRef.current = img;
        if (!cancelled && !revealedRef.current && !hasScratchedRef.current) {
          paintFoilLayer();
        }
      };
      img.src = LUXURY_FOIL_TEXTURE_URL;
    }
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled && !revealedRef.current && !hasScratchedRef.current) {
          paintFoilLayer();
        }
      });
    }
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [prize?.recordId, isLocked, paintFoilLayer]);

  // Repaint on window resize only if scratching hasn't progressed yet
  useEffect(() => {
    const handleResize = () => {
      if (!revealedRef.current && !hasScratchedRef.current) {
        paintFoilLayer();
      }
    };
    window.addEventListener("resize", handleResize);
    const container = containerRef.current;
    const observer =
      typeof ResizeObserver !== "undefined" && container
        ? new ResizeObserver(() => handleResize())
        : null;
    if (observer && container) {
      observer.observe(container);
    }
    return () => {
      window.removeEventListener("resize", handleResize);
      observer?.disconnect();
    };
  }, [paintFoilLayer]);

  // Gold sparkle particle loop during scratching
  const startSparkLoop = useCallback(() => {
    if (sparkRafRef.current !== null) return;
    const canvas = sparkCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const tick = () => {
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const nextSparks: SparkParticle[] = [];
      for (const s of sparksRef.current) {
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.14;
        s.vx *= 0.96;
        s.alpha -= s.decay;
        if (s.alpha <= 0.02) continue;

        ctx.save();
        ctx.globalAlpha = s.alpha;
        ctx.fillStyle = s.color;
        ctx.shadowColor = "rgba(255, 224, 120, 0.9)";
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        nextSparks.push(s);
      }

      sparksRef.current = nextSparks;
      if (nextSparks.length > 0) {
        sparkRafRef.current = requestAnimationFrame(tick);
      } else {
        sparkRafRef.current = null;
      }
    };

    sparkRafRef.current = requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    return () => {
      if (sparkRafRef.current !== null) {
        cancelAnimationFrame(sparkRafRef.current);
      }
    };
  }, []);

  const emitSparks = useCallback(
    (x: number, y: number) => {
      for (let i = 0; i < 6; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.8 + Math.random() * 2.8;
        sparksRef.current.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 14,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.9,
          size: 1.1 + Math.random() * 2.2,
          alpha: 0.95,
          decay: 0.028 + Math.random() * 0.024,
          color: SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)],
        });
      }
      if (sparksRef.current.length > 140) {
        sparksRef.current.splice(0, sparksRef.current.length - 140);
      }
      startSparkLoop();
    },
    [startSparkLoop]
  );

  const computeClearedRatio = useCallback(() => {
    const canvas = foilCanvasRef.current;
    if (!canvas) return 0;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return 0;

    const { width, height } = canvas;
    if (width === 0 || height === 0) return 0;

    let data: Uint8ClampedArray;
    try {
      data = ctx.getImageData(0, 0, width, height).data;
    } catch {
      return 0;
    }
    const stride = 8;
    let total = 0;
    let cleared = 0;

    for (let y = 0; y < height; y += stride) {
      for (let x = 0; x < width; x += stride) {
        const alphaIndex = (y * width + x) * 4 + 3;
        total++;
        if (data[alphaIndex] < 110) {
          cleared++;
        }
      }
    }

    return total > 0 ? cleared / total : 0;
  }, []);

  const triggerAutoReveal = useCallback(() => {
    if (revealedRef.current || !prize) return;
    revealedRef.current = true;
    isDrawingRef.current = false;
    setScratchedPercent(100);
    setIsRevealed(true);
    setShowBurst(true);

    const canvas = foilCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }

    onRevealed(prize);
  }, [onRevealed, prize]);

  const scratchAt = useCallback(
    (clientX: number, clientY: number) => {
      if (isLocked || !prize || revealedRef.current) return;
      hasScratchedRef.current = true;
      const canvas = foilCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;

      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "destination-out";

      const brushRadius = rect.width < 380 ? 22 : 26;
      const prev = lastPointRef.current;

      const stamp = (px: number, py: number) => {
        const grad = ctx.createRadialGradient(px, py, brushRadius * 0.35, px, py, brushRadius);
        grad.addColorStop(0, "rgba(0,0,0,1)");
        grad.addColorStop(0.75, "rgba(0,0,0,0.92)");
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, brushRadius, 0, Math.PI * 2);
        ctx.fill();
      };

      if (prev) {
        const dx = x - prev.x;
        const dy = y - prev.y;
        const dist = Math.hypot(dx, dy);
        const steps = Math.max(1, Math.ceil(dist / 6));
        for (let i = 1; i <= steps; i++) {
          const t = i / steps;
          stamp(prev.x + dx * t, prev.y + dy * t);
        }
      } else {
        stamp(x, y);
      }
      ctx.restore();

      lastPointRef.current = { x, y };
      emitSparks(x, y);

      const now = performance.now();
      if (now - lastCheckTimeRef.current > 110) {
        lastCheckTimeRef.current = now;
        const ratio = computeClearedRatio();
        const pct = Math.min(100, Math.round(ratio * 100));
        setScratchedPercent(pct);
        if (ratio >= REVEAL_THRESHOLD) {
          triggerAutoReveal();
        }
      }
    },
    [computeClearedRatio, emitSparks, isLocked, prize, triggerAutoReveal]
  );

  // Attach non-passive touch listeners so mobile browsers strictly lock page scroll inside Canvas
  useEffect(() => {
    const canvas = foilCanvasRef.current;
    if (!canvas) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (isLocked || !prize || revealedRef.current) return;
      e.preventDefault();
      isDrawingRef.current = true;
      lastPointRef.current = null;
      const touch = e.touches[0];
      if (touch) {
        scratchAt(touch.clientX, touch.clientY);
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isDrawingRef.current || isLocked || !prize || revealedRef.current) return;
      e.preventDefault();
      const touch = e.touches[0];
      if (touch) {
        scratchAt(touch.clientX, touch.clientY);
      }
    };

    const handleTouchEnd = () => {
      if (!isDrawingRef.current) return;
      isDrawingRef.current = false;
      lastPointRef.current = null;
      if (!revealedRef.current) {
        const ratio = computeClearedRatio();
        setScratchedPercent(Math.min(100, Math.round(ratio * 100)));
        if (ratio >= REVEAL_THRESHOLD) {
          triggerAutoReveal();
        }
      }
    };

    canvas.addEventListener("touchstart", handleTouchStart, { passive: false });
    canvas.addEventListener("touchmove", handleTouchMove, { passive: false });
    canvas.addEventListener("touchend", handleTouchEnd, { passive: true });
    canvas.addEventListener("touchcancel", handleTouchEnd, { passive: true });

    return () => {
      canvas.removeEventListener("touchstart", handleTouchStart);
      canvas.removeEventListener("touchmove", handleTouchMove);
      canvas.removeEventListener("touchend", handleTouchEnd);
      canvas.removeEventListener("touchcancel", handleTouchEnd);
    };
  }, [computeClearedRatio, isLocked, prize, scratchAt, triggerAutoReveal]);

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isLocked || !prize || revealedRef.current) return;
    isDrawingRef.current = true;
    lastPointRef.current = null;
    scratchAt(e.clientX, e.clientY);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || isLocked || !prize || revealedRef.current) return;
    scratchAt(e.clientX, e.clientY);
  };

  const finishMouseScratch = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    if (!revealedRef.current) {
      const ratio = computeClearedRatio();
      setScratchedPercent(Math.min(100, Math.round(ratio * 100)));
      if (ratio >= REVEAL_THRESHOLD) {
        triggerAutoReveal();
      }
    }
  };

  const handleCopyClaim = async () => {
    if (!prize) return;
    const text = [
      `【歲末狂歡刮刮樂・中獎憑證】`,
      `會員帳號：${prize.participantId}`,
      prize.serialCode ? `抽獎序號：${prize.serialCode}` : null,
      `中獎獎項：${prize.prizeName}`,
      `專屬兌獎碼：${prize.redemptionCode}`,
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("已複製完整中獎資訊與兌獎碼，請傳送給專屬代理領獎！");
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      toast.info(`專屬兌獎碼：${prize.redemptionCode}`);
    }
  };

  return (
    <div className="w-full">
      {/* Main Gilded Double-Line Scratch Frame */}
      <div
        ref={containerRef}
        className="gilded-card relative mx-auto w-full min-h-[220px] sm:min-h-[285px] overflow-hidden rounded-2xl select-none"
      >
        <CornerFiligree position="tl" />
        <CornerFiligree position="tr" />
        <CornerFiligree position="bl" />
        <CornerFiligree position="br" />

        {/* Underneath Prize Result Layer */}
        <div
          className="relative z-0 flex min-h-[220px] sm:min-h-[285px] flex-col items-center justify-center px-5 py-7 text-center"
          style={{
            background:
              "radial-gradient(circle at 50% 42%, rgba(212,175,55,0.2) 0%, rgba(16,13,10,0.96) 62%, #08070a 100%)",
          }}
        >
          {prize ? (
            <div
              className={`flex w-full max-w-md flex-col items-center transition-all duration-500 ${
                isRevealed ? "scale-100 opacity-100" : "scale-95 opacity-95"
              }`}
            >
              <span
                className={`mb-2 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-semibold tracking-[0.18em] ${
                  prize.isWinning
                    ? "border-[#e8c975]/60 bg-[#d4af37]/15 text-[#fbf1c7]"
                    : "border-zinc-600/60 bg-zinc-800/70 text-zinc-300"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#f7e3a1]" />
                {prize.prizeTier}
              </span>

              <h3
                className={`font-luxury-serif text-2xl sm:text-3xl font-black tracking-wide leading-snug ${
                  prize.isWinning ? "gold-foil-text" : "text-zinc-200"
                }`}
              >
                {prize.prizeName}
              </h3>

              <p className="mt-2 max-w-sm text-xs sm:text-sm text-[#d9c89f]/85 leading-relaxed">
                {prize.prizeDescription ||
                  (prize.prizeCategory === "physical"
                    ? "實體頂級大獎・請聯繫專屬代理核對寄送資訊"
                    : prize.prizeCategory === "cash"
                      ? "憑中獎畫面與兌獎碼聯繫代理派彩・綁定 1 倍流水"
                      : "感謝您的參與，祝您下次好運連連！")}
              </p>

              {prize.isWinning && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-[#d4af37]/40 bg-black/55 px-4 py-2.5 backdrop-blur-sm">
                  <div className="text-left">
                    <div className="text-[10px] uppercase tracking-[0.2em] text-[#b99c58]">
                      專屬兌獎碼
                    </div>
                    <div className="font-mono text-sm sm:text-base font-bold tracking-widest text-[#fff2c2]">
                      {prize.redemptionCode}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyClaim}
                    className="ml-1 inline-flex items-center gap-1.5 rounded-lg border border-[#e5c158]/50 bg-[#d4af37]/20 px-3 py-1.5 text-xs font-medium text-[#fbf1c7] transition hover:bg-[#d4af37]/35"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        已複製
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        複製兌獎
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 text-[#bfa465]/70">
              <Sparkles className="h-7 w-7 text-[#d4af37]/70" />
              <p className="font-luxury-serif text-lg text-[#e8c975]">
                尊榮獎項已備妥・等待揭曉
              </p>
            </div>
          )}
        </div>

        {/* Golden Radial Light Burst Transition on >50% Auto-Reveal */}
        {showBurst && (
          <div
            aria-hidden="true"
            className="animate-golden-burst pointer-events-none absolute inset-0 z-30 rounded-2xl"
            style={{
              background:
                "radial-gradient(circle at 50% 50%, rgba(255,248,214,0.95) 0%, rgba(212,175,55,0.65) 38%, rgba(212,175,55,0) 74%)",
            }}
          />
        )}

        {/* HTML5 Canvas Champagne Gold Brushed Metal Foil */}
        <canvas
          ref={foilCanvasRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={finishMouseScratch}
          onMouseLeave={finishMouseScratch}
          className={`absolute inset-0 z-10 h-full w-full touch-none transition-opacity duration-500 ${
            isRevealed
              ? "pointer-events-none opacity-0"
              : isLocked
                ? "cursor-pointer opacity-100"
                : "cursor-crosshair opacity-100"
          }`}
          style={{ touchAction: "none" }}
        />

        {/* Real-time Scratch Gold Sparkles Overlay */}
        <canvas
          ref={sparkCanvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 h-full w-full"
        />

        {/* Subtle Lock Overlay before Draw is Activated */}
        {isLocked && !isRevealed && (
          <button
            type="button"
            disabled={isUnlocking}
            onClick={onRequestUnlock}
            className="group absolute inset-0 z-30 flex flex-col items-center justify-end pb-5 px-4 transition"
            style={{
              background:
                "linear-gradient(to top, rgba(0,0,0,0.68) 0%, rgba(0,0,0,0.16) 24%, rgba(0,0,0,0) 40%)",
            }}
          >
            <span className="inline-flex items-center gap-2.5 rounded-2xl border border-[#f7e3a1]/70 bg-[#120e05]/90 px-5 py-2.5 text-center text-xs sm:text-sm font-semibold leading-snug tracking-wider text-[#fbf1c7] shadow-[0_0_24px_rgba(212,175,55,0.42)] backdrop-blur-md transition group-hover:scale-[1.02] group-hover:border-[#fff4c2]">
              <Lock className="h-3.5 w-3.5 shrink-0 text-[#f3d474]" />
              <span className="whitespace-pre-line">
                {isUnlocking ? "正在核發尊榮刮刮卡..." : lockHint}
              </span>
            </span>
          </button>
        )}
      </div>

      {/* Progress / Post-Reveal Action Bar */}
      {(!isLocked || isRevealed) && (
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-[#cbb88b]">
          {!isLocked && !isRevealed ? (
          <div className="flex w-full items-center gap-3">
            <span className="shrink-0 text-[#e8c975]">
              刮除進度 <strong className="font-mono">{scratchedPercent}%</strong>
            </span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#241f15] border border-[#d4af37]/25">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#9e731d] via-[#e8c975] to-[#fff4c2] transition-all duration-150"
                style={{ width: `${Math.min(100, scratchedPercent * 2)}%` }}
              />
            </div>
            <button
              type="button"
              onClick={triggerAutoReveal}
              className="shrink-0 text-[11px] text-[#d4af37] underline-offset-4 hover:underline"
            >
              直接開獎
            </button>
          </div>
          ) : (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-emerald-400">
              <Check className="h-4 w-4" />
              開獎結果已寫入系統紀錄，請截圖或複製兌獎碼聯繫專屬代理
            </span>
            {canPlayAgain && (
              <button
                type="button"
                onClick={onResetForNext}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#d4af37]/50 bg-[#d4af37]/15 px-3.5 py-1.5 text-xs font-semibold text-[#fbf1c7] transition hover:bg-[#d4af37]/25"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                輸入下一組序號開刮
              </button>
            )}
          </div>
          )}
        </div>
      )}
    </div>
  );
}
