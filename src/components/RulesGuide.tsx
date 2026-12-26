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
  giftReverseThreshold = 4,
  giftReverseT2 = 8,
  giftReverseT3 = 12,
  roundTimeSec = 10,
  quizzesPerRound = 5,
  includeMinigame = true,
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
              ['poteri', t('⚡ 7 Poteri', '⚡ 7 Powers')],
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
                <strong style={{ color: '#FFE98A' }}>{t('🔁 Come funziona una manche', '🔁 How a round works')}</strong>
                <p>
                  {lang === 'en'
                    ? `Each round has ${quizzesPerRound} consecutive quizzes (base timer: ${roundTimeSec}s, adjustable by the host)${includeMinigame ? ' plus 1 logic mini-game (30s+ with quick auto-demo!).' : '.'} Starting from Question 2, the fastest correct player from the previous turn gets 7 seconds to pick the next topic (or mini-game) right from the center of the track — otherwise it is picked at random! Each closed answer stays visible for 7 seconds.`
                    : `Ogni manche prevede ${quizzesPerRound} quiz consecutivi (timer base attuale: ${roundTimeSec} s, modificabile dal Master)${includeMinigame ? ' più 1 Mini-Game logico finale (da 30 s in su con mini-demo!).' : '.'} Solo la 1ª domanda è casuale: poi chi risponde correttamente più velocemente ha 7 secondi per scegliere argomento (o mini-game) dal tabellone al centro della pista, altrimenti è casuale! Ogni risultato esatto resta visibile per 7 secondi.`}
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
                <strong style={{ color: '#7BDFF2' }}>{t('🥁 Svelamento e Pista', '🥁 Reveal & Track')}</strong>
                <p>
                  {t(
                    'La classifica è gestita solo dal Master: allo svelamento completo di ogni manche tornate automaticamente sulla pista per vedere i salti delle pedine!',
                    'Standings are controlled only by the host: once a round reveal finishes, everyone returns automatically to the track!',
                  )}
                </p>
              </div>
            </div>
          )}

          {tab === 'punti' && (
            <div className="col" style={{ gap: 8, fontSize: '0.84rem', lineHeight: 1.4 }}>
              <div style={{ background: 'rgba(6,15,34,0.75)', borderRadius: 12, padding: 10 }}>
                <strong style={{ color: '#42c97d' }}>{t('🎁 GIFT REVERSE (sostituisce i minidoni)', '🎁 GIFT REVERSE (round & bar points)')}</strong>
                <ul style={{ margin: '6px 0 0 18px', display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <li><strong>BASIC:</strong> {t('+0,5 GIFT REVERSE', '+0.5 GIFT REVERSE')}</li>
                  <li><strong>MEDIUM:</strong> {t('+1 GIFT REVERSE', '+1 GIFT REVERSE')}</li>
                  <li><strong>ADVANCED:</strong> {t('+3 GIFT REVERSE', '+3 GIFT REVERSE')}</li>
                </ul>
                <p className="muted" style={{ fontSize: '0.76rem', marginTop: 4 }}>
                  {lang === 'en'
                    ? `Starting from Round 2, trigger GIFT REVERSE whenever you reach a milestone on your bar (Tier 1: ${giftReverseThreshold} = swap 1 gift · Tier 2: ${giftReverseT2} = swap with 2 players · Tier 3: ${giftReverseT3} = swap with 3 players, 1 gift each). You pick targets directly on the track; the game freezes until the Host resumes and everyone resets to 0.`
                    : `Dalla 2ª manche puoi lanciare GIFT REVERSE raggiungendo una delle 3 tappe della barra (1ª soglia ${giftReverseThreshold}: scambi 1 regalo · 2ª soglia ${giftReverseT2}: 2 regali con 2 giocatori diversi · 3ª soglia ${giftReverseT3}: 3 regali con 3 giocatori diversi, 1 a testa). La scelta avviene direttamente sulla pista; il gioco resta congelato finché il Master riavvia e tutti ripartono da 0.`}
                </p>
              </div>
              <div style={{ background: 'rgba(6,15,34,0.75)', borderRadius: 12, padding: 10 }}>
                <strong style={{ color: '#FFE98A' }}>{t('🎁 Punti PREMIO (classifica generale)', '🎁 PRIZE Points (overall score)')}</strong>
                <p>
                  {t(
                    "A fine manche i punti GIFT REVERSE di manche determinano l'ordine di arrivo (parità: tempo totale più veloce). Si assegnano 7 pt al 1° a scalare fino a 1 pt all'ultimo.",
                    'Round GIFT REVERSE points rank each round (tiebreaker: faster total time). 1st place earns 7 PRIZE down to 1 PRIZE for last.',
                  )}
                </p>
              </div>
              <div style={{ background: 'rgba(6,15,34,0.75)', borderRadius: 12, padding: 10 }}>
                <strong style={{ color: '#c084fc' }}>{t('⚡ Punti MANA POWER (merito velocità)', '⚡ MANA POWER (speed bonus)')}</strong>
                <p>
                  {t(
                    'Chi completa la manche più rapidamente guadagna da 7 a 3 MANA. Gli ultimi 2 per GIFT REVERSE non ricevono MANA.',
                    'Fastest finishers earn 7 down to 3 MANA. The bottom 2 by GIFT REVERSE earn no MANA.',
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
                  const c = locCharacter(raw, lang);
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
                  'Ogni manche include un Mini-Game con mini-demo iniziale saltabile, difficoltà (Basic/Medium/Advanced) e timer da 30 a 65 s!',
                  'Each round includes a mini-game with a skippable auto-demo, difficulty choice (Basic/Medium/Advanced), and 30–65s timers!',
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
