import { useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { computeBoardPositions, lanePathD, TOTAL_ROUNDS, TOTAL_TILES, trackPoint } from '../lib/board';
import { portraitUrl, STAGES } from '../lib/constants';
import { locStage, useLang } from '../lib/i18n';
import { sfx } from '../lib/sfx';
import type { Character, Player } from '../lib/types';

interface BoardProps {
  players: Player[];
  characters: Character[];
  completedRounds: number;
  totalRounds?: number;
  myPlayerId?: string | null;
  boostPlayerId?: string | null;
  currentStage: number;
  pulseMeKey?: number;
  onClose?: () => void;
}

const LANE_COLORS = ['#FF4D5A', '#D08CFF', '#4E73FF', '#00C4A7', '#00B4F0', '#FFA01C', '#34D399'];

export function MiniTrack({
  players,
  characters,
  completedRounds,
  totalRounds = TOTAL_ROUNDS,
  myPlayerId,
  onOpenBoard,
}: {
  players: Player[];
  characters: Character[];
  completedRounds: number;
  totalRounds?: number;
  myPlayerId?: string | null;
  onOpenBoard: () => void;
}) {
  const { t } = useLang();
  const positions = useMemo(
    () => computeBoardPositions(players, completedRounds, totalRounds),
    [players, completedRounds, totalRounds],
  );
  return (
    <button
      type="button"
      className="mini-track"
      onClick={onOpenBoard}
      style={{ inlineSize: '100%', textAlign: 'left' }}
      aria-label={t('Apri pista completa', 'Open full track')}
    >
      <div className="row-between" style={{ inlineSize: '100%' }}>
        <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#FFE98A' }}>
          {t(`🏁 LA PISTA · ${completedRounds}/${totalRounds} manche`, `🏁 THE TRACK · ${completedRounds}/${totalRounds} rounds`)}
        </span>
        <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#7BDFF2' }}>
          {t('Tocca per espandere ↗', 'Tap to expand ↗')}
        </span>
      </div>
      <div className="mini-track-rail">
        <span
          aria-hidden="true"
          style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)', fontSize: '0.85rem' }}
        >
          🏁
        </span>
        {players.map((p) => {
          const ch = characters.find((c) => c.id === p.character_id);
          const pct = Math.min(94, Math.max(5, ((positions[p.id] ?? 0) / (TOTAL_TILES - 1)) * 90 + 5));
          const isMe = p.id === myPlayerId;
          return (
            <div
              key={p.id}
              className={`mini-track-pawn ${isMe ? 'me' : ''}`}
              style={{
                left: `${pct}%`,
                background: ch?.color ?? '#D62839',
              }}
              title={ch?.short_name}
            >
              <img
                src={portraitUrl(p.character_id)}
                alt=""
                style={{ inlineSize: '100%', blockSize: '100%', objectFit: 'cover' }}
              />
            </div>
          );
        })}
      </div>
    </button>
  );
}

export function Board({
  players,
  characters,
  completedRounds,
  totalRounds = TOTAL_ROUNDS,
  myPlayerId,
  boostPlayerId,
  currentStage,
  pulseMeKey = 0,
  onClose,
}: BoardProps) {
  const positions = useMemo(
    () => computeBoardPositions(players, completedRounds, totalRounds),
    [players, completedRounds, totalRounds],
  );
  const { lang, t } = useLang();
  const prevPosRef = useRef<Record<string, number>>({});
  const pawnElsRef = useRef<Record<string, HTMLDivElement | null>>({});

  const lanePaths = useMemo(() => Array.from({ length: 7 }, (_, i) => lanePathD(i, 96)), []);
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

  const startPt = useMemo(() => trackPoint(0, 3), []);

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
      const yPct = (pt.y / 540) * 100;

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
            scaleX: 1.28,
            scaleY: 0.75,
            duration: 0.06,
            ease: 'power1.in',
          }).to(el, {
            left: `${(spt.x / 380) * 100}%`,
            top: `${(spt.y / 540) * 100}%`,
            yPercent: -90,
            scaleX: 0.82,
            scaleY: 1.26,
            duration: 0.14,
            ease: 'power2.out',
            onStart: () => {
              if (s === 1) sfx.hop();
            },
          }).to(el, {
            yPercent: -55,
            scaleX: 1.16,
            scaleY: 0.86,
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

  // Pulse my pawn when user taps "Pista" while already on the board
  useEffect(() => {
    if (!pulseMeKey || !myPlayerId) return;
    const el = pawnElsRef.current[myPlayerId];
    if (!el) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const tl = gsap.timeline();
    tl.to(el, { scale: 1.48, yPercent: -95, duration: 0.2, ease: 'back.out(2)' })
      .to(el, { scale: 1, yPercent: -55, duration: 0.3, ease: 'bounce.out' });
    return () => {
      tl.kill();
    };
  }, [pulseMeKey, myPlayerId]);

  const sortedPlayers = useMemo(
    () =>
      [...players].sort((a, b) => {
        const ca = characters.find((c) => c.id === a.character_id)?.sort_order ?? 99;
        const cb = characters.find((c) => c.id === b.character_id)?.sort_order ?? 99;
        return ca - cb;
      }),
    [players, characters],
  );

  const stageMeta = locStage(currentStage, lang);

  return (
    <div className="board-wrap" aria-label={t('Tabellone pista natalizia a 7 corsie', '7-lane holiday game track')}>
      <div className="row-between" style={{ paddingInline: 4, paddingBottom: 6 }}>
        <span className="pill" style={{ background: stageMeta.color, fontSize: '0.72rem' }}>
          {stageMeta.emoji} {stageMeta.name}
        </span>
        <div className="row" style={{ gap: 6 }}>
          <span className="pill" style={{ fontSize: '0.72rem', color: '#FFE98A' }}>
            {completedRounds}/{totalRounds} {t('manche', 'rounds')}
          </span>
          {onClose && (
            <button
              type="button"
              className="pill"
              style={{ background: '#D62839', color: '#fff', minBlockSize: 36, paddingInline: 10, fontSize: '0.72rem' }}
              onClick={onClose}
            >
              {t('✕ Chiudi', '✕ Close')}
            </button>
          )}
        </div>
      </div>

      <div className="board-svg-stage" style={{ aspectRatio: '380 / 540' }}>
        <svg viewBox="0 0 380 540" style={{ inlineSize: '100%', blockSize: '100%' }} aria-hidden="true">
          <defs>
            <radialGradient id="cb-field-grad" cx="50%" cy="48%" r="55%">
              <stop offset="0%" stopColor="#2f9e5d" />
              <stop offset="68%" stopColor="#165734" />
              <stop offset="100%" stopColor="#0b2e1d" />
            </radialGradient>
            <filter id="cb-track-shadow">
              <feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#040a18" floodOpacity="0.72" />
            </filter>
          </defs>

          {/* Brighter outer snowy glow ring */}
          <path d={lanePathD(6.65, 96)} fill="none" stroke="#e9f7ff" strokeWidth="18" opacity="0.34" />

          {/* Bold vivid track base */}
          <path d={lanePathD(3, 96)} fill="none" stroke="#081224" strokeWidth="108" filter="url(#cb-track-shadow)" />
          <path d={lanePathD(3, 96)} fill="none" stroke="#b02236" strokeWidth="96" />

          {/* Inner snowy field */}
          <ellipse cx="190" cy="272" rx="79" ry="152" fill="url(#cb-field-grad)" stroke="#ffffff" strokeWidth="4.5" />

          {/* 7 High-visibility Athletics Lanes */}
          {lanePaths.map((d, i) => (
            <path
              key={i}
              d={d}
              fill="none"
              stroke={LANE_COLORS[i]}
              strokeWidth="10.6"
              opacity="0.88"
            />
          ))}
          {lanePaths.map((d, i) => (
            <path
              key={`line-${i}`}
              d={d}
              fill="none"
              stroke="rgba(255,255,255,0.62)"
              strokeWidth="1.2"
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
              stroke={t.major ? '#FFE98A' : 'rgba(255,255,255,0.48)'}
              strokeWidth={t.major ? 4.5 : 1.2}
            />
          ))}

          {/* Glowing start / finish gate marker */}
          <g transform={`translate(${startPt.x}, ${startPt.y})`}>
            <circle r="13" fill="#0A1428" stroke="#FFE98A" strokeWidth="2.5" />
            <text textAnchor="middle" dominantBaseline="central" fontSize="13">🏁</text>
          </g>

          {/* Center crest */}
          <circle cx="190" cy="272" r="49" fill="#0b1d3a" stroke="#FFE98A" strokeWidth="4.5" />
          <text x="190" y="263" textAnchor="middle" fontSize="28">🎄</text>
          <text
            x="190"
            y="286"
            textAnchor="middle"
            fontFamily="Lilita One, sans-serif"
            fontSize="12"
            fill="#FFE98A"
            stroke="#0A1428"
            strokeWidth="2.5"
            paintOrder="stroke fill"
          >
            CHRISTMAS
          </text>
          <text
            x="190"
            y="300"
            textAnchor="middle"
            fontFamily="Lilita One, sans-serif"
            fontSize="13"
            fill="#FFFFFF"
            stroke="#0A1428"
            strokeWidth="2.5"
            paintOrder="stroke fill"
          >
            BATTLE
          </text>

          {/* Monopoly stage corner medallions */}
          {cornerHubs.map((hub) => (
            <g key={hub.stage} transform={`translate(${hub.x}, ${hub.y - 4})`}>
              <circle
                r={hub.stage === currentStage ? 16 : 12.5}
                fill={hub.color}
                stroke={hub.stage === currentStage ? '#FFE98A' : '#0A1428'}
                strokeWidth={hub.stage === currentStage ? 3.5 : 2.5}
              />
              <text textAnchor="middle" dominantBaseline="central" fontSize={hub.stage === currentStage ? 15 : 11.5}>
                {hub.emoji}
              </text>
            </g>
          ))}
        </svg>

        {/* Larger, animated Funko Pop Vinyl Pawn Markers */}
        {sortedPlayers.map((p, laneIdx) => {
          const ch = characters.find((c) => c.id === p.character_id);
          const isMe = p.id === myPlayerId;
          const isBoost = p.id === boostPlayerId;
          const sz = isMe ? 44 : 34;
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
                inlineSize: sz,
                blockSize: sz,
                marginLeft: -sz / 2,
                zIndex: isMe ? 25 : 10 + laneIdx,
                pointerEvents: 'none',
                transformOrigin: 'center bottom',
              }}
              title={`${ch?.short_name ?? p.character_id}: ${p.premio} ${t('PREMIO', 'PRIZE')}`}
            >
              <div
                className={`hop-idle ${isMe ? 'pawn-me-ring' : ''}`}
                style={{
                  inlineSize: '100%',
                  blockSize: '100%',
                  borderRadius: '50%',
                  border: `${isMe ? 3.5 : 3}px solid ${isMe ? '#FFE98A' : isBoost ? '#FFB300' : '#0A1428'}`,
                  background: `radial-gradient(circle at 30% 25%, #fff, ${ch?.color ?? '#D62839'})`,
                  boxShadow: isMe
                    ? '0 0 14px #FFE98A, 0 4px 0 #0A1428'
                    : '0 3px 0 #0A1428',
                  overflow: 'clip',
                  animationDelay: `${laneIdx * 0.18}s`,
                }}
              >
                <img
                  src={portraitUrl(p.character_id)}
                  alt={ch?.short_name ?? p.character_id}
                  style={{ inlineSize: '100%', blockSize: '100%', objectFit: 'cover' }}
                />
              </div>
              {isMe && (
                <span
                  style={{
                    position: 'absolute',
                    top: -11,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    fontSize: '0.58rem',
                    fontWeight: 900,
                    background: '#FFE98A',
                    color: '#0A1428',
                    padding: '0 5px',
                    borderRadius: 6,
                    border: '1.5px solid #0A1428',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {t('TU', 'YOU')}
                </span>
              )}
              <span
                style={{
                  position: 'absolute',
                  bottom: -9,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  fontSize: '0.62rem',
                  fontWeight: 800,
                  background: '#0A1428',
                  color: isMe ? '#FFE98A' : '#fff',
                  padding: '0 4px',
                  borderRadius: 6,
                  border: '1.5px solid rgba(255,255,255,0.55)',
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
