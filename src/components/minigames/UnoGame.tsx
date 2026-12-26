import { useState } from 'react';
import type { UnoCard, UnoColor, UnoDef } from '../../data/minigames';
import { haptics } from '../../lib/haptics';
import { useLang } from '../../lib/i18n';
import { sfx } from '../../lib/sfx';
import type { QuizLevel } from '../../lib/types';

const BG: Record<UnoColor, string> = {
  red: '#D62839',
  green: '#2A9D5C',
  blue: '#1D6FD6',
  gold: '#E9A800',
};

function canPlay(card: UnoCard, top: UnoCard): boolean {
  return card.color === top.color || card.value === top.value;
}

export function UnoGame({
  def,
  level,
  disabled,
  onSolve,
}: {
  def: UnoDef;
  level: QuizLevel;
  disabled: boolean;
  onSolve: () => void;
}) {
  const { t } = useLang();
  const need = def.needPlays[level];
  const [top, setTop] = useState<UnoCard>(def.topCard);
  const [hand, setHand] = useState<UnoCard[]>(def.hand);
  const [played, setPlayed] = useState(0);
  const [shakeIdx, setShakeIdx] = useState<number | null>(null);

  const playCard = (card: UnoCard, idx: number) => {
    if (disabled) return;
    if (!canPlay(card, top)) {
      sfx.wrong();
      haptics.light();
      setShakeIdx(idx);
      window.setTimeout(() => setShakeIdx(null), 320);
      return;
    }
    sfx.tap();
    haptics.medium();
    setTop(card);
    setHand((prev) => prev.filter((_, i) => i !== idx));
    const next = played + 1;
    setPlayed(next);
    if (next >= need) onSolve();
  };

  const hasPlayable = hand.some((c) => canPlay(c, top));
  const resetHand = () => {
    if (disabled) return;
    sfx.tap();
    haptics.light();
    setTop(def.topCard);
    setHand(def.hand);
    setPlayed(0);
    setShakeIdx(null);
  };

  return (
    <div className="col center" style={{ gap: 10 }}>
      <div className="row-between" style={{ inlineSize: '100%', fontSize: '0.78rem', fontWeight: 700 }}>
        <span>{t('Gioca', 'Play')} <strong>{need}</strong> {t('carte valide (stesso colore o simbolo)!', 'matching cards (same color or symbol)!')}</span>
        <span className="pill" style={{ background: '#2A9D5C', fontSize: '0.7rem', whiteSpace: 'nowrap', flexShrink: 0 }}>
          {played} / {need}
        </span>
      </div>

      {/* Top discard card */}
      <div
        style={{
          inlineSize: 78,
          blockSize: 108,
          borderRadius: 14,
          border: '4px solid #fff',
          background: BG[top.color],
          display: 'grid',
          placeItems: 'center',
          boxShadow: '0 6px 0 #0A1428, 0 0 18px rgba(255,233,138,0.55)',
          color: top.color === 'gold' ? '#0A1428' : '#fff',
          fontFamily: 'var(--cb-font-display)',
          fontSize: '2.1rem',
        }}
        aria-label={`${t('Carta sul tavolo:', 'Top card:')} ${top.color} ${top.value}`}
      >
        {top.value}
      </div>

      {/* Hand */}
      <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center', gap: 7 }}>
        {hand.map((card, i) => (
          <button
            key={`${card.color}-${card.value}-${i}`}
            type="button"
            disabled={disabled}
            onClick={() => playCard(card, i)}
            style={{
              inlineSize: 54,
              blockSize: 76,
              minInlineSize: 0,
              minBlockSize: 0,
              padding: 0,
              boxSizing: 'border-box',
              borderRadius: 10,
              border: shakeIdx === i ? '3px solid #ff5a69' : '3px solid #fff',
              background: BG[card.color],
              color: card.color === 'gold' ? '#0A1428' : '#fff',
              fontFamily: 'var(--cb-font-display)',
              fontSize: '1.3rem',
              boxShadow: '0 4px 0 #0A1428',
              transform: shakeIdx === i ? 'translateX(-4px)' : undefined,
            }}
          >
            {card.value}
          </button>
        ))}
      </div>

      {!disabled && played > 0 && !hasPlayable && (
        <button
          type="button"
          className="pill"
          onClick={resetHand}
          style={{
            background: '#F4C430',
            color: '#0A1428',
            fontSize: '0.78rem',
            paddingInline: 14,
            minBlockSize: 38,
          }}
        >
          ↺ {t('Riprova mano', 'Reset hand')}
        </button>
      )}
    </div>
  );
}
