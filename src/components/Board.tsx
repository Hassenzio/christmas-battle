import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { computeBoardPositions, lanePathD, TOTAL_ROUNDS, TOTAL_TILES, trackPoint } from '../lib/board';
import { remainingMs } from '../lib/clock';
import { assetUrl, portraitUrl, STAGES, THEME_META } from '../lib/constants';
import { haptics } from '../lib/haptics';
import { locStage, locTheme, useLang } from '../lib/i18n';
import { sfx } from '../lib/sfx';
import type { Character, Player } from '../lib/types';

export interface TopicPickConfig {
  kind: 'normal' | 'minigame';
  pickerPlayerId: string | null;
  deadline: string | null;
  isMePicker: boolean;
  onPick?: (key: string) => void;
  busy?: boolean;
}

export interface GiftReversePickConfig {
  casterId: string | null;
  tier: number;
  requiredCount: number;
  isMeCaster: boolean;
  onConfirm?: (targets: string[]) => void;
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
  topicPick = null,
  giftReversePick = null,
}: BoardProps) {
  const positions = useMemo(
    () => computeBoardPositions(players, completedRounds, totalRounds),
    [players, completedRounds, totalRounds],
  );
  const { lang, t } = useLang();
  const [pickRem, setPickRem] = useState(0);
  const [selectedGrTargets, setSelectedGrTargets] = useState<string[]>([]);
  useEffect(() => {
    setSelectedGrTargets([]);
  }, [giftReversePick?.casterId, giftReversePick?.tier]);

  const toggleGrTarget = (pid: string) => {
    if (!giftReversePick?.isMeCaster || giftReversePick.busy) return;
    haptics.light();
    sfx.tap();
    setSelectedGrTargets((prev) => {
      if (prev.includes(pid)) return prev.filter((id) => id !== pid);
      if (prev.length >= giftReversePick.requiredCount) {
        return [...prev.slice(1), pid];
      }
      return [...prev, pid];
    });
  };
  useEffect(() => {
    if (!topicPick?.deadline) {
      setPickRem(0);
      return;
    }
    const tick = () => setPickRem(remainingMs(topicPick.deadline));
    tick();
    const id = window.setInterval(tick, 80);
    return () => window.clearInterval(id);
  }, [topicPick?.deadline]);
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

  // 24 twinkling Christmas fairy-light bulbs evenly distributed around the raised outer curb
  const fairyBulbs = useMemo(() => {
    const colors = ['#FFE98A', '#FF4D5A', '#42C97D', '#7BDFF2'];
    return Array.from({ length: 24 }, (_, idx) => {
      const tile = (idx / 24) * TOTAL_TILES;
      const pt = trackPoint(tile, 6.95);
      return { idx, x: pt.x, y: pt.y, color: colors[idx % colors.length] };
    });
  }, []);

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
        {/* Rich 3D Miniature Christmas Stadium Diorama Backdrop */}
        <img
          src={assetUrl('board-3d-stadium.webp')}
          alt=""
          className="board-diorama-bg"
          aria-hidden="true"
        />
        <div className="board-diorama-vignette" aria-hidden="true" />

        <svg viewBox="0 0 380 540" style={{ position: 'relative', zIndex: 2, inlineSize: '100%', blockSize: '100%' }} aria-hidden="true">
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

          {/* 3D Extruded Tabletop Base Wall (depth under the raised track!) */}
          <g transform="translate(0, 9)">
            <path d={lanePathD(3, 96)} fill="none" stroke="#060f1f" strokeWidth="112" opacity="0.92" />
            <path d={lanePathD(3, 96)} fill="none" stroke="#5a0d1b" strokeWidth="104" />
          </g>

          {/* Snow-frosted outer raised curb */}
          <path d={lanePathD(3, 96)} fill="none" stroke="url(#cb-curb-snow)" strokeWidth="112" filter="url(#cb-track-shadow)" />
          <path d={lanePathD(3, 96)} fill="none" stroke="#0A1428" strokeWidth="103" />

          {/* Bold 3D track base */}
          <path d={lanePathD(3, 96)} fill="none" stroke="#8E1928" strokeWidth="96" />

          {/* Recessed dark-emerald winter stadium infield with golden trim */}
          <ellipse cx="190" cy="272" rx="79" ry="152" fill="url(#cb-field-grad)" stroke="url(#cb-rim-gold)" strokeWidth="5.5" />
          <ellipse cx="190" cy="272" rx="72" ry="145" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" strokeDasharray="5 5" />

          {/* 7 Glossy Athletics Lanes */}
          {lanePaths.map((d, i) => (
            <path
              key={i}
              d={d}
              fill="none"
              stroke={LANE_COLORS[i]}
              strokeWidth="10.8"
              opacity="0.9"
            />
          ))}
          {lanePaths.map((d, i) => (
            <path
              key={`line-${i}`}
              d={d}
              fill="none"
              stroke="rgba(255,255,255,0.68)"
              strokeWidth="1.2"
              strokeDasharray="6 6"
            />
          ))}

          {/* Metallic specular sheen across top of the 3D track */}
          <path d={lanePathD(3, 96)} fill="none" stroke="url(#cb-track-sheen)" strokeWidth="94" style={{ mixBlendMode: 'screen' }} />

          {/* Gold-beveled Monopoly tile dividers across track */}
          {tileTicks.map((t) => (
            <line
              key={t.i}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={t.major ? 'url(#cb-rim-gold)' : 'rgba(255,255,255,0.46)'}
              strokeWidth={t.major ? 5.2 : 1.2}
              strokeLinecap="round"
            />
          ))}

          {/* 24 Twinkling Christmas Fairy-Light Bulbs along raised outer rim */}
          <g filter="url(#cb-bulb-glow)">
            {fairyBulbs.map((b) => (
              <circle
                key={b.idx}
                cx={b.x}
                cy={b.y}
                r={3.2}
                fill={b.color}
                className="cb-bulb-twinkle"
                style={{ transformOrigin: `${b.x}px ${b.y}px`, animationDelay: `${(b.idx * 0.14) % 1.6}s` }}
              />
            ))}
          </g>

          {/* 3D Candy-Cane Checkered Start/Finish Arch */}
          <g transform={`translate(${startPt.x}, ${startPt.y})`} filter="url(#cb-medallion-shadow)">
            <circle r="15.5" fill="#D62839" stroke="url(#cb-rim-gold)" strokeWidth="3" />
            <circle r="12" fill="#0A1428" />
            <text textAnchor="middle" dominantBaseline="central" fontSize="13.5">🏁</text>
          </g>

          {/* Embossed 3D Center Stadium Crest */}
          <g filter="url(#cb-medallion-shadow)">
            <circle cx="190" cy="272" r="54" fill="url(#cb-rim-gold)" />
            <circle cx="190" cy="272" r="49" fill="#091832" stroke="#FFE98A" strokeWidth="1.5" />
            <circle cx="190" cy="272" r="43" fill="none" stroke="rgba(255,233,138,0.35)" strokeWidth="1.5" strokeDasharray="3 4" />
            <ellipse cx="190" cy="252" rx="34" ry="18" fill="url(#cb-dome-gloss)" />
            <text x="190" y="261" textAnchor="middle" fontSize="29">🎄</text>
            <text
              x="190"
              y="286"
              textAnchor="middle"
              fontFamily="Lilita One, sans-serif"
              fontSize="12.5"
              fill="#FFE98A"
              stroke="#0A1428"
              strokeWidth="2.8"
              paintOrder="stroke fill"
            >
              CHRISTMAS
            </text>
            <text
              x="190"
              y="301"
              textAnchor="middle"
              fontFamily="Lilita One, sans-serif"
              fontSize="13.5"
              fill="#FFFFFF"
              stroke="#0A1428"
              strokeWidth="2.8"
              paintOrder="stroke fill"
            >
              BATTLE
            </text>
          </g>

          {/* 3D Glossy Monopoly Stage Medallions */}
          {cornerHubs.map((hub) => {
            const active = hub.stage === currentStage;
            const r = active ? 16.5 : 13;
            return (
              <g key={hub.stage} transform={`translate(${hub.x}, ${hub.y - 4})`} filter="url(#cb-medallion-shadow)">
                {active && (
                  <circle r={r + 5} fill="none" stroke="#FFE98A" strokeWidth="2.5" className="cb-stage-halo" />
                )}
                <circle
                  r={r}
                  fill={hub.color}
                  stroke={active ? 'url(#cb-rim-gold)' : '#0A1428'}
                  strokeWidth={active ? 3.5 : 2.5}
                />
                <ellipse cx={0} cy={-r * 0.34} rx={r * 0.62} ry={r * 0.32} fill="url(#cb-dome-gloss)" />
                <text textAnchor="middle" dominantBaseline="central" fontSize={active ? 15.5 : 11.5}>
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
          const sz = isMe || isGrSelected ? 44 : 34;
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
                  src={portraitUrl(p.character_id)}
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
          const pct = Math.max(0, Math.min(100, Math.round((pickRem / 3000) * 100)));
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
                    className={`pill ${secs <= 1 ? 'cb-countdown-urgent' : ''}`}
                    style={{
                      background: secs <= 1 ? '#D62839' : '#F4C430',
                      color: secs <= 1 ? '#fff' : '#0A1428',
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
                    className={`cb-countdown-fill ${secs <= 1 ? 'urgent' : secs <= 2 ? 'warn' : ''}`}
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
                ) : (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(4, 1fr)',
                      gap: 4,
                    }}
                  >
                    {TOPIC_KEYS.map((key) => {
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
                            minBlockSize: 46,
                            borderRadius: 9,
                            border: '2px solid #0A1428',
                            background: topicPick.isMePicker
                              ? meta.color
                              : 'rgba(30, 58, 104, 0.72)',
                            color: '#fff',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '2px 2px',
                            gap: 1,
                            lineHeight: 1.05,
                            cursor: topicPick.isMePicker ? 'pointer' : 'default',
                            boxShadow: topicPick.isMePicker ? '0 2px 0 #0A1428' : undefined,
                            overflow: 'clip',
                          }}
                        >
                          <span style={{ fontSize: '1.05rem' }}>{meta.emoji}</span>
                          <span style={{ fontSize: '0.52rem', fontWeight: 800, textAlign: 'center', textShadow: '0 1px 2px rgba(0,0,0,0.8)' }}>
                            {shortTopicLabel(meta.label)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="center" style={{ fontSize: '0.62rem', color: '#BDD2EE', fontWeight: 700 }}>
                  {t('Se scade il tempo: scelta casuale!', 'If time expires: random pick!')}
                </div>
              </div>
            </div>
          );
        })()}

        {/* On-Track GIFT REVERSE Target Selection Overlay (synced with opponent pawns on the track!) */}
        {giftReversePick && (() => {
          const casterPlayer = players.find((p) => p.id === giftReversePick.casterId);
          const casterChar = casterPlayer ? characters.find((c) => c.id === casterPlayer.character_id) : undefined;
          const opponents = players.filter((p) => p.id !== giftReversePick.casterId);
          const need = giftReversePick.requiredCount;
          const ready = selectedGrTargets.length === need;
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
                  inlineSize: '94%',
                  maxBlockSize: '94%',
                  overflowY: 'auto',
                  pointerEvents: 'auto',
                  background: 'linear-gradient(180deg, rgba(120, 18, 34, 0.96), rgba(12, 24, 52, 0.98))',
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
                      `🎁 GIFT REVERSE · ${giftReversePick.tier}ª SOGLIA`,
                      `🎁 GIFT REVERSE · TIER ${giftReversePick.tier}`,
                    )}
                  </span>
                  <strong className="txt-outline" style={{ fontSize: '0.92rem', color: '#fff', lineHeight: 1.15 }}>
                    {giftReversePick.isMeCaster
                      ? need === 1
                        ? t('Scegli 1 giocatore con cui scambiare 1 regalo!', 'Pick 1 player to swap 1 gift with!')
                        : t(`Scegli ${need} giocatori diversi (1 regalo a testa)!`, `Pick ${need} different players (1 gift each)!`)
                      : t(
                          `${casterChar?.short_name ?? 'Player'} sta scegliendo ${need} ${need === 1 ? 'giocatore' : 'giocatori'} sulla pista...`,
                          `${casterChar?.short_name ?? 'Player'} is picking ${need} ${need === 1 ? 'player' : 'players'} on the track...`,
                        )}
                  </strong>
                </div>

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
                          minBlockSize: 66,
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
                          gap: 3,
                          cursor: giftReversePick.isMeCaster ? 'pointer' : 'default',
                          boxShadow: sel ? '0 0 12px rgba(66,201,125,0.75)' : undefined,
                        }}
                      >
                        <img
                          src={portraitUrl(op.character_id)}
                          alt={ch?.short_name ?? op.character_id}
                          style={{
                            inlineSize: 34,
                            blockSize: 34,
                            borderRadius: '50%',
                            background: ch?.color,
                            border: '2px solid #FFE98A',
                          }}
                        />
                        <span style={{ fontSize: '0.68rem', fontWeight: 800 }}>
                          {sel ? '🎁 ' : ''}{ch?.short_name}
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
                      giftReversePick.onConfirm?.(selectedGrTargets);
                    }}
                    className={`toy-btn ${ready ? 'toy-btn-gold pulse-ready' : 'toy-btn-dark'}`}
                    style={{ inlineSize: '100%', minBlockSize: 48, fontSize: '0.88rem' }}
                  >
                    {t(
                      `🎁 CONFERMA SCAMBIO (${selectedGrTargets.length}/${need})`,
                      `🎁 CONFIRM SWAP (${selectedGrTargets.length}/${need})`,
                    )}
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
