import { useState } from 'react';
import { MANGA_SPECS, portraitUrl } from '../lib/constants';
import { haptics } from '../lib/haptics';
import { sfx } from '../lib/sfx';
import type { Character } from '../lib/types';

interface RulesGuideProps {
  characters: Character[];
  manaThreshold?: number;
  roundTimeSec?: number;
  quizzesPerRound?: number;
  includeMinigame?: boolean;
  onClose: () => void;
}

type GuideTab = 'gioco' | 'punti' | 'poteri' | 'minigame';

const MINIGAME_LIST = [
  ['🔎', 'Trova la differenza', 'Individua le differenze nascoste tra due scene natalizie.'],
  ['🔢', 'Sudoku', 'Completa la griglia senza ripetizioni in righe, colonne e blocchi.'],
  ['🧩', 'Ricostruisci sequenza', 'Riordina correttamente gli elementi nella giusta cronologia.'],
  ['🕵️', 'Indovina chi', 'Usa gli indizi e trova il personaggio misterioso della pista.'],
  ['🃏', 'UNO natalizio', 'Gioca la carta corretta per colore, numero o simbolo speciale.'],
  ['🖼️', 'Ricomponi il puzzle', 'Rimetti a posto i tasselli dello sfondo della tappa.'],
  ['🪢', "L'impiccato", 'Indovina la parola natalizia o pop prima di finire i tentativi.'],
  ['🔤', 'Crucipuzzle', 'Trova e seleziona tutte le parole nascoste nella griglia.'],
] as const;

export function RulesGuide({
  characters,
  manaThreshold = 10,
  roundTimeSec = 10,
  quizzesPerRound = 5,
  includeMinigame = true,
  onClose,
}: RulesGuideProps) {
  const [tab, setTab] = useState<GuideTab>('gioco');
  const maxRefund = Math.max(1, Math.min(Math.round((7 * manaThreshold) / 10), manaThreshold - 2));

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
      aria-label="Regolamento e guida di gioco"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cb-modal-sheet">
        <div className="toy-card col cb-phase-enter" style={{ gap: 10 }}>
          <div className="row-between">
            <h2 className="txt-outline" style={{ fontSize: '1.22rem', color: '#FFE98A' }}>
              📖 Guida &amp; Regolamento
            </h2>
            <button type="button" className="pill" onClick={onClose} aria-label="Chiudi guida">
              Chiudi ✕
            </button>
          </div>

          <div className="row" style={{ gap: 5, overflowX: 'auto' }}>
            {([
              ['gioco', '🎯 Gioco'],
              ['punti', '🏆 Punti'],
              ['poteri', '⚡ 7 Poteri'],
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
                <strong style={{ color: '#FFE98A' }}>🏁 Obiettivo</strong>
                <p>Arriva al traguardo con più punti <strong>🎁 PREMIO</strong> possibili! Le pedine Funko avanzano sulla pista natalizia dopo ogni manche.</p>
              </div>
              <div style={{ background: 'rgba(6,15,34,0.75)', borderRadius: 12, padding: 10 }}>
                <strong style={{ color: '#FFE98A' }}>🔁 Come funziona una manche</strong>
                <p>
                  Ogni manche prevede <strong>{quizzesPerRound} quiz consecutivi</strong> (timer base attuale: <strong>{roundTimeSec} s</strong>, modificabile dal Master per ogni manche)
                  {includeMinigame ? ' più 1 Mini-Game logico finale (da 30 s in su).' : '.'}
                </p>
              </div>
              <div style={{ background: 'rgba(6,15,34,0.75)', borderRadius: 12, padding: 10 }}>
                <strong style={{ color: '#FFE98A' }}>⭐ Tappa Finale (×2)</strong>
                <p>Nell&apos;ultima tappa tutti giocano obbligatoriamente a livello <strong>ADVANCED</strong>, i punti <strong>PREMIO valgono il doppio (×2)</strong> e i MANAPOWER sono disattivati.</p>
              </div>
              <div style={{ background: 'rgba(6,15,34,0.75)', borderRadius: 12, padding: 10 }}>
                <strong style={{ color: '#7BDFF2' }}>🥁 Svelamento e Pista</strong>
                <p>La classifica è gestita solo dal Master: allo svelamento completo di ogni manche tornate automaticamente sulla pista per vedere i salti delle pedine!</p>
              </div>
            </div>
          )}

          {tab === 'punti' && (
            <div className="col" style={{ gap: 8, fontSize: '0.84rem', lineHeight: 1.4 }}>
              <div style={{ background: 'rgba(6,15,34,0.75)', borderRadius: 12, padding: 10 }}>
                <strong style={{ color: '#42c97d' }}>🍬 Minidoni (valgono per la manche)</strong>
                <ul style={{ margin: '6px 0 0 18px', display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <li><strong>BASIC:</strong> +0,5 minidono</li>
                  <li><strong>MEDIUM:</strong> +1 minidono</li>
                  <li><strong>ADVANCED:</strong> +3 minidoni</li>
                </ul>
                <p className="muted" style={{ fontSize: '0.76rem', marginTop: 4 }}>Se non scegli difficoltà in tempo, giochi automaticamente BASIC.</p>
              </div>
              <div style={{ background: 'rgba(6,15,34,0.75)', borderRadius: 12, padding: 10 }}>
                <strong style={{ color: '#FFE98A' }}>🎁 Punti PREMIO (classifica generale)</strong>
                <p>A fine manche i minidoni determinano l&apos;ordine di arrivo (parità: tempo totale più veloce). Si assegnano <strong>7 pt al 1°</strong> a scalare fino a <strong>1 pt all&apos;ultimo</strong>.</p>
              </div>
              <div style={{ background: 'rgba(6,15,34,0.75)', borderRadius: 12, padding: 10 }}>
                <strong style={{ color: '#c084fc' }}>⚡ Punti MANA POWER (merito velocità)</strong>
                <p>Chi completa la manche più rapidamente guadagna da <strong>7 a 3 MANA</strong>. Gli <strong>ultimi 2</strong> per minidoni non ricevono MANA.</p>
              </div>
            </div>
          )}

          {tab === 'poteri' && (
            <div className="col" style={{ gap: 8, fontSize: '0.82rem' }}>
              <div style={{ background: 'rgba(168,85,247,0.22)', border: '2px solid #c084fc', borderRadius: 12, padding: 8 }}>
                <strong>Soglia attiva: {manaThreshold} MANA</strong> · Usabile <strong>liberamente</strong> tra una manche e l&apos;altra (non durante quiz/mini-game né nella Finale). Max <strong>1 potere per pausa</strong>; ricarica scalata anti-loop (max +{maxRefund} MANA).
              </div>
              <div className="col" style={{ gap: 6 }}>
                {characters.map((c) => {
                  const sp = MANGA_SPECS[c.id];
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
                Ogni manche include un <strong>Mini-Game logico/manuale</strong> con scelta difficoltà (Basic / Medium / Advanced) e timer da <strong>30 s a 65 s</strong> in base alla complessità. Risolverlo assegna gli stessi minidoni del livello scelto!
              </div>
              <div className="col" style={{ gap: 5 }}>
                {MINIGAME_LIST.map(([emoji, name, desc]) => (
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
            HO CAPITO, SI GIOCA!
          </button>
        </div>
      </div>
    </div>
  );
}
