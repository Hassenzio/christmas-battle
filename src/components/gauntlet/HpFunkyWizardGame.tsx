import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api';
import { haptics } from '../../lib/haptics';
import { useLang } from '../../lib/i18n';
import { sfx } from '../../lib/sfx';

interface SpellDef {
  id: string;
  name: string;
  pts: number;
  level: number;
  color: string;
  nodes: Array<[number, number]>; // normalized 0..1 coordinates
}

const SPELLS: SpellDef[] = [
  { id: 'lumos', name: 'Lumos!', pts: 12, level: 1, color: '#FDE047', nodes: [[0.5, 0.82], [0.5, 0.22], [0.76, 0.42]] },
  { id: 'alohomora', name: 'Alohomora!', pts: 14, level: 1, color: '#60A5FA', nodes: [[0.24, 0.78], [0.5, 0.2], [0.76, 0.78]] },
  { id: 'expelliarmus', name: 'Expelliarmus!', pts: 18, level: 2, color: '#F87171', nodes: [[0.2, 0.26], [0.8, 0.26], [0.28, 0.78], [0.8, 0.78]] },
  { id: 'glacius', name: 'Glacius Natalis!', pts: 22, level: 2, color: '#38BDF8', nodes: [[0.5, 0.16], [0.82, 0.5], [0.5, 0.84], [0.18, 0.5], [0.5, 0.16]] },
  { id: 'stupefy', name: 'Stupefy Maxima!', pts: 26, level: 3, color: '#C084FC', nodes: [[0.2, 0.25], [0.52, 0.2], [0.34, 0.52], [0.78, 0.5], [0.46, 0.84]] },
  { id: 'protego', name: 'Protego Natalis!', pts: 30, level: 3, color: '#34D399', nodes: [[0.5, 0.14], [0.84, 0.34], [0.76, 0.72], [0.5, 0.88], [0.24, 0.72], [0.16, 0.34]] },
  { id: 'patronus', name: 'Expecto Patronum!', pts: 36, level: 4, color: '#E0F2FE', nodes: [[0.5, 0.14], [0.68, 0.46], [0.86, 0.34], [0.62, 0.82], [0.38, 0.82], [0.14, 0.34], [0.32, 0.46]] },
  { id: 'imperio', name: 'Tempesta Arcana!', pts: 44, level: 4, color: '#F472B6', nodes: [[0.18, 0.2], [0.82, 0.2], [0.22, 0.52], [0.78, 0.52], [0.18, 0.82], [0.5, 0.68], [0.82, 0.82], [0.5, 0.14]] },
];

interface HpFunkyWizardGameProps {
  token: string | null;
  isParticipant: boolean;
  elapsedSec: number;
  durationSec?: number;
  paused?: boolean;
  initialScore?: number;
}

export function HpFunkyWizardGame({
  token,
  isParticipant,
  elapsedSec,
  durationSec = 120,
  paused = false,
  initialScore = 0,
}: HpFunkyWizardGameProps) {
  const { t } = useLang();
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(initialScore);
  const [spellIdx, setSpellIdx] = useState(0);
  const [hitIdx, setHitIdx] = useState(0);
  const [castBanner, setCastBanner] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [spellTimeLeft, setSpellTimeLeft] = useState<number | null>(null);
  const tracingRef = useRef(false);
  const trailRef = useRef<Array<{ x: number; y: number }>>([]);
  const scoreRef = useRef(initialScore);
  const lastSyncRef = useRef(0);

  // Normalized progression scaled to any Master duration (spikes hard past 50%!)
  const ratio = Math.min(1, Math.max(0, elapsedSec / Math.max(30, durationSec)));
  const minTier = ratio >= 0.75 ? 3 : ratio >= 0.5 ? 2 : 1;
  const maxTier = ratio < 0.25 ? 1 : ratio < 0.5 ? 2 : ratio < 0.75 ? 3 : 4;
  const hitRadius = ratio >= 0.75 ? 28 : ratio >= 0.5 ? 33 : 42;
  const spellLimitSec = ratio >= 0.75 ? 7 : ratio >= 0.5 ? 10 : null;
  const ptsMult = ratio >= 0.75 ? 2 : ratio >= 0.5 ? 1.5 : 1;
  const currentSpell = SPELLS[spellIdx % SPELLS.length];

  // Per-spell countdown clock active past halfway!
  useEffect(() => {
    if (!spellLimitSec || paused || !isParticipant) {
      setSpellTimeLeft(null);
      return;
    }
    setSpellTimeLeft(spellLimitSec);
    let bannerTimer: number | null = null;
    const id = window.setInterval(() => {
      setSpellTimeLeft((cur) => {
        if (cur === null) return spellLimitSec;
        if (cur <= 1) {
          sfx.wrong();
          haptics.medium();
          setHitIdx(0);
          trailRef.current = [];
          setCastBanner(tRef.current('⏳ TROPPO LENTO!', '⏳ TOO SLOW!'));
          if (bannerTimer) window.clearTimeout(bannerTimer);
          bannerTimer = window.setTimeout(() => setCastBanner(null), 650);
          return spellLimitSec;
        }
        return cur - 1;
      });
    }, 1000);
    return () => {
      window.clearInterval(id);
      if (bannerTimer) window.clearTimeout(bannerTimer);
    };
  }, [spellLimitSec, spellIdx, paused, isParticipant]);

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  useEffect(() => {
    if (!token || !isParticipant) return;
    const flush = () => {
      if (scoreRef.current !== lastSyncRef.current) {
        const snap = scoreRef.current;
        lastSyncRef.current = snap;
        void api.gauntletSyncScore(token, snap).catch(() => undefined);
      }
    };
    if (paused) {
      flush();
      return;
    }
    const id = window.setInterval(flush, 1300);
    return () => {
      window.clearInterval(id);
      flush();
    };
  }, [token, isParticipant, paused]);

  const drawCanvas = useCallback(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const W = cv.width;
    const H = cv.height;
    ctx.clearRect(0, 0, W, H);

    // Subtle gothic arch & snowy starry halo
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, Math.min(W, H) * 0.42, 0, Math.PI * 2);
    ctx.stroke();

    // Guide rune lines
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    currentSpell.nodes.forEach(([nx, ny], i) => {
      if (i === 0) ctx.moveTo(nx * W, ny * H);
      else ctx.lineTo(nx * W, ny * H);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    // Active finger spell trail
    if (trailRef.current.length > 1) {
      ctx.save();
      ctx.strokeStyle = currentSpell.color;
      ctx.shadowColor = currentSpell.color;
      ctx.shadowBlur = 16;
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      trailRef.current.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Numbered rune checkpoints
    currentSpell.nodes.forEach(([nx, ny], i) => {
      const done = i < hitIdx;
      const next = i === hitIdx;
      const cx = nx * W;
      const cy = ny * H;
      ctx.beginPath();
      ctx.arc(cx, cy, next ? 18 : 13, 0, Math.PI * 2);
      ctx.fillStyle = done ? '#10B981' : next ? currentSpell.color : 'rgba(15,23,42,0.88)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = done ? '#ECFDF5' : next ? '#FFFFFF' : currentSpell.color;
      ctx.stroke();

      ctx.fillStyle = done || next ? '#0A1428' : '#FFFFFF';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(done ? '✓' : String(i + 1), cx, cy + 1);
    });
  }, [currentSpell, hitIdx]);

  useEffect(() => {
    drawCanvas();
  }, [drawCanvas]);

  const checkPoint = (clientX: number, clientY: number) => {
    const cv = canvasRef.current;
    if (!cv || !isParticipant || paused) return;
    const rect = cv.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * cv.width;
    const y = ((clientY - rect.top) / rect.height) * cv.height;
    trailRef.current.push({ x, y });
    if (trailRef.current.length > 48) trailRef.current.shift();

    const target = currentSpell.nodes[hitIdx];
    if (target) {
      const dx = x - target[0] * cv.width;
      const dy = y - target[1] * cv.height;
      if (Math.hypot(dx, dy) < hitRadius) {
        const nextHit = hitIdx + 1;
        haptics.light();
        if (nextHit >= currentSpell.nodes.length) {
          // Spell cast successfully!
          sfx.powerSignature('cosmic');
          haptics.success();
          const earned = Math.round(currentSpell.pts * ptsMult);
          const nextScore = scoreRef.current + earned;
          scoreRef.current = nextScore;
          setScore(nextScore);
          if (token) {
            lastSyncRef.current = nextScore;
            void api.gauntletSyncScore(token, nextScore).catch(() => undefined);
          }
          setCastBanner(`✨ ${currentSpell.name} +${earned}`);
          setShake(true);
          window.setTimeout(() => setShake(false), 260);
          window.setTimeout(() => setCastBanner(null), 850);
          trailRef.current = [];
          setHitIdx(0);
          // Past 50%, lock pool to HARDER spells only (minTier..maxTier)!
          const eligible = SPELLS.map((s, idx) => ({ s, idx })).filter(
            (o) => o.s.level >= minTier && o.s.level <= maxTier,
          );
          const pool = eligible.length > 0 ? eligible : SPELLS.map((s, idx) => ({ s, idx }));
          const pick = pool[Math.floor(Math.random() * pool.length)];
          setSpellIdx(pick.idx === spellIdx ? pool[(pool.indexOf(pick) + 1) % pool.length].idx : pick.idx);
        } else {
          setHitIdx(nextHit);
        }
      }
    }
    drawCanvas();
  };

  return (
    <div
      className="col"
      style={{
        gap: 8,
        alignItems: 'center',
        inlineSize: '100%',
        transform: shake ? 'translateX(4px)' : undefined,
        transition: 'transform 0.08s ease',
      }}
    >
      <div className="row-between" style={{ inlineSize: '100%' }}>
        <span className="pill" style={{ background: ratio >= 0.5 ? '#7F1D1D' : '#3B0764', borderColor: ratio >= 0.5 ? '#FCA5A5' : '#C084FC', fontSize: '0.72rem' }}>
          🪄 {currentSpell.name} ({t(`Liv.${currentSpell.level}`, `Lv.${currentSpell.level}`)}){ptsMult > 1 ? ` ×${ptsMult}` : ''}
        </span>
        <span className="pill" style={{ background: '#0A1428', color: '#FDE047', fontWeight: 900, fontSize: '0.82rem' }}>
          {spellTimeLeft !== null ? `⏳${spellTimeLeft}s · ` : ''}{score} {t('pt', 'pts')}
        </span>
      </div>
      {ratio >= 0.5 && (
        <div className="pill center" style={{ inlineSize: '100%', justifyContent: 'center', background: '#581C87', borderColor: '#FDE047', fontSize: '0.68rem', fontWeight: 900 }}>
          {ratio >= 0.75
            ? t('⚡ DUEL FINALE: solo incantesimi Liv.3–4, 7s per sigillo (×2 pt)!', '⚡ FINAL DUEL: Lv.3–4 spells only, 7s limit (×2 pts)!')
            : t('🔥 METÀ GARA: sigilli avanzati, limite 10s & precisione alta (×1.5 pt)!', '🔥 PAST HALFWAY: advanced runes, 10s limit & tighter hitboxes (×1.5 pts)!')}
        </div>
      )}

      {/* Magical Christmas Hogwarts Castle Arena */}
      <div
        style={{
          position: 'relative',
          inlineSize: '100%',
          maxInlineSize: 360,
          borderRadius: 24,
          overflow: 'hidden',
          border: `3.5px solid ${currentSpell.color}`,
          background:
            'radial-gradient(circle at 50% 15%, rgba(253,224,71,0.18) 0%, rgba(30,27,75,0.92) 48%, rgba(7,12,28,0.98) 100%)',
          boxShadow: `0 0 24px ${currentSpell.color}55, 0 8px 0 #0A1428`,
        }}
      >
        {/* Ambient Hogwarts candles & snow */}
        <div aria-hidden="true" style={{ position: 'absolute', inset: '8px 14px auto', display: 'flex', justifyContent: 'space-between', opacity: 0.72, fontSize: '0.9rem', pointerEvents: 'none' }}>
          <span>🕯️❄️</span>
          <span>🏰🎄</span>
          <span>❄️🕯️</span>
        </div>

        <canvas
          ref={canvasRef}
          width={320}
          height={290}
          onPointerDown={(e) => {
            if (!isParticipant || paused) return;
            tracingRef.current = true;
            trailRef.current = [];
            checkPoint(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!tracingRef.current) return;
            checkPoint(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            tracingRef.current = false;
            trailRef.current = [];
            drawCanvas();
          }}
          onPointerLeave={() => {
            tracingRef.current = false;
          }}
          style={{
            display: 'block',
            inlineSize: '100%',
            blockSize: 'auto',
            aspectRatio: '320 / 290',
            touchAction: 'none',
            cursor: isParticipant ? 'crosshair' : 'default',
          }}
        />

        {castBanner && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(10, 20, 40, 0.35)',
              pointerEvents: 'none',
            }}
          >
            <span
              className="pill"
              style={{
                background: '#0A1428',
                borderColor: '#FDE047',
                color: '#FDE047',
                fontSize: '1.05rem',
                fontWeight: 900,
                padding: '8px 16px',
              }}
            >
              {castBanner}
            </span>
          </div>
        )}
      </div>

      <div style={{ fontSize: '0.7rem', color: '#E2E8F0', textAlign: 'center' }}>
        {t(
          'Traccia con un dito i numeri 1 → 2 → 3… per scagliare l’incantesimo! Più scorre il tempo, più i sigilli crescono.',
          'Trace numbers 1 → 2 → 3… with your finger to cast the spell! Runes grow more complex over time.',
        )}
      </div>
    </div>
  );
}
