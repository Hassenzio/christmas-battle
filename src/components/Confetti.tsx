import { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rot: number;
  vrot: number;
}

const COLORS = ['#F4C430', '#FFE98A', '#D62839', '#42C97D', '#FFFFFF', '#7BDFF2', '#FF4D8D'];

export function Confetti({ active }: { active: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = (canvas.width = Math.min(480, window.innerWidth));
    const h = (canvas.height = window.innerHeight);

    const parts: Particle[] = Array.from({ length: 55 }, () => ({
      x: Math.random() * w,
      y: -20 - Math.random() * h * 0.35,
      vx: -130 + Math.random() * 260,
      vy: 145 + Math.random() * 225,
      size: 6 + Math.random() * 5,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      rot: Math.random() * Math.PI * 2,
      vrot: -8 + Math.random() * 16,
    }));

    let raf = 0;
    const start = performance.now();
    let prev = start;

    const draw = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
      prev = now;
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 125 * dt;
        p.rot += p.vrot * dt;
        const c = Math.cos(p.rot);
        const s = Math.sin(p.rot);
        ctx.setTransform(c, s, -s, c, p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.5, -p.size * 0.32, p.size, p.size * 0.64);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (now - start < 4200) {
        raf = window.requestAnimationFrame(draw);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    };
    raf = window.requestAnimationFrame(draw);

    return () => window.cancelAnimationFrame(raf);
  }, [active]);

  if (!active) return null;
  return <canvas ref={ref} className="confetti-canvas" aria-hidden="true" />;
}
