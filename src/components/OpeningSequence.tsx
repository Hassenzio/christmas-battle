import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { Confetti } from './Confetti';
import { assetUrl, portraitUrl } from '../lib/constants';
import { haptics } from '../lib/haptics';
import { useLang } from '../lib/i18n';
import { sfx } from '../lib/sfx';
import type { Character, OpeningResultEntry } from '../lib/types';

interface OpeningSequenceProps {
  results: OpeningResultEntry[];
  characters: Character[];
  myPlayerId?: string | null;
  isMaster?: boolean;
  busy?: boolean;
  onMasterContinue?: () => void;
}

const FLAKES = Array.from({ length: 16 }, (_, i) => ({
  id: i,
  left: `${(i * 19 + 5) % 94}%`,
  delay: `${(i * 0.35) % 3}s`,
  dur: `${3.3 + (i % 4) * 0.7}s`,
  emoji: i % 5 === 0 ? '✨' : i % 3 === 0 ? '🎁' : '❄️',
  size: i % 3 === 0 ? '1.05rem' : '0.88rem',
}));

export function OpeningSequence({
  results,
  characters,
  myPlayerId,
  isMaster = false,
  busy = false,
  onMasterContinue,
}: OpeningSequenceProps) {
  const { t } = useLang();
  const listRef = useRef<HTMLDivElement | null>(null);
  const myEntry = myPlayerId ? results.find((r) => r.player_id === myPlayerId) ?? null : null;

  useEffect(() => {
    sfx.sleighLaunch();
    haptics.win();
  }, []);

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !listRef.current) return;
    const rows = listRef.current.querySelectorAll('[data-opening-row]');
    if (rows.length === 0) return;
    const tween = gsap.fromTo(
      rows,
      { opacity: 0, x: -24, scale: 0.94 },
      { opacity: 1, x: 0, scale: 1, duration: 0.42, stagger: 0.16, ease: 'back.out(1.6)' },
    );
    return () => {
      tween.kill();
    };
  }, [results.length]);

  const medals = ['🥇', '🥈', '🥉'];

  return (
    <div
      className="manga-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={t('Assegnazione regali iniziali', 'Starting gifts award ceremony')}
      style={{
        zIndex: 58,
        background:
          'radial-gradient(circle at 50% 25%, rgba(214,40,57,0.95) 0%, rgba(12,29,58,0.98) 58%, rgba(6,12,26,0.99) 100%)',
        padding: 'max(12px, env(safe-area-inset-top, 0px)) 12px max(18px, env(safe-area-inset-bottom, 0px))',
        overflowY: 'auto',
        overflowX: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: 10,
      }}
    >
      <Confetti active />

      {/* Festive falling snow, gifts & sparkles */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          overflow: 'hidden',
          zIndex: 1,
        }}
      >
        {FLAKES.map((f) => (
          <span
            key={f.id}
            style={{
              position: 'absolute',
              top: '-8%',
              left: f.left,
              fontSize: f.size,
              animation: `snow-fall ${f.dur} linear ${f.delay} infinite`,
              opacity: 0.85,
            }}
          >
            {f.emoji}
          </span>
        ))}
      </div>

      {/* Header */}
      <div className="col center" style={{ position: 'relative', zIndex: 10, gap: 4, maxInlineSize: 360, inlineSize: '100%' }}>
        <span
          className="pill"
          style={{
            background: '#FFE98A',
            color: '#0A1428',
            fontSize: '0.72rem',
            letterSpacing: '0.07em',
            border: '2px solid #0A1428',
          }}
        >
          {t('🛷 SLITTA PARTITA · REGALI INIZIALI', '🛷 SLEIGH LAUNCHED · STARTING GIFTS')}
        </span>
        <h1
          className="txt-outline-lg center"
          style={{
            fontSize: 'clamp(1.45rem, 6vw, 2rem)',
            color: '#FFE98A',
            lineHeight: 1.05,
          }}
        >
          {t('🎁 ASSEGNAZIONE PREMI!', '🎁 GIFT AWARD CEREMONY!')}
        </h1>
      </div>

      {/* Animated Sleigh Takeoff & Gift Delivery Video */}
      <div
        style={{
          position: 'relative',
          zIndex: 10,
          inlineSize: '100%',
          maxInlineSize: 344,
          aspectRatio: '4 / 3',
          borderRadius: 18,
          border: '3.5px solid #FFE98A',
          boxShadow: '0 0 28px rgba(255,215,0,0.48), 0 6px 0 #0A1428',
          overflow: 'clip',
          background: '#0A1428',
          flexShrink: 0,
        }}
      >
        <video
          src={assetUrl('opening-sleigh-awards.mp4')}
          poster={assetUrl('opening-sleigh-poster.jpg')}
          autoPlay
          loop
          muted
          playsInline
          style={{ inlineSize: '100%', blockSize: '100%', objectFit: 'cover', display: 'block' }}
        />
        <span
          className="pill"
          style={{
            position: 'absolute',
            bottom: 7,
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(10,20,40,0.88)',
            border: '1.5px solid #FFE98A',
            color: '#FFE98A',
            fontSize: '0.68rem',
            whiteSpace: 'nowrap',
          }}
        >
          {t('🎅 La slitta decolla: consegna regali iniziali!', '🎅 Sleigh airborne: delivering starting gifts!')}
        </span>
      </div>

      {/* Personal result callout for players */}
      {myEntry && (
        <div
          className="pill"
          style={{
            position: 'relative',
            zIndex: 10,
            maxInlineSize: 344,
            inlineSize: '100%',
            justifyContent: 'center',
            background: myEntry.rank === 1 ? 'linear-gradient(90deg, #F4C430, #FFA01C)' : 'rgba(42,157,92,0.92)',
            color: myEntry.rank === 1 ? '#0A1428' : '#FFFFFF',
            border: '2.5px solid #FFE98A',
            fontSize: '0.84rem',
            padding: '7px 10px',
            textAlign: 'center',
          }}
        >
          {t(
            `🎉 ${myEntry.rank}° POSTO · +${myEntry.gifts_awarded} ${myEntry.gifts_awarded === 1 ? 'REGALO' : 'REGALI'} → Casella ${myEntry.tile}!`,
            `🎉 #${myEntry.rank} PLACE · +${myEntry.gifts_awarded} ${myEntry.gifts_awarded === 1 ? 'GIFT' : 'GIFTS'} → Tile ${myEntry.tile}!`,
          )}
        </div>
      )}

      {/* Animated ranked award list */}
      <div
        ref={listRef}
        className="toy-card col"
        style={{
          position: 'relative',
          zIndex: 10,
          inlineSize: '100%',
          maxInlineSize: 344,
          padding: 10,
          gap: 6,
          background: 'rgba(10,20,40,0.92)',
          borderColor: '#FFE98A',
        }}
      >
        {results.map((entry) => {
          const ch = characters.find((c) => c.id === entry.character_id);
          const isMe = entry.player_id === myPlayerId;
          return (
            <div
              key={entry.player_id}
              data-opening-row="1"
              className="row"
              style={{
                gap: 7,
                padding: '6px 8px',
                borderRadius: 12,
                border: `2px solid ${isMe ? '#FFE98A' : entry.rank === 1 ? '#F4C430' : 'rgba(255,255,255,0.16)'}`,
                background: isMe
                  ? 'linear-gradient(90deg, rgba(244,196,48,0.28), rgba(20,47,89,0.92))'
                  : 'rgba(6,15,34,0.82)',
                minInlineSize: 0,
              }}
            >
              <span className="txt-outline" style={{ inlineSize: 24, textAlign: 'center', fontSize: '1.05rem', flexShrink: 0 }}>
                {medals[entry.rank - 1] ?? `${entry.rank}°`}
              </span>
              <img
                src={portraitUrl(entry.character_id)}
                alt={ch?.short_name ?? entry.character_id}
                style={{
                  inlineSize: 32,
                  blockSize: 32,
                  borderRadius: '50%',
                  background: ch?.color ?? '#D62839',
                  border: '2px solid #0A1428',
                  flexShrink: 0,
                }}
              />
              <div className="grow" style={{ minInlineSize: 0 }}>
                <div style={{ fontWeight: 800, fontSize: '0.86rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {ch?.short_name ?? entry.character_id}
                </div>
                <div style={{ fontSize: '0.7rem', color: '#BDD2EE' }}>
                  {entry.answered
                    ? `${entry.accuracy}/4 · ${(entry.elapsed_ms / 1000).toFixed(2)}s`
                    : t('Tempo scaduto', "Time's up")}
                </div>
              </div>
              <div className="col" style={{ alignItems: 'flex-end', gap: 1, flexShrink: 0 }}>
                <span
                  className="pill"
                  style={{
                    background: entry.rank === 1 ? '#F4C430' : entry.rank <= 3 ? '#2A9D5C' : '#1e3a68',
                    color: entry.rank === 1 ? '#0A1428' : '#FFFFFF',
                    fontSize: '0.72rem',
                    padding: '1px 7px',
                    whiteSpace: 'nowrap',
                  }}
                >
                  +{entry.gifts_awarded} 🎁
                </span>
                <span style={{ fontSize: '0.62rem', color: '#FFE98A', fontWeight: 700, whiteSpace: 'nowrap' }}>
                  🏁 {t(`Cas. ${entry.tile}`, `Tile ${entry.tile}`)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {isMaster && onMasterContinue ? (
        <button
          type="button"
          className="toy-btn toy-btn-gold pulse-ready"
          disabled={busy}
          onClick={onMasterContinue}
          style={{
            position: 'relative',
            zIndex: 35,
            inlineSize: '100%',
            maxInlineSize: 344,
            minBlockSize: 52,
            fontSize: '0.96rem',
            flexShrink: 0,
          }}
        >
          {t('🏁 POSIZIONA PEDINE SULLA PISTA', '🏁 PLACE PAWNS ON TRACK')}
        </button>
      ) : (
        <div
          className="pill"
          style={{
            position: 'relative',
            zIndex: 10,
            background: 'rgba(10,20,40,0.85)',
            color: '#FFE98A',
            fontSize: '0.76rem',
            padding: '6px 14px',
            flexShrink: 0,
          }}
        >
          {t('🏁 Tra poco si scende in pista in vantaggio!', '🏁 Stepping onto the track with your head start!')}
        </div>
      )}
    </div>
  );
}
