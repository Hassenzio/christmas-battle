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

    const parts: Particle[] = Array.from({ length: 85 }, () => ({
      x: Math.random() * w,
      y: -20 - Math.random() * h * 0.4,
      vx: -2.2 + Math.random() * 4.4,
      vy: 2.4 + Math.random() * 3.8,
      size: 6 + Math.random() * 6,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      rot: Math.random() * Math.PI * 2,
      vrot: -0.14 + Math.random() * 0.28,
    }));

    let raf = 0;
    const start = performance.now();

    const draw = (now: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.035;
        p.rot += p.vrot;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
        ctx.restore();
      }
      if (now - start < 4800) {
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
