import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Board } from '../components/Board';
import { Feed } from '../components/Feed';
import { FunkoCustomModal } from '../components/FunkoCustomModal';
import { GauntletHost } from '../components/gauntlet/GauntletHost';
import { GiftReverseSequence } from '../components/GiftReverseSequence';
import { Leaderboard } from '../components/Leaderboard';
import { MangaSequence } from '../components/MangaSequence';
import { MilestonesEditor, normalizeMilestonesForEditor } from '../components/MilestonesEditor';
import { OpeningSequence } from '../components/OpeningSequence';
import { OpeningSleighPhase } from '../components/OpeningSleighPhase';
import { QrPanel } from '../components/QrPanel';
import { RevealCeremony } from '../components/RevealCeremony';
import { TopicPoolSelector } from '../components/TopicPoolSelector';
import { api, sessionStore } from '../lib/api';
import { portraitUrl, registerCustomCharacterUrls } from '../lib/constants';
import { remainingMs } from '../lib/clock';
import { LanguageToggle, locTheme, useLang } from '../lib/i18n';
import { isMuted, sfx, toggleMute, unlockAudio } from '../lib/sfx';
import { useGameSnapshot } from '../lib/store';
import type { CharacterId, MilestoneKind, Snapshot } from '../lib/types';

interface MasterRouteProps {
  code: string;
  onNavigate: (hash: string) => void;
  demoSnapshot?: Snapshot | null;
}

export function MasterRoute({ code, onNavigate, demoSnapshot }: MasterRouteProps) {
  const { lang, t } = useLang();
  const session = useMemo(() => (demoSnapshot ? null : sessionStore.getMaster(code)), [demoSnapshot, code]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [panel, setPanel] = useState<'main' | 'qr' | 'board' | 'feed' | 'tools'>('main');
  const [autoPilot, setAutoPilot] = useState(true);
  const [muted, setMuted] = useState(isMuted());
  const [adjPlayer, setAdjPlayer] = useState<string>('');
  const [adjPremio, setAdjPremio] = useState<string>('0');
  const [adjMana, setAdjMana] = useState<string>('0');
  const [adjGr, setAdjGr] = useState<string>('0');
  const [adjReason, setAdjReason] = useState<string>('');
  const [rem, setRem] = useState(0);
  const [dismissedPowerId, setDismissedPowerId] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<'reset' | 'end' | 'new' | null>(null);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [draftMilestones, setDraftMilestones] = useState<Array<{ id: string; tile: number; kind: MilestoneKind; triggered?: boolean }> | null>(null);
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
        setErr(e instanceof Error ? e.message : t('Errore operazione Master', 'Host action error'));
      } finally {
        inFlightRef.current = false;
        setBusy(false);
      }
    },
    [demoSnapshot, session, refresh, t],
  );

  // FIX A3: callback stabile per MangaSequence (chiusura automatica idempotente per tutti i client!)
  useEffect(() => {
    if (snapshot?.characters) {
      registerCustomCharacterUrls(snapshot.characters);
    }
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
    if (snapshot?.characters) {
      registerCustomCharacterUrls(snapshot.characters);
    }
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
    }, 10800);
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
      snapshot?.game.phase === 'opening_countdown' || snapshot?.game.phase === 'opening_live'
        ? snapshot.game.opening_deadline
        : snapshot?.game.phase === 'round_topic_pool'
          ? snapshot.game.pool_pick_deadline
          : snapshot?.game.phase === 'minigame_tutorial'
            ? snapshot.game.minigame_tutorial_deadline
            : snapshot?.game.phase === 'topic_pick'
              ? snapshot.game.topic_pick_deadline
              : snapshot?.game.phase === 'question_prep'
                ? snapshot.game.q_prep_deadline
                : snapshot?.game.phase === 'question_live'
                  ? snapshot.game.q_deadline
                  : snapshot?.game.phase === 'question_closed' && snapshot.game.q_kind !== 'shot'
                    ? snapshot.game.q_closed_deadline
                    : snapshot?.game.phase === 'mana_window'
                      ? snapshot.game.mana_window_until
                      : null;
    if (snapshot?.game.paused) return;
    if (!deadline) {
      setRem(0);
      return;
    }
    setRem(remainingMs(deadline));
    const id = window.setInterval(() => setRem(remainingMs(deadline)), 120);
    return () => window.clearInterval(id);
  }, [
    snapshot?.game.phase,
    snapshot?.game.paused,
    snapshot?.game.opening_deadline,
    snapshot?.game.pool_pick_deadline,
    snapshot?.game.minigame_tutorial_deadline,
    snapshot?.game.topic_pick_deadline,
    snapshot?.game.q_prep_deadline,
    snapshot?.game.q_deadline,
    snapshot?.game.q_closed_deadline,
    snapshot?.game.q_kind,
    snapshot?.game.mana_window_until,
  ]);

  // Opening countdown/live transitions (always active once Master triggered opening)
  useEffect(() => {
    if (!snapshot || demoSnapshot || !session || snapshot.game.paused) return;
    const { game, players, opening_submitted_count = 0 } = snapshot;
    const stepKey = `${game.phase}:${game.opening_puzzle_id ?? ''}`;

    const fireOnce = (fn: (tok: string) => Promise<unknown>) => {
      if (autoKeyRef.current === stepKey || inFlightRef.current) return;
      autoKeyRef.current = stepKey;
      void run(fn);
    };

    if (game.phase === 'opening_countdown') {
      const delay = Math.max(120, remainingMs(game.opening_deadline) + 120);
      const id = window.setTimeout(() => fireOnce(api.masterLaunchOpening), delay);
      return () => window.clearTimeout(id);
    }

    if (game.phase === 'opening_live') {
      const allDone = players.length > 0 && opening_submitted_count >= players.length;
      const delay = allDone ? 450 : Math.max(200, remainingMs(game.opening_deadline) + 1200);
      const id = window.setTimeout(() => fireOnce(api.masterCloseOpening), delay);
      return () => window.clearTimeout(id);
    }

    if (autoPilot && game.phase === 'opening_ceremony') {
      const id = window.setTimeout(() => fireOnce(api.masterFinishOpening), 8500);
      return () => window.clearTimeout(id);
    }
  }, [
    autoPilot,
    snapshot?.game.phase,
    snapshot?.game.opening_puzzle_id,
    snapshot?.game.opening_deadline,
    snapshot?.game.paused,
    snapshot?.players.length,
    snapshot?.opening_submitted_count,
    demoSnapshot,
    session,
    run,
  ]);

  // AUTO-PILOT CONSECUTIVO: una volta avviata la manche, avanza automaticamente Quiz 1 → N → Classifica!
  useEffect(() => {
    if (!autoPilot || !snapshot || demoSnapshot || !session || snapshot.game.paused) return;
    const { game, players, answered_count, chosen_count = 0 } = snapshot;
    const quizzesPerRound = game.quizzes_per_round ?? 5;
    const slotsPerRound = game.slots_per_round ?? quizzesPerRound;
    const totalPlayers = players.length;
    const expectedAnswers = game.q_kind === 'shot' ? Math.max(1, totalPlayers - 1) : totalPlayers;
    const stepKey =
      game.phase === 'gauntlet_live'
        ? `${game.phase}:${game.active_gauntlet?.milestone_id ?? ''}:${game.active_gauntlet?.taboo_state?.active_team ?? ''}:${game.active_gauntlet?.taboo_state?.turn_deadline ?? game.active_gauntlet?.deadline ?? ''}`
        : `${game.phase}:${game.qkey ?? ''}:${game.q_index}`;

    const fireOnce = (fn: (tok: string) => Promise<unknown>) => {
      if (autoKeyRef.current === stepKey || inFlightRef.current) return;
      autoKeyRef.current = stepKey;
      void run(fn);
    };

    // Reset guard when leaving a phase/question
    if (autoKeyRef.current && autoKeyRef.current !== stepKey) {
      autoKeyRef.current = null;
    }

    if (game.phase === 'round_topic_pool') {
      const delay = Math.max(150, remainingMs(game.pool_pick_deadline) + 300);
      const id = window.setTimeout(() => fireOnce((tok) => api.masterResolveTopicPool(tok)), delay);
      return () => window.clearTimeout(id);
    }

    if (game.phase === 'minigame_tutorial') {
      const delay = Math.max(150, remainingMs(game.minigame_tutorial_deadline) + 200);
      const id = window.setTimeout(() => fireOnce((tok) => api.masterStartMinigame(tok)), delay);
      return () => window.clearTimeout(id);
    }

    if (game.phase === 'topic_pick') {
      const delay = Math.max(150, remainingMs(game.topic_pick_deadline) + 250);
      const id = window.setTimeout(() => fireOnce((tok) => api.masterResolveTopic(tok)), delay);
      return () => window.clearTimeout(id);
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
      const delay = game.q_closed_deadline ? Math.max(250, remainingMs(game.q_closed_deadline)) : 7000;
      const id = window.setTimeout(() => {
        if (game.q_index < slotsPerRound) fireOnce(api.masterPrepare);
        else fireOnce(api.masterFinishRound);
      }, delay);
      return () => window.clearTimeout(id);
    }

    if (game.phase === 'gauntlet_tutorial' && game.active_gauntlet?.tutorial_deadline) {
      const delay = Math.max(250, remainingMs(game.active_gauntlet.tutorial_deadline) + 250);
      const id = window.setTimeout(() => fireOnce(api.masterStartGauntlet), delay);
      return () => window.clearTimeout(id);
    }

    if (game.phase === 'gauntlet_live' && game.active_gauntlet?.deadline) {
      const matchLeft = remainingMs(game.active_gauntlet.deadline);
      if (
        game.active_gauntlet.minigame === 'taboo' &&
        game.active_gauntlet.taboo_state?.turn_deadline &&
        matchLeft > 2000
      ) {
        const turnLeft = remainingMs(game.active_gauntlet.taboo_state.turn_deadline);
        if (turnLeft <= matchLeft - 1000) {
          const id = window.setTimeout(
            () => fireOnce((tok) => api.gauntletTabooAction({ masterToken: tok }, 'next_turn')),
            Math.max(250, turnLeft + 150),
          );
          return () => window.clearTimeout(id);
        }
      }
      const id = window.setTimeout(() => fireOnce(api.masterFinishGauntlet), Math.max(300, matchLeft + 800));
      return () => window.clearTimeout(id);
    }
  }, [
    autoPilot,
    snapshot?.game.phase,
    snapshot?.game.qkey,
    snapshot?.game.q_index,
    snapshot?.game.q_kind,
    snapshot?.game.pool_pick_deadline,
    snapshot?.game.minigame_tutorial_deadline,
    snapshot?.game.topic_pick_deadline,
    snapshot?.game.q_prep_deadline,
    snapshot?.game.q_deadline,
    snapshot?.game.q_closed_deadline,
    snapshot?.game.active_gauntlet?.tutorial_deadline,
    snapshot?.game.active_gauntlet?.deadline,
    snapshot?.game.active_gauntlet?.minigame,
    snapshot?.game.active_gauntlet?.taboo_state?.turn_deadline,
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
        <div className="toy-card center">{t('Caricamento Regia Master...', 'Loading Host Console...')}</div>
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
  const grStepPct = Math.max(10, Math.min(100, game.gr_step_pct ?? 25));
  const grTargets = game.gift_reverse_targets ?? [];
  const grPickingTargets = game.phase === 'gift_reverse' && grTargets.length === 0;
  const grActiveTier = Math.max(1, Math.min(3, Math.floor(game.gift_reverse_tier ?? 1)));
  const grRequiredCount = 1;
  const availablePoolTopics = (game.round_topic_pool ?? []).filter(
    (k) => !(game.round_used_topics ?? []).includes(k),
  );
  const queuedPowers = power_events.filter((e) => e.status === 'queued');
  const activeBoostId =
    game.boost_round_key === `${game.stage}-${game.round}`
      ? (game.boost_player_id ?? game.boost_player_ids?.[0] ?? null)
      : null;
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
      setErr(e instanceof Error ? e.message : t('Errore export CSV', 'CSV export error'));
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
              {t('👑 REGIA', '👑 HOST')} · {code.toUpperCase()}
            </div>
            <div style={{ fontSize: '0.72rem', color: '#BDD2EE' }}>
              {game.stage === 6 ? t('FINALE', 'FINAL') : t(`Tappa ${game.stage} · Manche ${game.round}`, `Stage ${game.stage} · Round ${game.round}`)} · {t('Quiz', 'Quiz')} {game.q_index}/{quizzesPerRound} ·{' '}
              <span style={{ color: connState === 'live' ? '#42c97d' : '#ffd166' }}>● {connState}</span>
            </div>
          </div>
          <div className="row" style={{ gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <LanguageToggle compact />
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
              aria-label={muted ? t('Attiva audio Master', 'Unmute host audio') : t('Disattiva audio Master', 'Mute host audio')}
              title={muted ? t('Audio disattivato', 'Audio muted') : t('Audio attivo', 'Audio on')}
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
              aria-label={game.paused ? t('Riprendi partita', 'Resume game') : t('Metti in pausa', 'Pause game')}
            >
              {game.paused ? '▶' : '⏸'}
            </button>
          </div>
        </div>

        <div className="row" style={{ marginTop: 6, gap: 4, overflowX: 'auto' }}>
          {([
            ['main', t('🎛️ Regia', '🎛️ Host')],
            ['qr', '📱 QR'],
            ['board', t('🏁 Pista', '🏁 Track')],
            ['feed', '📜 Feed'],
            ['tools', t('🛠️ Tool', '🛠️ Tools')],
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
        {game.paused && (
          <div
            className="toy-card col"
            style={{
              borderColor: '#FFE98A',
              background: 'linear-gradient(180deg, rgba(120, 82, 0, 0.96), rgba(45, 30, 0, 0.98))',
              padding: 10,
              gap: 8,
            }}
          >
            <div className="row-between">
              <strong style={{ fontSize: '0.88rem', color: '#FFE98A' }}>
                {t('⏸️ STAND-BY MASTER · VARIABILI LIVE', '⏸️ HOST STAND-BY · LIVE VARIABLES')}
              </strong>
              <button
                type="button"
                className="pill"
                disabled={busy}
                style={{ background: '#F4C430', color: '#0A1428', minBlockSize: 36, fontWeight: 900 }}
                onClick={() => run(api.masterTogglePause)}
              >
                {t('▶ RIPRENDI', '▶ RESUME')}
              </button>
            </div>

            <div className="col" style={{ gap: 4 }}>
              <div className="row-between" style={{ fontSize: '0.72rem', fontWeight: 700 }}>
                <span>{t('⏱️ Tempo quiz (5–120 s)', '⏱️ Quiz timer (5–120 s)')}</span>
                <strong style={{ color: '#FFE98A' }}>{roundTimeSec}s</strong>
              </div>
              <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
                {[10, 15, 20, 30, 45, 60, 90, 120].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    disabled={busy}
                    className="pill"
                    style={{
                      minBlockSize: 34,
                      paddingInline: 8,
                      fontSize: '0.72rem',
                      background: roundTimeSec === sec ? '#F4C430' : 'rgba(255,255,255,0.12)',
                      color: roundTimeSec === sec ? '#0A1428' : '#fff',
                    }}
                    onClick={() => run((tok) => api.masterSetRoundTime(tok, sec))}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            <div className="col" style={{ gap: 4 }}>
              <div className="row-between" style={{ fontSize: '0.72rem', fontWeight: 700 }}>
                <span>{t('🔄 % GIFT REVERSE per esatta', '🔄 GIFT REVERSE % per correct')}</span>
                <strong style={{ color: '#42c97d' }}>+{grStepPct}%</strong>
              </div>
              <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
                {[20, 25, 33, 50, 100].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    disabled={busy}
                    className="pill"
                    style={{
                      minBlockSize: 34,
                      paddingInline: 8,
                      fontSize: '0.72rem',
                      background: grStepPct === pct ? '#42c97d' : 'rgba(255,255,255,0.12)',
                      color: grStepPct === pct ? '#0A1428' : '#fff',
                    }}
                    onClick={() => run((tok) => api.masterSetGrStepPct(tok, pct))}
                  >
                    +{pct}%
                  </button>
                ))}
              </div>
            </div>

            <div className="row-between" style={{ gap: 6 }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 700 }}>{t('⚡ Soglia MANA', '⚡ MANA Threshold')}</span>
              <div className="stepper-ctrl">
                <button type="button" className="stepper-btn" style={{ inlineSize: 32, blockSize: 32, minInlineSize: 32, minBlockSize: 32 }} disabled={busy || manaThreshold <= 6} onClick={() => run((tok) => api.masterSetManaThreshold(tok, manaThreshold - 1))}>−</button>
                <strong style={{ minInlineSize: 26, textAlign: 'center', color: '#7BDFF2' }}>{manaThreshold}</strong>
                <button type="button" className="stepper-btn" style={{ inlineSize: 32, blockSize: 32, minInlineSize: 32, minBlockSize: 32 }} disabled={busy || manaThreshold >= 25} onClick={() => run((tok) => api.masterSetManaThreshold(tok, manaThreshold + 1))}>+</button>
              </div>
            </div>

            <div className="col" style={{ gap: 4 }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 700 }}>{t('🛠️ Assegna rapido PREMIO / MANA / GR%', '🛠️ Quick award PRIZE / MANA / GR%')}</span>
              <select className="cb-input" style={{ paddingBlock: 6 }} value={adjPlayer} onChange={(e) => setAdjPlayer(e.target.value)}>
                <option value="">{t('Seleziona giocatore...', 'Select player...')}</option>
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {characters.find((c) => c.id === p.character_id)?.short_name} (🎁{p.premio} · ⚡{p.mana} · 🔄{p.gift_reverse ?? 0}%)
                  </option>
                ))}
              </select>
              <div className="grid-3" style={{ gap: 4 }}>
                <input className="cb-input" style={{ paddingBlock: 6, fontSize: '0.78rem' }} type="number" placeholder="Δ 🎁" value={adjPremio} onChange={(e) => setAdjPremio(e.target.value)} />
                <input className="cb-input" style={{ paddingBlock: 6, fontSize: '0.78rem' }} type="number" placeholder="Δ ⚡" value={adjMana} onChange={(e) => setAdjMana(e.target.value)} />
                <input className="cb-input" style={{ paddingBlock: 6, fontSize: '0.78rem' }} type="number" placeholder="Δ GR%" value={adjGr} onChange={(e) => setAdjGr(e.target.value)} />
              </div>
              <button
                type="button"
                className="toy-btn toy-btn-blue"
                style={{ minBlockSize: 40, fontSize: '0.82rem' }}
                disabled={!adjPlayer || busy}
                onClick={() =>
                  run((tok) =>
                    api.masterAdjust(
                      tok,
                      adjPlayer,
                      adjPremio ? Number(adjPremio) || 0 : 0,
                      Number(adjMana) || 0,
                      adjReason || t('Stand-By Master', 'Host Stand-By'),
                      Number(adjGr) || 0,
                    ),
                  )
                }
              >
                {t('APPLICA ORA', 'APPLY NOW')}
              </button>
            </div>

            <button
              type="button"
              className="toy-btn toy-btn-gold"
              disabled={busy}
              style={{ inlineSize: '100%', minBlockSize: 44, fontSize: '0.9rem' }}
              onClick={() => run(api.masterTogglePause)}
            >
              {t('▶ RIPRENDI PARTITA', '▶ RESUME GAME')}
            </button>
          </div>
        )}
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
              {t('⚡ MANAPOWER IN CORSO', '⚡ MANAPOWER IN PROGRESS')}
            </strong>
            <button
              type="button"
              className="toy-btn toy-btn-gold"
              style={{ inlineSize: '100%', minBlockSize: 46, fontSize: '0.9rem' }}
              onClick={forceClosePower}
            >
              {t('← TORNA ALLA CONSOLE MASTER (CHIUDI POTERE)', '← BACK TO HOST CONSOLE (CLOSE POWER)')}
            </button>
          </div>
        )}

        {game.phase === 'opening_ceremony' && (
          <div
            className="toy-card col center"
            style={{
              position: 'sticky',
              top: 6,
              zIndex: 25,
              borderColor: '#FFE98A',
              background: 'linear-gradient(180deg, #b91c1c, #7f1d1d)',
              padding: 10,
              gap: 8,
            }}
          >
            <strong style={{ fontSize: '0.84rem', color: '#FFE98A' }}>
              {t('🛷 ASSEGNAZIONE REGALI INIZIALI IN CORSO', '🛷 STARTING GIFTS CEREMONY ACTIVE')}
            </strong>
            <button
              type="button"
              className="toy-btn toy-btn-gold"
              disabled={busy}
              style={{ inlineSize: '100%', minBlockSize: 44, fontSize: '0.9rem' }}
              onClick={() => run(api.masterFinishOpening)}
            >
              {t('🏁 POSIZIONA PEDINE SULLA PISTA', '🏁 PLACE PAWNS ON TRACK')}
            </button>
          </div>
        )}

        {game.phase === 'gift_reverse' && (
          <div
            className="toy-card col center"
            style={{
              position: 'sticky',
              top: 6,
              zIndex: 25,
              borderColor: '#FFE98A',
              background: 'linear-gradient(180deg, #b91c1c, #7f1d1d)',
              padding: 10,
              gap: 8,
            }}
          >
            <strong style={{ fontSize: '0.84rem', color: '#FFE98A' }}>
              {t('🎁 GIFT REVERSE IN CORSO · GIOCO CONGELATO', '🎁 GIFT REVERSE ACTIVE · GAME FROZEN')}
            </strong>
            <button
              type="button"
              className="toy-btn toy-btn-gold"
              disabled={busy}
              style={{ inlineSize: '100%', minBlockSize: 46, fontSize: '0.9rem' }}
              onClick={() => run(api.masterResumeGiftReverse)}
            >
              {t('▶️ RIAVVIA GIOCO (CHIUDI GIFT REVERSE)', '▶️ RESUME GAME (CLOSE GIFT REVERSE)')}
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
            milestones={game.milestones}
            laneCount={game.custom_mode ? game.declared_players_count : Math.max(7, characters.length)}
          />
        )}
        {panel === 'feed' && <Feed events={events} characters={characters} />}
        {panel === 'tools' && (
          <div className="col" style={{ gap: 10 }}>
            <div className="toy-card col" style={{ gap: 8 }}>
              <h2 className="txt-outline" style={{ fontSize: '1.15rem', color: '#7BDFF2' }}>
                {t('⚡ Soglia attivazione MANA', '⚡ MANA Activation Threshold')}
              </h2>
              <div className="muted" style={{ fontSize: '0.76rem' }}>
                {t(
                  'Modifica in tempo reale quanti punti MANA servono ai giocatori per attivare (e pagare) il proprio potere.',
                  'Adjust in real time how many MANA points players need to trigger (and spend on) their power.',
                )}
              </div>
              <div className="stepper-row">
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{t('Soglia attuale', 'Current threshold')}</div>
                  <div className="muted" style={{ fontSize: '0.7rem' }}>
                    {t(
                      `Da 6 a 25 · ricarica max +${Math.max(1, Math.min(Math.round((7 * manaThreshold) / 10), manaThreshold - 2))} MANA · 1/manche`,
                      `6 to 25 · max recharge +${Math.max(1, Math.min(Math.round((7 * manaThreshold) / 10), manaThreshold - 2))} MANA · 1/round`,
                    )}
                  </div>
                </div>
                <div className="stepper-ctrl">
                  <button
                    type="button"
                    className="stepper-btn"
                    disabled={busy || manaThreshold <= 6}
                    onClick={() => run((tok) => api.masterSetManaThreshold(tok, manaThreshold - 1))}
                    aria-label={t('Riduci soglia MANA', 'Decrease MANA threshold')}
                  >
                    −
                  </button>
                  <strong className="txt-outline" style={{ minInlineSize: 30, textAlign: 'center', fontSize: '1.25rem', color: '#FFE98A' }}>
                    {manaThreshold}
                  </strong>
                  <button
                    type="button"
                    className="stepper-btn"
                    disabled={busy || manaThreshold >= 25}
                    onClick={() => run((tok) => api.masterSetManaThreshold(tok, manaThreshold + 1))}
                    aria-label={t('Aumenta soglia MANA', 'Increase MANA threshold')}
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

            {/* v6.0 Master Custom Mode, Photo Funko Creator & 6-Milestone Tile Editor */}
            <div className="toy-card col" style={{ gap: 10, borderColor: '#8B5CF6' }}>
              <h2 className="txt-outline" style={{ fontSize: '1.1rem', color: '#C4B5FD' }}>
                {t('🧸 Modalità Custom & Pedine', '🧸 Custom Mode & Pawns')}
              </h2>
              <div className="row-between">
                <div style={{ fontSize: '0.78rem' }}>
                  <b>{t('Versione Custom', 'Custom Mode')}</b>
                  <div className="muted" style={{ fontSize: '0.68rem' }}>
                    {game.custom_mode
                      ? t(`Attiva · max ${game.declared_players_count ?? 9} giocatori`, `Active · max ${game.declared_players_count ?? 9} players`)
                      : t('Disattiva (roster completo)', 'Off (full roster)')}
                  </div>
                </div>
                <button
                  type="button"
                  className="pill"
                  disabled={busy}
                  style={{
                    background: game.custom_mode ? '#8B5CF6' : '#334155',
                    color: '#fff',
                    minBlockSize: 36,
                    paddingInline: 12,
                  }}
                  onClick={() =>
                    run((tok) =>
                      api.masterConfigureCustomMode(tok, !game.custom_mode, game.declared_players_count ?? 9),
                    )
                  }
                >
                  {game.custom_mode ? 'ON' : 'OFF'}
                </button>
              </div>
              {game.custom_mode && (
                <div className="stepper-row">
                  <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>{t('Giocatori dichiarati', 'Declared players')}</span>
                  <div className="row" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className="pill"
                      disabled={busy || (game.declared_players_count ?? 9) <= 2}
                      style={{ minInlineSize: 32, justifyContent: 'center', background: '#1E293B', color: '#fff' }}
                      onClick={() =>
                        run((tok) =>
                          api.masterConfigureCustomMode(tok, true, Math.max(2, (game.declared_players_count ?? 9) - 1)),
                        )
                      }
                    >
                      −
                    </button>
                    <strong style={{ color: '#FFE98A', minInlineSize: 28, textAlign: 'center' }}>
                      {game.declared_players_count ?? 9}
                    </strong>
                    <button
                      type="button"
                      className="pill"
                      disabled={busy || (game.declared_players_count ?? 9) >= 12}
                      style={{ minInlineSize: 32, justifyContent: 'center', background: '#1E293B', color: '#fff' }}
                      onClick={() =>
                        run((tok) =>
                          api.masterConfigureCustomMode(tok, true, Math.min(12, (game.declared_players_count ?? 9) + 1)),
                        )
                      }
                    >
                      +
                    </button>
                  </div>
                </div>
              )}
              <button
                type="button"
                className="toy-btn toy-btn-purple"
                style={{ minBlockSize: 42, fontSize: '0.82rem' }}
                onClick={() => setCustomModalOpen(true)}
              >
                ➕ {t('CREA NUOVA PEDINA DA FOTO (FUNKO)', 'CREATE PHOTO FUNKO PAWN')}
              </button>
              <MilestonesEditor
                value={draftMilestones ?? normalizeMilestonesForEditor(game.milestones)}
                onChange={(next) => setDraftMilestones(next)}
                busy={busy}
                onSave={() => {
                  const list = draftMilestones ?? normalizeMilestonesForEditor(game.milestones);
                  void run((tok) =>
                    api.masterSetMilestones(
                      tok,
                      list.map((m) => ({ id: m.id, tile: m.tile, kind: m.kind })),
                    ),
                  ).then(() => setDraftMilestones(null));
                }}
              />
              <div className="col" style={{ gap: 6, background: 'rgba(10,20,40,0.6)', borderRadius: 12, padding: 8, border: '1.5px solid rgba(253,224,71,0.35)' }}>
                <div className="row-between" style={{ fontSize: '0.78rem', fontWeight: 800 }}>
                  <span style={{ color: '#FDE047' }}>⏱️ {t('Durata Guanto di Sfida', 'Gauntlet Duration')}</span>
                  <span>{game.active_gauntlet?.duration_sec ?? game.gauntlet_duration_sec ?? 120}s</span>
                </div>
                <div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>
                  {[60, 90, 120, 150, 180].map((sec) => {
                    const active = (game.active_gauntlet?.duration_sec ?? game.gauntlet_duration_sec ?? 120) === sec;
                    return (
                      <button
                        key={sec}
                        type="button"
                        disabled={busy}
                        className="pill"
                        style={{
                          minBlockSize: 34,
                          paddingInline: 9,
                          fontSize: '0.72rem',
                          background: active ? '#FDE047' : 'rgba(10,20,40,0.85)',
                          color: active ? '#0A1428' : '#E6F0FF',
                        }}
                        onClick={() => void run((tok) => api.masterSetGauntletDuration(tok, sec))}
                      >
                        {sec}s
                      </button>
                    );
                  })}
                  {game.phase === 'gauntlet_live' && ([-15, 15, 30] as const).map((delta) => (
                    <button
                      key={`d-${delta}`}
                      type="button"
                      disabled={busy}
                      className="pill"
                      style={{
                        minBlockSize: 34,
                        paddingInline: 9,
                        fontSize: '0.72rem',
                        background: delta < 0 ? '#7F1D1D' : '#14532D',
                        borderColor: delta < 0 ? '#F87171' : '#4ADE80',
                        color: '#fff',
                      }}
                      onClick={() => void run((tok) => api.masterAdjustGauntletDuration(tok, delta))}
                    >
                      {delta > 0 ? `+${delta}s` : `${delta}s`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="toy-card col" style={{ gap: 8 }}>
              <h2 className="txt-outline" style={{ fontSize: '1.15rem', color: '#42c97d' }}>
                {t('🔄 % GIFT REVERSE per risposta esatta', '🔄 GIFT REVERSE % per correct answer')}
              </h2>
              <div className="muted" style={{ fontSize: '0.76rem' }}>
                {t(
                  'Barra 0–300% (L1: 5🎁/4⚡, L2: 10🎁/7⚡, L3: 15🎁/10⚡). Un errore azzera SOLO il segmento incompleto. Il lancio azzera solo la barra del lanciante.',
                  '0–300% bar (L1: 5🎁/4⚡, L2: 10🎁/7⚡, L3: 15🎁/10⚡). Wrong answer resets ONLY the incomplete segment. Launching resets only the caster bar.',
                )}
              </div>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                {[20, 25, 33, 50, 100].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    disabled={busy}
                    className="pill"
                    style={{
                      minBlockSize: 40,
                      paddingInline: 12,
                      background: grStepPct === pct ? '#42c97d' : 'rgba(255,255,255,0.1)',
                      color: grStepPct === pct ? '#0A1428' : '#fff',
                      fontSize: '0.78rem',
                    }}
                    onClick={() => run((tok) => api.masterSetGrStepPct(tok, pct))}
                  >
                    +{pct}%
                  </button>
                ))}
              </div>
              <div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: '0.76rem', width: '100%' }}>{t('⏱️ Tempo risposta quiz (5–120 s)', '⏱️ Quiz timer (5–120 s)')}</strong>
                {[10, 15, 20, 30, 45, 60, 90, 120].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    disabled={busy}
                    className="pill"
                    style={{
                      minBlockSize: 36,
                      paddingInline: 10,
                      background: roundTimeSec === sec ? '#F4C430' : 'rgba(255,255,255,0.1)',
                      color: roundTimeSec === sec ? '#0A1428' : '#fff',
                      fontSize: '0.74rem',
                    }}
                    onClick={() => run((tok) => api.masterSetRoundTime(tok, sec))}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            <div className="toy-card col" style={{ gap: 8 }}>
              <h2 className="txt-outline" style={{ fontSize: '1.15rem', color: '#FFE98A' }}>
                {t('🛠️ Correzione manuale punti', '🛠️ Manual Score Adjustment')}
              </h2>
              <select className="cb-input" value={adjPlayer} onChange={(e) => setAdjPlayer(e.target.value)}>
                <option value="">{t('Seleziona giocatore...', 'Select player...')}</option>
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {characters.find((c) => c.id === p.character_id)?.short_name} (🎁 {p.premio} / ⚡ {p.mana} / 🔄 {p.gift_reverse ?? 0}%)
                  </option>
                ))}
              </select>
              <div className="grid-3" style={{ gap: 6 }}>
                <input className="cb-input" type="number" placeholder={t('Δ PREMIO', 'Δ PRIZE')} value={adjPremio} onChange={(e) => setAdjPremio(e.target.value)} />
                <input className="cb-input" type="number" placeholder="Δ MANA" value={adjMana} onChange={(e) => setAdjMana(e.target.value)} />
                <input className="cb-input" type="number" placeholder="Δ GR %" value={adjGr} onChange={(e) => setAdjGr(e.target.value)} />
              </div>
              <input className="cb-input" placeholder={t('Motivo (es. bonus tecnico)', 'Reason (e.g. bonus)')} value={adjReason} onChange={(e) => setAdjReason(e.target.value)} />
              <button
                type="button"
                className="toy-btn toy-btn-blue"
                disabled={!adjPlayer || busy}
                onClick={() =>
                  run((tok) =>
                    api.masterAdjust(
                      tok,
                      adjPlayer,
                      adjPremio ? Number(adjPremio) || 0 : 0,
                      Number(adjMana) || 0,
                      adjReason || t('Correzione Master', 'Host adjustment'),
                      Number(adjGr) || 0,
                    ),
                  )
                }
              >
                {t('APPLICA CORREZIONE', 'APPLY ADJUSTMENT')}
              </button>
            </div>

            <div className="toy-card col" style={{ gap: 8, borderColor: 'rgba(255,233,138,0.45)' }}>
              <h2 className="txt-outline" style={{ fontSize: '1.15rem', color: '#FFE98A' }}>
                {t('⚙️ Gestione Partita', '⚙️ Game Lifecycle')}
              </h2>
              <div className="muted" style={{ fontSize: '0.76rem' }}>
                {t(
                  'Azzera mantiene lo stesso codice/QR e i giocatori già uniti. Fine chiude la partita e mostra il podio finale. Nuova apre una stanza nuova.',
                  'Reset keeps the same code/QR and joined players. End finishes the game and shows the final podium. New opens a fresh room.',
                )}
              </div>
              <div className="col" style={{ gap: 8 }}>
                <button
                  type="button"
                  className="toy-btn toy-btn-blue"
                  disabled={busy}
                  onClick={() => setConfirmAction('reset')}
                >
                  {t('🔄 AZZERA PARTITA', '🔄 RESET GAME')}
                </button>
                <button
                  type="button"
                  className="toy-btn toy-btn-red"
                  disabled={busy || game.phase === 'finished'}
                  onClick={() => setConfirmAction('end')}
                >
                  {t('🏁 FINE PARTITA', '🏁 END GAME')}
                </button>
                <button
                  type="button"
                  className="toy-btn toy-btn-gold"
                  disabled={busy}
                  onClick={() => setConfirmAction('new')}
                >
                  {t('🆕 NUOVA PARTITA', '🆕 NEW GAME')}
                </button>
              </div>
              {confirmAction && (
                <div
                  className="col"
                  style={{
                    gap: 8,
                    padding: 10,
                    borderRadius: 12,
                    border: '2px solid #FFE98A',
                    background: 'rgba(127, 29, 29, 0.85)',
                  }}
                >
                  <strong style={{ fontSize: '0.82rem', color: '#FFE98A' }}>
                    {confirmAction === 'reset'
                      ? t('Confermi di azzerare tutti i punteggi e tornare in lobby (stesso QR)?', 'Reset all scores and return to lobby (same QR)?')
                      : confirmAction === 'end'
                        ? t('Confermi di chiudere subito la partita e mostrare la classifica finale?', 'End the game now and show final standings?')
                        : t('Vuoi uscire da questa stanza e creare una nuova partita?', 'Leave this room and create a new game?')}
                  </strong>
                  <div className="row" style={{ gap: 8 }}>
                    <button
                      type="button"
                      className="toy-btn toy-btn-gold grow"
                      disabled={busy}
                      onClick={() => {
                        const act = confirmAction;
                        setConfirmAction(null);
                        if (act === 'reset') {
                          void run(async (tok) => {
                            await api.masterResetGame(tok);
                            setPanel('main');
                          });
                        } else if (act === 'end') {
                          void run(async (tok) => {
                            await api.masterEndGame(tok);
                            setPanel('main');
                          });
                        } else if (act === 'new') {
                          onNavigate('#/master');
                        }
                      }}
                    >
                      {t('✓ CONFERMA', '✓ CONFIRM')}
                    </button>
                    <button
                      type="button"
                      className="toy-btn toy-btn-dark grow"
                      disabled={busy}
                      onClick={() => setConfirmAction(null)}
                    >
                      {t('ANNULLA', 'CANCEL')}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="toy-card col" style={{ gap: 8 }}>
              <div className="muted" style={{ fontSize: '0.78rem', textAlign: 'center' }}>
                {t('Configurazione:', 'Setup:')} {game.stages_count ?? 5} {t('tappe', 'stages')} · {game.rounds_per_stage ?? 5} {t('manche/tappa', 'rounds/stage')} · {quizzesPerRound} {t('quiz', 'quizzes')}{includeMinigame ? ' + 🎮 Mini-Game' : ''} · ⏱️ {roundTimeSec}s · MANA ≥ {manaThreshold}
                {game.include_final !== false ? t(' + Finale ×2', ' + Final ×2') : ''}
              </div>
              <button type="button" className="toy-btn toy-btn-green" onClick={exportCsv}>
                {t('📥 ESPORTA CLASSIFICA CSV', '📥 EXPORT STANDINGS CSV')}
              </button>
              <button type="button" className="toy-btn toy-btn-dark" onClick={() => onNavigate('#/')}>
                {t('TORNA ALLA HOME', 'BACK TO HOME')}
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
                      {t(
                        `Giocatori pronti (${players.length}/${game.custom_mode ? (game.declared_players_count ?? characters.length) : characters.length})`,
                        `Players ready (${players.length}/${game.custom_mode ? (game.declared_players_count ?? characters.length) : characters.length})`,
                      )}
                    </h2>
                    <span className="pill" style={{ fontSize: '0.68rem' }}>
                      {totalRounds} {t('manche', 'rounds')} · {quizzesPerRound} {t('quiz', 'quizzes')}
                    </span>
                  </div>
                  <div className="col" style={{ gap: 6 }}>
                    {characters.map((c) => {
                      const p = players.find((x) => x.character_id === c.id);
                      return (
                        <div key={c.id} className="row" style={{ background: 'rgba(6,15,34,0.72)', borderRadius: 12, padding: '6px 10px' }}>
                          <img src={portraitUrl(c.id, c)} alt="" style={{ inlineSize: 32, blockSize: 32, borderRadius: '50%', background: c.color, objectFit: 'cover' }} />
                          <span className="grow" style={{ fontWeight: 700 }}>{c.short_name}{c.is_custom ? ' ✨' : ''}</span>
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
                                {t('Libera', 'Free')}
                              </button>
                            </>
                          ) : (
                            <div className="row" style={{ gap: 4 }}>
                              <span className="muted" style={{ fontSize: '0.78rem' }}>{t('Libera', 'Open')}</span>
                              {c.is_custom && (
                                <button
                                  type="button"
                                  className="pill"
                                  style={{ background: '#7F1D1D', color: '#fff', fontSize: '0.68rem', minBlockSize: 30, paddingInline: 7 }}
                                  onClick={() => run((tok) => api.masterDeleteCustomCharacter(tok, c.id))}
                                  aria-label={t('Elimina pedina custom', 'Delete custom pawn')}
                                >
                                  🗑️
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    className="toy-btn toy-btn-purple"
                    style={{ inlineSize: '100%', minBlockSize: 40, fontSize: '0.8rem' }}
                    onClick={() => setCustomModalOpen(true)}
                  >
                    ➕ {t('Crea Pedina Funko da Foto', 'Create Photo Funko Pawn')}
                  </button>
                  <button
                    type="button"
                    className="toy-btn toy-btn-green pulse-ready"
                    disabled={players.length < 2 || busy}
                    onClick={() => {
                      unlockAudio();
                      sfx.sleighLaunch();
                      void run(api.masterStartOpening);
                    }}
                    style={{ inlineSize: '100%' }}
                  >
                    {t(`🛷 AVVIA PARTITA · OPENING SLITTA (${players.length} giocatori)`, `🛷 START GAME · SLEIGH OPENING (${players.length} players)`)}
                  </button>
                </div>
              </>
            )}

            {/* OPENING: 5s COUNTDOWN & LIVE SLEIGH PUZZLE */}
            {(game.phase === 'opening_countdown' || game.phase === 'opening_live') && (
              <OpeningSleighPhase
                mode={game.phase === 'opening_countdown' ? 'countdown' : 'live'}
                deadline={game.opening_deadline ?? null}
                puzzle={snapshot.opening_puzzle ?? null}
                myOpening={null}
                submittedCount={snapshot.opening_submitted_count ?? 0}
                totalPlayers={players.length}
                isMaster
                busy={busy}
                onMasterLaunchNow={() => run(api.masterLaunchOpening)}
                onMasterCloseNow={() => run(api.masterCloseOpening)}
              />
            )}

            {/* ROUND INTRO — Per-manche response time + ONE TAP starts all consecutive quizzes + mini-game! */}
            {game.phase === 'round_intro' && (
              <div className="toy-card col center cb-phase-enter" style={{ gap: 10 }}>
                <h2 className="txt-outline-lg" style={{ fontSize: '1.45rem', color: '#FFE98A' }}>
                  {game.stage === 6 ? t('⭐ TAPPA FINALE (×2)', '⭐ FINAL STAGE (×2)') : t(`Tappa ${game.stage} · Manche ${game.round}`, `Stage ${game.stage} · Round ${game.round}`)}
                </h2>

                {/* Per-manche quiz timer selector */}
                <div className="col" style={{ gap: 6, inlineSize: '100%', background: 'rgba(6,15,34,0.72)', borderRadius: 12, padding: 8, border: '2px solid rgba(255,255,255,0.14)' }}>
                  <div className="row-between" style={{ fontSize: '0.76rem', fontWeight: 700 }}>
                    <span>{t('⏱️ Tempo risposta max quiz (questa manche)', '⏱️ Max quiz timer (this round)')}</span>
                    <strong style={{ color: '#FFE98A' }}>{roundTimeSec} s</strong>
                  </div>
                  <div className="row" style={{ gap: 5, justifyContent: 'center', flexWrap: 'wrap' }}>
                    {[10, 15, 20, 30, 45, 60, 90, 120].map((sec) => (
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
                    ? t(
                        `Auto ON: ${quizzesPerRound} quiz (${roundTimeSec}s)${includeMinigame ? ' + 🎮 1 mini-game (30s+)' : ''} in sequenza!`,
                        `Auto ON: ${quizzesPerRound} quizzes (${roundTimeSec}s)${includeMinigame ? ' + 🎮 1 mini-game (30s+)' : ''} back-to-back!`,
                      )
                    : t('Modalità manuale: controlla ogni turno passo dopo passo.', 'Manual mode: control every turn step by step.')}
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
                  {t(`🚦 AVVIA MANCHE (${quizzesPerRound} quiz${includeMinigame ? ' + Mini-Game' : ''})`, `🚦 START ROUND (${quizzesPerRound} quizzes${includeMinigame ? ' + Mini-Game' : ''})`)}
                </button>
                <button
                  type="button"
                  className="toy-btn toy-btn-blue"
                  disabled={busy}
                  onClick={() => run(api.masterShowOverall)}
                  style={{ inlineSize: '100%' }}
                >
                  {t('📊 MOSTRA CLASSIFICA GENERALE', '📊 SHOW OVERALL STANDINGS')}
                </button>
              </div>
            )}

            {/* GIFT REVERSE Phase 1: On-track player swap selection live view for Master */}
            {grPickingTargets && (
              <div className="col cb-phase-enter" style={{ gap: 10 }}>
                <Board
                  players={players}
                  characters={characters}
                  completedRounds={game.completed_rounds}
                  totalRounds={totalRounds}
                  boostPlayerId={activeBoostId}
                  currentStage={game.stage}
                  giftReversePick={{
                    casterId: game.gift_reverse_caster_id ?? null,
                    tier: grActiveTier,
                    requiredCount: grRequiredCount,
                    isMeCaster: false,
                  }}
                />
              </div>
            )}

            {/* ROUND START: 6-TOPIC POOL PICKER (23 themes) */}
            {game.phase === 'round_topic_pool' && (
              <TopicPoolSelector
                pickerPlayerId={game.pool_picker_player_id ?? null}
                selectedTopics={game.round_topic_pool ?? []}
                deadline={game.pool_pick_deadline ?? null}
                players={players}
                characters={characters}
                roundNumber={game.round}
                stageNumber={game.stage}
                isFirstRound={game.stage === 1 && game.round === 1 && game.completed_rounds === 0}
                isMaster
                busy={busy}
                paused={game.paused}
                onMasterResolve={() => run((tok) => api.masterResolveTopicPool(tok))}
              />
            )}

            {/* MINI-GAME CALM TUTORIAL (9s before timer starts) */}
            {game.phase === 'minigame_tutorial' && (
              <div className="toy-card col center cb-phase-enter" style={{ gap: 10 }}>
                <span className="pill" style={{ background: '#9D4EDD', color: '#fff' }}>
                  📖 {t('BRIEFING MINI-GAME (9s · TIMER FERMO)', 'MINI-GAME BRIEFING (9s · TIMER PAUSED)')}
                </span>
                <div className="txt-outline-lg" style={{ fontSize: '1.6rem', color: '#FFE98A' }}>
                  ⏱️ {Math.max(0, Math.ceil(rem / 1000))} s
                </div>
                <p className="muted" style={{ fontSize: '0.82rem' }}>
                  {t(
                    'Tutti i giocatori stanno leggendo le 3 istruzioni prima che inizi il timer reale del mini-game.',
                    'All players are reading the 3 calm steps before the real mini-game timer starts.',
                  )}
                </p>
                <button
                  type="button"
                  className="toy-btn toy-btn-green"
                  disabled={busy}
                  style={{ inlineSize: '100%' }}
                  onClick={() => run(api.masterStartMinigame)}
                >
                  {t('🚀 AVVIA MINI-GAME ORA', '🚀 START MINI-GAME NOW')}
                </button>
              </div>
            )}

            {/* TOPIC / MINI-GAME PICK (7 seconds inside central track) */}
            {game.phase === 'topic_pick' && (
              <div className="col cb-phase-enter" style={{ gap: 10 }}>
                <Board
                  players={players}
                  characters={characters}
                  completedRounds={game.completed_rounds}
                  totalRounds={totalRounds}
                  boostPlayerId={activeBoostId}
                  currentStage={game.stage}
                  topicPick={{
                    kind: game.topic_pick_kind === 'minigame' ? 'minigame' : 'normal',
                    pickerPlayerId: game.topic_picker_player_id ?? null,
                    deadline: game.topic_pick_deadline ?? null,
                    isMePicker: false,
                    availableTopics: availablePoolTopics,
                    paused: game.paused,
                  }}
                />
                <button
                  type="button"
                  className="toy-btn toy-btn-gold"
                  disabled={busy}
                  onClick={() => run((tok) => api.masterResolveTopic(tok))}
                  style={{ inlineSize: '100%' }}
                >
                  {t('🎲 SCEGLI CASUALE ORA', '🎲 PICK RANDOM NOW')}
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
                        ? `${t('Scelte:', 'Picked:')} ${chosen_count}/${players.length}`
                        : `${t('Fatti:', 'Done:')} ${answered_count}/${game.q_kind === 'shot' ? Math.max(1, players.length - 1) : players.length}`}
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
                        : 7000;
                  const secsLeft = Math.ceil(rem / 1000);
                  const pctLeft = Math.max(0, Math.min(100, Math.round((rem / totalMs) * 100)));
                  const isUrgent = game.phase !== 'question_closed' && rem > 0 && secsLeft <= (game.q_kind === 'minigame' ? 8 : 3);
                  const expected = game.q_kind === 'shot' ? Math.max(1, players.length - 1) : players.length;
                  return (
                    <div className={`cb-master-countdown ${isUrgent ? 'urgent cb-countdown-urgent' : ''}`}>
                      <div className="row-between">
                        <span className="cb-master-timer-num" style={{ whiteSpace: 'nowrap', fontSize: game.phase === 'question_closed' ? 'clamp(1.25rem, 5.2vw, 1.65rem)' : undefined }}>
                          {game.phase === 'question_closed'
                            ? rem > 0 && game.q_kind !== 'shot'
                              ? t(`✓ ESATTO · ${Math.min(7, secsLeft)} s`, `✓ RESULT · ${Math.min(7, secsLeft)} s`)
                              : t('✓ CHIUSA', '✓ CLOSED')
                            : `⏱️ ${secsLeft} s`}
                        </span>
                        <span className="pill" style={{ background: 'rgba(255,255,255,0.14)', color: '#FFE98A', fontSize: '0.8rem' }}>
                          {game.phase === 'question_prep'
                            ? `${t('Scelte:', 'Picked:')} ${chosen_count}/${players.length}`
                            : `${t('Risposte:', 'Answers:')} ${answered_count}/${expected}`}
                        </span>
                      </div>
                      {(game.phase !== 'question_closed' || (rem > 0 && game.q_kind !== 'shot')) && (
                        <div className="cb-countdown-bar" role="timer" aria-live="off">
                          <div
                            className={`cb-countdown-fill ${isUrgent ? 'urgent' : pctLeft <= 40 ? 'warn' : ''}`}
                            style={{ inlineSize: `${pctLeft}%` }}
                          />
                          <span className="cb-countdown-label">
                            {game.phase === 'question_prep'
                              ? t(`Scelta difficoltà: ${secsLeft} s`, `Pick difficulty: ${secsLeft} s`)
                              : game.phase === 'question_closed'
                                ? t(`Risultato esatto: ${Math.min(7, secsLeft)} s`, `Correct result: ${Math.min(7, secsLeft)} s`)
                                : t(`${secsLeft} s rimasti`, `${secsLeft} s left`)}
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
                    {t('🤖 Auto-Pilot attivo:', '🤖 Auto-Pilot on:')} {game.phase === 'question_prep'
                      ? t(`scelte ${chosen_count}/${players.length} → VIA automatico!`, `picks ${chosen_count}/${players.length} → auto GO!`)
                      : game.phase === 'question_live'
                        ? t(`completati ${answered_count}/${players.length} → chiusura automatica!`, `done ${answered_count}/${players.length} → auto close!`)
                        : game.q_index < slotsPerRound
                          ? game.q_index === quizzesPerRound && includeMinigame
                            ? t('avvio automatico 🎮 Mini-Game...', 'auto-starting 🎮 Mini-Game...')
                            : t(`avvio automatico Quiz ${game.q_index + 1}/${quizzesPerRound}...`, `auto-starting Quiz ${game.q_index + 1}/${quizzesPerRound}...`)
                          : t('calcolo classifica di manche...', 'calculating round standings...')}
                  </div>
                )}

                {/* Master-only question & answer preview */}
                {master_preview && (
                  <div className="col" style={{ gap: 6, background: 'rgba(5,13,30,0.8)', borderRadius: 14, padding: 10 }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#FFE98A' }}>
                      {locTheme(master_preview.theme, lang).emoji} {locTheme(master_preview.theme, lang).label} ({t('SOLO MASTER', 'HOST ONLY')})
                    </div>
                    {(['basic', 'medium', 'advanced', 'extreme'] as const).map((lvl) => {
                      const v = master_preview.variants[lvl];
                      const cIdx = master_preview.correct[lvl];
                      if (!v) return null;
                      const qText = lang === 'en' ? (v.text_en ?? v.text) : v.text;
                      const qOpts = lang === 'en' ? (v.options_en ?? v.options) : v.options;
                      return (
                        <div key={lvl} style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 5, fontSize: '0.8rem' }}>
                          <strong style={{ color: lvl === 'extreme' ? '#7BDFF2' : lvl === 'advanced' ? '#ff6b6b' : lvl === 'medium' ? '#ffd166' : '#42c97d' }}>
                            {lvl.toUpperCase()}:
                          </strong>{' '}
                          {qText}
                          {cIdx !== undefined && (
                            <div style={{ color: '#42c97d', fontWeight: 700 }}>✓ {qOpts[cIdx]}</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {game.phase === 'question_prep' && (
                  <button type="button" className="toy-btn toy-btn-green" disabled={busy} onClick={() => run(api.masterGo)}>
                    🚀 {autoPilot ? t('VIA ORA (SALTA ATTESA)', 'GO NOW (SKIP WAIT)') : t('VIA! (APRI TIMER)', 'GO! (START TIMER)')}
                  </button>
                )}

                {game.phase === 'question_live' && (
                  <>
                    <div className="center" style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                      {t('Hanno risposto:', 'Answered:')} <strong>{answered_count}</strong> / {game.q_kind === 'shot' ? Math.max(1, players.length - 1) : players.length}
                    </div>
                    <button
                      type="button"
                      className="toy-btn toy-btn-red"
                      disabled={busy}
                      onClick={() => run(game.q_kind === 'shot' ? api.masterCloseShot : api.masterClose)}
                    >
                      ⏹️ {t(`CHIUDI ${game.q_kind === 'shot' ? 'SINGLE-SHOT' : 'ORA'}`, `CLOSE ${game.q_kind === 'shot' ? 'SINGLE-SHOT' : 'NOW'}`)}
                    </button>
                  </>
                )}

                {game.phase === 'question_closed' && game.q_kind === 'shot' && (
                  <button type="button" className="toy-btn toy-btn-purple" disabled={busy} onClick={() => run(api.masterPowerDone)}>
                    {t('CONTINUA (FINE EFFETTO)', 'CONTINUE (END EFFECT)')}
                  </button>
                )}

                {game.phase === 'question_closed' && game.q_kind !== 'shot' && (
                  game.q_index < slotsPerRound ? (
                    <button type="button" className="toy-btn toy-btn-gold" disabled={busy} onClick={() => run(api.masterPrepare)}>
                      ➡️ {game.q_index === quizzesPerRound && includeMinigame ? t('AVVIA SUBITO MINI-GAME', 'START MINI-GAME NOW') : t(`PASSA AL QUIZ ${game.q_index + 1}`, `NEXT: QUIZ ${game.q_index + 1}`)}
                    </button>
                  ) : (
                    <button type="button" className="toy-btn toy-btn-green pulse-ready" disabled={busy} onClick={() => run(api.masterFinishRound)}>
                      {t('🏆 CALCOLA CLASSIFICA MANCHE', '🏆 CALCULATE ROUND STANDINGS')}
                    </button>
                  )
                )}

                {game.q_kind !== 'shot' && (
                  <button type="button" className="toy-btn toy-btn-dark" style={{ minBlockSize: 44 }} disabled={busy} onClick={() => run(api.masterRedoQuestion)}>
                    {t(`↩️ RIPETI QUESTO ${game.q_kind === 'minigame' ? 'MINI-GAME' : 'QUIZ'}`, `↩️ REPEAT THIS ${game.q_kind === 'minigame' ? 'MINI-GAME' : 'QUIZ'}`)}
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
                        {t('⬇️ Ultimo → 1°', '⬇️ Last → 1st')}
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
                        {t('⬆️ 1° → Ultimo', '⬆️ 1st → Last')}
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
                        ? t('✓ CLASSIFICA COMPLETA', '✓ STANDINGS COMPLETE')
                        : t(
                            `🥁 ANNUNCIA ${nextCandidate.pos}° POSTO (${revealedIds.length + 1}/${players.length})`,
                            `🥁 ANNOUNCE #${nextCandidate.pos} (${revealedIds.length + 1}/${players.length})`,
                          )}
                    </button>

                    {/* Free-pick direct announcement (Master ONLY) */}
                    {unrevealed.length > 1 && (
                      <div className="col" style={{ gap: 5 }}>
                        <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#FFE98A' }}>
                          {t('Oppure mostra direttamente chi vuoi (solo Master):', 'Or show anyone directly (Host only):')}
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
                        {t('⚡ Potere carico:', '⚡ Power ready:')}{' '}
                        {readyMana.map((p) => characters.find((c) => c.id === p.character_id)?.short_name).join(', ')}{' '}
                        {t('— attivabile liberamente ora!', '— can be triggered freely now!')}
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
                        {t('← CHIUDI CLASSIFICA', '← CLOSE STANDINGS')}
                      </button>
                    ) : game.phase !== 'final_ceremony' && (
                      <button
                        type="button"
                        className="toy-btn toy-btn-blue"
                        disabled={busy}
                        onClick={() => run(api.masterShowOverall)}
                        style={{ inlineSize: '100%' }}
                      >
                        {t('📊 CLASSIFICA GENERALE', '📊 OVERALL STANDINGS')}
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
                          ? t('🎉 CHIUDI PARTITA', '🎉 END GAME')
                          : game.stage === 6 || (game.stage === (game.stages_count ?? 5) && game.round === (game.rounds_per_stage ?? 5) && game.include_final === false)
                            ? t('👑 CERIMONIA FINALE', '👑 FINAL CEREMONY')
                            : t('➡️ PROSSIMA MANCHE', '➡️ NEXT ROUND')}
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
                <div className="pill" style={{ background: '#9D4EDD' }}>{t('⚡ ANIMAZIONE MANAPOWER IN CORSO', '⚡ MANAPOWER ANIMATION PLAYING')}</div>
                <p className="muted" style={{ fontSize: '0.84rem' }}>
                  {playingPower
                    ? t(
                        `Potere di ${characters.find((c) => c.id === playingPower.power_id)?.short_name ?? playingPower.power_id} in riproduzione su tutti gli schermi...`,
                        `${characters.find((c) => c.id === playingPower.power_id)?.short_name ?? playingPower.power_id}'s power playing on all screens...`,
                      )
                    : t('Ripristino stato partita...', 'Restoring game state...')}
                </p>
                <button
                  type="button"
                  className="toy-btn toy-btn-gold"
                  disabled={busy}
                  onClick={() => run(api.masterPowerDone)}
                  style={{ inlineSize: '100%' }}
                >
                  {t('⏭️ TERMINA ANIMAZIONE POTERE', '⏭️ END POWER ANIMATION')}
                </button>
              </div>
            )}

            {/* MANA WINDOW & POWER QUEUE */}
            {game.phase === 'mana_window' && (
              <div className="toy-card col cb-phase-enter" style={{ gap: 10 }}>
                <div className="row-between">
                  <h2 className="txt-outline" style={{ fontSize: '1.2rem', color: '#FFE98A' }}>
                    {t('⚡ Finestra MANA', '⚡ MANA Window')}
                  </h2>
                  <span className={`pill ${rem > 0 && Math.ceil(rem / 1000) <= 10 ? 'cb-countdown-urgent' : ''}`} style={{ background: rem > 0 ? '#D62839' : '#334155', fontSize: '0.9rem' }}>
                    {rem > 0 ? `⏱️ ${Math.ceil(rem / 1000)} s` : t('Chiusa', 'Closed')}
                  </span>
                </div>
                {rem > 0 && (
                  <div className={`cb-countdown-bar ${Math.ceil(rem / 1000) <= 10 ? 'cb-countdown-urgent' : ''}`} role="timer" aria-live="off">
                    <div
                      className={`cb-countdown-fill ${Math.ceil(rem / 1000) <= 10 ? 'urgent' : Math.ceil(rem / 1000) <= 20 ? 'warn' : ''}`}
                      style={{ inlineSize: `${Math.max(0, Math.min(100, Math.round((rem / 60000) * 100)))}%` }}
                    />
                    <span className="cb-countdown-label">{t(`${Math.ceil(rem / 1000)} s rimasti`, `${Math.ceil(rem / 1000)} s left`)}</span>
                  </div>
                )}

                {rem > 0 && (
                  <button type="button" className="toy-btn toy-btn-dark" disabled={busy} onClick={() => run(api.masterCloseMana)}>
                    {t('CHIUDI RACCOLTA POTERI', 'CLOSE POWER WINDOW')}
                  </button>
                )}

                <div className="col" style={{ gap: 6 }}>
                  <strong>{t('Coda poteri', 'Power queue')} ({queuedPowers.length}):</strong>
                  {queuedPowers.length === 0 && <p className="muted" style={{ fontSize: '0.86rem' }}>{t('Nessun potere in coda.', 'No powers queued.')}</p>}
                  {queuedPowers.map((ev) => {
                    const c = characters.find((x) => x.id === ev.power_id);
                    return (
                      <div key={ev.id} className="row" style={{ background: 'rgba(6,15,34,0.8)', borderRadius: 12, padding: '6px 10px' }}>
                        <img src={portraitUrl(ev.power_id)} alt="" style={{ inlineSize: 30, blockSize: 30, borderRadius: '50%' }} />
                        <span className="grow" style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                          {c?.short_name}{ev.copied_power ? ` (${t('copia', 'copy')} ${ev.copied_power})` : ''}
                        </span>
                        <span className="pill" style={{ fontSize: '0.68rem' }}>{t('IN CODA', 'QUEUED')}</span>
                      </div>
                    );
                  })}
                </div>

                {queuedPowers.length > 0 ? (
                  <button type="button" className="toy-btn toy-btn-purple pulse-ready" disabled={busy} onClick={() => run(api.masterPlayNextPower)}>
                    {t('🎬 RIPRODUCI PROSSIMO POTERE', '🎬 PLAY NEXT POWER')}
                  </button>
                ) : (
                  <button type="button" className="toy-btn toy-btn-green" disabled={busy} onClick={() => run(api.masterNext)}>
                    {t('➡️ PROSSIMA MANCHE', '➡️ NEXT ROUND')}
                  </button>
                )}
              </div>
            )}

            {/* v6.0 GUANTO DI SFIDA (Regia Master) */}
            {['gauntlet_setup', 'gauntlet_tutorial', 'gauntlet_live', 'gauntlet_results'].includes(game.phase) && (
              <GauntletHost
                snapshot={snapshot}
                isMaster
                myToken={null}
                masterToken={session?.masterToken ?? null}
              />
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
                  {t('📥 ESPORTA RISULTATI CSV', '📥 EXPORT RESULTS CSV')}
                </button>
                <div className="grid-2" style={{ gap: 8 }}>
                  <button
                    type="button"
                    className="toy-btn toy-btn-blue"
                    disabled={busy}
                    onClick={() => setConfirmAction('reset')}
                  >
                    {t('🔄 AZZERA PARTITA', '🔄 RESET GAME')}
                  </button>
                  <button
                    type="button"
                    className="toy-btn toy-btn-gold"
                    disabled={busy}
                    onClick={() => onNavigate('#/master')}
                  >
                    {t('🆕 NUOVA PARTITA', '🆕 NEW GAME')}
                  </button>
                </div>
                {confirmAction === 'reset' && (
                  <div
                    className="toy-card col"
                    style={{ gap: 8, borderColor: '#FFE98A', background: 'rgba(127, 29, 29, 0.9)' }}
                  >
                    <strong style={{ fontSize: '0.82rem', color: '#FFE98A' }}>
                      {t('Confermi di azzerare tutti i punteggi e ripartire dalla lobby (stesso QR)?', 'Reset all scores and return to lobby (same QR)?')}
                    </strong>
                    <div className="row" style={{ gap: 8 }}>
                      <button
                        type="button"
                        className="toy-btn toy-btn-gold grow"
                        disabled={busy}
                        onClick={() => {
                          setConfirmAction(null);
                          void run(api.masterResetGame);
                        }}
                      >
                        {t('✓ CONFERMA', '✓ CONFIRM')}
                      </button>
                      <button
                        type="button"
                        className="toy-btn toy-btn-dark grow"
                        disabled={busy}
                        onClick={() => setConfirmAction(null)}
                      >
                        {t('ANNULLA', 'CANCEL')}
                      </button>
                    </div>
                  </div>
                )}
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
          manaThreshold={manaThreshold}
          isMaster
          onFinish={handlePowerDone}
          onMasterExit={forceClosePower}
        />
      )}

      {game.phase === 'opening_ceremony' && (
        <OpeningSequence
          results={game.opening_results ?? []}
          characters={characters}
          isMaster
          busy={busy}
          onMasterContinue={() => run(api.masterFinishOpening)}
        />
      )}

      {customModalOpen && session && (
        <FunkoCustomModal
          masterToken={session.masterToken}
          onClose={() => setCustomModalOpen(false)}
          onCreated={() => void refresh()}
        />
      )}

      {game.phase === 'gift_reverse' && !grPickingTargets && (
        <GiftReverseSequence
          casterId={game.gift_reverse_caster_id}
          tier={grActiveTier}
          targetIds={grTargets}
          resource={game.gift_reverse_resource ?? null}
          stolen={game.gift_reverse_stolen ?? null}
          players={players}
          characters={characters}
          isMaster
          busy={busy}
          onMasterResume={() => run(api.masterResumeGiftReverse)}
        />
      )}
    </>
  );
}
