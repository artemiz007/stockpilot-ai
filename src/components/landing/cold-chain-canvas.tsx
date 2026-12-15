"use client";

import { useEffect, useRef } from "react";

type Node = {
  gx: number;
  gy: number;
  phase: number;
  speed: number;
  color: string;
  size: number;
};

type Packet = {
  lane: number;
  progress: number;
  speed: number;
  color: string;
};

/** Isometric cold-chain rack lattice drawn behind the hero copy. */
export function ColdChainCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const cols = 7;
    const rows = 5;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const mouse = { x: 0.5, y: 0.4, targetX: 0.5, targetY: 0.4 };
    let width = 0;
    let height = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onMouseMove = (e: MouseEvent) => {
      mouse.targetX = e.clientX / Math.max(window.innerWidth, 1);
      mouse.targetY = e.clientY / Math.max(window.innerHeight, 1);
    };

    window.addEventListener("resize", resize);
    window.addEventListener("mousemove", onMouseMove);
    resize();

    let accentRgb: [number, number, number] = [16, 185, 129];
    let isDark = true;

    const readTheme = () => {
      const root = document.documentElement;
      isDark = root.classList.contains("dark");
      const raw = getComputedStyle(canvas).getPropertyValue("--color-emerald-500").trim();
      const hex = raw.match(/^#([0-9a-f]{6})$/i);
      if (hex) {
        const value = parseInt(hex[1], 16);
        accentRgb = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
        return;
      }
      const rgb = raw.match(/rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/i);
      if (rgb) accentRgb = [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
    };
    readTheme();

    const accent = () => {
      const [r, g, b] = accentRgb;
      return `rgb(${r}, ${g}, ${b})`;
    };
    const accentAlpha = (alpha: number) => {
      const [r, g, b] = accentRgb;
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    };

    const nodes: Node[] = [];
    const palette = [accent(), accent(), accent(), "#F59E0B", "#38BDF8"];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        nodes.push({
          gx: c / (cols - 1) - 0.5,
          gy: r / (rows - 1) - 0.5,
          phase: Math.random() * Math.PI * 2,
          speed: 0.008 + Math.random() * 0.012,
          color: palette[(r * cols + c) % palette.length],
          size: 2.2 + (c % 3) * 0.9,
        });
      }
    }

    const packets: Packet[] = Array.from({ length: 18 }, (_, i) => ({
      lane: i % rows,
      progress: Math.random(),
      speed: 0.0018 + Math.random() * 0.0022,
      color: i % 5 === 0 ? "#F59E0B" : accent(),
    }));

    const projectIso = (gx: number, gy: number, zOffset: number, parallaxX: number, parallaxY: number) => {
      const spreadX = Math.min(width * 0.85, 1150);
      const spreadY = Math.min(height * 0.58, 520);
      const isoX = (gx - gy) * (spreadX * 0.52);
      const isoY = (gx + gy) * (spreadY * 0.42) - zOffset;
      return {
        x: width * 0.52 + isoX + parallaxX,
        y: height * 0.53 + isoY + parallaxY,
      };
    };

    let raf = 0;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const themeObserver = new MutationObserver(() => {
      readTheme();
      if (reducedMotion) render(performance.now());
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-accent"] });

    const render = (time: number) => {
      mouse.x += (mouse.targetX - mouse.x) * 0.06;
      mouse.y += (mouse.targetY - mouse.y) * 0.06;

      const px = (mouse.x - 0.5) * -42;
      const py = (mouse.y - 0.5) * -28;

      ctx.clearRect(0, 0, width, height);

      // Isometric cold-storage rack lattice lines
      ctx.lineWidth = 1;
      for (let r = 0; r < rows; r++) {
        const gy = r / (rows - 1) - 0.5;
        const start = projectIso(-0.55, gy, 0, px, py);
        const end = projectIso(0.55, gy, 0, px, py);
          const grad = ctx.createLinearGradient(start.x, start.y, end.x, end.y);
        grad.addColorStop(0, accentAlpha(0));
        grad.addColorStop(0.5, accentAlpha(isDark ? 0.14 : 0.22));
        grad.addColorStop(1, accentAlpha(0));
        ctx.strokeStyle = grad;
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
      }

      for (let c = 0; c < cols; c++) {
        const gx = c / (cols - 1) - 0.5;
        const start = projectIso(gx, -0.55, 0, px, py);
        const end = projectIso(gx, 0.55, 0, px, py);
        const grad = ctx.createLinearGradient(start.x, start.y, end.x, end.y);
        grad.addColorStop(0, isDark ? "rgba(255, 255, 255, 0)" : "rgba(15, 23, 42, 0)");
        grad.addColorStop(0.5, isDark ? "rgba(255, 255, 255, 0.06)" : "rgba(15, 23, 42, 0.1)");
        grad.addColorStop(1, isDark ? "rgba(255, 255, 255, 0)" : "rgba(15, 23, 42, 0)");
        ctx.strokeStyle = grad;
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
      }

      // Glowing batch nodes hovering above rack intersections
      nodes.forEach((n, index) => {
        const floatZ = Math.sin(time * 0.0015 + n.phase) * 9 + 12;
        const base = projectIso(n.gx, n.gy, 0, px, py);
        const top = projectIso(n.gx, n.gy, floatZ, px, py);

        ctx.strokeStyle = accentAlpha(isDark ? 0.16 : 0.28);
        ctx.beginPath();
        ctx.moveTo(base.x, base.y);
        ctx.lineTo(top.x, top.y);
        ctx.stroke();

        ctx.fillStyle = [accent(), accent(), accent(), "#F59E0B", "#38BDF8"][index % 5];
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.arc(top.x, top.y, n.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      });

      // Moving FIFO data packets
      packets.forEach((p, index) => {
        if (!reducedMotion) {
          p.progress += p.speed;
          if (p.progress > 1) p.progress = 0;
        }
        const gx = -0.55 + p.progress * 1.1;
        const gy = p.lane / (rows - 1) - 0.5;
        const pos = projectIso(gx, gy, 2, px, py);

        const color = index % 5 === 0 ? "#F59E0B" : accent();
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      });

      if (!reducedMotion) raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(raf);
      themeObserver.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMouseMove);
    };
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none z-0" aria-hidden="true" />;
}
