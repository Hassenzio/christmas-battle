import { useState } from 'react';
import { MANGA_SPECS, portraitUrl } from '../lib/constants';
import { haptics } from '../lib/haptics';
import { sfx } from '../lib/sfx';
import type { Character, CharacterId, Game, MeInfo, Player } from '../lib/types';

interface PowerCardProps {
  game: Game;
  me: MeInfo;
  players: Player[];
  characters: Character[];
  onUsePower: (targets: string[], copiedPower?: CharacterId | null) => Promise<void>;
  onClose?: () => void;
}

const FREE_PHASES = new Set<Game['phase']>(['round_intro', 'round_results', 'overall_reveal', 'mana_window']);

export function PowerCard({
  game,
  me,
  players,
  characters,
  onUsePower,
  onClose,
}: PowerCardProps) {
  const myChar = characters.find((c) => c.id === me.character_id);
  const [copiedPower, setCopiedPower] = useState<CharacterId | null>(null);
  const [targets, setTargets] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const others = players.filter((p) => p.id !== me.id);
  const isHumberto = me.character_id === 'humberto';
  const effPower: CharacterId | null = isHumberto ? copiedPower : me.character_id;
  const effSpec = effPower ? MANGA_SPECS[effPower] : null;
  const rawNeedTargets = effSpec?.targetCount ?? 0;
  // FIX A6: per Roberto adatta il numero bersagli agli avversari reali in partite da 2-3 giocatori
  const needTargets = effPower === 'roberto' ? Math.min(3, others.length) : rawNeedTargets;

  const threshold = Math.max(6, game.mana_threshold ?? 10);
  const myPlayerObj = players.find((p) => p.id === me.id);
  const curRoundKey = `${game.stage}-${game.round}-${game.completed_rounds}`;
  const usedThisBreak = myPlayerObj?.power_used_round_key === curRoundKey;
  const canUsePhase = FREE_PHASES.has(game.phase) && game.stage < 6 && !game.paused;
  const hasMana = me.mana >= threshold;
  const targetsReady = targets.length === needTargets && (!isHumberto || copiedPower !== null);
  const canFire = canUsePhase && hasMana && !usedThisBreak && targetsReady && !busy;

  const toggleTarget = (id: string) => {
    haptics.light();
    sfx.tap();
    setTargets((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (needTargets === 1) return [id];
      if (prev.length >= needTargets) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const fire = async () => {
    setBusy(true);
    setErr(null);
    try {
      await onUsePower(targets, copiedPower);
      sfx.powerCharge();
      haptics.impact();
      setTargets([]);
      onClose?.();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Errore attivazione potere');
    } finally {
      setBusy(false);
    }
  };

  const manaSpec = MANGA_SPECS[me.character_id];

  return (
    <div
      className="toy-card col cb-phase-enter"
      style={{
        gap: 10,
        border: `3px solid ${hasMana ? '#FFE98A' : '#0A1428'}`,
        background: `radial-gradient(circle at 20% 0%, ${manaSpec.accentA}44 0%, rgba(11,29,58,0.96) 55%)`,
      }}
    >
      <div className="row-between">
        <span
          className="pill"
          style={{
            background: manaSpec.accentA,
            color: ['marco', 'angelo', 'salvatore'].includes(me.character_id) ? '#0A1428' : '#FFFFFF',
          }}
        >
          ⚡ MANA POWER · {me.mana} pt
        </span>
        {onClose && (
          <button type="button" className="pill" onClick={onClose} aria-label="Chiudi carta potere">
            Chiudi ✕
          </button>
        )}
      </div>

      <div className="col" style={{ gap: 4 }}>
        <div className="txt-outline" style={{ fontSize: '1.05rem', color: '#FFE98A', lineHeight: 1.15 }}>
          {myChar?.power_name}
        </div>
        <p style={{ fontSize: '0.86rem', color: '#E6F0FF' }}>{myChar?.power_desc}</p>
      </div>

      {/* Charge indicator */}
      <div className="col" style={{ gap: 4 }}>
        <div className="row-between" style={{ fontSize: '0.78rem', fontWeight: 700 }}>
          <span>Ricarica energia (attivo a {threshold}, costa {threshold})</span>
          <span style={{ color: hasMana ? '#FFE98A' : '#BDD2EE' }}>
            {hasMana ? 'PRONTO!' : `${me.mana}/${threshold}`}
          </span>
        </div>
        <div className={`mana-bar ${hasMana ? 'ready' : ''}`}>
          <div className={`mana-bar-fill ${hasMana ? 'charged' : ''}`} style={{ inlineSize: `${Math.min(100, (me.mana / threshold) * 100)}%` }} />
        </div>
      </div>

      {/* Free-activation availability pill */}
      {game.stage >= 6 ? (
        <div className="pill" style={{ alignSelf: 'center', background: '#334155' }}>
          🔒 Disattivato nella Tappa Finale
        </div>
      ) : usedThisBreak ? (
        <div className="pill" style={{ alignSelf: 'center', background: '#334155' }}>
          ✓ Già usato in questa pausa (riusabile dopo la prossima manche)
        </div>
      ) : canUsePhase && hasMana ? (
        <div className="pill" style={{ alignSelf: 'center', background: '#2A9D5C', color: '#fff' }}>
          ⚡ POTERE PRONTO — PUOI ATTIVARLO ORA!
        </div>
      ) : !canUsePhase ? (
        <div className="pill" style={{ alignSelf: 'center', background: '#334155' }}>
          🔒 Attivabile solo tra una manche e l&apos;altra
        </div>
      ) : null}

      {/* Humberto copies one of the other 6 powers */}
      {isHumberto && canUsePhase && hasMana && !usedThisBreak && (
        <div className="col" style={{ gap: 6 }}>
          <strong style={{ fontSize: '0.85rem', color: '#FFE98A' }}>1. Scegli quale potere duplicare:</strong>
          <div className="grid-3">
            {characters
              .filter((c) => c.id !== 'humberto')
              .map((c) => {
                const active = copiedPower === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      haptics.light();
                      sfx.tap();
                      setCopiedPower(c.id);
                      setTargets([]);
                    }}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 3,
                      padding: 6,
                      borderRadius: 14,
                      border: `3px solid ${active ? '#FFE98A' : '#0A1428'}`,
                      background: active ? `${c.color}` : 'rgba(6,15,34,0.75)',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                    }}
                  >
                    <img
                      src={portraitUrl(c.id)}
                      alt={c.short_name}
                      style={{ inlineSize: 40, blockSize: 40, borderRadius: '50%', border: '2px solid #0A1428' }}
                    />
                    <span>{c.short_name}</span>
                  </button>
                );
              })}
          </div>
        </div>
      )}

      {/* Direct target selector with Funko avatar buttons */}
      {needTargets > 0 && canUsePhase && hasMana && !usedThisBreak && (
        <div className="col" style={{ gap: 6 }}>
          <strong style={{ fontSize: '0.85rem', color: '#FFE98A' }}>
            {isHumberto ? '2. ' : ''}Scegli {needTargets === 1 ? '1 bersaglio' : `${needTargets} bersagli`} ({targets.length}/{needTargets}):
          </strong>
          <div className="grid-3">
            {others.map((p) => {
              const ch = characters.find((c) => c.id === p.character_id);
              const selected = targets.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleTarget(p.id)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 3,
                    padding: 6,
                    borderRadius: 14,
                    border: `3px solid ${selected ? '#FFE98A' : '#0A1428'}`,
                    background: selected ? '#D62839' : 'rgba(6,15,34,0.75)',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    transform: selected ? 'scale(1.04)' : undefined,
                  }}
                >
                  <img
                    src={portraitUrl(p.character_id)}
                    alt={ch?.short_name ?? p.character_id}
                    style={{
                      inlineSize: 46,
                      blockSize: 46,
                      borderRadius: '50%',
                      border: '2px solid #0A1428',
                      background: ch?.color,
                    }}
                  />
                  <span>{ch?.short_name}</span>
                  <span style={{ fontSize: '0.68rem', color: '#FFE98A' }}>🎁 {p.premio}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {err && (
        <div style={{ color: '#ff9aa2', fontSize: '0.85rem', fontWeight: 700 }} role="alert">
          {err}
        </div>
      )}

      <button
        type="button"
        className={`toy-btn toy-btn-purple ${canFire ? 'pulse-ready' : ''}`}
        disabled={!canFire}
        onClick={fire}
        style={{ inlineSize: '100%' }}
      >
        {usedThisBreak
          ? '✓ GIÀ USATO IN QUESTA PAUSA'
          : !canUsePhase
            ? 'ATTIVABILE A MANCHE FERMA'
            : !hasMana
              ? `SERVONO ${threshold} MANA (HAI ${me.mana})`
              : busy
                ? 'LANCIO...'
                : `⚡ LANCIA POTERE ORA! (-${threshold} MANA)`}
      </button>
    </div>
  );
}
