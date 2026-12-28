import { useState } from 'react';
import { portraitUrl } from '../lib/constants';
import { haptics } from '../lib/haptics';
import { locCharacter, locMangaSpec, useLang } from '../lib/i18n';
import { sfx } from '../lib/sfx';
import type { Character, CharacterId, Game, MeInfo, Player } from '../lib/types';

interface PowerCardProps {
  game: Game;
  me: MeInfo;
  players: Player[];
  characters: Character[];
  onUsePower: (targets: string[], copiedPower?: CharacterId | null) => Promise<void>;
  onTestPower?: (targets: string[], copiedPower?: CharacterId | null) => void;
  onClose?: () => void;
}

const FREE_PHASES = new Set<Game['phase']>(['round_intro', 'round_results', 'overall_reveal', 'mana_window']);

export function PowerCard({
  game,
  me,
  players,
  characters,
  onUsePower,
  onTestPower,
  onClose,
}: PowerCardProps) {
  const { lang, t } = useLang();
  const threshold = Math.max(6, Math.min(25, game.mana_threshold ?? 10));
  const rawMyChar = characters.find((c) => c.id === me.character_id);
  const myChar = rawMyChar ? locCharacter(rawMyChar, lang, threshold) : undefined;
  const [copiedPower, setCopiedPower] = useState<CharacterId | null>(null);
  const [targets, setTargets] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const others = players.filter((p) => p.id !== me.id);
  const isHumberto = me.character_id === 'humberto';
  const effPower: CharacterId | null = isHumberto ? copiedPower : me.character_id;
  const effSpec = effPower ? locMangaSpec(effPower, lang) : null;
  const rawNeedTargets =
    effPower && effPower.startsWith('custom_')
      ? (characters.find((c) => c.id === effPower)?.target_count ?? 0)
      : (effSpec?.targetCount ?? 0);
  // Per Roberto ed Enzo adatta il numero bersagli agli avversari reali in partite da 2-3 giocatori
  const needTargets =
    effPower === 'roberto' || effPower === 'enzo'
      ? Math.min(3, others.length)
      : Math.min(rawNeedTargets, others.length);
  const myPlayerObj = players.find((p) => p.id === me.id);
  const curRoundKey = `break-${game.completed_rounds}`;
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
      setErr(e instanceof Error ? e.message : t('Errore attivazione potere', 'Power activation error'));
    } finally {
      setBusy(false);
    }
  };

  const manaSpec = locMangaSpec(me.character_id, lang);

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
          <button type="button" className="pill" onClick={onClose} aria-label={t('Chiudi carta potere', 'Close power card')}>
            {t('Chiudi ✕', 'Close ✕')}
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
          <span>{t(`Ricarica energia (attivo a ${threshold}, costa ${threshold})`, `Energy charge (unlocks at ${threshold}, costs ${threshold})`)}</span>
          <span style={{ color: hasMana ? '#FFE98A' : '#BDD2EE' }}>
            {hasMana ? t('PRONTO!', 'READY!') : `${me.mana}/${threshold}`}
          </span>
        </div>
        <div className={`mana-bar ${hasMana ? 'ready' : ''}`}>
          <div className={`mana-bar-fill ${hasMana ? 'charged' : ''}`} style={{ inlineSize: `${Math.min(100, (me.mana / threshold) * 100)}%` }} />
        </div>
      </div>

      {/* Free-activation availability pill */}
      {game.stage >= 6 ? (
        <div className="pill" style={{ alignSelf: 'center', background: '#334155' }}>
          🔒 {t('Disattivato nella Tappa Finale', 'Disabled in the Final Stage')}
        </div>
      ) : usedThisBreak ? (
        <div className="pill" style={{ alignSelf: 'center', background: '#334155' }}>
          ✓ {t('Già usato in questa pausa (riusabile dopo la prossima manche)', 'Already used this break (ready after next round)')}
        </div>
      ) : canUsePhase && hasMana ? (
        <div className="pill" style={{ alignSelf: 'center', background: '#2A9D5C', color: '#fff' }}>
          ⚡ {t('POTERE PRONTO — PUOI ATTIVARLO ORA!', 'POWER READY — ACTIVATE NOW!')}
        </div>
      ) : !canUsePhase ? (
        <div className="pill" style={{ alignSelf: 'center', background: '#334155' }}>
          🔒 {t("Attivabile solo tra una manche e l'altra", 'Usable only between rounds')}
        </div>
      ) : null}

      {/* Humberto copies one of the other 6 powers */}
      {isHumberto && canUsePhase && hasMana && !usedThisBreak && (
        <div className="col" style={{ gap: 6 }}>
          <strong style={{ fontSize: '0.85rem', color: '#FFE98A' }}>
            {t('1. Scegli quale potere duplicare:', '1. Pick a power to duplicate:')}
          </strong>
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
                      src={portraitUrl(c.id, c)}
                      alt={c.short_name}
                      style={{ inlineSize: 40, blockSize: 40, borderRadius: '50%', border: '2px solid #0A1428', objectFit: 'cover' }}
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
            {isHumberto ? '2. ' : ''}{t(
              `Scegli ${needTargets === 1 ? '1 bersaglio' : `${needTargets} bersagli`} (${targets.length}/${needTargets}):`,
              `Pick ${needTargets === 1 ? '1 target' : `${needTargets} targets`} (${targets.length}/${needTargets}):`,
            )}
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
                    src={portraitUrl(p.character_id, ch)}
                    alt={ch?.short_name ?? p.character_id}
                    style={{
                      inlineSize: 46,
                      blockSize: 46,
                      borderRadius: '50%',
                      border: '2px solid #0A1428',
                      background: ch?.color,
                      objectFit: 'cover',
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
          ? t('✓ GIÀ USATO IN QUESTA PAUSA', '✓ ALREADY USED THIS BREAK')
          : !canUsePhase
            ? t('ATTIVABILE A MANCHE FERMA', 'USABLE BETWEEN ROUNDS')
            : !hasMana
              ? t(`SERVONO ${threshold} MANA (HAI ${me.mana})`, `NEED ${threshold} MANA (YOU HAVE ${me.mana})`)
              : busy
                ? t('LANCIO...', 'FIRING...')
                : t(`⚡ LANCIA POTERE ORA! (-${threshold} MANA)`, `⚡ UNLEASH POWER! (-${threshold} MANA)`)}
      </button>

      {onTestPower && (
        <button
          type="button"
          className="toy-btn toy-btn-blue"
          onClick={() => {
            haptics.light();
            sfx.tap();
            onTestPower(targets, copiedPower);
          }}
          style={{ inlineSize: '100%', fontSize: '0.84rem', minBlockSize: 40, paddingBlock: 6 }}
        >
          {t('🧪 TESTA IL TUO POTERE (Anteprima 0 MANA)', '🧪 TEST YOUR POWER (0 MANA Preview)')}
        </button>
      )}
    </div>
  );
}
