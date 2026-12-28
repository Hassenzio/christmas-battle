import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { computeBoardPositions, lanePathD, TOTAL_ROUNDS, TOTAL_TILES, trackPoint } from '../lib/board';
import { remainingMs } from '../lib/clock';
import { assetUrl, MILESTONE_KIND_META, portraitUrl, STAGES, THEME_META } from '../lib/constants';
import { haptics } from '../lib/haptics';
import { locStage, locTheme, useLang } from '../lib/i18n';
import { sfx } from '../lib/sfx';
import type { Character, MilestoneDef, Player } from '../lib/types';

export interface TopicPickConfig {
  kind: 'normal' | 'minigame';
  pickerPlayerId: string | null;
  deadline: string | null;
  isMePicker: boolean;
  availableTopics?: string[];
  paused?: boolean;
  onPick?: (key: string) => void;
  busy?: boolean;
}

export interface GiftReversePickConfig {
  casterId: string | null;
  tier: number;
  requiredCount: number;
  isMeCaster: boolean;
  onConfirm?: (targets: string[], resource: 'premio' | 'mana') => void;
  busy?: boolean;
}

const MINIGAME_PICK_ITEMS: Array<{ key: string; emoji: string; it: string; en: string }> = [
  { key: 'trova_differenza', emoji: '🔎', it: 'Differenze', en: 'Differences' },
  { key: 'sudoku', emoji: '🔢', it: 'Sudoku', en: 'Sudoku' },
  { key: 'sequenza', emoji: '🧩', it: 'Sequenza', en: 'Sequence' },
  { key: 'indovina_chi', emoji: '🕵️', it: 'Indovina Chi', en: 'Guess Who' },
  { key: 'uno', emoji: '🃏', it: 'UNO', en: 'UNO' },
  { key: 'puzzle', emoji: '🖼️', it: 'Puzzle', en: 'Puzzle' },
  { key: 'impiccato', emoji: '🪢', it: 'Impiccato', en: 'Hangman' },
  { key: 'crucipuzzle', emoji: '🔤', it: 'Crucipuzzle', en: 'Word Search' },
];

const TOPIC_KEYS = Object.keys(THEME_META);

function shortTopicLabel(label: string): string {
  const clean = label
    .replace('Cuccarini · Parisi · Carrà', 'Cuccarini+')
    .replace('The Big Bang Theory', 'Big Bang');
  return clean.length > 13 ? `${clean.slice(0, 12)}…` : clean;
}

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
  topicPick?: TopicPickConfig | null;
  giftReversePick?: GiftReversePickConfig | null;
  milestones?: MilestoneDef[];
  laneCount?: number;
}

const LANE_COLORS = [
  '#FF4D5A', '#D08CFF', '#4E73FF', '#00C4A7', '#00B4F0', '#FFA01C', '#34D399',
  '#10B981', '#DC2626', '#EC4899', '#FACC15', '#818CF8',
];

export function MiniTrack({
  players,
  characters,
  completedRounds,
  totalRounds = TOTAL_ROUNDS,
  myPlayerId,
  milestones = [],
  onOpenBoard,
}: {
  players: Player[];
  characters: Character[];
  completedRounds: number;
  totalRounds?: number;
  myPlayerId?: string | null;
  milestones?: MilestoneDef[];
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
        {milestones.map((m) => {
          const pct = Math.min(92, Math.max(7, (m.tile / (TOTAL_TILES - 1)) * 88 + 5));
          const meta = MILESTONE_KIND_META[m.kind];
          return (
            <span
              key={m.id}
              title={`#${m.tile} ${meta.labelIt}`}
              style={{
                position: 'absolute',
                left: `${pct}%`,
                top: '50%',
                transform: 'translate(-50%, -50%)',
                fontSize: '0.62rem',
                opacity: m.triggered ? 0.35 : 0.92,
                filter: m.triggered ? 'grayscale(1)' : 'drop-shadow(0 1px 2px #000)',
              }}
            >
              {m.triggered ? '✓' : meta.emoji}
            </span>
          );
        })}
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
                src={portraitUrl(p.character_id, ch)}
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
  topicPick = null,
  giftReversePick = null,
  milestones = [],
  laneCount: laneCountProp,
}: BoardProps) {
  const effectiveLaneCount = Math.max(2, Math.min(12, laneCountProp ?? Math.max(7, players.length)));
  const positions = useMemo(
    () => computeBoardPositions(players, completedRounds, totalRounds),
    [players, completedRounds, totalRounds],
  );
  const { lang, t } = useLang();
  const [pickRem, setPickRem] = useState(0);
  const [selectedGrTargets, setSelectedGrTargets] = useState<string[]>([]);
  const [selectedGrResource, setSelectedGrResource] = useState<'premio' | 'mana'>('premio');
  useEffect(() => {
    setSelectedGrTargets([]);
    setSelectedGrResource('premio');
  }, [giftReversePick?.casterId, giftReversePick?.tier]);

  const toggleGrTarget = (pid: string) => {
    if (!giftReversePick?.isMeCaster || giftReversePick.busy) return;
    haptics.light();
    sfx.tap();
    setSelectedGrTargets((prev) => (prev.includes(pid) ? [] : [pid]));
  };
  useEffect(() => {
    if (topicPick?.paused) return;
    if (!topicPick?.deadline) {
      setPickRem(0);
      return;
    }
    const tick = () => setPickRem(remainingMs(topicPick.deadline));
    tick();
    const id = window.setInterval(tick, 80);
    return () => window.clearInterval(id);
  }, [topicPick?.deadline, topicPick?.paused]);
  const prevPosRef = useRef<Record<string, number>>({});
  const pawnElsRef = useRef<Record<string, HTMLDivElement | null>>({});

  const lanePaths = useMemo(
    () => Array.from({ length: effectiveLaneCount }, (_, i) => lanePathD(i, 96, effectiveLaneCount)),
    [effectiveLaneCount],
  );
  const tileTicks = useMemo(() => {
    const out: Array<{
      i: number;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      lx: number;
      ly: number;
      color: string;
      major: boolean;
      fifth: boolean;
    }> = [];
    for (let i = 0; i < TOTAL_TILES; i++) {
      const inner = trackPoint(i, -0.5, effectiveLaneCount);
      const outer = trackPoint(i, effectiveLaneCount - 0.5, effectiveLaneCount);
      // Place crisp tile index numbers alternating slightly along outer/inner curb for zero overlap
      const labelPos = i % 2 === 0
        ? trackPoint(i, effectiveLaneCount + 0.9, effectiveLaneCount)
        : trackPoint(i, -1.75, effectiveLaneCount);
      const stageIdx = Math.floor(i / 10);
      out.push({
        i,
        x1: inner.x,
        y1: inner.y,
        x2: outer.x,
        y2: outer.y,
        lx: labelPos.x,
        ly: labelPos.y,
        color: STAGES[stageIdx]?.color ?? '#fff',
        major: i % 10 === 0,
        fifth: i % 5 === 0,
      });
    }
    return out;
  }, [effectiveLaneCount]);

  const milestoneMarkers = useMemo(() => {
    return milestones.map((m) => {
      const pt = trackPoint(m.tile, (effectiveLaneCount - 1) / 2, effectiveLaneCount);
      const meta = MILESTONE_KIND_META[m.kind];
      return { ...m, x: pt.x, y: pt.y, meta };
    });
  }, [milestones, effectiveLaneCount]);

  const cornerHubs = useMemo(
    () =>
      STAGES.map((st, idx) => {
        const pt = trackPoint(idx * 10, effectiveLaneCount + 1.5, effectiveLaneCount);
        return { ...st, x: pt.x, y: pt.y };
      }),
    [effectiveLaneCount],
  );

  const startPt = useMemo(() => trackPoint(0, (effectiveLaneCount - 1) / 2, effectiveLaneCount), [effectiveLaneCount]);

  // 24 twinkling Christmas fairy-light bulbs evenly distributed along the outer gold rail
  const fairyBulbs = useMemo(() => {
    const colors = ['#FFE98A', '#FF4D5A', '#42C97D', '#7BDFF2'];
    return Array.from({ length: 24 }, (_, idx) => {
      const tile = (idx / 24) * TOTAL_TILES;
      const pt = trackPoint(tile, effectiveLaneCount + 0.1, effectiveLaneCount);
      return { idx, x: pt.x, y: pt.y, color: colors[idx % colors.length] };
    });
  }, [effectiveLaneCount]);

  // 8 subtle drifting snowflakes inside the stadium diorama
  const boardFlakes = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) => ({
        i,
        left: `${(i * 13 + 7) % 94}%`,
        delay: `${(i * 0.7) % 4}s`,
        dur: `${5.5 + (i % 3) * 1.4}s`,
        size: i % 2 === 0 ? 11 : 8,
      })),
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
      const pt = trackPoint(targetTile, laneIdx % effectiveLaneCount, effectiveLaneCount);
      const xPct = (pt.x / 380) * 100;
      const yPct = (pt.y / 600) * 100;

      if (prevTile === undefined && completedRounds === 0 && targetTile > 0 && !reduce) {
        const startPt0 = trackPoint(0, laneIdx % effectiveLaneCount, effectiveLaneCount);
        gsap.set(el, {
          left: `${(startPt0.x / 380) * 100}%`,
          top: `${(startPt0.y / 600) * 100}%`,
          scaleX: 1,
          scaleY: 1,
          yPercent: -55,
        });
        const steps = Math.min(4, targetTile);
        const tl = gsap.timeline({ delay: 0.15 + laneIdx * 0.08 });
        timelines.push(tl);
        for (let s = 1; s <= steps; s++) {
          const tile = Math.round((targetTile * s) / steps);
          const spt = trackPoint(tile, laneIdx % effectiveLaneCount, effectiveLaneCount);
          tl.to(el, {
            scaleX: 1.28,
            scaleY: 0.75,
            duration: 0.06,
            ease: 'power1.in',
          }).to(el, {
            left: `${(spt.x / 380) * 100}%`,
            top: `${(spt.y / 600) * 100}%`,
            yPercent: -92,
            scaleX: 0.82,
            scaleY: 1.26,
            duration: 0.16,
            ease: 'power2.out',
            onStart: () => {
              if (s === 1) sfx.hop();
            },
          }).to(el, {
            yPercent: -55,
            scaleX: 1.14,
            scaleY: 0.88,
            duration: 0.09,
            ease: 'bounce.out',
          });
        }
        tl.to(el, { scaleX: 1, scaleY: 1, duration: 0.12 });
      } else if (prevTile === undefined || prevTile === targetTile || reduce) {
        gsap.set(el, { left: `${xPct}%`, top: `${yPct}%`, scaleX: 1, scaleY: 1, yPercent: -55 });
      } else {
        const diff = targetTile - prevTile;
        const steps = Math.min(8, Math.abs(diff));
        const tl = gsap.timeline();
        timelines.push(tl);
        for (let s = 1; s <= steps; s++) {
          const tile = Math.round(prevTile + (diff * s) / steps);
          const spt = trackPoint(tile, laneIdx % effectiveLaneCount, effectiveLaneCount);
          tl.to(el, {
            scaleX: 1.28,
            scaleY: 0.75,
            duration: 0.06,
            ease: 'power1.in',
          }).to(el, {
            left: `${(spt.x / 380) * 100}%`,
            top: `${(spt.y / 600) * 100}%`,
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
  }, [players, characters, positions, effectiveLaneCount]);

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
    <div
      className="board-wrap"
      aria-label={t(
        `Tabellone pista natalizia a ${effectiveLaneCount} corsie`,
        `${effectiveLaneCount}-lane holiday game track`,
      )}
    >
      <div className="board-svg-stage" style={{ aspectRatio: '380 / 600' }}>
        {/* Floating translucent glass header bar inside board to maximize vertical track height */}
        <div
          className="row-between"
          style={{
            position: 'absolute',
            top: 7,
            left: 7,
            right: 7,
            zIndex: 15,
            pointerEvents: 'none',
          }}
        >
          <span
            className="pill"
            style={{
              background: stageMeta.color,
              fontSize: '0.7rem',
              opacity: 0.94,
              backdropFilter: 'blur(4px)',
            }}
          >
            {stageMeta.emoji} {stageMeta.name}
          </span>
          <div className="row" style={{ gap: 5, pointerEvents: 'auto' }}>
            <span
              className="pill"
              style={{
                background: 'rgba(10, 20, 40, 0.84)',
                fontSize: '0.7rem',
                color: '#FFE98A',
                backdropFilter: 'blur(4px)',
              }}
            >
              {completedRounds}/{totalRounds} {t('manche', 'rounds')}
            </span>
            {onClose && (
              <button
                type="button"
                className="pill"
                style={{ background: '#D62839', color: '#fff', minBlockSize: 34, paddingInline: 9, fontSize: '0.7rem' }}
                onClick={onClose}
              >
                {t('✕ Chiudi', '✕ Close')}
              </button>
            )}
          </div>
        </div>

        {/* Rich 3D Miniature Christmas Stadium Diorama Backdrop */}
        <img
          src={assetUrl('board-3d-stadium.webp')}
          alt=""
          className="board-diorama-bg"
          aria-hidden="true"
        />
        <div className="board-diorama-vignette" aria-hidden="true" />

        <svg viewBox="0 0 380 600" style={{ position: 'relative', zIndex: 2, inlineSize: '100%', blockSize: '100%' }} aria-hidden="true">
          <defs>
            <radialGradient id="cb-field-grad" cx="50%" cy="46%" r="58%">
              <stop offset="0%" stopColor="rgba(47,158,93,0.42)" />
              <stop offset="65%" stopColor="rgba(16,66,40,0.68)" />
              <stop offset="100%" stopColor="rgba(6,24,18,0.88)" />
            </radialGradient>
            <linearGradient id="cb-rim-gold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFF4B8" />
              <stop offset="50%" stopColor="#F4C430" />
              <stop offset="100%" stopColor="#A66B00" />
            </linearGradient>
            <linearGradient id="cb-curb-snow" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="60%" stopColor="#DCEEFF" />
              <stop offset="100%" stopColor="#8DB3D9" />
            </linearGradient>
            <linearGradient id="cb-track-sheen" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
              <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.2" />
            </linearGradient>
            <radialGradient id="cb-dome-gloss" cx="32%" cy="24%" r="60%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>
            <filter id="cb-track-shadow">
              <feDropShadow dx="0" dy="9" stdDeviation="6" floodColor="#020812" floodOpacity="0.82" />
            </filter>
            <filter id="cb-medallion-shadow">
              <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#020812" floodOpacity="0.75" />
            </filter>
            <filter id="cb-bulb-glow">
              <feGaussianBlur stdDeviation="2.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Recessed translucent dark-ice track bed (lets 3D diorama shine through!) */}
          <path d={lanePathD((effectiveLaneCount - 1) / 2, 96, effectiveLaneCount)} fill="none" stroke="rgba(6, 18, 36, 0.44)" strokeWidth="46" filter="url(#cb-track-shadow)" />

          {/* Frosted-gold beveled outer & inner rails */}
          <path d={lanePathD(effectiveLaneCount - 0.35, 96, effectiveLaneCount)} fill="none" stroke="url(#cb-rim-gold)" strokeWidth="2.4" opacity="0.92" />
          <path d={lanePathD(-0.65, 96, effectiveLaneCount)} fill="none" stroke="url(#cb-rim-gold)" strokeWidth="2.4" opacity="0.92" />

          {/* Dynamic N Jewel-Toned Athletics Lanes (2..12 players!) */}
          {lanePaths.map((d, i) => (
            <path
              key={i}
              d={d}
              fill="none"
              stroke={LANE_COLORS[i % LANE_COLORS.length]}
              strokeWidth={effectiveLaneCount >= 9 ? '3.1' : effectiveLaneCount <= 4 ? '6.2' : '4.4'}
              opacity="0.76"
            />
          ))}
          {lanePaths.map((d, i) => (
            <path
              key={`line-${i}`}
              d={d}
              fill="none"
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="0.7"
              strokeDasharray="5 5"
            />
          ))}

          {/* Gold-beveled Monopoly tile dividers + numbered caselle (0..59) */}
          {tileTicks.map((t) => (
            <g key={t.i}>
              <line
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
                stroke={t.major ? 'url(#cb-rim-gold)' : 'rgba(255,255,255,0.48)'}
                strokeWidth={t.major ? 3.2 : 0.9}
                strokeLinecap="round"
              />
              {t.i > 0 && (
                <text
                  x={t.lx}
                  y={t.ly}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={t.fifth ? 6.8 : 5.1}
                  fontWeight={t.fifth ? 900 : 700}
                  fill={t.fifth ? '#FFE98A' : 'rgba(226,240,255,0.88)'}
                  stroke="#040B18"
                  strokeWidth={t.fifth ? 2.4 : 1.7}
                  paintOrder="stroke fill"
                >
                  {t.i}
                </text>
              )}
            </g>
          ))}

          {/* 6 Glowing GUANTO DI SFIDA Milestone Shields */}
          {milestoneMarkers.map((m) => (
            <g
              key={m.id}
              transform={`translate(${m.x}, ${m.y})`}
              filter="url(#cb-medallion-shadow)"
              opacity={m.triggered ? 0.52 : 1}
            >
              {!m.triggered && (
                <circle r="12.5" fill="none" stroke={m.meta.color} strokeWidth="1.8" className="cb-stage-halo" />
              )}
              <circle
                r="9.8"
                fill={m.triggered ? '#1E293B' : m.meta.bg}
                stroke={m.triggered ? '#64748B' : m.meta.color}
                strokeWidth="2.2"
              />
              <text textAnchor="middle" y="-0.6" dominantBaseline="central" fontSize="8.8">
                {m.triggered ? '✓' : m.meta.emoji}
              </text>
              <text
                textAnchor="middle"
                y="13.2"
                fontSize="5.4"
                fontWeight="900"
                fill={m.triggered ? '#94A3B8' : m.meta.color}
                stroke="#040B18"
                strokeWidth="2"
                paintOrder="stroke fill"
              >
                #{m.tile}
              </text>
            </g>
          ))}

          {/* 24 Warm Twinkling Christmas Fairy-Light Bulbs along outer gold rail */}
          <g filter="url(#cb-bulb-glow)">
            {fairyBulbs.map((b) => (
              <circle
                key={b.idx}
                cx={b.x}
                cy={b.y}
                r={2.4}
                fill={b.color}
                className="cb-bulb-twinkle"
                style={{ transformOrigin: `${b.x}px ${b.y}px`, animationDelay: `${(b.idx * 0.14) % 1.6}s` }}
              />
            ))}
          </g>

          {/* Candy-Cane Start/Finish Marker */}
          <g transform={`translate(${startPt.x}, ${startPt.y})`} filter="url(#cb-medallion-shadow)">
            <circle r="11.5" fill="#D62839" stroke="url(#cb-rim-gold)" strokeWidth="2.4" />
            <circle r="9" fill="#0A1428" />
            <text textAnchor="middle" dominantBaseline="central" fontSize="10.5">🏁</text>
          </g>

          {/* Frosted-Glass Center Crest (lets diorama's emerald velvet-snow infield breathe!) */}
          <g filter="url(#cb-medallion-shadow)">
            <circle cx="190" cy="302" r="36" fill="rgba(8, 22, 44, 0.72)" stroke="url(#cb-rim-gold)" strokeWidth="3" />
            <circle cx="190" cy="302" r="31.5" fill="none" stroke="rgba(255,233,138,0.35)" strokeWidth="1" strokeDasharray="3 3" />
            <ellipse cx="190" cy="288" rx="23" ry="12" fill="url(#cb-dome-gloss)" />
            <text x="190" y="294" textAnchor="middle" fontSize="20">🎄</text>
            <text
              x="190"
              y="312"
              textAnchor="middle"
              fontFamily="Lilita One, sans-serif"
              fontSize="8.8"
              fill="#FFE98A"
              stroke="#0A1428"
              strokeWidth="2.2"
              paintOrder="stroke fill"
            >
              CHRISTMAS
            </text>
            <text
              x="190"
              y="322.5"
              textAnchor="middle"
              fontFamily="Lilita One, sans-serif"
              fontSize="9.6"
              fill="#FFFFFF"
              stroke="#0A1428"
              strokeWidth="2.2"
              paintOrder="stroke fill"
            >
              BATTLE
            </text>
          </g>

          {/* Compact 3D Glossy Monopoly Stage Medallions */}
          {cornerHubs.map((hub) => {
            const active = hub.stage === currentStage;
            const r = active ? 13 : 10.5;
            return (
              <g key={hub.stage} transform={`translate(${hub.x}, ${hub.y - 3})`} filter="url(#cb-medallion-shadow)">
                {active && (
                  <circle r={r + 4} fill="none" stroke="#FFE98A" strokeWidth="2" className="cb-stage-halo" />
                )}
                <circle
                  r={r}
                  fill={hub.color}
                  stroke={active ? 'url(#cb-rim-gold)' : '#0A1428'}
                  strokeWidth={active ? 2.8 : 2}
                />
                <ellipse cx={0} cy={-r * 0.34} rx={r * 0.62} ry={r * 0.32} fill="url(#cb-dome-gloss)" />
                <text textAnchor="middle" dominantBaseline="central" fontSize={active ? 12.5 : 9.5}>
                  {hub.emoji}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Lightweight drifting snowflakes across diorama */}
        <div
          aria-hidden="true"
          style={{ position: 'absolute', inset: 0, zIndex: 5, pointerEvents: 'none', overflow: 'clip' }}
        >
          {boardFlakes.map((f) => (
            <span
              key={f.i}
              className="cb-board-flake"
              style={{
                position: 'absolute',
                top: '-6%',
                left: f.left,
                fontSize: f.size,
                opacity: 0.72,
                animationDuration: f.dur,
                animationDelay: f.delay,
              }}
            >
              ❄️
            </span>
          ))}
        </div>

        {/* Larger, animated Funko Pop Vinyl Pawn Markers */}
        {sortedPlayers.map((p, laneIdx) => {
          const ch = characters.find((c) => c.id === p.character_id);
          const isMe = p.id === myPlayerId;
          const isBoost = p.id === boostPlayerId;
          const isGrSelectable = Boolean(giftReversePick?.isMeCaster && p.id !== giftReversePick.casterId);
          const isGrSelected = Boolean(giftReversePick && selectedGrTargets.includes(p.id));
          const sz = isMe || isGrSelected ? 38 : 30;
          return (
            <div
              key={p.id}
              ref={(el) => {
                pawnElsRef.current[p.id] = el;
              }}
              onClick={isGrSelectable ? () => toggleGrTarget(p.id) : undefined}
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                inlineSize: sz,
                blockSize: sz,
                marginLeft: -sz / 2,
                zIndex: isGrSelected ? 35 : isMe ? 25 : 10 + laneIdx,
                pointerEvents: isGrSelectable ? 'auto' : 'none',
                cursor: isGrSelectable ? 'pointer' : 'default',
                transformOrigin: 'center bottom',
              }}
              title={`${ch?.short_name ?? p.character_id}: ${p.premio} ${t('PREMIO', 'PRIZE')}`}
            >
              <div
                className={`hop-idle ${isMe || isGrSelected ? 'pawn-me-ring' : ''}`}
                style={{
                  position: 'relative',
                  inlineSize: '100%',
                  blockSize: '100%',
                  borderRadius: '50%',
                  border: `${isGrSelected ? 4 : isMe ? 3.5 : 3}px solid ${isGrSelected ? '#42c97d' : isMe ? '#FFE98A' : isBoost ? '#FFB300' : '#0A1428'}`,
                  background: `radial-gradient(circle at 30% 25%, #fff, ${ch?.color ?? '#D62839'})`,
                  boxShadow: isGrSelected
                    ? '0 0 18px #42c97d, 0 5px 0 #0A1428'
                    : isMe
                      ? '0 0 14px #FFE98A, 0 5px 0 #0A1428'
                      : '0 4px 0 #0A1428',
                  overflow: 'clip',
                  animationDelay: `${laneIdx * 0.18}s`,
                }}
              >
                <img
                  src={portraitUrl(p.character_id, ch)}
                  alt={ch?.short_name ?? p.character_id}
                  style={{ inlineSize: '100%', blockSize: '100%', objectFit: 'cover' }}
                />
                <span className="pawn-3d-gloss" aria-hidden="true" />
              </div>
              <span className="pawn-3d-shadow" aria-hidden="true" />
              {isGrSelected && (
                <span
                  style={{
                    position: 'absolute',
                    top: -12,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    fontSize: '0.6rem',
                    fontWeight: 900,
                    background: '#42c97d',
                    color: '#0A1428',
                    padding: '0 5px',
                    borderRadius: 6,
                    border: '1.5px solid #0A1428',
                    whiteSpace: 'nowrap',
                  }}
                >
                  🎁✓
                </span>
              )}
              {isMe && !isGrSelected && (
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

        {/* Central Track Topic / Mini-Game Picker Board (FIX: non-transformed outer centering shell so .cb-phase-enter never clips it!) */}
        {topicPick && (() => {
          const pickerPlayer = players.find((p) => p.id === topicPick.pickerPlayerId);
          const pickerChar = pickerPlayer ? characters.find((c) => c.id === pickerPlayer.character_id) : undefined;
          const secs = Math.ceil(pickRem / 1000);
          const pct = Math.max(0, Math.min(100, Math.round((pickRem / 7000) * 100)));
          const isMg = topicPick.kind === 'minigame';
          return (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 40,
                display: 'grid',
                placeItems: 'center',
                padding: 6,
                pointerEvents: 'none',
              }}
            >
              <div
                className="cb-phase-enter"
                style={{
                  inlineSize: '96%',
                  maxBlockSize: '96%',
                  overflowY: 'auto',
                  pointerEvents: 'auto',
                  background: 'linear-gradient(180deg, rgba(10, 24, 52, 0.96), rgba(6, 15, 34, 0.98))',
                  border: `3.5px solid ${topicPick.isMePicker ? '#FFE98A' : '#7BDFF2'}`,
                  borderRadius: 18,
                  padding: '8px 7px',
                  boxShadow: '0 0 28px rgba(0,0,0,0.75), 0 0 18px rgba(255,233,138,0.4)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
                role="region"
                aria-label={isMg ? t('Scelta mini-game', 'Mini-game pick') : t('Scelta argomento quiz', 'Quiz topic pick')}
              >
                <div className="row-between" style={{ gap: 6, paddingInline: 2 }}>
                  <span
                    className="txt-outline"
                    style={{ fontSize: '0.76rem', color: topicPick.isMePicker ? '#FFE98A' : '#7BDFF2', lineHeight: 1.1 }}
                  >
                    {topicPick.isMePicker
                      ? isMg
                        ? t('🎯 TOCCA A TE! SCEGLI MINI-GAME', '🎯 YOUR PICK! CHOOSE MINI-GAME')
                        : t('🎯 TOCCA A TE! SCEGLI ARGOMENTO', '🎯 YOUR PICK! CHOOSE TOPIC')
                      : isMg
                        ? t(`🎯 ${pickerChar?.short_name ?? 'Winner'} sceglie il mini-game...`, `🎯 ${pickerChar?.short_name ?? 'Winner'} picks mini-game...`)
                        : t(`🎯 ${pickerChar?.short_name ?? 'Winner'} sceglie l'argomento...`, `🎯 ${pickerChar?.short_name ?? 'Winner'} picks topic...`)}
                  </span>
                  <span
                    className={`pill ${secs <= 2 ? 'cb-countdown-urgent' : ''}`}
                    style={{
                      background: secs <= 2 ? '#D62839' : '#F4C430',
                      color: secs <= 2 ? '#fff' : '#0A1428',
                      fontSize: '0.78rem',
                      padding: '2px 8px',
                      flexShrink: 0,
                    }}
                  >
                    ⏱️ {secs}s
                  </span>
                </div>

                <div className="cb-countdown-bar" style={{ blockSize: 10 }}>
                  <div
                    className={`cb-countdown-fill ${secs <= 2 ? 'urgent' : secs <= 4 ? 'warn' : ''}`}
                    style={{ inlineSize: `${pct}%` }}
                  />
                </div>

                {isMg ? (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, 1fr)',
                      gap: 5,
                    }}
                  >
                    {MINIGAME_PICK_ITEMS.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        disabled={!topicPick.isMePicker || topicPick.busy}
                        onClick={() => {
                          haptics.medium();
                          sfx.tap();
                          topicPick.onPick?.(item.key);
                        }}
                        style={{
                          minBlockSize: 48,
                          borderRadius: 10,
                          border: '2px solid #0A1428',
                          background: topicPick.isMePicker
                            ? 'linear-gradient(180deg, #9D4EDD, #6B21A8)'
                            : 'rgba(30, 58, 104, 0.72)',
                          color: '#fff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 5,
                          padding: '4px 6px',
                          fontWeight: 800,
                          fontSize: '0.74rem',
                          cursor: topicPick.isMePicker ? 'pointer' : 'default',
                        }}
                      >
                        <span style={{ fontSize: '1.15rem' }}>{item.emoji}</span>
                        <span>{lang === 'en' ? item.en : item.it}</span>
                      </button>
                    ))}
                  </div>
                ) : (() => {
                  const poolKeys =
                    Array.isArray(topicPick.availableTopics) && topicPick.availableTopics.length > 0
                      ? topicPick.availableTopics
                      : TOPIC_KEYS;
                  const useWideGrid = poolKeys.length <= 8;
                  return (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: useWideGrid ? 'repeat(2, minmax(0, 1fr))' : 'repeat(3, minmax(0, 1fr))',
                        gap: useWideGrid ? 6 : 4,
                      }}
                    >
                      {poolKeys.map((key) => {
                        const meta = locTheme(key, lang);
                        return (
                          <button
                            key={key}
                            type="button"
                            disabled={!topicPick.isMePicker || topicPick.busy}
                            onClick={() => {
                              haptics.medium();
                              sfx.tap();
                              topicPick.onPick?.(key);
                            }}
                            title={meta.label}
                            style={{
                              minInlineSize: 0,
                              minBlockSize: useWideGrid ? 52 : 44,
                              borderRadius: useWideGrid ? 11 : 9,
                              border: '2px solid #0A1428',
                              background: topicPick.isMePicker
                                ? meta.color
                                : 'rgba(30, 58, 104, 0.72)',
                              color: '#fff',
                              display: 'flex',
                              flexDirection: useWideGrid ? 'row' : 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: useWideGrid ? '5px 8px' : '2px 2px',
                              gap: useWideGrid ? 6 : 1,
                              lineHeight: 1.08,
                              cursor: topicPick.isMePicker ? 'pointer' : 'default',
                              boxShadow: topicPick.isMePicker ? '0 2px 0 #0A1428' : undefined,
                              overflow: 'clip',
                            }}
                          >
                            <span style={{ fontSize: useWideGrid ? '1.25rem' : '1.05rem', flexShrink: 0 }}>{meta.emoji}</span>
                            <span style={{ fontSize: useWideGrid ? '0.72rem' : '0.52rem', fontWeight: 800, textAlign: 'center', textShadow: '0 1px 2px rgba(0,0,0,0.8)' }}>
                              {useWideGrid ? meta.label : shortTopicLabel(meta.label)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })()}

                <div className="center" style={{ fontSize: '0.62rem', color: '#BDD2EE', fontWeight: 700 }}>
                  {t('Se scade il tempo: scelta casuale!', 'If time expires: random pick!')}
                </div>
              </div>
            </div>
          );
        })()}

        {/* On-Track GIFT REVERSE Target & Resource Selection Overlay (1 opponent + EXCLUSIVE PREMIO OR MANA) */}
        {giftReversePick && (() => {
          const casterPlayer = players.find((p) => p.id === giftReversePick.casterId);
          const casterChar = casterPlayer ? characters.find((c) => c.id === casterPlayer.character_id) : undefined;
          const opponents = players.filter((p) => p.id !== giftReversePick.casterId);
          const tier = Math.max(1, Math.min(3, giftReversePick.tier));
          const maxPremio = tier >= 3 ? 15 : tier === 2 ? 10 : 5;
          const maxMana = tier >= 3 ? 10 : tier === 2 ? 7 : 4;
          const selectedTarget = opponents.find((p) => p.id === selectedGrTargets[0]) ?? null;
          const previewSteal = selectedTarget
            ? selectedGrResource === 'premio'
              ? Math.min(maxPremio, selectedTarget.premio)
              : Math.min(maxMana, selectedTarget.mana)
            : selectedGrResource === 'premio'
              ? maxPremio
              : maxMana;
          const ready = selectedGrTargets.length === 1;
          return (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 42,
                display: 'grid',
                placeItems: 'center',
                padding: 8,
                pointerEvents: 'none',
              }}
            >
              <div
                className="cb-phase-enter"
                style={{
                  inlineSize: '95%',
                  maxBlockSize: '95%',
                  overflowY: 'auto',
                  pointerEvents: 'auto',
                  background: 'linear-gradient(180deg, rgba(120, 18, 34, 0.97), rgba(12, 24, 52, 0.98))',
                  border: '3.5px solid #FFE98A',
                  borderRadius: 18,
                  padding: '10px 9px',
                  boxShadow: '0 0 30px rgba(255,215,0,0.55)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 7,
                }}
                role="region"
                aria-label="GIFT REVERSE target selection"
              >
                <div className="center col" style={{ gap: 2 }}>
                  <span className="pill" style={{ background: '#FFE98A', color: '#0A1428', fontSize: '0.7rem', alignSelf: 'center' }}>
                    {t(
                      `🎁 GIFT REVERSE · LIVELLO ${tier}`,
                      `🎁 GIFT REVERSE · LEVEL ${tier}`,
                    )}
                  </span>
                  <strong className="txt-outline" style={{ fontSize: '0.88rem', color: '#fff', lineHeight: 1.15 }}>
                    {giftReversePick.isMeCaster
                      ? t('1) Scegli 1 sola risorsa · 2) Scegli 1 avversario!', '1) Pick ONE resource · 2) Pick 1 opponent!')
                      : t(
                          `${casterChar?.short_name ?? 'Player'} sta scegliendo bersaglio e risorsa...`,
                          `${casterChar?.short_name ?? 'Player'} is picking target & resource...`,
                        )}
                  </strong>
                </div>

                {/* Exclusive Resource Selector: PREMIO OR MANA (never both!) */}
                {giftReversePick.isMeCaster && (
                  <div className="grid-2" style={{ gap: 6 }}>
                    <button
                      type="button"
                      disabled={giftReversePick.busy}
                      aria-pressed={selectedGrResource === 'premio'}
                      onClick={() => {
                        haptics.light();
                        sfx.tap();
                        setSelectedGrResource('premio');
                      }}
                      style={{
                        minBlockSize: 48,
                        borderRadius: 12,
                        border: `3px solid ${selectedGrResource === 'premio' ? '#FFE98A' : 'rgba(255,255,255,0.2)'}`,
                        background: selectedGrResource === 'premio'
                          ? 'linear-gradient(180deg, #D97706, #92400E)'
                          : 'rgba(10, 20, 40, 0.85)',
                        color: '#fff',
                        fontWeight: 800,
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '4px 6px',
                      }}
                    >
                      <span>{selectedGrResource === 'premio' ? '✓ ' : ''}🎁 {t('PREMIO', 'PRIZE')}</span>
                      <span style={{ fontSize: '0.66rem', color: '#FFE98A' }}>{t(`fino a ${maxPremio}`, `up to ${maxPremio}`)}</span>
                    </button>
                    <button
                      type="button"
                      disabled={giftReversePick.busy}
                      aria-pressed={selectedGrResource === 'mana'}
                      onClick={() => {
                        haptics.light();
                        sfx.tap();
                        setSelectedGrResource('mana');
                      }}
                      style={{
                        minBlockSize: 48,
                        borderRadius: 12,
                        border: `3px solid ${selectedGrResource === 'mana' ? '#7BDFF2' : 'rgba(255,255,255,0.2)'}`,
                        background: selectedGrResource === 'mana'
                          ? 'linear-gradient(180deg, #0284C7, #0C4A6E)'
                          : 'rgba(10, 20, 40, 0.85)',
                        color: '#fff',
                        fontWeight: 800,
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '4px 6px',
                      }}
                    >
                      <span>{selectedGrResource === 'mana' ? '✓ ' : ''}⚡ MANA</span>
                      <span style={{ fontSize: '0.66rem', color: '#7BDFF2' }}>{t(`fino a ${maxMana}`, `up to ${maxMana}`)}</span>
                    </button>
                  </div>
                )}

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: opponents.length <= 2 ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)',
                    gap: 6,
                  }}
                >
                  {opponents.map((op) => {
                    const ch = characters.find((c) => c.id === op.character_id);
                    const sel = selectedGrTargets.includes(op.id);
                    return (
                      <button
                        key={op.id}
                        type="button"
                        disabled={!giftReversePick.isMeCaster || giftReversePick.busy}
                        onClick={() => toggleGrTarget(op.id)}
                        aria-pressed={sel}
                        style={{
                          minBlockSize: 70,
                          borderRadius: 12,
                          border: `3px solid ${sel ? '#42c97d' : '#0A1428'}`,
                          background: sel
                            ? 'linear-gradient(180deg, #1e5631, #0f2e1a)'
                            : 'rgba(10, 20, 40, 0.85)',
                          color: '#fff',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '5px 4px',
                          gap: 2,
                          cursor: giftReversePick.isMeCaster ? 'pointer' : 'default',
                          boxShadow: sel ? '0 0 12px rgba(66,201,125,0.75)' : undefined,
                        }}
                      >
                        <img
                          src={portraitUrl(op.character_id)}
                          alt={ch?.short_name ?? op.character_id}
                          style={{
                            inlineSize: 32,
                            blockSize: 32,
                            borderRadius: '50%',
                            background: ch?.color,
                            border: '2px solid #FFE98A',
                          }}
                        />
                        <span style={{ fontSize: '0.68rem', fontWeight: 800 }}>
                          {sel ? '✓ ' : ''}{ch?.short_name}
                        </span>
                        <span style={{ fontSize: '0.6rem', color: selectedGrResource === 'mana' ? '#7BDFF2' : '#FFE98A', fontWeight: 700 }}>
                          🎁{op.premio} · ⚡{op.mana}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {giftReversePick.isMeCaster && (
                  <button
                    type="button"
                    disabled={!ready || giftReversePick.busy}
                    onClick={() => {
                      haptics.win();
                      sfx.giftReverse();
                      giftReversePick.onConfirm?.(selectedGrTargets, selectedGrResource);
                    }}
                    className={`toy-btn ${ready ? 'toy-btn-gold pulse-ready' : 'toy-btn-dark'}`}
                    style={{ inlineSize: '100%', minBlockSize: 48, fontSize: '0.84rem' }}
                  >
                    {ready
                      ? selectedGrResource === 'premio'
                        ? t(`🎁 RUBA ${previewSteal} PREMIO`, `🎁 STEAL ${previewSteal} PRIZE`)
                        : t(`⚡ RUBA ${previewSteal} MANA`, `⚡ STEAL ${previewSteal} MANA`)
                      : t('SCEGLI 1 AVVERSARIO', 'PICK 1 OPPONENT')}
                  </button>
                )}
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
