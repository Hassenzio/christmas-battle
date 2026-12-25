import { useEffect, useState } from 'react';
import type { MinigameType } from '../../../convex/minigameCatalog';
import { useLang } from '../../lib/i18n';

interface MinigameDemoProps {
  type: MinigameType;
  title: string;
  onDone: () => void;
}

const DEMO_DURATION_MS = 3200;

export function MinigameDemo({ type, title, onDone }: MinigameDemoProps) {
  const { t } = useLang();
  const [step, setStep] = useState(0);
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const total = reduce ? 1500 : DEMO_DURATION_MS;
    const start = performance.now();

    const stepTimer = window.setInterval(() => {
      setStep((s) => (s + 1) % 3);
    }, Math.floor(total / 3));

    const barTimer = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const left = Math.max(0, 100 - (elapsed / total) * 100);
      setProgress(left);
      if (elapsed >= total) {
        onDone();
      }
    }, 60);

    return () => {
      window.clearInterval(stepTimer);
      window.clearInterval(barTimer);
    };
  }, [type, onDone]);

  const tip: Record<MinigameType, [string, string]> = {
    trova_differenza: [
      'Tocca nella scena IN BASSO gli oggetti diversi!',
      'Tap the items that look different in the BOTTOM scene!',
    ],
    sudoku: [
      'Seleziona un simbolo e riempi le caselle vuote (mai ripetere in riga/colonna/box).',
      'Pick a symbol and fill empty cells (no repeats in row/column/box).',
    ],
    sequenza: [
      'Tocca gli elementi nell’ordine corretto dal 1° all’ultimo!',
      'Tap items in the correct order from 1st to last!',
    ],
    indovina_chi: [
      'Leggi gli indizi e scegli il personaggio Funko corretto!',
      'Read the clues and tap the matching Funko character!',
    ],
    uno: [
      'Gioca carte con lo STESSO COLORE o lo STESSO SIMBOLO della carta centrale!',
      'Play cards matching the COLOR or SYMBOL of the top card!',
    ],
    puzzle: [
      'Tocca due tasselli per scambiarli finché l’immagine torna completa!',
      'Tap two tiles to swap them until the picture is restored!',
    ],
    impiccato: [
      'Indovina le lettere sulla tastiera prima di esaurire gli errori!',
      'Guess the letters on the keyboard before running out of tries!',
    ],
    crucipuzzle: [
      'Seleziona la prima e l’ultima lettera di ogni parola nascosta!',
      'Tap the first and last letter of each hidden word!',
    ],
  };

  return (
    <div
      className="col center cb-phase-enter"
      style={{
        gap: 10,
        padding: 12,
        borderRadius: 16,
        border: '3px solid #FFE98A',
        background: 'linear-gradient(180deg, rgba(20, 32, 70, 0.96), rgba(8, 16, 36, 0.98))',
      }}
      role="region"
      aria-label={t('Demo rapida del mini-game', 'Quick mini-game demo')}
    >
      <div className="row-between" style={{ inlineSize: '100%' }}>
        <span className="pill" style={{ background: '#9D4EDD', color: '#fff', fontSize: '0.7rem' }}>
          🎬 {t('MINI-DEMO AUTO', 'AUTO MINI-DEMO')}
        </span>
        <span className="muted" style={{ fontSize: '0.72rem', fontWeight: 700 }}>
          {title}
        </span>
      </div>

      {/* Animated miniature gameplay simulation specific to each of the 8 mini-game types */}
      <div
        style={{
          position: 'relative',
          inlineSize: '100%',
          minBlockSize: 112,
          borderRadius: 14,
          border: '2.5px solid rgba(255,255,255,0.2)',
          background: 'rgba(5, 11, 24, 0.85)',
          display: 'grid',
          placeItems: 'center',
          padding: 10,
          overflow: 'clip',
        }}
      >
        {type === 'trova_differenza' && (
          <div className="row" style={{ gap: 16, fontSize: '1.9rem' }}>
            <div style={{ padding: '6px 10px', borderRadius: 10, background: '#1d5e3a' }}>🎄 ⭐ 🔴</div>
            <div style={{ padding: '6px 10px', borderRadius: 10, background: '#1d5e3a', position: 'relative' }}>
              🎄 ⭐{' '}
              <span
                style={{
                  display: 'inline-block',
                  padding: '0 3px',
                  borderRadius: 8,
                  outline: step >= 1 ? '3px solid #42c97d' : 'none',
                  transform: step >= 1 ? 'scale(1.22)' : 'scale(1)',
                  transition: 'all 220ms ease',
                }}
              >
                {step >= 1 ? '✅' : '🔵'}
              </span>
              <span aria-hidden="true" style={{ position: 'absolute', bottom: -10, right: 6, fontSize: '1.25rem' }}>
                {step >= 1 ? '👆' : ''}
              </span>
            </div>
          </div>
        )}

        {type === 'sudoku' && (
          <div className="col center" style={{ gap: 6 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 34px)', gap: 4, fontSize: '1.1rem' }}>
              {['🎁', step >= 2 ? '⭐' : '?', '🎄', '🔔'].map((sym, i) => (
                <div
                  key={i}
                  style={{
                    blockSize: 34,
                    borderRadius: 8,
                    background: i === 1 && step >= 1 ? '#F4C430' : '#1e3a68',
                    color: '#0A1428',
                    display: 'grid',
                    placeItems: 'center',
                    fontWeight: 900,
                    border: i === 1 ? '2px solid #FFE98A' : '1px solid rgba(255,255,255,0.2)',
                  }}
                >
                  {sym}
                </div>
              ))}
            </div>
            <div className="row" style={{ gap: 6, fontSize: '0.82rem' }}>
              <span className="pill" style={{ background: step === 1 ? '#F4C430' : '#1e3a68', color: step === 1 ? '#0A1428' : '#fff' }}>
                ⭐ {step === 1 ? '👆' : ''}
              </span>
              <span style={{ color: '#42c97d', fontWeight: 700 }}>
                {step >= 2 ? t('Riga OK!', 'Row OK!') : t('Riempi "?"', 'Fill "?"')}
              </span>
            </div>
          </div>
        )}

        {type === 'sequenza' && (
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            {[
              { label: '1966', done: step >= 1 },
              { label: '1994', done: step >= 2 },
              { label: '2009', done: false },
            ].map((it, idx) => (
              <div
                key={it.label}
                className="pill"
                style={{
                  background: it.done ? '#2A9D5C' : '#1e3a68',
                  border: `2px solid ${it.done ? '#FFE98A' : '#0A1428'}`,
                  padding: '6px 12px',
                  fontSize: '0.88rem',
                  transform: it.done ? 'scale(1.08)' : 'scale(1)',
                  transition: 'all 220ms ease',
                }}
              >
                {it.done ? `${idx + 1}° ✓` : it.label} {step === idx ? '👆' : ''}
              </div>
            ))}
          </div>
        )}

        {type === 'indovina_chi' && (
          <div className="col center" style={{ gap: 6 }}>
            <div className="pill" style={{ background: '#3A56D4', fontSize: '0.78rem' }}>
              💡 {t('“Ruba 10 punti…”', '“Steals 10 points…”')}
            </div>
            <div className="row" style={{ gap: 10, fontSize: '1.6rem' }}>
              <span style={{ opacity: 0.45 }}>🎅</span>
              <span
                style={{
                  padding: '2px 8px',
                  borderRadius: 12,
                  border: step >= 1 ? '3px solid #42c97d' : '2px solid transparent',
                  background: step >= 1 ? 'rgba(66,201,125,0.28)' : 'transparent',
                }}
              >
                🐨 {step >= 1 ? '👆' : ''}
              </span>
              <span style={{ opacity: 0.45 }}>🦌</span>
            </div>
          </div>
        )}

        {type === 'uno' && (
          <div className="row" style={{ gap: 12, alignItems: 'center' }}>
            <div style={{ inlineSize: 44, blockSize: 60, borderRadius: 10, background: '#D62839', border: '3px solid #fff', display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: '1.2rem' }}>
              5
            </div>
            <span style={{ fontSize: '1.2rem' }}>←</span>
            <div
              style={{
                inlineSize: 44,
                blockSize: 60,
                borderRadius: 10,
                background: '#1D6FD6',
                border: `3px solid ${step >= 1 ? '#FFE98A' : '#fff'}`,
                display: 'grid',
                placeItems: 'center',
                fontWeight: 900,
                fontSize: '1.2rem',
                transform: step >= 1 ? 'translateX(-14px) scale(1.12)' : 'scale(1)',
                transition: 'all 250ms ease',
              }}
            >
              5
            </div>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#42c97d' }}>
              {step >= 1 ? 'MATCH! ✓' : t('Colore / Numero', 'Color / Number')}
            </span>
          </div>
        )}

        {type === 'puzzle' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 38px)', gap: 4 }}>
            {(step >= 1 ? ['1', '2', '3', '4', '5', '6'] : ['2', '1', '3', '4', '5', '6']).map((n, i) => (
              <div
                key={i}
                style={{
                  blockSize: 34,
                  borderRadius: 8,
                  background: i < 2 ? (step >= 1 ? '#2A9D5C' : '#F4A261') : '#1e3a68',
                  display: 'grid',
                  placeItems: 'center',
                  fontWeight: 900,
                  border: i < 2 ? '2px solid #FFE98A' : '1px solid rgba(255,255,255,0.2)',
                }}
              >
                {n}
                {step === 0 && i === 0 ? '👆' : ''}
              </div>
            ))}
          </div>
        )}

        {type === 'impiccato' && (
          <div className="col center" style={{ gap: 6 }}>
            <div style={{ fontSize: '1.35rem', letterSpacing: '0.28em', fontWeight: 900, color: '#FFE98A' }}>
              {step === 0 ? 'S _ _ _ _' : step === 1 ? 'S _ O _ _' : 'S N O W ✓'}
            </div>
            <div className="row" style={{ gap: 6 }}>
              {['S', 'N', 'O', 'W'].map((l, idx) => (
                <span
                  key={l}
                  className="pill"
                  style={{
                    background: step >= idx ? '#2A9D5C' : '#1e3a68',
                    padding: '3px 8px',
                    fontSize: '0.78rem',
                  }}
                >
                  {l}
                </span>
              ))}
            </div>
          </div>
        )}

        {type === 'crucipuzzle' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 34px)', gap: 4, fontWeight: 900 }}>
            {['S', 'N', 'O', 'W', 'X', 'A', 'T', 'B'].map((ch, i) => {
              const hi = i < 4 && (step === 0 ? i === 0 : step === 1 ? i === 0 || i === 3 : true);
              return (
                <div
                  key={i}
                  style={{
                    blockSize: 32,
                    borderRadius: 7,
                    background: hi ? '#2A9D5C' : '#1e3a68',
                    border: hi ? '2px solid #FFE98A' : '1px solid rgba(255,255,255,0.16)',
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: '0.9rem',
                  }}
                >
                  {ch}
                  {step === 0 && i === 0 ? '👆' : step === 1 && i === 3 ? '👆' : ''}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <p style={{ fontSize: '0.8rem', fontWeight: 700, color: '#E6F0FF', lineHeight: 1.3 }}>
        {t(tip[type][0], tip[type][1])}
      </p>

      <div className="cb-countdown-bar" style={{ blockSize: 12 }}>
        <div
          className="cb-countdown-fill"
          style={{ inlineSize: `${Math.round(progress)}%`, background: 'linear-gradient(90deg, #9D4EDD, #FFE98A)' }}
        />
      </div>

      <button
        type="button"
        className="toy-btn toy-btn-gold"
        style={{ inlineSize: '100%', minBlockSize: 48, fontSize: '0.92rem' }}
        onClick={onDone}
      >
        ⏭️ {t('SALTA DEMO · GIOCA ORA!', 'SKIP DEMO · PLAY NOW!')}
      </button>
    </div>
  );
}
