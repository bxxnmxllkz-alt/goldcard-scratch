import { useEffect, useRef } from "react";

interface DustParticle {
  x: number;
  y: number;
  radius: number;
  vy: number;
  vx: number;
  alpha: number;
  phase: number;
  twinkleSpeed: number;
  hue: string;
}

const GOLD_HUES = ["#FBF1C7", "#E8C975", "#D4AF37", "#C59B27", "#FFF6D6"];

export function GoldDustCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const count = width < 640 ? 36 : 64;
    const particles: DustParticle[] = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: 0.7 + Math.random() * 2.1,
      vy: 0.14 + Math.random() * 0.42,
      vx: (Math.random() - 0.5) * 0.2,
      alpha: 0.15 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      twinkleSpeed: 0.012 + Math.random() * 0.024,
      hue: GOLD_HUES[Math.floor(Math.random() * GOLD_HUES.length)],
    }));

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.y += p.vy;
        p.phase += p.twinkleSpeed;
        p.x += p.vx + Math.sin(p.phase) * 0.18;

        if (p.y > height + 10) {
          p.y = -10;
          p.x = Math.random() * width;
        }
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;

        const twinkle = 0.45 + 0.55 * Math.sin(p.phase);
        const currentAlpha = p.alpha * twinkle;

        ctx.save();
        ctx.globalAlpha = currentAlpha;
        ctx.fillStyle = p.hue;
        ctx.shadowColor = "rgba(212, 175, 55, 0.7)";
        ctx.shadowBlur = p.radius * 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-85"
    />
  );
}
