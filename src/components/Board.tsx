import { useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { computeBoardPositions, lanePathD, TOTAL_TILES, trackPoint } from '../lib/board';
import { portraitUrl, STAGES } from '../lib/constants';
import { sfx } from '../lib/sfx';
import type { Character, Player } from '../lib/types';

interface BoardProps {
  players: Player[];
  characters: Character[];
  completedRounds: number;
  myPlayerId?: string | null;
  boostPlayerId?: string | null;
  currentStage: number;
}

const LANE_COLORS = ['#E63946', '#C77DFF', '#3A56D4', '#00A896', '#0096C7', '#FB8500', '#2A9D8F'];

export function Board({
  players,
  characters,
  completedRounds,
  myPlayerId,
  boostPlayerId,
  currentStage,
}: BoardProps) {
  const positions = useMemo(
    () => computeBoardPositions(players, completedRounds),
    [players, completedRounds],
  );
  const prevPosRef = useRef<Record<string, number>>({});
  const pawnElsRef = useRef<Record<string, HTMLDivElement | null>>({});

  // Build static lane paths & stage segment markers once
  const lanePaths = useMemo(() => Array.from({ length: 7 }, (_, i) => lanePathD(i, 90)), []);
  const tileTicks = useMemo(() => {
    const out: Array<{ i: number; x1: number; y1: number; x2: number; y2: number; color: string; major: boolean }> = [];
    for (let i = 0; i < TOTAL_TILES; i++) {
      const inner = trackPoint(i, -0.5);
      const outer = trackPoint(i, 6.5);
      const stageIdx = Math.floor(i / 10);
      out.push({
        i,
        x1: inner.x,
        y1: inner.y,
        x2: outer.x,
        y2: outer.y,
        color: STAGES[stageIdx]?.color ?? '#fff',
        major: i % 10 === 0,
      });
    }
    return out;
  }, []);

  const cornerHubs = useMemo(
    () =>
      STAGES.map((st, idx) => {
        const pt = trackPoint(idx * 10, 7.15);
        return { ...st, x: pt.x, y: pt.y };
      }),
    [],
  );

  // Animate pawn hops with elastic squash & stretch whenever tile position changes
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const sorted = [...players].sort((a, b) => {
      const ca = characters.find((c) => c.id === a.character_id)?.sort_order ?? 99;
      const cb = characters.find((c) => c.id === b.character_id)?.sort_order ?? 99;
      return ca - cb;
    });

    const timelines: gsap.core.Timeline[] = [];
    sorted.forEach((p, laneIdx) => {
      const el = pawnElsRef.current[p.id];
      if (!el) return;
      const targetTile = positions[p.id] ?? 0;
      const prevTile = prevPosRef.current[p.id];
      const pt = trackPoint(targetTile, laneIdx);
      const xPct = (pt.x / 380) * 100;
      const yPct = (pt.y / 560) * 100;

      if (prevTile === undefined || prevTile === targetTile || reduce) {
        gsap.set(el, { left: `${xPct}%`, top: `${yPct}%`, scaleX: 1, scaleY: 1, yPercent: -55 });
      } else {
        const diff = targetTile - prevTile;
        const steps = Math.min(8, Math.abs(diff));
        const tl = gsap.timeline();
        timelines.push(tl);
        for (let s = 1; s <= steps; s++) {
          const tile = Math.round(prevTile + (diff * s) / steps);
          const spt = trackPoint(tile, laneIdx);
          tl.to(el, {
            scaleX: 1.24,
            scaleY: 0.78,
            duration: 0.06,
            ease: 'power1.in',
          }).to(el, {
            left: `${(spt.x / 380) * 100}%`,
            top: `${(spt.y / 560) * 100}%`,
            yPercent: -82,
            scaleX: 0.84,
            scaleY: 1.22,
            duration: 0.14,
            ease: 'power2.out',
            onStart: () => {
              if (s === 1) sfx.hop();
            },
          }).to(el, {
            yPercent: -55,
            scaleX: 1.15,
            scaleY: 0.88,
            duration: 0.08,
            ease: 'bounce.out',
          });
        }
        tl.to(el, { scaleX: 1, scaleY: 1, duration: 0.12 });
      }
      prevPosRef.current[p.id] = targetTile;
    });
    return () => {
      timelines.forEach((tl) => tl.kill());
    };
  }, [players, characters, positions]);

  const sortedPlayers = useMemo(
    () =>
      [...players].sort((a, b) => {
        const ca = characters.find((c) => c.id === a.character_id)?.sort_order ?? 99;
        const cb = characters.find((c) => c.id === b.character_id)?.sort_order ?? 99;
        return ca - cb;
      }),
    [players, characters],
  );

  const stageMeta = STAGES[Math.max(0, Math.min(5, currentStage - 1))];

  return (
    <div className="board-wrap" aria-label="Tabellone pista natalizia a 7 corsie">
      <div className="row-between" style={{ paddingInline: 6, paddingBottom: 4 }}>
        <span className="pill" style={{ background: stageMeta.color, fontSize: '0.72rem' }}>
          {stageMeta.emoji} {stageMeta.name}
        </span>
        <span className="pill" style={{ fontSize: '0.72rem', color: '#FFE98A' }}>
          {completedRounds}/26 manche
        </span>
      </div>

      <div className="board-svg-stage" style={{ aspectRatio: '380 / 560' }}>
        <svg viewBox="0 0 380 560" style={{ inlineSize: '100%', blockSize: '100%' }} aria-hidden="true">
          <defs>
            <radialGradient id="cb-field-grad" cx="50%" cy="48%" r="55%">
              <stop offset="0%" stopColor="#267346" />
              <stop offset="70%" stopColor="#14452b" />
              <stop offset="100%" stopColor="#0a2818" />
            </radialGradient>
            <filter id="cb-track-shadow">
              <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#040a18" floodOpacity="0.65" />
            </filter>
          </defs>

          {/* Outer snow ring */}
          <path d={lanePathD(6.6, 96)} fill="none" stroke="#e9f5ff" strokeWidth="14" opacity="0.22" />

          {/* Track base */}
          <path d={lanePathD(3, 96)} fill="none" stroke="#6c1c28" strokeWidth="96" filter="url(#cb-track-shadow)" />
          <path d={lanePathD(3, 96)} fill="none" stroke="#0a1428" strokeWidth="102" opacity="0.45" />
          <path d={lanePathD(3, 96)} fill="none" stroke="#8f2433" strokeWidth="90" />

          {/* Inner snowy field */}
          <ellipse cx="190" cy="280" rx="80" ry="158" fill="url(#cb-field-grad)" stroke="#f8fbff" strokeWidth="3.5" opacity="0.95" />

          {/* 7 Individual Athletics Lanes */}
          {lanePaths.map((d, i) => (
            <path
              key={i}
              d={d}
              fill="none"
              stroke={LANE_COLORS[i]}
              strokeWidth="9.8"
              opacity="0.72"
            />
          ))}
          {lanePaths.map((d, i) => (
            <path
              key={`line-${i}`}
              d={d}
              fill="none"
              stroke="rgba(255,255,255,0.42)"
              strokeWidth="1"
              strokeDasharray="6 6"
            />
          ))}

          {/* Monopoly-style tile ticks across track */}
          {tileTicks.map((t) => (
            <line
              key={t.i}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={t.major ? '#FFE98A' : 'rgba(255,255,255,0.38)'}
              strokeWidth={t.major ? 4 : 1.1}
            />
          ))}

          {/* Center crest */}
          <circle cx="190" cy="280" r="46" fill="#0b1d3a" stroke="#F4C430" strokeWidth="4" />
          <text x="190" y="271" textAnchor="middle" fontSize="26">🎄</text>
          <text
            x="190"
            y="293"
            textAnchor="middle"
            fontFamily="Lilita One, sans-serif"
            fontSize="11.5"
            fill="#FFE98A"
            stroke="#0A1428"
            strokeWidth="2.5"
            paintOrder="stroke fill"
          >
            CHRISTMAS
          </text>
          <text
            x="190"
            y="306"
            textAnchor="middle"
            fontFamily="Lilita One, sans-serif"
            fontSize="12"
            fill="#FFFFFF"
            stroke="#0A1428"
            strokeWidth="2.5"
            paintOrder="stroke fill"
          >
            BATTLE
          </text>

          {/* Monopoly stage corner medallions */}
          {cornerHubs.map((hub) => (
            <g key={hub.stage} transform={`translate(${hub.x}, ${hub.y})`}>
              <circle
                r={hub.stage === currentStage ? 15 : 12}
                fill={hub.color}
                stroke={hub.stage === currentStage ? '#FFE98A' : '#0A1428'}
                strokeWidth={hub.stage === currentStage ? 3 : 2.5}
              />
              <text textAnchor="middle" dominantBaseline="central" fontSize={hub.stage === currentStage ? 14 : 11}>
                {hub.emoji}
              </text>
            </g>
          ))}
        </svg>

        {/* Funko Pop Vinyl Pawn Markers overlaid in percentage coordinates */}
        {sortedPlayers.map((p, laneIdx) => {
          const ch = characters.find((c) => c.id === p.character_id);
          const isMe = p.id === myPlayerId;
          const isBoost = p.id === boostPlayerId;
          return (
            <div
              key={p.id}
              ref={(el) => {
                pawnElsRef.current[p.id] = el;
              }}
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                inlineSize: isMe ? 36 : 28,
                blockSize: isMe ? 36 : 28,
                marginLeft: isMe ? -18 : -14,
                zIndex: isMe ? 20 : 10 + laneIdx,
                pointerEvents: 'none',
                transformOrigin: 'center bottom',
              }}
              title={`${ch?.short_name ?? p.character_id}: ${p.premio} PREMIO`}
            >
              <div
                style={{
                  inlineSize: '100%',
                  blockSize: '100%',
                  borderRadius: '50%',
                  border: `3px solid ${isMe ? '#FFE98A' : isBoost ? '#FFB300' : '#0A1428'}`,
                  background: `radial-gradient(circle at 30% 25%, #fff, ${ch?.color ?? '#D62839'})`,
                  boxShadow: isMe
                    ? '0 0 12px #FFE98A, 0 4px 0 #0A1428'
                    : '0 3px 0 #0A1428',
                  overflow: 'clip',
                }}
              >
                <img
                  src={portraitUrl(p.character_id)}
                  alt={ch?.short_name ?? p.character_id}
                  style={{ inlineSize: '100%', blockSize: '100%', objectFit: 'cover' }}
                />
              </div>
              <span
                style={{
                  position: 'absolute',
                  bottom: -8,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  fontSize: '0.62rem',
                  fontWeight: 800,
                  background: '#0A1428',
                  color: isMe ? '#FFE98A' : '#fff',
                  padding: '0 4px',
                  borderRadius: 6,
                  border: '1.5px solid rgba(255,255,255,0.45)',
                  whiteSpace: 'nowrap',
                }}
              >
                {p.premio}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
