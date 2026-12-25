import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Board } from '../components/Board';
import { Feed } from '../components/Feed';
import { Leaderboard } from '../components/Leaderboard';
import { MangaSequence } from '../components/MangaSequence';
import { QrPanel } from '../components/QrPanel';
import { RevealCeremony } from '../components/RevealCeremony';
import { api, sessionStore } from '../lib/api';
import { getThemeMeta, portraitUrl } from '../lib/constants';
import { remainingMs } from '../lib/clock';
import { isMuted, sfx, toggleMute, unlockAudio } from '../lib/sfx';
import { useGameSnapshot } from '../lib/store';
import type { CharacterId, Snapshot } from '../lib/types';

interface MasterRouteProps {
  code: string;
  onNavigate: (hash: string) => void;
  demoSnapshot?: Snapshot | null;
}

export function MasterRoute({ code, onNavigate, demoSnapshot }: MasterRouteProps) {
  const session = useMemo(() => (demoSnapshot ? null : sessionStore.getMaster(code)), [demoSnapshot, code]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [panel, setPanel] = useState<'main' | 'qr' | 'board' | 'feed' | 'tools'>('main');
  const [autoPilot, setAutoPilot] = useState(true);
  const [muted, setMuted] = useState(isMuted());
  const [adjPlayer, setAdjPlayer] = useState<string>('');
  const [adjPremio, setAdjPremio] = useState<string>('0');
  const [adjMana, setAdjMana] = useState<string>('0');
  const [adjReason, setAdjReason] = useState<string>('');
  const [rem, setRem] = useState(0);
  const [dismissedPowerId, setDismissedPowerId] = useState<string | null>(null);
  const inFlightRef = useRef(false);
  const autoKeyRef = useRef<string | null>(null);
  const activePowerCtxRef = useRef<{ gameId: string; eventId: string } | null>(null);

  useEffect(() => {
    if (!demoSnapshot && !session) {
      onNavigate('#/master');
    }
  }, [demoSnapshot, session, onNavigate]);

  const { snapshot, loading, connState, refresh } = useGameSnapshot({
    gameId: demoSnapshot?.game.id ?? session?.gameId ?? null,
    token: session?.masterToken ?? null,
    demoSnapshot,
  });

  const run = useCallback(
    async (fn: (tok: string) => Promise<unknown>) => {
      if (demoSnapshot || !session || inFlightRef.current) return;
      inFlightRef.current = true;
      setBusy(true);
      setErr(null);
      try {
        await fn(session.masterToken);
        await refresh();
      } catch (e) {
        setErr(e instanceof Error ? e.message : 'Errore operazione Master');
      } finally {
        inFlightRef.current = false;
        setBusy(false);
      }
    },
    [demoSnapshot, session, refresh],
  );

  // FIX A3: callback stabile per MangaSequence (chiusura automatica idempotente per tutti i client!)
  useEffect(() => {
    const g = snapshot?.game;
    if (
      g &&
      (g.phase === 'power_playing' || (g.phase === 'question_closed' && g.q_kind === 'shot')) &&
      g.current_power_event_id
    ) {
      activePowerCtxRef.current = { gameId: g.id, eventId: g.current_power_event_id };
    } else {
      activePowerCtxRef.current = null;
    }
  }, [snapshot?.game.phase, snapshot?.game.q_kind, snapshot?.game.current_power_event_id, snapshot?.game.id]);

  const powerClosingRef = useRef<string | null>(null);
  const forceClosePower = useCallback(() => {
    const ctx = activePowerCtxRef.current;
    const eventId = ctx?.eventId ?? snapshot?.game.current_power_event_id ?? null;
    if (eventId) setDismissedPowerId(eventId);
    if (demoSnapshot || !session) return;
    void (async () => {
      let closed = false;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          await api.masterPowerDone(session.masterToken);
          closed = true;
          break;
        } catch {
          if (ctx) {
            try {
              await api.finishPowerAnimation(ctx.gameId, ctx.eventId);
              closed = true;
              break;
            } catch {
              /* retry */
            }
          }
          await new Promise((r) => window.setTimeout(r, 350));
        }
      }
      if (closed || ctx) {
        await refresh();
      }
    })();
  }, [demoSnapshot, session, snapshot?.game.current_power_event_id, refresh]);

  const handlePowerDone = useCallback(() => {
    const ctx = activePowerCtxRef.current;
    if (demoSnapshot || !ctx || powerClosingRef.current === ctx.eventId) return;
    powerClosingRef.current = ctx.eventId;
    void (async () => {
      try {
        let closed = false;
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            await api.finishPowerAnimation(ctx.gameId, ctx.eventId);
            closed = true;
            break;
          } catch {
            await new Promise((r) => window.setTimeout(r, 400));
          }
        }
        if (!closed && session) {
          await api.masterPowerDone(session.masterToken).catch(() => undefined);
        }
        await refresh();
      } finally {
        if (powerClosingRef.current === ctx.eventId) {
          powerClosingRef.current = null;
        }
      }
    })();
  }, [demoSnapshot, session, refresh]);

  // Independent Master watchdog: never allow power_playing to stay stuck even if GSAP/tab is throttled
  useEffect(() => {
    const g = snapshot?.game;
    const isPowerPhase =
      g && (g.phase === 'power_playing' || (g.phase === 'question_closed' && g.q_kind === 'shot'));
    if (!isPowerPhase || !g?.current_power_event_id || demoSnapshot || !session) return;
    const gameId = g.id;
    const eventId = g.current_power_event_id;
    let intervalId: number | null = null;
    const tryClose = () => {
      void api
        .finishPowerAnimation(gameId, eventId)
        .catch(() => api.masterPowerDone(session.masterToken).catch(() => undefined))
        .finally(() => {
          void refresh();
        });
    };
    const startId = window.setTimeout(() => {
      tryClose();
      intervalId = window.setInterval(tryClose, 2000);
    }, 9200);
    return () => {
      window.clearTimeout(startId);
      if (intervalId !== null) window.clearInterval(intervalId);
    };
  }, [
    snapshot?.game.id,
    snapshot?.game.phase,
    snapshot?.game.q_kind,
    snapshot?.game.current_power_event_id,
    demoSnapshot,
    session,
    refresh,
  ]);

  // Live countdown ticker
  useEffect(() => {
    const deadline =
      snapshot?.game.phase === 'question_prep'
        ? snapshot.game.q_prep_deadline
        : snapshot?.game.phase === 'question_live'
          ? snapshot.game.q_deadline
          : snapshot?.game.phase === 'mana_window'
            ? snapshot.game.mana_window_until
            : null;
    if (!deadline) {
      setRem(0);
      return;
    }
    const id = window.setInterval(() => setRem(remainingMs(deadline)), 120);
    return () => window.clearInterval(id);
  }, [
    snapshot?.game.phase,
    snapshot?.game.q_prep_deadline,
    snapshot?.game.q_deadline,
    snapshot?.game.mana_window_until,
  ]);

  // AUTO-PILOT CONSECUTIVO: una volta avviata la manche, avanza automaticamente Quiz 1 → N → Classifica!
  useEffect(() => {
    if (!autoPilot || !snapshot || demoSnapshot || !session || snapshot.game.paused) return;
    const { game, players, answered_count, chosen_count = 0 } = snapshot;
    const quizzesPerRound = game.quizzes_per_round ?? 5;
    const slotsPerRound = game.slots_per_round ?? quizzesPerRound;
    const totalPlayers = players.length;
    const expectedAnswers = game.q_kind === 'shot' ? Math.max(1, totalPlayers - 1) : totalPlayers;
    const stepKey = `${game.phase}:${game.qkey ?? ''}:${game.q_index}`;

    const fireOnce = (fn: (tok: string) => Promise<unknown>) => {
      if (autoKeyRef.current === stepKey || inFlightRef.current) return;
      autoKeyRef.current = stepKey;
      void run(fn);
    };

    // Reset guard when leaving a phase/question
    if (autoKeyRef.current && autoKeyRef.current !== stepKey) {
      autoKeyRef.current = null;
    }

    if (game.phase === 'question_prep') {
      const allChosen = totalPlayers > 0 && chosen_count >= totalPlayers;
      const delay = allChosen ? 550 : Math.max(200, remainingMs(game.q_prep_deadline) + 150);
      const id = window.setTimeout(() => fireOnce(api.masterGo), delay);
      return () => window.clearTimeout(id);
    }

    if (game.phase === 'question_live') {
      const allAnswered = expectedAnswers > 0 && answered_count >= expectedAnswers;
      const delay = allAnswered ? 420 : Math.max(200, remainingMs(game.q_deadline) + 1800);
      const id = window.setTimeout(
        () => fireOnce(game.q_kind === 'shot' ? api.masterCloseShot : api.masterClose),
        delay,
      );
      return () => window.clearTimeout(id);
    }

    if (game.phase === 'question_closed' && game.q_kind !== 'shot') {
      const id = window.setTimeout(() => {
        if (game.q_index < slotsPerRound) fireOnce(api.masterPrepare);
        else fireOnce(api.masterFinishRound);
      }, 2400);
      return () => window.clearTimeout(id);
    }
  }, [
    autoPilot,
    snapshot?.game.phase,
    snapshot?.game.qkey,
    snapshot?.game.q_index,
    snapshot?.game.q_kind,
    snapshot?.game.q_prep_deadline,
    snapshot?.game.q_deadline,
    snapshot?.game.paused,
    snapshot?.game.quizzes_per_round,
    snapshot?.game.slots_per_round,
    snapshot?.players.length,
    snapshot?.answered_count,
    snapshot?.chosen_count,
    demoSnapshot,
    session,
    run,
  ]);

  // Safety auto-close buffer even when Auto-Pilot is OFF (FIX A4)
  useEffect(() => {
    if (autoPilot || !snapshot || demoSnapshot || !session || snapshot.game.paused) return;
    if (snapshot.game.phase !== 'question_live' || !snapshot.game.q_deadline) return;
    const msLeft = remainingMs(snapshot.game.q_deadline);
    const id = window.setTimeout(() => {
      if (snapshot.game.q_kind === 'shot') void run(api.masterCloseShot);
      else void run(api.masterClose);
    }, msLeft + 1800);
    return () => window.clearTimeout(id);
  }, [
    autoPilot,
    snapshot?.game.phase,
    snapshot?.game.q_deadline,
    snapshot?.game.q_kind,
    snapshot?.game.paused,
    demoSnapshot,
    session,
    run,
  ]);

  if (loading || !snapshot) {
    return (
      <main className="cb-content" style={{ justifyContent: 'center', alignItems: 'center' }}>
        <div className="toy-card center">Caricamento Regia Master...</div>
      </main>
    );
  }

  const { game, characters, players, round_stats, power_events, events, master_preview, answered_count, chosen_count = 0 } = snapshot;
  const quizzesPerRound = game.quizzes_per_round ?? 5;
  const slotsPerRound = game.slots_per_round ?? quizzesPerRound;
  const roundTimeSec = game.round_time_sec ?? 10;
  const includeMinigame = game.include_minigame ?? true;
  const totalRounds = game.total_rounds ?? 26;
  const manaThreshold = game.mana_threshold ?? 10;
  const queuedPowers = power_events.filter((e) => e.status === 'queued');
  const activeBoostId = game.boost_round_key === `${game.stage}-${game.round}` ? game.boost_player_id : null;
  const playingPower =
    (game.phase === 'power_playing' || (game.phase === 'question_closed' && game.q_kind === 'shot')) &&
    game.current_power_event_id
      ? power_events.find((e) => e.id === game.current_power_event_id) ?? null
      : null;

  const exportCsv = async () => {
    if (!session) return;
    try {
      const data = await api.masterExport(session.masterToken);
      const rows = (data.players as Array<Record<string, unknown>>) ?? [];
      const header = 'character_id,premio,mana\n';
      const body = rows.map((r) => `${r.character_id},${r.premio},${r.mana}`).join('\n');
      const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `christmas-battle-${code}.csv`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Errore export CSV');
    }
  };

  return (
    <>
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 30,
          background: 'rgba(10, 24, 52, 0.95)',
          backdropFilter: 'blur(10px)',
          borderBottom: '3px solid #0A1428',
          padding: 'max(8px, env(safe-area-inset-top, 0px)) 10px 8px',
        }}
      >
        <div className="row-between">
          <div>
            <div className="txt-outline" style={{ fontSize: '1.05rem', color: '#FFE98A' }}>
              👑 REGIA · {code.toUpperCase()}
            </div>
            <div style={{ fontSize: '0.72rem', color: '#BDD2EE' }}>
              {game.stage === 6 ? 'FINALE' : `Tappa ${game.stage} · Manche ${game.round}`} · Quiz {game.q_index}/{quizzesPerRound} ·{' '}
              <span style={{ color: connState === 'live' ? '#42c97d' : '#ffd166' }}>● {connState}</span>
            </div>
          </div>
          <div className="row" style={{ gap: 4 }}>
            <button
              type="button"
              className="pill"
              style={{
                background: muted ? '#7f1d1d' : '#1e3a68',
                color: '#fff',
                minBlockSize: 40,
                minInlineSize: 40,
                justifyContent: 'center',
                fontSize: '0.9rem',
                paddingInline: 8,
              }}
              onClick={() => setMuted(toggleMute())}
              aria-label={muted ? 'Attiva audio Master' : 'Disattiva audio Master'}
              title={muted ? 'Audio disattivato' : 'Audio attivo'}
            >
              {muted ? '🔇' : '🔊'}
            </button>
            <button
              type="button"
              className="pill"
              style={{
                background: autoPilot ? '#2A9D5C' : '#334155',
                color: '#fff',
                minBlockSize: 40,
                fontSize: '0.68rem',
              }}
              onClick={() => {
                unlockAudio();
                sfx.tap();
                setAutoPilot((v) => !v);
              }}
              aria-pressed={autoPilot}
            >
              🤖 {autoPilot ? 'Auto' : 'Man'}
            </button>
            <button
              type="button"
              className="pill"
              style={{ background: game.paused ? '#FFB300' : '#1e3a68', color: game.paused ? '#0A1428' : '#fff', minBlockSize: 40, fontSize: '0.72rem' }}
              onClick={() => run(api.masterTogglePause)}
              aria-label={game.paused ? 'Riprendi partita' : 'Metti in pausa'}
            >
              {game.paused ? '▶' : '⏸'}
            </button>
          </div>
        </div>

        <div className="row" style={{ marginTop: 6, gap: 4, overflowX: 'auto' }}>
          {([
            ['main', '🎛️ Regia'],
            ['qr', '📱 QR'],
            ['board', '🏁 Pista'],
            ['feed', '📜 Feed'],
            ['tools', '🛠️ Tool'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPanel(id)}
              className="pill"
              style={{
                minBlockSize: 42,
                paddingInline: 10,
                background: panel === id ? '#F4C430' : 'rgba(255,255,255,0.1)',
                color: panel === id ? '#0A1428' : '#fff',
                whiteSpace: 'nowrap',
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="cb-content" style={{ paddingBottom: 32, gap: 10 }}>
        {(game.phase === 'power_playing' || (game.phase === 'question_closed' && game.q_kind === 'shot')) && (
          <div
            className="toy-card col center"
            style={{
              position: 'sticky',
              top: 6,
              zIndex: 25,
              borderColor: '#FFE98A',
              background: 'linear-gradient(180deg, #5b21b6, #2e1065)',
              padding: 10,
              gap: 8,
            }}
          >
            <strong style={{ fontSize: '0.84rem', color: '#FFE98A' }}>
              ⚡ MANAPOWER IN CORSO
            </strong>
            <button
              type="button"
              className="toy-btn toy-btn-gold"
              style={{ inlineSize: '100%', minBlockSize: 46, fontSize: '0.9rem' }}
              onClick={forceClosePower}
            >
              ← TORNA ALLA CONSOLE MASTER (CHIUDI POTERE)
            </button>
          </div>
        )}

        {err && (
          <div className="toy-card" style={{ background: '#7f1d1d', borderColor: '#ff5a69', padding: 10, fontSize: '0.86rem' }} role="alert">
            {err}
          </div>
        )}

        {panel === 'qr' && <QrPanel code={code} />}
        {panel === 'board' && (
          <Board
            players={players}
            characters={characters}
            completedRounds={game.completed_rounds}
            totalRounds={totalRounds}
            boostPlayerId={activeBoostId}
            currentStage={game.stage}
          />
        )}
        {panel === 'feed' && <Feed events={events} characters={characters} />}
        {panel === 'tools' && (
          <div className="col" style={{ gap: 10 }}>
            <div className="toy-card col" style={{ gap: 8 }}>
              <h2 className="txt-outline" style={{ fontSize: '1.15rem', color: '#7BDFF2' }}>
                ⚡ Soglia attivazione MANA
              </h2>
              <div className="muted" style={{ fontSize: '0.76rem' }}>
                Modifica in tempo reale quanti punti MANA servono ai giocatori per attivare (e pagare) il proprio potere.
              </div>
              <div className="stepper-row">
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>Soglia attuale</div>
                  <div className="muted" style={{ fontSize: '0.7rem' }}>
                    Da 6 a 20 · ricarica max +{Math.max(1, Math.min(Math.round((7 * manaThreshold) / 10), manaThreshold - 2))} MANA · 1/manche
                  </div>
                </div>
                <div className="stepper-ctrl">
                  <button
                    type="button"
                    className="stepper-btn"
                    disabled={busy || manaThreshold <= 6}
                    onClick={() => run((tok) => api.masterSetManaThreshold(tok, manaThreshold - 1))}
                    aria-label="Riduci soglia MANA"
                  >
                    −
                  </button>
                  <strong className="txt-outline" style={{ minInlineSize: 30, textAlign: 'center', fontSize: '1.25rem', color: '#FFE98A' }}>
                    {manaThreshold}
                  </strong>
                  <button
                    type="button"
                    className="stepper-btn"
                    disabled={busy || manaThreshold >= 20}
                    onClick={() => run((tok) => api.masterSetManaThreshold(tok, manaThreshold + 1))}
                    aria-label="Aumenta soglia MANA"
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                {[7, 10, 11, 15].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={busy}
                    className="pill"
                    style={{
                      minBlockSize: 40,
                      paddingInline: 12,
                      background: manaThreshold === preset ? '#F4C430' : 'rgba(255,255,255,0.1)',
                      color: manaThreshold === preset ? '#0A1428' : '#fff',
                      fontSize: '0.78rem',
                    }}
                    onClick={() => run((tok) => api.masterSetManaThreshold(tok, preset))}
                  >
                    {preset} MANA
                  </button>
                ))}
              </div>
            </div>

            <div className="toy-card col" style={{ gap: 8 }}>
              <h2 className="txt-outline" style={{ fontSize: '1.15rem', color: '#FFE98A' }}>
                🛠️ Correzione manuale punti
              </h2>
              <select className="cb-input" value={adjPlayer} onChange={(e) => setAdjPlayer(e.target.value)}>
                <option value="">Seleziona giocatore...</option>
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {characters.find((c) => c.id === p.character_id)?.short_name} (🎁 {p.premio} / ⚡ {p.mana})
                  </option>
                ))}
              </select>
              <div className="grid-2">
                <input className="cb-input" type="number" placeholder="Δ PREMIO" value={adjPremio} onChange={(e) => setAdjPremio(e.target.value)} />
                <input className="cb-input" type="number" placeholder="Δ MANA" value={adjMana} onChange={(e) => setAdjMana(e.target.value)} />
              </div>
              <input className="cb-input" placeholder="Motivo (es. bonus tecnico)" value={adjReason} onChange={(e) => setAdjReason(e.target.value)} />
              <button
                type="button"
                className="toy-btn toy-btn-blue"
                disabled={!adjPlayer || busy}
                onClick={() =>
                  run((tok) =>
                    api.masterAdjust(tok, adjPlayer, Number(adjPremio) || 0, Number(adjMana) || 0, adjReason || 'Correzione Master'),
                  )
                }
              >
                APPLICA CORREZIONE
              </button>
            </div>

            <div className="toy-card col" style={{ gap: 8 }}>
              <div className="muted" style={{ fontSize: '0.78rem', textAlign: 'center' }}>
                Configurazione: {game.stages_count ?? 5} tappe · {game.rounds_per_stage ?? 5} manche/tappa · {quizzesPerRound} quiz{includeMinigame ? ' + 🎮 Mini-Game' : ''} · ⏱️ {roundTimeSec}s · MANA ≥ {manaThreshold}
                {game.include_final !== false ? ' + Finale ×2' : ''}
              </div>
              <button type="button" className="toy-btn toy-btn-green" onClick={exportCsv}>
                📥 ESPORTA CLASSIFICA CSV
              </button>
              <button type="button" className="toy-btn toy-btn-dark" onClick={() => onNavigate('#/')}>
                TORNA ALLA HOME
              </button>
            </div>
          </div>
        )}

        {panel === 'main' && (
          <div className="col" style={{ gap: 10 }}>
            {/* LOBBY */}
            {game.phase === 'lobby' && (
              <>
                <QrPanel code={code} />
                <div className="toy-card col" style={{ gap: 8 }}>
                  <div className="row-between">
                    <h2 className="txt-outline" style={{ fontSize: '1.1rem', color: '#FFE98A' }}>
                      Giocatori pronti ({players.length}/7)
                    </h2>
                    <span className="pill" style={{ fontSize: '0.68rem' }}>
                      {totalRounds} manche · {quizzesPerRound} quiz
                    </span>
                  </div>
                  <div className="col" style={{ gap: 6 }}>
                    {characters.map((c) => {
                      const p = players.find((x) => x.character_id === c.id);
                      return (
                        <div key={c.id} className="row" style={{ background: 'rgba(6,15,34,0.72)', borderRadius: 12, padding: '6px 10px' }}>
                          <img src={portraitUrl(c.id)} alt="" style={{ inlineSize: 32, blockSize: 32, borderRadius: '50%', background: c.color }} />
                          <span className="grow" style={{ fontWeight: 700 }}>{c.short_name}</span>
                          {p ? (
                            <>
                              <span className="pill" style={{ background: p.connected ? '#2A9D5C' : '#FFB300', color: p.connected ? '#FFFFFF' : '#0A1428', fontSize: '0.68rem' }}>
                                {p.connected ? 'ONLINE' : 'OFFLINE'}
                              </span>
                              <button
                                type="button"
                                className="pill"
                                onClick={() => run((tok) => api.masterResetSlot(tok, c.id as CharacterId))}
                                style={{ fontSize: '0.68rem', minBlockSize: 40 }}
                              >
                                Libera
                              </button>
                            </>
                          ) : (
                            <span className="muted" style={{ fontSize: '0.78rem' }}>Libera</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    className="toy-btn toy-btn-green pulse-ready"
                    disabled={players.length < 2 || busy}
                    onClick={() => {
                      unlockAudio();
                      sfx.roundStart();
                      void run(api.masterStart);
                    }}
                    style={{ inlineSize: '100%' }}
                  >
                    🚦 AVVIA PARTITA ({players.length} giocatori)
                  </button>
                </div>
              </>
            )}

            {/* ROUND INTRO — Per-manche response time + ONE TAP starts all consecutive quizzes + mini-game! */}
            {game.phase === 'round_intro' && (
              <div className="toy-card col center cb-phase-enter" style={{ gap: 10 }}>
                <h2 className="txt-outline-lg" style={{ fontSize: '1.45rem', color: '#FFE98A' }}>
                  {game.stage === 6 ? '⭐ TAPPA FINALE (×2)' : `Tappa ${game.stage} · Manche ${game.round}`}
                </h2>

                {/* Per-manche quiz timer selector */}
                <div className="col" style={{ gap: 6, inlineSize: '100%', background: 'rgba(6,15,34,0.72)', borderRadius: 12, padding: 8, border: '2px solid rgba(255,255,255,0.14)' }}>
                  <div className="row-between" style={{ fontSize: '0.76rem', fontWeight: 700 }}>
                    <span>⏱️ Tempo risposta max quiz (questa manche)</span>
                    <strong style={{ color: '#FFE98A' }}>{roundTimeSec} s</strong>
                  </div>
                  <div className="row" style={{ gap: 5, justifyContent: 'center', flexWrap: 'wrap' }}>
                    {[8, 10, 15, 20, 30].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        disabled={busy}
                        className="pill"
                        style={{
                          minBlockSize: 38,
                          paddingInline: 11,
                          background: roundTimeSec === sec ? '#F4C430' : 'rgba(255,255,255,0.12)',
                          color: roundTimeSec === sec ? '#0A1428' : '#fff',
                          fontSize: '0.76rem',
                        }}
                        onClick={() => run((tok) => api.masterSetRoundTime(tok, sec))}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>

                <p className="muted" style={{ fontSize: '0.82rem' }}>
                  {autoPilot
                    ? `Auto ON: ${quizzesPerRound} quiz (${roundTimeSec}s)${includeMinigame ? ' + 🎮 1 mini-game (30s+)' : ''} in sequenza!`
                    : 'Modalità manuale: controlla ogni turno passo dopo passo.'}
                </p>
                <button
                  type="button"
                  className="toy-btn toy-btn-gold pulse-ready"
                  disabled={busy}
                  onClick={() => {
                    unlockAudio();
                    sfx.roundStart();
                    void run(api.masterPrepare);
                  }}
                  style={{ inlineSize: '100%' }}
                >
                  🚦 AVVIA MANCHE ({quizzesPerRound} quiz{includeMinigame ? ' + Mini-Game' : ''})
                </button>
                <button
                  type="button"
                  className="toy-btn toy-btn-blue"
                  disabled={busy}
                  onClick={() => run(api.masterShowOverall)}
                  style={{ inlineSize: '100%' }}
                >
                  📊 MOSTRA CLASSIFICA GENERALE
                </button>
              </div>
            )}

            {/* PREP / LIVE / CLOSED */}
            {(game.phase === 'question_prep' || game.phase === 'question_live' || game.phase === 'question_closed') && (
              <div className="toy-card col cb-phase-enter" style={{ gap: 10 }}>
                <div className="row-between">
                  <span className="pill" style={{ background: game.q_kind === 'shot' ? '#0096C7' : game.q_kind === 'minigame' ? '#9D4EDD' : '#D62839' }}>
                    {game.q_kind === 'shot'
                      ? '⚡ SINGLE-SHOT'
                      : game.q_kind === 'minigame'
                        ? `🎮 MINI-GAME (${game.q_index}/${slotsPerRound})`
                        : `QUIZ ${game.q_index}/${quizzesPerRound}`} · {game.phase.replace('question_', '').toUpperCase()}
                  </span>
                  <span className="pill" style={{ color: '#FFE98A' }}>
                    {rem > 0
                      ? `⏱️ ${Math.ceil(rem / 1000)} s`
                      : game.phase === 'question_prep'
                        ? `Scelte: ${chosen_count}/${players.length}`
                        : `Fatti: ${answered_count}/${game.q_kind === 'shot' ? Math.max(1, players.length - 1) : players.length}`}
                  </span>
                </div>

                {/* High-visibility Master Countdown Banner */}
                {(() => {
                  const totalMs =
                    game.phase === 'question_prep'
                      ? game.q_kind === 'minigame' ? 6000 : 5000
                      : game.phase === 'question_live'
                        ? game.q_opened_at && game.q_deadline
                          ? Math.max(1000, new Date(game.q_deadline).getTime() - new Date(game.q_opened_at).getTime())
                          : roundTimeSec * 1000
                        : 1000;
                  const secsLeft = Math.ceil(rem / 1000);
                  const pctLeft = Math.max(0, Math.min(100, Math.round((rem / totalMs) * 100)));
                  const isUrgent = game.phase !== 'question_closed' && rem > 0 && secsLeft <= (game.q_kind === 'minigame' ? 8 : 3);
                  const expected = game.q_kind === 'shot' ? Math.max(1, players.length - 1) : players.length;
                  return (
                    <div className={`cb-master-countdown ${isUrgent ? 'urgent cb-countdown-urgent' : ''}`}>
                      <div className="row-between">
                        <span className="cb-master-timer-num">
                          {game.phase === 'question_closed' ? '✓ CHIUSA' : `⏱️ ${secsLeft} s`}
                        </span>
                        <span className="pill" style={{ background: 'rgba(255,255,255,0.14)', color: '#FFE98A', fontSize: '0.8rem' }}>
                          {game.phase === 'question_prep'
                            ? `Scelte: ${chosen_count}/${players.length}`
                            : `Risposte: ${answered_count}/${expected}`}
                        </span>
                      </div>
                      {game.phase !== 'question_closed' && (
                        <div className="cb-countdown-bar" role="timer" aria-live="off">
                          <div
                            className={`cb-countdown-fill ${isUrgent ? 'urgent' : pctLeft <= 40 ? 'warn' : ''}`}
                            style={{ inlineSize: `${pctLeft}%` }}
                          />
                          <span className="cb-countdown-label">
                            {game.phase === 'question_prep' ? `Scelta difficoltà: ${secsLeft} s` : `${secsLeft} s rimasti`}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {game.q_kind === 'minigame' && snapshot.live_question?.variants && (
                  <div className="center" style={{ background: 'rgba(157,78,221,0.24)', border: '2px solid #C77DFF', borderRadius: 12, padding: 10 }}>
                    <div style={{ fontSize: '1.4rem' }}>{snapshot.live_question.variants.emoji}</div>
                    <strong style={{ color: '#FFE98A' }}>{snapshot.live_question.variants.title}</strong>
                    <div className="muted" style={{ fontSize: '0.74rem' }}>
                      Basic {snapshot.live_question.variants.durations?.basic}s · Medium {snapshot.live_question.variants.durations?.medium}s · Advanced {snapshot.live_question.variants.durations?.advanced}s
                    </div>
                  </div>
                )}

                {autoPilot && game.q_kind !== 'shot' && (
                  <div className="center" style={{ fontSize: '0.78rem', color: '#7BDFF2', fontWeight: 700 }}>
                    🤖 Auto-Pilot attivo: {game.phase === 'question_prep'
                      ? `scelte ${chosen_count}/${players.length} → VIA automatico!`
                      : game.phase === 'question_live'
                        ? `completati ${answered_count}/${players.length} → chiusura automatica!`
                        : game.q_index < slotsPerRound
                          ? game.q_index === quizzesPerRound && includeMinigame
                            ? 'avvio automatico 🎮 Mini-Game...'
                            : `avvio automatico Quiz ${game.q_index + 1}/${quizzesPerRound}...`
                          : 'calcolo classifica di manche...'}
                  </div>
                )}

                {/* Master-only question & answer preview */}
                {master_preview && (
                  <div className="col" style={{ gap: 6, background: 'rgba(5,13,30,0.8)', borderRadius: 14, padding: 10 }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#FFE98A' }}>
                      {getThemeMeta(master_preview.theme).emoji} {getThemeMeta(master_preview.theme).label} (SOLO MASTER)
                    </div>
                    {(['basic', 'medium', 'advanced', 'extreme'] as const).map((lvl) => {
                      const v = master_preview.variants[lvl];
                      const cIdx = master_preview.correct[lvl];
                      if (!v) return null;
                      return (
                        <div key={lvl} style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 5, fontSize: '0.8rem' }}>
                          <strong style={{ color: lvl === 'extreme' ? '#7BDFF2' : lvl === 'advanced' ? '#ff6b6b' : lvl === 'medium' ? '#ffd166' : '#42c97d' }}>
                            {lvl.toUpperCase()}:
                          </strong>{' '}
                          {v.text}
                          {cIdx !== undefined && (
                            <div style={{ color: '#42c97d', fontWeight: 700 }}>✓ {v.options[cIdx]}</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {game.phase === 'question_prep' && (
                  <button type="button" className="toy-btn toy-btn-green" disabled={busy} onClick={() => run(api.masterGo)}>
                    🚀 {autoPilot ? 'VIA ORA (SALTA ATTESA)' : 'VIA! (APRI TIMER)'}
                  </button>
                )}

                {game.phase === 'question_live' && (
                  <>
                    <div className="center" style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                      Hanno risposto: <strong>{answered_count}</strong> / {game.q_kind === 'shot' ? Math.max(1, players.length - 1) : players.length}
                    </div>
                    <button
                      type="button"
                      className="toy-btn toy-btn-red"
                      disabled={busy}
                      onClick={() => run(game.q_kind === 'shot' ? api.masterCloseShot : api.masterClose)}
                    >
                      ⏹️ CHIUDI {game.q_kind === 'shot' ? 'SINGLE-SHOT' : 'ORA'}
                    </button>
                  </>
                )}

                {game.phase === 'question_closed' && game.q_kind === 'shot' && (
                  <button type="button" className="toy-btn toy-btn-purple" disabled={busy} onClick={() => run(api.masterPowerDone)}>
                    CONTINUA (FINE EFFETTO)
                  </button>
                )}

                {game.phase === 'question_closed' && game.q_kind !== 'shot' && (
                  game.q_index < slotsPerRound ? (
                    <button type="button" className="toy-btn toy-btn-gold" disabled={busy} onClick={() => run(api.masterPrepare)}>
                      ➡️ {game.q_index === quizzesPerRound && includeMinigame ? 'AVVIA SUBITO MINI-GAME' : `PASSA AL QUIZ ${game.q_index + 1}`}
                    </button>
                  ) : (
                    <button type="button" className="toy-btn toy-btn-green pulse-ready" disabled={busy} onClick={() => run(api.masterFinishRound)}>
                      🏆 CALCOLA CLASSIFICA MANCHE
                    </button>
                  )
                )}

                {game.q_kind !== 'shot' && (
                  <button type="button" className="toy-btn toy-btn-dark" style={{ minBlockSize: 44 }} disabled={busy} onClick={() => run(api.masterRedoQuestion)}>
                    ↩️ RIPETI QUESTO {game.q_kind === 'minigame' ? 'MINI-GAME' : 'QUIZ'}
                  </button>
                )}
              </div>
            )}

            {/* PATHOS REVEAL */}
            {(game.phase === 'round_results' || game.phase === 'overall_reveal' || game.phase === 'final_ceremony') && (() => {
              const revealKind = game.reveal_kind ?? (game.phase === 'final_ceremony' ? 'final' : game.phase === 'overall_reveal' ? 'overall' : 'round');
              const revealOrder = game.reveal_order ?? 'bottom_up';
              const revealedIds = game.revealed_player_ids ?? [];
              const revealedSet = new Set(revealedIds);
              const orderedList = revealKind === 'round'
                ? [...players]
                    .map((p) => ({ p, st: round_stats.find((s) => s.player_id === p.id) }))
                    .sort((a, b) => (a.st?.rank ?? 99) - (b.st?.rank ?? 99))
                    .map(({ p, st }, idx) => ({ p, pos: st?.rank ?? idx + 1, ch: characters.find((c) => c.id === p.character_id) }))
                : [...players]
                    .sort((a, b) => b.premio - a.premio || b.mana - a.mana)
                    .map((p, idx) => ({ p, pos: idx + 1, ch: characters.find((c) => c.id === p.character_id) }));
              const seq = revealOrder === 'top_down' ? orderedList : [...orderedList].reverse();
              const nextCandidate = seq.find((x) => !revealedSet.has(x.p.id)) ?? null;
              const unrevealed = orderedList.filter((x) => !revealedSet.has(x.p.id));
              const readyMana = players.filter((p) => p.mana >= manaThreshold);
              const manaCanOpen = game.phase !== 'final_ceremony' && game.stage < 6 && game.last_mana_round_key !== `${game.stage}-${game.round}`;

              return (
                <div className="col cb-phase-enter" style={{ gap: 10 }}>
                  <div className="toy-card col" style={{ gap: 8 }}>
                    {/* Order selector */}
                    <div className="grid-2" style={{ gap: 6 }}>
                      <button
                        type="button"
                        className="pill"
                        disabled={busy}
                        style={{
                          minBlockSize: 40,
                          justifyContent: 'center',
                          background: revealOrder === 'bottom_up' ? '#F4C430' : 'rgba(255,255,255,0.1)',
                          color: revealOrder === 'bottom_up' ? '#0A1428' : '#fff',
                          fontSize: '0.72rem',
                        }}
                        onClick={() => run((tok) => api.masterSetRevealOrder(tok, 'bottom_up'))}
                      >
                        ⬇️ Ultimo → 1°
                      </button>
                      <button
                        type="button"
                        className="pill"
                        disabled={busy}
                        style={{
                          minBlockSize: 40,
                          justifyContent: 'center',
                          background: revealOrder === 'top_down' ? '#F4C430' : 'rgba(255,255,255,0.1)',
                          color: revealOrder === 'top_down' ? '#0A1428' : '#fff',
                          fontSize: '0.72rem',
                        }}
                        onClick={() => run((tok) => api.masterSetRevealOrder(tok, 'top_down'))}
                      >
                        ⬆️ 1° → Ultimo
                      </button>
                    </div>

                    <button
                      type="button"
                      className="toy-btn toy-btn-gold pulse-ready"
                      disabled={busy || !nextCandidate}
                      onClick={() => run((tok) => api.masterRevealNext(tok))}
                      style={{ inlineSize: '100%' }}
                    >
                      {!nextCandidate
                        ? '✓ SVELAMENTO COMPLETATO'
                        : `🥁 SVELA ${nextCandidate.pos}° POSTO (${revealedIds.length + 1}/${players.length})`}
                    </button>

                    {/* Free-pick direct reveal (Master ONLY) */}
                    {unrevealed.length > 1 && (
                      <div className="col" style={{ gap: 5 }}>
                        <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#FFE98A' }}>
                          Oppure svela direttamente chi vuoi (solo Master):
                        </div>
                        <div className="row" style={{ flexWrap: 'wrap', gap: 5 }}>
                          {unrevealed.map((item) => (
                            <button
                              key={item.p.id}
                              type="button"
                              disabled={busy}
                              className="pill"
                              style={{
                                minBlockSize: 38,
                                background: 'rgba(12, 29, 58, 0.9)',
                                borderColor: item.pos === 1 ? '#FFE98A' : 'rgba(255,255,255,0.28)',
                                fontSize: '0.72rem',
                              }}
                              onClick={() => run((tok) => api.masterRevealNext(tok, item.p.id))}
                            >
                              {item.pos}° {item.ch?.short_name}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Informational MANA badge (players activate powers freely between rounds!) */}
                    {manaCanOpen && readyMana.length > 0 && (
                      <div
                        className="center"
                        style={{
                          background: 'linear-gradient(90deg, rgba(168,85,247,0.34), rgba(214,40,57,0.34))',
                          border: '2px solid #FFE98A',
                          borderRadius: 12,
                          padding: '7px 10px',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                        }}
                      >
                        ⚡ Potere carico:{' '}
                        {readyMana.map((p) => characters.find((c) => c.id === p.character_id)?.short_name).join(', ')}{' '}
                        — attivabile liberamente ora!
                      </div>
                    )}

                    {game.phase === 'overall_reveal' ? (
                      <button
                        type="button"
                        className="toy-btn toy-btn-blue"
                        disabled={busy}
                        onClick={() => run(api.masterCloseOverall)}
                        style={{ inlineSize: '100%' }}
                      >
                        ← CHIUDI CLASSIFICA
                      </button>
                    ) : game.phase !== 'final_ceremony' && (
                      <button
                        type="button"
                        className="toy-btn toy-btn-blue"
                        disabled={busy}
                        onClick={() => run(api.masterShowOverall)}
                        style={{ inlineSize: '100%' }}
                      >
                        📊 CLASSIFICA GENERALE
                      </button>
                    )}

                    {!(game.phase === 'overall_reveal' && game.prev_phase === 'round_intro') && (
                      <button
                        type="button"
                        className="toy-btn toy-btn-green"
                        disabled={busy}
                        onClick={() => run(api.masterNext)}
                      >
                        {game.phase === 'final_ceremony'
                          ? '🎉 CHIUDI PARTITA'
                          : game.stage === 6 || (game.stage === (game.stages_count ?? 5) && game.round === (game.rounds_per_stage ?? 5) && game.include_final === false)
                            ? '👑 CERIMONIA FINALE'
                            : '➡️ PROSSIMA MANCHE'}
                      </button>
                    )}
                  </div>

                  <RevealCeremony
                    kind={revealKind}
                    revealStep={game.reveal_step}
                    revealOrder={revealOrder}
                    revealedPlayerIds={revealedIds}
                    players={players}
                    characters={characters}
                    roundStats={round_stats}
                  />
                </div>
              );
            })()}

            {/* POWER PLAYING (fallback regia card if Master closes overlay) */}
            {game.phase === 'power_playing' && (
              <div className="toy-card col center cb-phase-enter" style={{ gap: 10, borderColor: '#c084fc' }}>
                <div className="pill" style={{ background: '#9D4EDD' }}>⚡ ANIMAZIONE MANAPOWER IN CORSO</div>
                <p className="muted" style={{ fontSize: '0.84rem' }}>
                  {playingPower
                    ? `Potere di ${characters.find((c) => c.id === playingPower.power_id)?.short_name ?? playingPower.power_id} in riproduzione su tutti gli schermi...`
                    : 'Ripristino stato partita...'}
                </p>
                <button
                  type="button"
                  className="toy-btn toy-btn-gold"
                  disabled={busy}
                  onClick={() => run(api.masterPowerDone)}
                  style={{ inlineSize: '100%' }}
                >
                  ⏭️ TERMINA ANIMAZIONE POTERE
                </button>
              </div>
            )}

            {/* MANA WINDOW & POWER QUEUE */}
            {game.phase === 'mana_window' && (
              <div className="toy-card col cb-phase-enter" style={{ gap: 10 }}>
                <div className="row-between">
                  <h2 className="txt-outline" style={{ fontSize: '1.2rem', color: '#FFE98A' }}>
                    ⚡ Finestra MANA
                  </h2>
                  <span className={`pill ${rem > 0 && Math.ceil(rem / 1000) <= 10 ? 'cb-countdown-urgent' : ''}`} style={{ background: rem > 0 ? '#D62839' : '#334155', fontSize: '0.9rem' }}>
                    {rem > 0 ? `⏱️ ${Math.ceil(rem / 1000)} s` : 'Chiusa'}
                  </span>
                </div>
                {rem > 0 && (
                  <div className={`cb-countdown-bar ${Math.ceil(rem / 1000) <= 10 ? 'cb-countdown-urgent' : ''}`} role="timer" aria-live="off">
                    <div
                      className={`cb-countdown-fill ${Math.ceil(rem / 1000) <= 10 ? 'urgent' : Math.ceil(rem / 1000) <= 20 ? 'warn' : ''}`}
                      style={{ inlineSize: `${Math.max(0, Math.min(100, Math.round((rem / 60000) * 100)))}%` }}
                    />
                    <span className="cb-countdown-label">{Math.ceil(rem / 1000)} s rimasti</span>
                  </div>
                )}

                {rem > 0 && (
                  <button type="button" className="toy-btn toy-btn-dark" disabled={busy} onClick={() => run(api.masterCloseMana)}>
                    CHIUDI RACCOLTA POTERI
                  </button>
                )}

                <div className="col" style={{ gap: 6 }}>
                  <strong>Coda poteri ({queuedPowers.length}):</strong>
                  {queuedPowers.length === 0 && <p className="muted" style={{ fontSize: '0.86rem' }}>Nessun potere in coda.</p>}
                  {queuedPowers.map((ev) => {
                    const c = characters.find((x) => x.id === ev.power_id);
                    return (
                      <div key={ev.id} className="row" style={{ background: 'rgba(6,15,34,0.8)', borderRadius: 12, padding: '6px 10px' }}>
                        <img src={portraitUrl(ev.power_id)} alt="" style={{ inlineSize: 30, blockSize: 30, borderRadius: '50%' }} />
                        <span className="grow" style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                          {c?.short_name}{ev.copied_power ? ` (copia ${ev.copied_power})` : ''}
                        </span>
                        <span className="pill" style={{ fontSize: '0.68rem' }}>IN CODA</span>
                      </div>
                    );
                  })}
                </div>

                {queuedPowers.length > 0 ? (
                  <button type="button" className="toy-btn toy-btn-purple pulse-ready" disabled={busy} onClick={() => run(api.masterPlayNextPower)}>
                    🎬 RIPRODUCI PROSSIMO POTERE
                  </button>
                ) : (
                  <button type="button" className="toy-btn toy-btn-green" disabled={busy} onClick={() => run(api.masterNext)}>
                    ➡️ PROSSIMA MANCHE
                  </button>
                )}
              </div>
            )}

            {/* FINISHED */}
            {game.phase === 'finished' && (
              <div className="col cb-phase-enter" style={{ gap: 10 }}>
                <RevealCeremony
                  kind="final"
                  revealStep={players.length}
                  players={players}
                  characters={characters}
                  roundStats={round_stats}
                />
                <button type="button" className="toy-btn toy-btn-green" onClick={exportCsv}>
                  📥 ESPORTA RISULTATI CSV
                </button>
              </div>
            )}

            {/* Live compact overall standings inside main regia (Master ONLY) */}
            {game.phase !== 'lobby' && game.phase !== 'round_results' && game.phase !== 'overall_reveal' && game.phase !== 'final_ceremony' && game.phase !== 'finished' && (
              <Leaderboard
                mode="overall"
                players={players}
                characters={characters}
                roundStats={round_stats}
                boostPlayerId={activeBoostId}
              />
            )}
          </div>
        )}
      </main>

      {playingPower && dismissedPowerId !== playingPower.id && (
        <MangaSequence
          key={playingPower.id}
          event={playingPower}
          players={players}
          characters={characters}
          isMaster
          onFinish={handlePowerDone}
          onMasterExit={forceClosePower}
        />
      )}
    </>
  );
}
