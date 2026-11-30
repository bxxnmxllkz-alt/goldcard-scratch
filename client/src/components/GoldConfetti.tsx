import { useEffect, useRef } from "react";

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  rotation: number;
  rotationSpeed: number;
  tilt: number;
  tiltSpeed: number;
  color: string;
  opacity: number;
  shape: "ribbon" | "diamond" | "foil";
}

const CONFETTI_COLORS = [
  "#FFF4C2",
  "#F5D97E",
  "#D4AF37",
  "#C69214",
  "#EBD185",
  "#9E741B",
  "#FFFFFF",
];

export function GoldConfetti({ triggerKey }: { triggerKey: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (triggerKey <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pieces: ConfettiPiece[] = [];
    const spawnBurst = (originX: number, originY: number, count: number, spread: number) => {
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * spread;
        const speed = 7 + Math.random() * 14;
        const shapes: ConfettiPiece["shape"][] = ["ribbon", "diamond", "foil"];
        pieces.push({
          x: originX + (Math.random() - 0.5) * 40,
          y: originY,
          vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 3,
          vy: Math.sin(angle) * speed - Math.random() * 3,
          width: 6 + Math.random() * 8,
          height: 3 + Math.random() * 6,
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.24,
          tilt: Math.random() * Math.PI,
          tiltSpeed: 0.08 + Math.random() * 0.14,
          color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
          opacity: 1,
          shape: shapes[Math.floor(Math.random() * shapes.length)],
        });
      }
    };

    // Wave 1: triple golden fountain
    spawnBurst(width * 0.5, height * 0.42, 95, Math.PI * 1.45);
    spawnBurst(width * 0.16, height * 0.52, 45, Math.PI * 0.9);
    spawnBurst(width * 0.84, height * 0.52, 45, Math.PI * 0.9);

    // Wave 2: champagne top shower
    const waveTimer = window.setTimeout(() => {
      for (let i = 0; i < 65; i++) {
        pieces.push({
          x: Math.random() * width,
          y: -15 - Math.random() * 90,
          vx: (Math.random() - 0.5) * 2.5,
          vy: 2.5 + Math.random() * 4.5,
          width: 5 + Math.random() * 7,
          height: 3 + Math.random() * 5,
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.18,
          tilt: Math.random() * Math.PI,
          tiltSpeed: 0.07 + Math.random() * 0.12,
          color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
          opacity: 1,
          shape: i % 3 === 0 ? "diamond" : "ribbon",
        });
      }
    }, 420);

    const startTime = performance.now();
    let rafId = 0;

    const animate = (now: number) => {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, width, height);

      let active = 0;
      for (const p of pieces) {
        p.vx *= 0.985;
        p.vy += 0.24;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.rotationSpeed;
        p.tilt += p.tiltSpeed;

        if (elapsed > 2600) {
          p.opacity = Math.max(0, p.opacity - 0.018);
        }

        if (p.opacity <= 0.01 || p.y > height + 40) continue;
        active++;

        ctx.save();
        ctx.globalAlpha = p.opacity;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        const scaleY = Math.max(0.2, Math.abs(Math.cos(p.tilt)));
        ctx.scale(1, scaleY);
        ctx.fillStyle = p.color;

        if (p.shape === "diamond") {
          ctx.beginPath();
          ctx.moveTo(0, -p.width * 0.6);
          ctx.lineTo(p.width * 0.55, 0);
          ctx.lineTo(0, p.width * 0.6);
          ctx.lineTo(-p.width * 0.55, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(-p.width / 2, -p.height / 2, p.width, p.height);
        }
        ctx.restore();
      }

      if (active > 0 && elapsed < 5200) {
        rafId = requestAnimationFrame(animate);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      window.clearTimeout(waveTimer);
      cancelAnimationFrame(rafId);
    };
  }, [triggerKey]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50"
    />
  );
}
