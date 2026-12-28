import { useEffect, useState } from 'react';
import type { MinigameType } from '../../../convex/minigameCatalog';
import { remainingMs } from '../../lib/clock';
import { useLang } from '../../lib/i18n';

interface MinigameDemoProps {
  type: MinigameType;
  title: string;
  tutorialMode?: boolean;
  deadline?: string | null;
  onDone?: () => void;
}

const DEMO_DURATION_MS = 9000;

export function MinigameDemo({
  type,
  title,
  tutorialMode = false,
  deadline = null,
  onDone,
}: MinigameDemoProps) {
  const { t } = useLang();
  const [step, setStep] = useState(0);
  const [progress, setProgress] = useState(100);
  const [secsLeft, setSecsLeft] = useState(9);

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const total = tutorialMode ? DEMO_DURATION_MS : reduce ? 2400 : 4500;
    const start = performance.now();

    const id = window.setInterval(() => {
      if (tutorialMode && deadline) {
        const r = remainingMs(deadline);
        const pct = Math.max(0, Math.min(100, (r / total) * 100));
        const elapsedRatio = Math.max(0, Math.min(0.999, 1 - r / total));
        setStep(Math.min(2, Math.floor(elapsedRatio * 3)));
        setProgress(pct);
        setSecsLeft(Math.max(0, Math.ceil(r / 1000)));
      } else {
        const elapsed = performance.now() - start;
        const left = Math.max(0, 100 - (elapsed / total) * 100);
        const elapsedRatio = Math.max(0, Math.min(0.999, elapsed / total));
        setStep(Math.min(2, Math.floor(elapsedRatio * 3)));
        setProgress(left);
        setSecsLeft(Math.max(0, Math.ceil((total - elapsed) / 1000)));
        if (elapsed >= total && !tutorialMode) {
          onDone?.();
        }
      }
    }, 100);

    return () => window.clearInterval(id);
  }, [type, tutorialMode, deadline, onDone]);

  const guide: Record<MinigameType, {
    observe: [string, string];
    action: [string, string];
    win: [string, string];
  }> = {
    trova_differenza: {
      observe: ['Confronta l’immagine IN ALTO con quella IN BASSO.', 'Compare the TOP scene with the BOTTOM scene.'],
      action: ['Tocca SOLO nella scena in basso gli oggetti cambiati.', 'Tap the changed objects in the BOTTOM scene only.'],
      win: ['Trova tutte le differenze prima dello scadere del tempo!', 'Find every difference before time runs out!'],
    },
    sudoku: {
      observe: ['Guarda righe, colonne e quadrati 2×2: nessun simbolo si ripete.', 'Check rows, columns and 2×2 boxes: no duplicate symbols.'],
      action: ['Prima scegli un simbolo in basso, poi tocca una casella vuota.', 'Pick a symbol below, then tap an empty cell.'],
      win: ['Completa tutta la griglia senza errori per vincere!', 'Fill the whole grid accurately to win!'],
    },
    sequenza: {
      observe: ['Leggi il criterio in alto (es. dal più vecchio al più recente).', 'Read the ordering rule at the top (e.g. oldest to newest).'],
      action: ['Tocca i tasselli UNO alla volta nell’ordine esatto.', 'Tap the tiles ONE by one in the exact right order.'],
      win: ['Completa tutta la sequenza dal 1° all’ultimo tassello!', 'Complete the entire sequence from 1st to last!'],
    },
    indovina_chi: {
      observe: ['Leggi con calma tutti gli indizi mostrati nella scheda.', 'Calmly read all the clues displayed in the card.'],
      action: ['Elimina i sospetti che non corrispondono e tocca il colpevole.', 'Rule out suspects that do not match and tap the match.'],
      win: ['Scegli il personaggio Funko corretto al primo tentativo!', 'Pick the right Funko character to win!'],
    },
    uno: {
      observe: ['Osserva la carta centrale (COLORE e NUMERO/SIMBOLO).', 'Look at the center card (COLOR and NUMBER/SYMBOL).'],
      action: ['Tocca una carta in mano con stesso colore o stesso valore.', 'Tap a card in hand matching its color or value.'],
      win: ['Gioca la catena richiesta di carte prima che finisca il tempo!', 'Play the required chain of cards before time runs out!'],
    },
    puzzle: {
      observe: ['Guarda dove dovrebbero trovarsi i pezzi dell’immagine.', 'Look at where each piece of the picture belongs.'],
      action: ['Tocca un primo tassello e poi un secondo per scambiarli.', 'Tap one tile and then a second tile to swap them.'],
      win: ['Riordina tutti i tasselli per ricomporre la figura!', 'Put every tile in place to restore the picture!'],
    },
    impiccato: {
      observe: ['Leggi l’indizio e conta quante lettere ha la parola.', 'Read the clue and count how many letters the word has.'],
      action: ['Tocca le lettere sulla tastiera: attenzione agli errori massimi!', 'Tap letters on the keyboard: watch your remaining tries!'],
      win: ['Scopri l’intera parola prima di esaurire i tentativi!', 'Reveal the whole word before running out of tries!'],
    },
    crucipuzzle: {
      observe: ['Leggi l’elenco delle parole nascoste sopra la griglia.', 'Check the hidden word list right above the grid.'],
      action: ['Tocca tutte le lettere che formano ciascuna parola.', 'Tap all the letters forming each hidden word.'],
      win: ['Trova tutte le parole dell’elenco per completare la sfida!', 'Find every word in the list to complete the challenge!'],
    },
  };

  const g = guide[type];
  const stepLabels: Array<{ badge: string; title: string; desc: string; color: string }> = [
    { badge: '1️⃣', title: t('OSSERVA', 'OBSERVE'), desc: t(g.observe[0], g.observe[1]), color: '#38BDF8' },
    { badge: '2️⃣', title: t('AZIONE', 'ACTION'), desc: t(g.action[0], g.action[1]), color: '#F4C430' },
    { badge: '3️⃣', title: t('COME VINCERE', 'HOW TO WIN'), desc: t(g.win[0], g.win[1]), color: '#42C97D' },
  ];

  return (
    <div
      className="col center cb-phase-enter"
      style={{
        gap: 10,
        padding: 12,
        borderRadius: 16,
        border: '3px solid #FFE98A',
        background: 'linear-gradient(180deg, rgba(16, 29, 64, 0.97), rgba(6, 15, 34, 0.98))',
      }}
      role="region"
      aria-label={t('Guida rapida del mini-game', 'Quick mini-game guide')}
    >
      <div className="row-between" style={{ inlineSize: '100%', gap: 6, flexWrap: 'wrap' }}>
        <span className="pill" style={{ background: '#9D4EDD', color: '#fff', fontSize: '0.72rem' }}>
          📖 {tutorialMode ? t('BRIEFING (0s PERSI!)', 'BRIEFING (0s LOST!)') : t('COME SI GIOCA', 'HOW TO PLAY')}
        </span>
        <span className="pill" style={{ background: '#0A1428', color: '#FFE98A', fontSize: '0.74rem' }}>
          {title} · {secsLeft}s
        </span>
      </div>

      {/* Calm visual example specific to each mini-game (slow 3s per step) */}
      <div
        style={{
          position: 'relative',
          inlineSize: '100%',
          minBlockSize: 104,
          borderRadius: 14,
          border: '2px solid rgba(255,255,255,0.2)',
          background: 'rgba(5, 11, 24, 0.88)',
          display: 'grid',
          placeItems: 'center',
          padding: 10,
          overflow: 'clip',
        }}
      >
        {type === 'trova_differenza' && (
          <div className="col center" style={{ gap: 6 }}>
            <div style={{ padding: '4px 12px', borderRadius: 8, background: '#1d5e3a', fontSize: '1.25rem' }}>
              <span style={{ fontSize: '0.68rem', marginRight: 6, color: '#fff' }}>{t('ALTO:', 'TOP:')}</span>
              🎄 ⭐ 🔴
            </div>
            <div style={{ padding: '4px 12px', borderRadius: 8, background: '#1d5e3a', fontSize: '1.25rem' }}>
              <span style={{ fontSize: '0.68rem', marginRight: 6, color: '#FFE98A' }}>{t('BASSO:', 'BOT:')}</span>
              🎄 ⭐{' '}
              <span
                style={{
                  display: 'inline-block',
                  padding: '0 4px',
                  borderRadius: 8,
                  outline: step >= 1 ? '3px solid #42c97d' : '2px dashed #FFE98A',
                  transition: 'all 450ms ease',
                }}
              >
                {step >= 2 ? '✅' : '🔵'}
              </span>
            </div>
          </div>
        )}

        {type === 'sudoku' && (
          <div className="col center" style={{ gap: 6 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 38px)', gap: 5, fontSize: '1.1rem' }}>
              {['🎁', step >= 2 ? '⭐' : '?', '🎄', '🔔'].map((sym, i) => (
                <div
                  key={i}
                  style={{
                    blockSize: 36,
                    borderRadius: 8,
                    background: i === 1 && step >= 1 ? '#F4C430' : '#1e3a68',
                    color: i === 1 && step >= 1 ? '#0A1428' : '#fff',
                    display: 'grid',
                    placeItems: 'center',
                    fontWeight: 900,
                    border: i === 1 ? '2.5px solid #FFE98A' : '1px solid rgba(255,255,255,0.2)',
                    transition: 'all 450ms ease',
                  }}
                >
                  {sym}
                </div>
              ))}
            </div>
            <span style={{ fontSize: '0.74rem', color: step >= 2 ? '#42c97d' : '#FFE98A', fontWeight: 700 }}>
              {step === 0
                ? t('Ogni riga vuole 4 simboli diversi', 'Each row needs 4 different symbols')
                : step === 1
                  ? t('Tocca ⭐ e poi "?"', 'Tap ⭐ then "?"')
                  : t('Riga completata! ✓', 'Row complete! ✓')}
            </span>
          </div>
        )}

        {type === 'sequenza' && (
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            {['1966', '1994', '2009'].map((label, idx) => {
              const done = step >= idx && (step > 0 || idx === 0);
              return (
                <div
                  key={label}
                  className="pill"
                  style={{
                    background: done ? '#2A9D5C' : '#1e3a68',
                    border: `2px solid ${done ? '#FFE98A' : '#0A1428'}`,
                    padding: '6px 12px',
                    fontSize: '0.88rem',
                    transition: 'all 450ms ease',
                  }}
                >
                  {done ? `${idx + 1}° ${label} ✓` : label}
                </div>
              );
            })}
          </div>
        )}

        {type === 'indovina_chi' && (
          <div className="col center" style={{ gap: 6 }}>
            <div className="pill" style={{ background: '#3A56D4', fontSize: '0.76rem' }}>
              💡 {t('Indizio: “Ha la coda e ruba punti”', 'Clue: “Steals points & loves fun”')}
            </div>
            <div className="row" style={{ gap: 14, fontSize: '1.55rem' }}>
              <span style={{ opacity: step >= 1 ? 0.3 : 0.85, transition: 'opacity 400ms' }}>🎅</span>
              <span
                style={{
                  padding: '2px 10px',
                  borderRadius: 12,
                  border: step >= 2 ? '3px solid #42c97d' : '2px solid transparent',
                  background: step >= 2 ? 'rgba(66,201,125,0.28)' : 'transparent',
                  transition: 'all 450ms ease',
                }}
              >
                🐨
              </span>
              <span style={{ opacity: step >= 1 ? 0.3 : 0.85, transition: 'opacity 400ms' }}>🦌</span>
            </div>
          </div>
        )}

        {type === 'uno' && (
          <div className="row" style={{ gap: 12, alignItems: 'center' }}>
            <div style={{ inlineSize: 44, blockSize: 58, borderRadius: 10, background: '#D62839', border: '3px solid #fff', display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: '1.2rem' }}>
              5
            </div>
            <span style={{ fontSize: '1.2rem', color: '#FFE98A' }}>←</span>
            <div
              style={{
                inlineSize: 44,
                blockSize: 58,
                borderRadius: 10,
                background: '#1D6FD6',
                border: `3px solid ${step >= 1 ? '#FFE98A' : '#fff'}`,
                display: 'grid',
                placeItems: 'center',
                fontWeight: 900,
                fontSize: '1.2rem',
                transition: 'all 450ms ease',
              }}
            >
              5
            </div>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: step >= 2 ? '#42c97d' : '#FFE98A' }}>
              {step >= 2 ? t('Stesso numero! ✓', 'Same number! ✓') : t('Colore o numero', 'Color or number')}
            </span>
          </div>
        )}

        {type === 'puzzle' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 42px)', gap: 5 }}>
            {(step >= 2 ? ['1', '2', '3', '4', '5', '6'] : ['2', '1', '3', '4', '5', '6']).map((n, i) => (
              <div
                key={i}
                style={{
                  blockSize: 34,
                  borderRadius: 8,
                  background: i < 2 ? (step >= 2 ? '#2A9D5C' : '#F4A261') : '#1e3a68',
                  display: 'grid',
                  placeItems: 'center',
                  fontWeight: 900,
                  border: i < 2 ? '2px solid #FFE98A' : '1px solid rgba(255,255,255,0.2)',
                  transition: 'all 450ms ease',
                }}
              >
                {n}
              </div>
            ))}
          </div>
        )}

        {type === 'impiccato' && (
          <div className="col center" style={{ gap: 6 }}>
            <div style={{ fontSize: '1.3rem', letterSpacing: '0.26em', fontWeight: 900, color: '#FFE98A' }}>
              {step === 0 ? '_ _ _ _' : step === 1 ? 'N _ _ E' : 'N E V E ✓'}
            </div>
            <div className="row" style={{ gap: 6 }}>
              {['N', 'E', 'V'].map((l, idx) => (
                <span key={l} className="pill" style={{ background: step >= idx ? '#2A9D5C' : '#1e3a68', padding: '3px 9px', fontSize: '0.78rem' }}>
                  {l}
                </span>
              ))}
            </div>
          </div>
        )}

        {type === 'crucipuzzle' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 36px)', gap: 4, fontWeight: 900 }}>
            {['N', 'E', 'V', 'E', 'X', 'A', 'T', 'B'].map((ch, i) => {
              const hi = i < 4 && (step === 0 ? i === 0 : step === 1 ? i <= 2 : true);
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
                    transition: 'all 450ms ease',
                  }}
                >
                  {ch}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Explicit 3-step instructions (always all 3 readable, current step highlighted!) */}
      <div className="col" style={{ gap: 6, inlineSize: '100%' }}>
        {stepLabels.map((st, idx) => {
          const active = idx === step;
          return (
            <div
              key={st.title}
              className="row"
              style={{
                gap: 8,
                padding: '7px 10px',
                borderRadius: 11,
                border: `2px solid ${active ? st.color : 'rgba(255,255,255,0.12)'}`,
                background: active ? 'rgba(255,255,255,0.1)' : 'rgba(5,12,28,0.65)',
                opacity: active ? 1 : 0.78,
                transition: 'all 300ms ease',
                textAlign: 'left',
              }}
            >
              <span style={{ fontSize: '1.15rem', flexShrink: 0 }}>{st.badge}</span>
              <div style={{ minInlineSize: 0 }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 900, color: st.color, letterSpacing: '0.04em' }}>
                  {st.title}
                </div>
                <div style={{ fontSize: '0.76rem', color: '#E6F0FF', lineHeight: 1.25 }}>
                  {st.desc}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="cb-countdown-bar" style={{ blockSize: 24 }}>
        <div
          className="cb-countdown-fill"
          style={{ inlineSize: `${Math.round(progress)}%`, background: 'linear-gradient(90deg, #38BDF8, #F4C430, #42C97D)' }}
        />
        <span className="cb-countdown-label">
          {tutorialMode
            ? t(`Il timer parte tra ${secsLeft} s (tempo pieno!)`, `Game timer starts in ${secsLeft} s (full time!)`)
            : t(`Inizio tra ${secsLeft} s`, `Starting in ${secsLeft} s`)}
        </span>
      </div>

      {!tutorialMode && onDone && (
        <button
          type="button"
          className="toy-btn toy-btn-gold"
          style={{ inlineSize: '100%', minBlockSize: 46, fontSize: '0.88rem' }}
          onClick={onDone}
        >
          ✓ {t('HO CAPITO · GIOCA ORA!', 'GOT IT · PLAY NOW!')}
        </button>
      )}
    </div>
  );
}
