import { useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api';
import { haptics } from '../../lib/haptics';
import { useLang } from '../../lib/i18n';
import { sfx } from '../../lib/sfx';

type HoleEntity = 'empty' | 'mouse' | 'gold' | 'trap' | 'hit';

interface CatchMouseGameProps {
  token: string | null;
  isParticipant: boolean;
  elapsedSec: number;
  paused?: boolean;
  initialScore?: number;
}

const HOLES = 12;

export function CatchMouseGame({
  token,
  isParticipant,
  elapsedSec,
  paused = false,
  initialScore = 0,
}: CatchMouseGameProps) {
  const { t } = useLang();
  const [holes, setHoles] = useState<HoleEntity[]>(() => Array(HOLES).fill('empty'));
  const [score, setScore] = useState(initialScore);
  const [combo, setCombo] = useState(0);
  const [popText, setPopText] = useState<{ idx: number; label: string; color: string } | null>(null);
  const scoreRef = useRef(initialScore);
  const lastSyncRef = useRef(0);

  // Wave progression over 120 seconds!
  const wave = elapsedSec < 30 ? 1 : elapsedSec < 60 ? 2 : elapsedSec < 90 ? 3 : 4;
  const maxActive = wave === 1 ? 2 : wave === 2 ? 3 : wave === 3 ? 4 : 5;
  const spawnIntervalMs = wave === 1 ? 1050 : wave === 2 ? 820 : wave === 3 ? 640 : 490;
  const stayMs = wave === 1 ? 1500 : wave === 2 ? 1200 : wave === 3 ? 980 : 800;

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  // Throttled score sync to Convex (every 1.3s — zero OCC contention!)
  useEffect(() => {
    if (!token || !isParticipant || paused) return;
    const id = window.setInterval(() => {
      if (scoreRef.current !== lastSyncRef.current) {
        lastSyncRef.current = scoreRef.current;
        void api.gauntletSyncScore(token, scoreRef.current).catch(() => undefined);
      }
    }, 1300);
    return () => window.clearInterval(id);
  }, [token, isParticipant, paused]);

  // Spawn mice on incremental rhythm
  useEffect(() => {
    if (paused || !isParticipant) return;
    const timers: number[] = [];
    const loop = window.setInterval(() => {
      setHoles((prev) => {
        const activeCount = prev.filter((x) => x === 'mouse' || x === 'gold' || x === 'trap').length;
        if (activeCount >= maxActive) return prev;
        const emptyIndices = prev
          .map((v, i) => (v === 'empty' ? i : -1))
          .filter((i) => i >= 0);
        if (emptyIndices.length === 0) return prev;
        const pick = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
        const r = Math.random();
        const kind: HoleEntity =
          wave >= 2 && r < 0.16 ? 'trap' : r > 0.78 ? 'gold' : 'mouse';
        const next = [...prev];
        next[pick] = kind;
        const hideTimer = window.setTimeout(() => {
          setHoles((cur) => {
            if (cur[pick] === kind) {
              const copy = [...cur];
              copy[pick] = 'empty';
              return copy;
            }
            return cur;
          });
        }, stayMs);
        timers.push(hideTimer);
        return next;
      });
    }, spawnIntervalMs);

    return () => {
      window.clearInterval(loop);
      timers.forEach((tm) => window.clearTimeout(tm));
    };
  }, [paused, isParticipant, maxActive, spawnIntervalMs, stayMs, wave]);

  const whack = (idx: number) => {
    if (!isParticipant || paused) return;
    const cur = holes[idx];
    if (cur === 'empty' || cur === 'hit') return;

    const next = [...holes];
    next[idx] = 'hit';
    setHoles(next);
    window.setTimeout(() => {
      setHoles((h) => {
        const copy = [...h];
        if (copy[idx] === 'hit') copy[idx] = 'empty';
        return copy;
      });
    }, 180);

    if (cur === 'trap') {
      haptics.medium();
      sfx.wrong();
      setCombo(0);
      setScore((s) => Math.max(0, s - 2));
      setPopText({ idx, label: '−2 🪤', color: '#FF6B6B' });
    } else if (cur === 'gold') {
      haptics.success();
      sfx.correct();
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      const pts = 3 + (nextCombo >= 5 ? 2 : nextCombo >= 3 ? 1 : 0);
      setScore((s) => s + pts);
      setPopText({ idx, label: `+${pts} ✨`, color: '#FDE047' });
    } else {
      haptics.light();
      sfx.tap();
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      const pts = 1 + (nextCombo >= 6 ? 1 : 0);
      setScore((s) => s + pts);
      setPopText({ idx, label: `+${pts}`, color: '#6EE7B7' });
    }
    window.setTimeout(() => setPopText((p) => (p?.idx === idx ? null : p)), 480);
  };

  return (
    <div className="col" style={{ gap: 8, alignItems: 'center', inlineSize: '100%' }}>
      <div className="row-between" style={{ inlineSize: '100%', paddingInline: 4 }}>
        <span className="pill" style={{ background: '#78350F', borderColor: '#FDE047', fontSize: '0.72rem' }}>
          🧀 {t(`Ondata ${wave}/4`, `Wave ${wave}/4`)} · {wave >= 3 ? '🔥' : '⚡'}
        </span>
        <span className="pill" style={{ background: '#0A1428', color: '#FFE98A', fontSize: '0.82rem', fontWeight: 900 }}>
          {score} {t('pt', 'pts')} {combo >= 3 ? `· ${combo}×` : ''}
        </span>
      </div>

      {/* Golden Gruyère Cheese Wheel Board */}
      <div
        style={{
          inlineSize: '100%',
          maxInlineSize: 360,
          background: 'radial-gradient(circle at 32% 24%, #FDE68A 0%, #F59E0B 62%, #B45309 100%)',
          border: '4px solid #78350F',
          borderRadius: 28,
          padding: 12,
          boxShadow: 'inset 0 6px 14px rgba(255,255,255,0.45), 0 8px 0 #451A03',
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 10,
          touchAction: 'manipulation',
        }}
      >
        {holes.map((entity, idx) => (
          <button
            key={idx}
            type="button"
            onPointerDown={() => whack(idx)}
            disabled={!isParticipant || paused}
            style={{
              position: 'relative',
              aspectRatio: '1 / 0.86',
              borderRadius: '50%',
              border: '3px solid #92400E',
              background:
                entity === 'hit'
                  ? 'radial-gradient(circle, #FEF08A, #F59E0B)'
                  : 'radial-gradient(circle at 50% 35%, #451A03 0%, #1C0A02 78%)',
              boxShadow: 'inset 0 6px 10px rgba(0,0,0,0.75)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: entity === 'gold' ? '2.1rem' : '1.95rem',
              cursor: isParticipant ? 'pointer' : 'default',
              transform: entity === 'empty' ? 'scale(1)' : entity === 'hit' ? 'scale(0.92)' : 'scale(1.03)',
              transition: 'transform 0.08s ease',
              userSelect: 'none',
              padding: 0,
              overflow: 'visible',
            }}
            aria-label={entity}
          >
            {entity === 'mouse' && <span>🐭</span>}
            {entity === 'gold' && (
              <span style={{ filter: 'drop-shadow(0 0 8px #FDE047)' }}>🐹</span>
            )}
            {entity === 'trap' && (
              <span style={{ filter: 'drop-shadow(0 0 6px #EF4444)' }}>🪤</span>
            )}
            {entity === 'hit' && <span>💥</span>}
            {popText?.idx === idx && (
              <span
                style={{
                  position: 'absolute',
                  top: -10,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  fontSize: '0.78rem',
                  fontWeight: 900,
                  color: popText.color,
                  textShadow: '0 2px 4px #000',
                  pointerEvents: 'none',
                  whiteSpace: 'nowrap',
                }}
              >
                {popText.label}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="row" style={{ gap: 8, fontSize: '0.68rem', color: '#E2E8F0', justifyContent: 'center', flexWrap: 'wrap' }}>
        <span>🐭 +1</span>
        <span>🐹 {t('Topo d’oro +3', 'Gold +3')}</span>
        <span>🪤 {t('Trappola −2', 'Trap −2')}</span>
      </div>
    </div>
  );
}
