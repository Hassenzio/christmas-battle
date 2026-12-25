import { useEffect, useRef, useState } from 'react';

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
}

export function Snow() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [paused, setPaused] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || paused) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let w = (canvas.width = Math.min(480, window.innerWidth));
    let h = (canvas.height = window.innerHeight);

    const flakes: Flake[] = Array.from({ length: 34 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1.2 + Math.random() * 2.8,
      vy: 0.35 + Math.random() * 0.9,
      vx: -0.25 + Math.random() * 0.5,
      alpha: 0.28 + Math.random() * 0.52,
    }));

    const onResize = () => {
      w = canvas.width = Math.min(480, window.innerWidth);
      h = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        window.cancelAnimationFrame(raf);
        raf = 0;
      } else if (!raf) {
        raf = window.requestAnimationFrame(step);
      }
    };
    const step = () => {
      if (document.visibilityState === 'visible') {
        ctx.clearRect(0, 0, w, h);
        for (const f of flakes) {
          f.y += f.vy;
          f.x += f.vx;
          if (f.y > h + 6) {
            f.y = -6;
            f.x = Math.random() * w;
          }
          if (f.x < -6) f.x = w + 6;
          if (f.x > w + 6) f.x = -6;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(248, 251, 255, ${f.alpha})`;
          ctx.fill();
        }
      }
      raf = window.requestAnimationFrame(step);
    };
    document.addEventListener('visibilitychange', onVis);
    raf = window.requestAnimationFrame(step);

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('resize', onResize);
    };
  }, [paused]);

  return (
    <>
      {!paused && <canvas ref={canvasRef} className="snow-canvas" aria-hidden="true" />}
      <button
        type="button"
        className="snow-toggle"
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? 'Riprendi effetto neve' : 'Metti in pausa effetto neve'}
        title={paused ? 'Riprendi neve' : 'Ferma neve'}
      >
        {paused ? '▶' : '❄️'}
      </button>
    </>
  );
}
