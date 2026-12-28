import { useEffect } from 'react';
import { assetUrl, portraitUrl } from '../lib/constants';
import { haptics } from '../lib/haptics';
import { useLang } from '../lib/i18n';
import { sfx } from '../lib/sfx';
import type { Character, Player } from '../lib/types';

interface GiftReverseSequenceProps {
  casterId: string | null | undefined;
  tier?: number | null;
  targetIds?: string[];
  resource?: 'premio' | 'mana' | null;
  stolen?: number | null;
  players: Player[];
  characters: Character[];
  isMaster?: boolean;
  busy?: boolean;
  onMasterResume?: () => void;
}

const FLAKES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  left: `${(i * 19 + 4) % 96}%`,
  delay: `${(i * 0.37) % 3.2}s`,
  dur: `${3.2 + (i % 4) * 0.75}s`,
  emoji: i % 5 === 0 ? '✨' : i % 3 === 0 ? '🎁' : '❄️',
  size: i % 3 === 0 ? '1.1rem' : '0.9rem',
}));

export function GiftReverseSequence({
  casterId,
  tier = 1,
  targetIds = [],
  resource = null,
  stolen = null,
  players,
  characters,
  isMaster = false,
  busy = false,
  onMasterResume,
}: GiftReverseSequenceProps) {
  const { t } = useLang();
  const casterPlayer = players.find((p) => p.id === casterId) ?? null;
  const casterChar = casterPlayer
    ? characters.find((c) => c.id === casterPlayer.character_id) ?? null
    : null;

  useEffect(() => {
    sfx.giftReverse();
    haptics.win();
  }, []);

  return (
    <div
      className="manga-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="GIFT REVERSE"
      style={{
        zIndex: 60,
        background:
          'radial-gradient(circle at 50% 35%, rgba(214,40,57,0.96) 0%, rgba(12,29,58,0.98) 60%, rgba(6,12,26,0.99) 100%)',
        padding: 'max(14px, env(safe-area-inset-top, 0px)) 14px max(18px, env(safe-area-inset-bottom, 0px))',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 12,
      }}
    >
      {/* Festive falling snow, gifts & sparkles */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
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
              opacity: 0.9,
            }}
          >
            {f.emoji}
          </span>
        ))}
      </div>

      {/* Header badge & caster */}
      <div
        className="col center"
        style={{ position: 'relative', zIndex: 10, gap: 6, maxInlineSize: 380, inlineSize: '100%' }}
      >
        <span
          className="pill"
          style={{
            background: '#FFE98A',
            color: '#0A1428',
            fontSize: '0.78rem',
            letterSpacing: '0.08em',
            border: '2.5px solid #0A1428',
            boxShadow: '0 3px 0 #0A1428',
          }}
        >
          {t('🎄 EVENTO SPECIALE · GIOCO CONGELATO', '🎄 SPECIAL EVENT · GAME FROZEN')}
        </span>

        <h1
          className="txt-outline-lg center"
          style={{
            fontSize: 'clamp(1.7rem, 7vw, 2.3rem)',
            color: '#FFE98A',
            lineHeight: 1.05,
            textShadow: '0 4px 16px rgba(255,200,0,0.65)',
          }}
        >
          🎁 GIFT REVERSE!
        </h1>

        {casterChar && (
          <div
            className="row"
            style={{
              gap: 8,
              background: 'rgba(10,20,40,0.82)',
              border: '2.5px solid #FFE98A',
              borderRadius: 99,
              padding: '4px 14px 4px 5px',
            }}
          >
            <img
              src={portraitUrl(casterChar.id)}
              alt={casterChar.short_name}
              style={{
                inlineSize: 36,
                blockSize: 36,
                borderRadius: '50%',
                background: casterChar.color,
                border: '2px solid #fff',
              }}
            />
            <span style={{ fontWeight: 800, fontSize: '0.92rem', color: '#fff' }}>
              {t(`Lanciato da ${casterChar.short_name}!`, `Triggered by ${casterChar.short_name}!`)}
            </span>
          </div>
        )}
      </div>

      {/* Santa Claus Gift-Swap Video Frame */}
      <div
        style={{
          position: 'relative',
          zIndex: 10,
          inlineSize: '100%',
          maxInlineSize: 356,
          aspectRatio: '4 / 3',
          borderRadius: 20,
          border: '4px solid #FFE98A',
          boxShadow: '0 0 36px rgba(255,215,0,0.55), 0 8px 0 #0A1428',
          overflow: 'clip',
          background: '#0A1428',
        }}
      >
        <video
          src={assetUrl('gift-reverse-santa.mp4')}
          poster={assetUrl('gift-reverse-poster.jpg')}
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
            bottom: 8,
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(10,20,40,0.88)',
            border: '2px solid #FFE98A',
            color: '#FFE98A',
            fontSize: '0.72rem',
            whiteSpace: 'nowrap',
          }}
        >
          {t('🎅 Babbo Natale scambia i regali!', '🎅 Santa is swapping the gifts!')}
        </span>
      </div>

      {/* Reset notice + Chosen Swap Pairs */}
      <div
        className="toy-card center col"
        style={{
          position: 'relative',
          zIndex: 10,
          maxInlineSize: 356,
          inlineSize: '100%',
          padding: '10px 12px',
          gap: 6,
          background: 'rgba(10,20,40,0.9)',
          borderColor: '#FFE98A',
        }}
      >
        {targetIds.length > 0 && (
          <div className="col" style={{ gap: 4, inlineSize: '100%' }}>
            <span className="pill" style={{ background: resource === 'mana' ? '#0284C7' : '#2A9D5C', color: '#fff', alignSelf: 'center', fontSize: '0.7rem' }}>
              {resource === 'mana'
                ? t(`LIVELLO ${tier ?? 1} · -${stolen ?? 0} ⚡ MANA RUBATI`, `LEVEL ${tier ?? 1} · -${stolen ?? 0} ⚡ MANA STOLEN`)
                : t(`LIVELLO ${tier ?? 1} · -${stolen ?? 0} 🎁 PREMIO RUBATI`, `LEVEL ${tier ?? 1} · -${stolen ?? 0} 🎁 PRIZE STOLEN`)}
            </span>
            <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
              {targetIds.map((tid) => {
                const tp = players.find((p) => p.id === tid);
                const tch = tp ? characters.find((c) => c.id === tp.character_id) : null;
                if (!tch) return null;
                return (
                  <div
                    key={tid}
                    className="row"
                    style={{
                      gap: 5,
                      background: 'rgba(42,157,92,0.22)',
                      border: `2px solid ${resource === 'mana' ? '#7BDFF2' : '#42c97d'}`,
                      borderRadius: 99,
                      padding: '3px 10px 3px 4px',
                      fontSize: '0.78rem',
                      fontWeight: 800,
                    }}
                  >
                    <img
                      src={portraitUrl(tch.id)}
                      alt={tch.short_name}
                      style={{ inlineSize: 26, blockSize: 26, borderRadius: '50%', background: tch.color }}
                    />
                    <span>
                      {casterChar?.short_name ?? t('Lanciante', 'Caster')} ← {stolen ?? 0}{resource === 'mana' ? '⚡' : '🎁'} ← {tch.short_name}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <strong style={{ color: '#FFE98A', fontSize: '0.8rem' }}>
          🔄 {t(
            `Solo la barra GIFT REVERSE di ${casterChar?.short_name ?? 'chi ha lanciato'} torna a 0%.`,
            `Only ${casterChar?.short_name ?? 'the caster'}'s GIFT REVERSE bar resets to 0%.`,
          )}
        </strong>
        <span className="muted" style={{ fontSize: '0.76rem' }}>
          {isMaster
            ? t(
                'Premi "RIAVVIA GIOCO" per ripartire dal punto esatto in cui era stato lanciato.',
                'Tap "RESUME GAME" to continue from the exact frozen moment.',
              )
            : t(
                '❄️ Gioco congelato: attendi che il Master riavvii la partita.',
                '❄️ Game frozen: waiting for the Host to resume the match.',
              )}
        </span>
      </div>

      {/* Master-only unmistakable resume control */}
      {isMaster && onMasterResume && (
        <button
          type="button"
          className="toy-btn toy-btn-gold pulse-ready"
          disabled={busy}
          onClick={onMasterResume}
          style={{
            position: 'relative',
            zIndex: 35,
            inlineSize: '100%',
            maxInlineSize: 356,
            minBlockSize: 54,
            fontSize: '1.05rem',
          }}
        >
          {busy ? t('RIAVVIO...', 'RESUMING...') : t('▶️ RIAVVIA GIOCO', '▶️ RESUME GAME')}
        </button>
      )}
    </div>
  );
}
