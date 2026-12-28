import { useState } from 'react';
import { portraitUrl } from '../lib/constants';
import { haptics } from '../lib/haptics';
import { locCharacter, locMangaSpec, useLang } from '../lib/i18n';
import { sfx } from '../lib/sfx';
import type { Character } from '../lib/types';

interface RulesGuideProps {
  characters: Character[];
  manaThreshold?: number;
  giftReverseThreshold?: number;
  giftReverseT2?: number;
  giftReverseT3?: number;
  roundTimeSec?: number;
  quizzesPerRound?: number;
  includeMinigame?: boolean;
  onClose: () => void;
}

type GuideTab = 'gioco' | 'punti' | 'poteri' | 'minigame';

const MINIGAME_LIST_IT = [
  ['🔎', 'Trova la differenza', 'Individua le differenze nascoste tra due scene natalizie.'],
  ['🔢', 'Sudoku', 'Completa la griglia senza ripetizioni in righe, colonne e blocchi.'],
  ['🧩', 'Ricostruisci sequenza', 'Riordina correttamente gli elementi nella giusta cronologia.'],
  ['🕵️', 'Indovina chi', 'Usa gli indizi e trova il personaggio misterioso della pista.'],
  ['🃏', 'UNO natalizio', 'Gioca la carta corretta per colore, numero o simbolo speciale.'],
  ['🖼️', 'Ricomponi il puzzle', 'Rimetti a posto i tasselli dello sfondo della tappa.'],
  ['🪢', "L'impiccato", 'Indovina la parola natalizia o pop prima di finire i tentativi.'],
  ['🔤', 'Crucipuzzle', 'Trova e seleziona tutte le parole nascoste nella griglia.'],
] as const;

const MINIGAME_LIST_EN = [
  ['🔎', 'Spot the Difference', 'Find hidden differences between two holiday scenes.'],
  ['🔢', 'Sudoku', 'Complete the grid with no repeats in any row, column, or box.'],
  ['🧩', 'Rebuild the Sequence', 'Sort the items into their exact chronological order.'],
  ['🕵️', 'Guess Who', 'Read the clues to identify the mystery Funko character.'],
  ['🃏', 'Holiday UNO', 'Play cards matching color, number, or special symbol.'],
  ['🖼️', 'Tile Puzzle', 'Swap tiles until the stage backdrop image is complete.'],
  ['🪢', 'Hangman', 'Guess the holiday or pop word before running out of tries.'],
  ['🔤', 'Word Search', 'Find and select every hidden word inside the grid.'],
] as const;

export function RulesGuide({
  characters,
  manaThreshold = 10,
  onClose,
}: RulesGuideProps) {
  const { lang, t } = useLang();
  const [tab, setTab] = useState<GuideTab>('gioco');
  const maxRefund = Math.max(1, Math.min(Math.round((7 * manaThreshold) / 10), manaThreshold - 2));
  const minigameList = lang === 'en' ? MINIGAME_LIST_EN : MINIGAME_LIST_IT;

  const switchTab = (next: GuideTab) => {
    haptics.light();
    sfx.tap();
    setTab(next);
  };

  return (
    <div
      className="cb-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={t('Regolamento e guida di gioco', 'Rules and game guide')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cb-modal-sheet">
        <div className="toy-card col cb-phase-enter" style={{ gap: 10 }}>
          <div className="row-between">
            <h2 className="txt-outline" style={{ fontSize: '1.22rem', color: '#FFE98A' }}>
              📖 {t('Guida & Regolamento', 'Rules & Guide')}
            </h2>
            <button type="button" className="pill" onClick={onClose} aria-label={t('Chiudi guida', 'Close guide')}>
              {t('Chiudi ✕', 'Close ✕')}
            </button>
          </div>

          <div className="row" style={{ gap: 5, overflowX: 'auto' }}>
            {([
              ['gioco', t('🎯 Gioco', '🎯 Game')],
              ['punti', t('🏆 Punti', '🏆 Scoring')],
              ['poteri', t('⚡ Poteri', '⚡ Powers')],
              ['minigame', '🎮 Mini-Game'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => switchTab(id)}
                className="pill"
                style={{
                  minBlockSize: 38,
                  paddingInline: 10,
                  background: tab === id ? '#F4C430' : 'rgba(255,255,255,0.1)',
                  color: tab === id ? '#0A1428' : '#fff',
                  fontSize: '0.76rem',
                  whiteSpace: 'nowrap',
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'gioco' && (
            <div className="col" style={{ gap: 8, fontSize: '0.84rem', lineHeight: 1.4 }}>
              <div style={{ background: 'rgba(6,15,34,0.75)', borderRadius: 12, padding: 10 }}>
                <strong style={{ color: '#FFE98A' }}>{t('🏁 Obiettivo', '🏁 Goal')}</strong>
                <p>
                  {t(
                    'Arriva al traguardo con più punti PREMIO possibili! Le pedine Funko avanzano sulla pista natalizia dopo ogni manche.',
                    'Reach the finish line with the most PRIZE points! Funko pawns advance along the holiday track after every round.',
                  )}
                </p>
              </div>
              <div style={{ background: 'rgba(6,15,34,0.75)', borderRadius: 12, padding: 10 }}>
                <strong style={{ color: '#FFE98A' }}>{t('🛷 Opening: Slitta di Babbo Natale', "🛷 Opening: Santa's Sleigh")}</strong>
                <p>
                  {t(
                    'Dopo la scelta della pedina parte un countdown di 5 secondi e un rompicapo veloce per far decollare la slitta! Ordine per esattezza e velocità: 1° +3 🎁, 2° e 3° +2 🎁, tutti gli altri +1 🎁 con relativo vantaggio iniziale sulla pista.',
                    "After picking pawns, a 5-second countdown kicks off a quick puzzle to launch Santa's sleigh! Ranked by accuracy and speed: 1st +3 🎁, 2nd & 3rd +2 🎁, everyone else +1 🎁 with a head start on the track.",
                  )}
                </p>
              </div>
              <div style={{ background: 'rgba(6,15,34,0.75)', borderRadius: 12, padding: 10 }}>
                <strong style={{ color: '#FFE98A' }}>{t('🔁 Come funziona una manche (23 argomenti)', '🔁 How a round works (23 topics)')}</strong>
                <p>
                  {lang === 'en'
                    ? `At the start of each round, the leader (Opening winner in Round 1, #1 Overall afterwards) picks 6 topics from all 23 categories! Inside the round, from Question 2 onward, priority goes: Correct → Highest Level (ADV > MED > BAS) → Fastest time (7s to pick among remaining topics or 8 mini-games). Every mini-game shows a calm 3-step tutorial BEFORE its timer starts!`
                    : `A inizio manche il leader (vincitore Opening Slitta in Manche 1, 1° in Classifica Generale dalla 2ª) sceglie 6 argomenti tra tutte le 23 categorie! Dentro la manche, dal 2° turno, sceglie chi fa meglio secondo: Corretto → Livello più alto (ADV > MED > BAS) → Più veloce (7 s). Ogni mini-game mostra una guida chiara a 3 step PRIMA che parta il timer!`}
                </p>
              </div>
              <div style={{ background: 'rgba(6,15,34,0.75)', borderRadius: 12, padding: 10 }}>
                <strong style={{ color: '#FFE98A' }}>{t('⭐ Tappa Finale (×2)', '⭐ Final Stage (×2)')}</strong>
                <p>
                  {t(
                    "Nell'ultima tappa tutti giocano obbligatoriamente a livello ADVANCED, i punti PREMIO valgono il doppio (×2) e i MANAPOWER sono disattivati.",
                    'In the Final Stage everyone plays ADVANCED, PRIZE points count double (×2), and MANAPOWER is disabled.',
                  )}
                </p>
              </div>
              <div style={{ background: 'rgba(6,15,34,0.75)', borderRadius: 12, padding: 10 }}>
                <strong style={{ color: '#7BDFF2' }}>{t('🥁 Proclamazione e Pista', '🥁 Standings & Track')}</strong>
                <p>
                  {t(
                    'La classifica è gestita solo dal Master: al termine dell’annuncio completo di ogni manche tornate automaticamente sulla pista per vedere i salti delle pedine!',
                    'Standings are controlled only by the host: once a round announcement finishes, everyone returns automatically to the track!',
                  )}
                </p>
              </div>
            </div>
          )}

          {tab === 'punti' && (
            <div className="col" style={{ gap: 8, fontSize: '0.84rem', lineHeight: 1.4 }}>
              <div style={{ background: 'rgba(6,15,34,0.75)', borderRadius: 12, padding: 10 }}>
                <strong style={{ color: '#FFE98A' }}>{t('🎁 PUNTI PREMIO (Vittoria & Pista)', '🎁 PRIZE POINTS (Win & Track)')}</strong>
                <p>
                  {t(
                    'Solo chi risponde CORRETTO guadagna PREMIO (errata/scaduta = 0). Base livello + bonus velocità tra i soli corretti (Finale ×2):',
                    'Only CORRECT answers earn PRIZE points (wrong/timeout = 0). Level base + speed bonus among correct answers (Final ×2):',
                  )}
                </p>
                <ul style={{ margin: '6px 0 0 18px', display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <li><strong>BASIC:</strong> +2 🎁 · <strong>MEDIUM:</strong> +4 🎁 · <strong>ADVANCED:</strong> +7 🎁</li>
                  <li><strong>{t('Bonus velocità (tra corretti):', 'Speed bonus (correct only):')}</strong> 1° +3 · 2° +2 · 3° +1 🎁 {t('(scalato in Modalità Custom)', '(scaled in Custom Mode)')}</li>
                </ul>
              </div>
              <div style={{ background: 'rgba(6,15,34,0.75)', borderRadius: 12, padding: 10 }}>
                <strong style={{ color: '#c084fc' }}>{t('⚡ PUNTI MANA (solo risposte corrette)', '⚡ MANA POINTS (correct answers only)')}</strong>
                <p>
                  {t(
                    'Distribuiti solo tra chi risponde giusto, dal più veloce al meno veloce: 1° +4 ⚡ · 2° +3 ⚡ · 3° +2 ⚡ · dal 4° corretto +1 ⚡ (scalato in Modalità Custom).',
                    'Awarded only to correct players ordered fastest to slowest: 1st +4 ⚡ · 2nd +3 ⚡ · 3rd +2 ⚡ · 4th+ correct +1 ⚡ (scaled in Custom Mode).',
                  )}
                </p>
              </div>
              <div style={{ background: 'rgba(6,15,34,0.75)', borderRadius: 12, padding: 10 }}>
                <strong style={{ color: '#42c97d' }}>{t('🔄 GIFT REVERSE (Streak consecutiva)', '🔄 GIFT REVERSE (Streak bar)')}</strong>
                <p>
                  {t(
                    'Ogni risposta corretta consecutiva carica il segmento in corso (L1=100%, L2=200%, L3=300%). In caso di errore si azzera SOLO il segmento non completato! Quando lo lanci azzeri la tua barra, scegli 1 avversario e rubi SOLO PREMIO oppure SOLO MANA: L1 (5🎁 o 4⚡) · L2 (10🎁 o 7⚡) · L3 (15🎁 o 10⚡).',
                    'Each consecutive correct answer charges your current segment (L1=100%, L2=200%, L3=300%). A wrong answer resets ONLY the incomplete segment! When launched, only YOUR bar resets; pick 1 rival and steal PRIZE only OR MANA only: L1 (5🎁 or 4⚡) · L2 (10🎁 or 7⚡) · L3 (15🎁 or 10⚡).',
                  )}
                </p>
              </div>
            </div>
          )}

          {tab === 'poteri' && (
            <div className="col" style={{ gap: 8, fontSize: '0.82rem' }}>
              <div style={{ background: 'rgba(168,85,247,0.22)', border: '2px solid #c084fc', borderRadius: 12, padding: 8 }}>
                {lang === 'en'
                  ? `Active threshold: ${manaThreshold} MANA · Cast freely between rounds (not during quizzes/mini-games or Finale). Max 1 power per break; anti-loop refund capped at +${maxRefund} MANA.`
                  : `Soglia attiva: ${manaThreshold} MANA · Usabile liberamente tra una manche e l'altra (non durante quiz/mini-game né nella Finale). Max 1 potere per pausa; ricarica scalata anti-loop (max +${maxRefund} MANA).`}
              </div>
              <div className="col" style={{ gap: 6 }}>
                {characters.map((raw) => {
                  const c = locCharacter(raw, lang, manaThreshold);
                  const sp = locMangaSpec(c.id, lang);
                  return (
                    <div
                      key={c.id}
                      className="row"
                      style={{
                        background: 'rgba(6,15,34,0.8)',
                        borderRadius: 12,
                        borderLeft: `5px solid ${sp.accentA}`,
                        padding: '7px 9px',
                        alignItems: 'flex-start',
                      }}
                    >
                      <img
                        src={portraitUrl(c.id)}
                        alt={c.short_name}
                        style={{ inlineSize: 38, blockSize: 38, borderRadius: '50%', background: c.color, border: '2px solid #0A1428', flexShrink: 0 }}
                      />
                      <div className="grow" style={{ lineHeight: 1.3 }}>
                        <div style={{ fontWeight: 800, color: sp.accentB }}>
                          {c.short_name} · {sp.tagline}
                        </div>
                        <div style={{ fontSize: '0.76rem', color: '#E6F0FF' }}>{c.power_desc}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'minigame' && (
            <div className="col" style={{ gap: 7, fontSize: '0.82rem' }}>
              <div style={{ background: 'rgba(157,78,221,0.22)', border: '2px solid #c77dff', borderRadius: 12, padding: 8 }}>
                {t(
                  'Ogni manche include un Mini-Game preceduto da una guida chiara a 3 step (9 s a timer fermo), scelta difficoltà (Basic/Medium/Advanced) e timer da 30 a 65 s! Assegna PREMIO, MANA (in ordine di velocità tra chi risolve) e carica GIFT REVERSE.',
                  'Each round includes a mini-game preceded by a calm 3-step guide (9s before timer starts), difficulty choice (Basic/Medium/Advanced), and 30–65s timers! Awards PRIZE, MANA (by speed among solvers), and GIFT REVERSE charge.',
                )}
              </div>
              <div className="col" style={{ gap: 5 }}>
                {minigameList.map(([emoji, name, desc]) => (
                  <div key={name} className="row" style={{ background: 'rgba(6,15,34,0.75)', borderRadius: 11, padding: '6px 9px', alignItems: 'center' }}>
                    <span style={{ fontSize: '1.35rem', flexShrink: 0 }} aria-hidden="true">{emoji}</span>
                    <div className="grow" style={{ lineHeight: 1.25 }}>
                      <strong style={{ color: '#FFE98A' }}>{name}</strong>
                      <div className="muted" style={{ fontSize: '0.74rem' }}>{desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button type="button" className="toy-btn toy-btn-gold" style={{ inlineSize: '100%' }} onClick={onClose}>
            {t('HO CAPITO, SI GIOCA!', "GOT IT, LET'S PLAY!")}
          </button>
        </div>
      </div>
    </div>
  );
}
