import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { remainingMs } from '../../lib/clock';
import { portraitUrl } from '../../lib/constants';
import { haptics } from '../../lib/haptics';
import { useLang } from '../../lib/i18n';
import { sfx } from '../../lib/sfx';
import type { ActiveGauntlet, Character, Player, TabooCardView } from '../../lib/types';

interface TabooTimeGameProps {
  ag: ActiveGauntlet;
  tabooCard: TabooCardView | null | undefined;
  players: Player[];
  characters: Character[];
  myPlayerId: string | null;
  myToken: string | null;
  masterToken: string | null;
  isMaster: boolean;
  elapsedSec?: number;
  durationSec?: number;
  paused?: boolean;
  pausedAt?: string | null;
}

export function TabooTimeGame({
  ag,
  tabooCard,
  players,
  characters,
  myPlayerId,
  myToken,
  masterToken,
  isMaster,
  elapsedSec = 0,
  durationSec = 120,
  paused = false,
  pausedAt = null,
}: TabooTimeGameProps) {
  const { lang, t } = useLang();
  const ts = ag.taboo_state;
  const ratio = Math.min(1, Math.max(0, elapsedSec / Math.max(30, durationSec)));
  const blitzTier = ratio >= 0.75 ? 2 : ratio >= 0.5 ? 1 : 0;
  const [turnRem, setTurnRem] = useState(30000);
  const [busy, setBusy] = useState(false);
  const [buzzFlash, setBuzzFlash] = useState(false);
  const [actionErr, setActionErr] = useState<string | null>(null);

  useEffect(() => {
    if (!ts?.turn_deadline) return;
    if (paused) {
      const refNow = pausedAt ? Date.parse(pausedAt) : Date.now();
      setTurnRem(Math.max(0, Date.parse(ts.turn_deadline) - refNow));
      return;
    }
    const tick = () => setTurnRem(remainingMs(ts.turn_deadline));
    tick();
    const id = window.setInterval(tick, 120);
    return () => window.clearInterval(id);
  }, [ts?.turn_deadline, paused, pausedAt]);

  if (!ts) return null;

  const activeIds = ts.active_team === 'A' ? ag.team_a_ids : ag.team_b_ids;
  const oppIds = ts.active_team === 'A' ? ag.team_b_ids : ag.team_a_ids;
  const clueIdx = ts.active_team === 'A' ? ts.clue_giver_idx_a : ts.clue_giver_idx_b;
  const clueGiverId = activeIds[clueIdx % Math.max(1, activeIds.length)];
  const cluePlayer = players.find((p) => p.id === clueGiverId);
  const clueChar = characters.find((c) => c.id === cluePlayer?.character_id);

  const isClueGiver = Boolean(myPlayerId && myPlayerId === clueGiverId);
  const isOpponentWatcher = Boolean(myPlayerId && oppIds.includes(myPlayerId));
  const auth = isMaster ? { masterToken } : { token: myToken };

  const fireAction = async (action: 'guessed' | 'buzz' | 'pass' | 'next_turn') => {
    if (busy || paused) return;
    setBusy(true);
    try {
      if (action === 'buzz') {
        sfx.tabooBuzz();
        haptics.medium();
        setBuzzFlash(true);
        window.setTimeout(() => setBuzzFlash(false), 600);
      } else if (action === 'guessed') {
        sfx.correct();
        haptics.success();
      } else {
        sfx.tap();
      }
      setActionErr(null);
      await api.gauntletTabooAction(auth, action);
    } catch (e) {
      sfx.wrong();
      setActionErr(e instanceof Error ? e.message : t('Azione non riuscita', 'Action failed'));
    } finally {
      setBusy(false);
    }
  };

  const turnSecs = Math.ceil(turnRem / 1000);
  const word = lang === 'en' ? tabooCard?.word_en : tabooCard?.word_it;
  const forbidden = (lang === 'en' ? tabooCard?.taboo_en : tabooCard?.taboo_it) ?? [];

  return (
    <div
      className="col"
      style={{
        gap: 8,
        inlineSize: '100%',
        background: buzzFlash ? 'rgba(220,38,38,0.35)' : undefined,
        borderRadius: 16,
        transition: 'background 0.2s ease',
      }}
    >
      {/* Classic 8-Tile Taboo Mini-Gameboard */}
      <div
        style={{
          background: 'rgba(6,14,32,0.86)',
          border: '2.5px solid #FDE047',
          borderRadius: 16,
          padding: 8,
        }}
      >
        <div className="row-between" style={{ marginBottom: 6, fontSize: '0.7rem', fontWeight: 800 }}>
          <span style={{ color: '#38BDF8' }}>🟦 TEAM A: #{ts.pos_a}/7 ({ts.guessed_a})</span>
          <span style={{ color: '#FDE047' }}>⏳ {turnSecs}s</span>
          <span style={{ color: '#F87171' }}>🟥 TEAM B: #{ts.pos_b}/7 ({ts.guessed_b})</span>
        </div>
        {blitzTier >= 1 && (
          <div className="pill center" style={{ marginBottom: 6, justifyContent: 'center', background: '#991B1B', borderColor: '#FDE047', fontSize: '0.66rem', fontWeight: 900 }}>
            {blitzTier === 2
              ? t('⚡ FASE LAMPO FINALE: 15s & 2 passa (dal prossimo turno)!', '⚡ FINAL BLITZ: 15s & 2 passes (next turn)!')
              : t('🔥 METÀ GARA — FASE LAMPO: 20s & 2 passa (dal prossimo turno)!', '🔥 PAST HALFWAY — BLITZ: 20s & 2 passes (next turn)!')}
          </div>
        )}
        {actionErr && (
          <div style={{ marginBottom: 4, fontSize: '0.68rem', color: '#FCA5A5', textAlign: 'center', fontWeight: 700 }}>
            {actionErr}
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 4 }}>
          {Array.from({ length: 8 }, (_, idx) => {
            const hasA = ts.pos_a === idx;
            const hasB = ts.pos_b === idx;
            const isFinish = idx === 7;
            return (
              <div
                key={idx}
                style={{
                  position: 'relative',
                  minBlockSize: 38,
                  borderRadius: 8,
                  border: `2px solid ${isFinish ? '#FDE047' : 'rgba(255,255,255,0.2)'}`,
                  background: isFinish
                    ? 'linear-gradient(135deg, #CA8A04, #713F12)'
                    : idx % 2 === 0
                      ? 'rgba(139,92,246,0.28)'
                      : 'rgba(30,41,59,0.75)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.58rem',
                  fontWeight: 900,
                }}
              >
                <span style={{ opacity: 0.72 }}>{isFinish ? '🏁' : idx + 1}</span>
                <div className="row" style={{ gap: 2 }}>
                  {hasA && <span title="Team A" style={{ fontSize: '0.78rem' }}>🔵</span>}
                  {hasB && <span title="Team B" style={{ fontSize: '0.78rem' }}>🔴</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Turn Owner & Digital Sandglass */}
      <div className="row-between" style={{ background: ts.active_team === 'A' ? 'rgba(14,165,233,0.22)' : 'rgba(239,68,68,0.22)', borderRadius: 12, padding: '6px 10px', border: '1.5px solid rgba(255,255,255,0.2)' }}>
        <div className="row" style={{ gap: 6 }}>
          {clueChar && (
            <img
              src={portraitUrl(clueChar.id, clueChar)}
              alt=""
              style={{ inlineSize: 28, blockSize: 28, borderRadius: '50%', border: '2px solid #FFE98A', objectFit: 'cover' }}
            />
          )}
          <div style={{ fontSize: '0.74rem', lineHeight: 1.2 }}>
            <b>{t(`Turno TEAM ${ts.active_team}`, `TEAM ${ts.active_team} Turn`)}</b>
            <div className="muted" style={{ fontSize: '0.66rem' }}>
              {t(`Suggeritore: ${clueChar?.short_name ?? '—'}`, `Clue-Giver: ${clueChar?.short_name ?? '—'}`)}
            </div>
          </div>
        </div>
        {(isMaster || isClueGiver || isOpponentWatcher) && turnSecs === 0 && (
          <button type="button" className="toy-btn toy-btn-gold" style={{ minBlockSize: 34, fontSize: '0.7rem', paddingInline: 10 }} onClick={() => fireAction('next_turn')} disabled={busy}>
            🔄 {t('CAMBIA TURNO', 'NEXT TURN')}
          </button>
        )}
      </div>

      {/* Digital Taboo Card */}
      {tabooCard?.hidden_for_guesser ? (
        <div
          className="toy-card col center"
          style={{
            minBlockSize: 180,
            justifyContent: 'center',
            background: 'linear-gradient(160deg, #1E293B, #0F172A)',
            borderColor: '#38BDF8',
          }}
        >
          <span style={{ fontSize: '2.6rem' }}>🙈</span>
          <div style={{ fontWeight: 900, fontSize: '1rem', color: '#FFE98A', marginTop: 6 }}>
            {t('Tocca al tuo Team indovinare!', 'Your team is guessing!')}
          </div>
          <div className="muted" style={{ fontSize: '0.78rem' }}>
            {t('Ascolta il tuo compagno e urla la parola segreta!', 'Listen to your teammate and shout the word!')}
          </div>
        </div>
      ) : (
        <div
          style={{
            background: 'linear-gradient(180deg, #FFFBEB 0%, #FEF3C7 100%)',
            color: '#0F172A',
            borderRadius: 20,
            border: '4px solid #7C2D12',
            overflow: 'hidden',
            boxShadow: '0 8px 0 #451A03',
          }}
        >
          <div style={{ background: '#DC2626', color: '#FFFFFF', padding: '10px 12px', textAlign: 'center', fontWeight: 900, fontSize: '1.18rem', letterSpacing: '0.03em' }}>
            {word ?? '—'}
          </div>
          <div className="col" style={{ gap: 4, padding: '10px 14px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.62rem', fontWeight: 800, color: '#991B1B', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              {t('🚫 PAROLE VIETATE', '🚫 FORBIDDEN WORDS')}
            </div>
            {forbidden.map((fw, i) => (
              <div
                key={i}
                style={{
                  fontWeight: 800,
                  fontSize: '0.92rem',
                  color: '#1E293B',
                  borderBottom: i < forbidden.length - 1 ? '1px dashed #D97706' : 'none',
                  paddingBlock: 3,
                }}
              >
                {fw}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Action Buttons: Clue-Giver / Master / Opponent Buzzer */}
      <div className="grid-2" style={{ gap: 8 }}>
        {(isClueGiver || isMaster) && (
          <>
            <button
              type="button"
              className="toy-btn toy-btn-green"
              style={{ minBlockSize: 48, fontSize: '0.84rem' }}
              disabled={busy || paused}
              onClick={() => fireAction('guessed')}
            >
              ✅ {t('INDOVINATA (+1)', 'GUESSED (+1)')}
            </button>
            <button
              type="button"
              className="toy-btn toy-btn-blue"
              style={{ minBlockSize: 48, fontSize: '0.82rem' }}
              disabled={busy || paused || ts.passes_left <= 0}
              onClick={() => fireAction('pass')}
            >
              ⏭️ {t(`PASSA (${ts.passes_left})`, `PASS (${ts.passes_left})`)}
            </button>
          </>
        )}
        {(isOpponentWatcher || isMaster) && (
          <button
            type="button"
            className="toy-btn toy-btn-red"
            style={{ minBlockSize: 52, fontSize: '0.9rem', gridColumn: isClueGiver || isMaster ? '1 / -1' : '1 / -1', animation: 'pulse-soft 1.4s infinite' }}
            disabled={busy || paused}
            onClick={() => fireAction('buzz')}
          >
            🚨 {t('BUZZER TABÙ! (−1 casella)', 'TABOO BUZZER! (−1 tile)')}
          </button>
        )}
        {isMaster && (
          <button
            type="button"
            className="toy-btn toy-btn-dark"
            style={{ minBlockSize: 38, fontSize: '0.76rem', gridColumn: '1 / -1' }}
            disabled={busy || paused}
            onClick={() => fireAction('next_turn')}
          >
            🔄 {t('Passa subito il turno', 'Switch turn now')}
          </button>
        )}
      </div>
    </div>
  );
}
