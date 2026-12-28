import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Board, MiniTrack } from '../components/Board';
import { BottomHUD } from '../components/BottomHUD';
import { CharacterSheetModal } from '../components/CharacterSheetModal';
import { Feed } from '../components/Feed';
import { GauntletHost } from '../components/gauntlet/GauntletHost';
import { GiftReverseSequence } from '../components/GiftReverseSequence';
import { LevelPicker } from '../components/LevelPicker';
import { MangaSequence } from '../components/MangaSequence';
import { MinigameHost } from '../components/minigames/MinigameHost';
import { OpeningSequence } from '../components/OpeningSequence';
import { OpeningSleighPhase } from '../components/OpeningSleighPhase';
import { PowerCard } from '../components/PowerCard';
import { QuizCard } from '../components/QuizCard';
import { RevealCeremony } from '../components/RevealCeremony';
import { RulesGuide } from '../components/RulesGuide';
import { ThresholdAlertBanner } from '../components/ThresholdAlertBanner';
import { TopHUD } from '../components/TopHUD';
import { TopicPoolSelector } from '../components/TopicPoolSelector';
import { ALL_MINIGAMES, localizeMinigame } from '../data/minigames';
import { api, sessionStore } from '../lib/api';
import { avatarUrl, registerCustomCharacterUrls } from '../lib/constants';
import { haptics } from '../lib/haptics';
import { useLang } from '../lib/i18n';
import { buildPowerPreviewEvent } from '../lib/powerPreview';
import { sfx, unlockAudio } from '../lib/sfx';
import { useGameSnapshot } from '../lib/store';
import type { CharacterId, PowerEvent, QuizLevel, Snapshot } from '../lib/types';

interface PlayerRouteProps {
  code: string;
  onNavigate: (hash: string) => void;
  demoSnapshot?: Snapshot | null;
  demoTab?: 'board' | 'power' | 'feed' | 'rank';
  demoShowManga?: boolean;
}

export function PlayerRoute({
  code,
  onNavigate,
  demoSnapshot,
  demoTab = 'board',
  demoShowManga = false,
}: PlayerRouteProps) {
  const { lang, t } = useLang();
  const session = useMemo(() => (demoSnapshot ? null : sessionStore.getPlayer(code)), [demoSnapshot, code]);
  const [tab, setTab] = useState<'board' | 'power' | 'feed'>(
    demoTab === 'power' || demoTab === 'feed' ? demoTab : 'board',
  );
  const [boardSheetOpen, setBoardSheetOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [charSheetOpen, setCharSheetOpen] = useState(false);
  const [previewPowerEvent, setPreviewPowerEvent] = useState<PowerEvent | null>(null);
  const [thresholdAlert, setThresholdAlert] = useState<{ kind: 'mana' | 'gr'; grTier?: number } | null>(null);
  const prevManaReadyRef = useRef(false);
  const prevGrTierRef = useRef(0);
  const [pulseMeKey, setPulseMeKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const inFlightRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const lastSoundQkeyRef = useRef<string | null>(null);
  const lastPhaseRef = useRef<string | null>(null);
  const boardSectionRef = useRef<HTMLDivElement | null>(null);
  const activePowerCtxRef = useRef<{ gameId: string; eventId: string } | null>(null);

  useEffect(() => {
    if (!demoSnapshot && !session) {
      onNavigate(`#/join/${code.toUpperCase()}`);
    }
  }, [demoSnapshot, session, code, onNavigate]);

  const { snapshot, loading, error, connState, refresh } = useGameSnapshot({
    gameId: demoSnapshot?.game.id ?? session?.gameId ?? null,
    token: session?.token ?? null,
    isPlayer: Boolean(session),
    demoSnapshot,
  });

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Audio feedback on phase transitions + quiz answer outcome + v6.0 threshold alerts
  useEffect(() => {
    if (!snapshot) return;
    registerCustomCharacterUrls(snapshot.characters);
    const { game, me } = snapshot;
    if (me) {
      const mTh = Math.max(6, Math.min(25, game.mana_threshold ?? 10));
      const isManaReadyNow = me.mana >= mTh;
      if (isManaReadyNow && !prevManaReadyRef.current) {
        sfx.manaThresholdReady();
        haptics.success();
        setThresholdAlert({ kind: 'mana' });
      }
      prevManaReadyRef.current = isManaReadyNow;

      const curGr = me.gift_reverse ?? 0;
      const curGrTier = curGr >= 300 ? 3 : curGr >= 200 ? 2 : curGr >= 100 ? 1 : 0;
      if (curGrTier > prevGrTierRef.current) {
        sfx.giftReverseTierReady(curGrTier);
        haptics.success();
        setThresholdAlert({ kind: 'gr', grTier: curGrTier });
      }
      prevGrTierRef.current = curGrTier;
    }
    const pKey = `${game.phase}:${game.qkey ?? ''}`;
    if (lastPhaseRef.current && lastPhaseRef.current !== pKey) {
      if (game.phase === 'round_intro') sfx.roundStart();
      else if (game.phase === 'opening_countdown') {
        sfx.questionOpen();
        setBoardSheetOpen(false);
        setTab('board');
      } else if (game.phase === 'opening_live') {
        sfx.whoosh();
        setBoardSheetOpen(false);
        setTab('board');
      } else if (game.phase === 'opening_ceremony') {
        setBoardSheetOpen(false);
        setTab('board');
      } else if (game.phase === 'round_topic_pool') {
        sfx.questionOpen();
        setBoardSheetOpen(false);
        setTab('board');
      } else if (game.phase === 'minigame_tutorial') {
        sfx.questionOpen();
        setBoardSheetOpen(false);
        setTab('board');
      } else if (game.phase === 'question_prep') {
        sfx.questionOpen();
        setBoardSheetOpen(false);
        setTab('board');
      } else if (game.phase === 'question_live') {
        sfx.whoosh();
        setBoardSheetOpen(false);
        setTab('board');
      } else if (game.phase === 'round_results' || game.phase === 'overall_reveal' || game.phase === 'final_ceremony') {
        setBoardSheetOpen(false);
        setTab('board');
      } else if (game.phase === 'power_playing') {
        setBoardSheetOpen(false);
        setTab('board');
      }
    }
    lastPhaseRef.current = pKey;

    if (game.phase === 'power_playing' && game.current_power_event_id) {
      activePowerCtxRef.current = { gameId: game.id, eventId: game.current_power_event_id };
    } else if (game.phase === 'question_closed' && game.q_kind === 'shot' && game.current_power_event_id) {
      activePowerCtxRef.current = { gameId: game.id, eventId: game.current_power_event_id };
    } else {
      activePowerCtxRef.current = null;
    }

    if (
      me?.answer &&
      game.phase === 'question_closed' &&
      me.answer.correct !== null &&
      lastSoundQkeyRef.current !== me.answer.qkey
    ) {
      lastSoundQkeyRef.current = me.answer.qkey;
      if (me.answer.correct) {
        sfx.correct();
        haptics.medium();
      } else {
        sfx.wrong();
        haptics.impact();
      }
    }
  }, [snapshot]);

  const handlePowerFinish = useCallback(() => {
    const ctx = activePowerCtxRef.current;
    if (demoSnapshot || !ctx) return;
    // Staggered fallback: let Master close first without 7 simultaneous write conflicts on Convex
    const delay = 1100 + Math.floor(Math.random() * 1200);
    window.setTimeout(() => {
      if (activePowerCtxRef.current?.eventId !== ctx.eventId) return;
      void api
        .finishPowerAnimation(ctx.gameId, ctx.eventId)
        .catch(() =>
          new Promise((r) => window.setTimeout(r, 700)).then(() =>
            api.finishPowerAnimation(ctx.gameId, ctx.eventId).catch(() => undefined),
          ),
        );
    }, delay);
  }, [demoSnapshot]);

  if (loading || !snapshot || !snapshot.me) {
    return (
      <main className="cb-content" style={{ justifyContent: 'center', alignItems: 'center' }}>
        <div className="toy-card center col">
          <div style={{ fontSize: '2.5rem' }}>🎄</div>
          <p>{error || t('Connessione alla pista natalizia...', 'Connecting to the holiday track...')}</p>
          {error && (
            <button type="button" className="toy-btn toy-btn-gold" onClick={() => onNavigate(`#/join/${code}`)}>
              {t('CAMBIA PEDINA', 'CHANGE PAWN')}
            </button>
          )}
        </div>
      </main>
    );
  }

  const { game, characters, players, live_question, round_stats, power_events, events, me } = snapshot;
  const myChar = characters.find((c) => c.id === me.character_id);
  const myRoundStat = round_stats.find((s) => s.player_id === me.id);
  const totalRounds = game.total_rounds ?? 26;
  const quizzesPerRound = game.quizzes_per_round ?? 5;
  const roundRevealDone = game.phase === 'round_results' && game.reveal_step >= players.length;
  const boardInlineInPhase = game.phase === 'lobby' || game.phase === 'round_intro' || roundRevealDone;
  const isShot = game.q_kind === 'shot' && live_question?.kind === 'shot';
  const currentShotEvent = isShot && game.current_power_event_id
    ? power_events.find((e) => e.id === game.current_power_event_id) ?? null
    : null;
  const amShotCaster = Boolean(currentShotEvent && currentShotEvent.caster_id === me.id);

  // FIX B3: mostra la sequenza manga di Salvatore alla chiusura del single-shot
  const activePowerEvent = demoShowManga
    ? power_events.find((e) => e.status === 'playing') ?? power_events[0] ?? null
    : game.phase === 'power_playing' && game.current_power_event_id
      ? power_events.find((e) => e.id === game.current_power_event_id) ?? null
      : game.phase === 'question_closed' && isShot && currentShotEvent?.result
        ? currentShotEvent
        : null;

  // FIX B4: boost attivo solo nella manche corretta (supporta più Marco cumulati via boost_player_ids)
  const activeBoostIds =
    game.boost_round_key === `${game.stage}-${game.round}`
      ? (game.boost_player_ids && game.boost_player_ids.length > 0
          ? game.boost_player_ids
          : game.boost_player_id
            ? [game.boost_player_id]
            : [])
      : [];
  const activeBoostId = activeBoostIds[0] ?? null;

  const handleOpenBoard = () => {
    unlockAudio();
    sfx.tap();
    haptics.light();
    setTab('board');
    if (boardInlineInPhase) {
      setBoardSheetOpen(false);
      boardSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setPulseMeKey((k) => k + 1);
    } else {
      setBoardSheetOpen((v) => !v);
    }
  };

  const handleTabChange = (next: 'board' | 'power' | 'feed') => {
    unlockAudio();
    sfx.tap();
    setBoardSheetOpen(false);
    setTab(next);
  };

  const handleChooseLevel = async (level: QuizLevel) => {
    if (demoSnapshot || !session || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    try {
      await api.chooseLevel(session.token, level);
      await refresh();
    } catch (e) {
      showToast(e instanceof Error ? e.message : t('Errore scelta livello', 'Level selection error'));
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const handleAnswer = async (choice: number) => {
    if (demoSnapshot || !session || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    try {
      await api.submitAnswer(session.token, choice);
      sfx.tap();
      showToast(t('✓ Risposta inviata!', '✓ Answer sent!'));
      await refresh();
    } catch (e) {
      showToast(e instanceof Error ? e.message : t('Errore invio risposta', 'Answer submit error'));
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const handleMinigameSubmit = async (solved: boolean) => {
    if (demoSnapshot || !session || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    try {
      await api.submitMinigame(session.token, solved);
      showToast(solved ? t('🏆 Mini-Game risolto!', '🏆 Mini-Game solved!') : t('⏰ Mini-Game concluso', '⏰ Mini-Game ended'));
      await refresh();
    } catch (e) {
      showToast(e instanceof Error ? e.message : t('Errore invio mini-game', 'Mini-game submit error'));
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const handleUsePower = async (targets: string[], copiedPower?: CharacterId | null) => {
    if (demoSnapshot || !session) {
      showToast(t('Potere inviato in demo!', 'Power sent in demo!'));
      return;
    }
    await api.usePower(session.token, targets, copiedPower);
    setTab('board');
    setBoardSheetOpen(false);
    sfx.powerCharge();
    await refresh();
  };

  const handleChooseTopic = async (choiceKey: string) => {
    if (demoSnapshot || !session || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    try {
      await api.chooseTopic(session.token, choiceKey);
      sfx.tap();
      await refresh();
    } catch (e) {
      showToast(e instanceof Error ? e.message : t('Errore scelta argomento', 'Topic pick error'));
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const handleLaunchGiftReverse = async () => {
    if (demoSnapshot || !session || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    try {
      await api.launchGiftReverse(session.token);
      sfx.giftReverse();
      setBoardSheetOpen(false);
      setTab('board');
      await refresh();
    } catch (e) {
      showToast(e instanceof Error ? e.message : t('GIFT REVERSE non disponibile', 'GIFT REVERSE unavailable'));
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const handleSubmitOpening = async (sequence: number[]) => {
    if (demoSnapshot || !session || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    try {
      await api.submitOpening(session.token, sequence);
      showToast(t('🛷 Sequenza inviata!', '🛷 Sequence submitted!'));
      await refresh();
    } catch (e) {
      showToast(e instanceof Error ? e.message : t('Errore invio apertura', 'Opening submit error'));
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const handleTogglePoolTopic = async (theme: string) => {
    if (demoSnapshot || !session || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    try {
      await api.toggleRoundPoolTopic(session.token, theme);
      await refresh();
    } catch (e) {
      showToast(e instanceof Error ? e.message : t('Errore selezione argomento', 'Topic toggle error'));
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const handleConfirmTopicPool = async (topics: string[]) => {
    if (demoSnapshot || !session || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    try {
      await api.confirmRoundTopicPool(session.token, topics);
      sfx.roundStart();
      await refresh();
    } catch (e) {
      showToast(e instanceof Error ? e.message : t('Errore conferma mazzo', 'Pool confirm error'));
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const handleConfirmGrTargets = async (targets: string[], resource: 'premio' | 'mana') => {
    if (demoSnapshot || !session || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    try {
      await api.confirmGiftReverseTargets(session.token, targets, resource);
      sfx.giftReverse();
      await refresh();
    } catch (e) {
      showToast(e instanceof Error ? e.message : t('Errore selezione scambio', 'Swap selection error'));
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const giftReverseT1 = game.gift_reverse_threshold ?? 4;
  const giftReverseT2 = Math.max(giftReverseT1 + 1, game.gift_reverse_t2 ?? Math.max(giftReverseT1 + 1, 8));
  const giftReverseT3 = Math.max(giftReverseT2 + 1, game.gift_reverse_t3 ?? Math.max(giftReverseT2 + 1, 12));
  const grStepPct = Math.max(10, Math.min(100, game.gr_step_pct ?? 25));
  const myGrVal = me.gift_reverse ?? 0;
  const myGrTier = Math.min(3, Math.floor(myGrVal / 100));
  const canLaunchGiftReverse =
    myGrTier >= 1 &&
    !game.paused &&
    !['lobby', 'opening_countdown', 'opening_live', 'opening_ceremony', 'round_topic_pool', 'minigame_tutorial', 'power_playing', 'gauntlet_setup', 'gauntlet_tutorial', 'gauntlet_live', 'gauntlet_results', 'finished', 'gift_reverse'].includes(game.phase);
  const grTargets = game.gift_reverse_targets ?? [];
  const grPickingTargets = game.phase === 'gift_reverse' && grTargets.length === 0;
  const grActiveTier = Math.max(1, Math.min(3, Math.floor(game.gift_reverse_tier ?? 1)));
  const grRequiredCount = 1;
  const availablePoolTopics = (game.round_topic_pool ?? []).filter(
    (k) => !(game.round_used_topics ?? []).includes(k),
  );

  // Bottom HUD contextual center button — giocatore può lanciare il potere liberamente a manche ferma!
  const manaThreshold = game.mana_threshold ?? 10;
  const isFreeManaPhase =
    ['round_intro', 'round_results', 'overall_reveal', 'mana_window'].includes(game.phase) &&
    game.stage < 6 &&
    !game.paused;
  const myPlayerObj = players.find((p) => p.id === me.id);
  const curRoundKey = `break-${game.completed_rounds}`;
  const usedPowerThisBreak = myPlayerObj?.power_used_round_key === curRoundKey;
  const canUseManaNow = isFreeManaPhase && !usedPowerThisBreak && me.mana >= manaThreshold;
  let centerLabel = t('LA PISTA', 'TRACK');
  let centerVariant: 'red' | 'green' | 'gold' | 'blue' | 'purple' | 'dark' = 'green';
  let centerPulse = false;
  let onCenter = handleOpenBoard;

  if (game.phase === 'opening_countdown') {
    centerLabel = t('SLITTA PRONTA! 🛷', 'SLEIGH READY! 🛷');
    centerVariant = 'gold';
    centerPulse = true;
    onCenter = () => {
      setBoardSheetOpen(false);
      setTab('board');
    };
  } else if (game.phase === 'opening_live') {
    centerLabel = snapshot.my_opening ? t('SEQUENZA DATA ✓', 'SUBMITTED ✓') : t('DECOLLA ORA!', 'LAUNCH NOW!');
    centerVariant = snapshot.my_opening ? 'dark' : 'red';
    centerPulse = !snapshot.my_opening;
    onCenter = () => {
      setBoardSheetOpen(false);
      setTab('board');
    };
  } else if (game.phase === 'opening_ceremony') {
    centerLabel = t('REGALI! 🎁', 'GIFTS! 🎁');
    centerVariant = 'gold';
    onCenter = () => {
      setBoardSheetOpen(false);
      setTab('board');
    };
  } else if (game.phase === 'question_prep') {
    centerLabel = me.chosen_level ? t('LIVELLO PRONTO ✓', 'LEVEL READY ✓') : t('SCEGLI LIVELLO', 'PICK LEVEL');
    centerVariant = me.chosen_level ? 'blue' : 'gold';
    centerPulse = !me.chosen_level;
    onCenter = () => {
      setBoardSheetOpen(false);
      setTab('board');
    };
  } else if (game.phase === 'question_live') {
    centerLabel = me.answer ? t('RISPOSTA DATA ✓', 'ANSWERED ✓') : t('RISPONDI ORA!', 'ANSWER NOW!');
    centerVariant = me.answer ? 'dark' : 'red';
    centerPulse = !me.answer && !amShotCaster;
    onCenter = () => {
      setBoardSheetOpen(false);
      setTab('board');
    };
  } else if (canUseManaNow) {
    centerLabel = t('⚡ USA POTERE!', '⚡ USE POWER!');
    centerVariant = 'purple';
    centerPulse = true;
    onCenter = () => handleTabChange('power');
  } else if (game.phase === 'round_results' || game.phase === 'overall_reveal' || game.phase === 'final_ceremony') {
    centerLabel = t('CLASSIFICA 🎭', 'STANDINGS 🎭');
    centerVariant = 'gold';
    onCenter = () => {
      setBoardSheetOpen(false);
      setTab('board');
    };
  }

  const mgPrepDef = live_question?.kind === 'minigame'
    ? ALL_MINIGAMES[String(live_question.variants?.minigame_id ?? '')]
    : undefined;
  const localizedPrepTitle = mgPrepDef
    ? localizeMinigame(mgPrepDef, lang).title
    : live_question?.variants?.title;

  return (
    <>
      <TopHUD
        game={game}
        me={me}
        character={myChar}
        myRoundStat={myRoundStat}
        connState={connState}
        onOpenRules={() => {
          unlockAudio();
          sfx.tap();
          setRulesOpen(true);
        }}
      />

      <main className="cb-content with-hud" style={{ gap: 8 }}>
        {/* v6.0 Player UI Character & Powers Sheet quick access text link */}
        <div className="row-between" style={{ paddingInline: 2 }}>
          <button
            type="button"
            onClick={() => {
              unlockAudio();
              sfx.tap();
              setCharSheetOpen(true);
            }}
            style={{
              background: 'rgba(10,20,40,0.72)',
              border: '1.5px solid rgba(255,233,138,0.55)',
              borderRadius: 999,
              color: '#FFE98A',
              fontSize: '0.72rem',
              fontWeight: 800,
              padding: '4px 10px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            👤 {t('Caratteristiche & Poteri del personaggio', 'Character Stats & Powers')}
          </button>
          <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#7BDFF2' }}>
            {myChar?.short_name}
          </span>
        </div>

        {/* v6.0 High-Visibility MANA / GIFT REVERSE Threshold Alert Banner + Strategic Tip */}
        {thresholdAlert && (
          <ThresholdAlertBanner
            kind={thresholdAlert.kind}
            grTier={thresholdAlert.grTier}
            game={game}
            players={players}
            me={players.find((p) => p.id === me.id) ?? {
              id: me.id,
              game_id: game.id,
              character_id: me.character_id,
              premio: me.premio,
              mana: me.mana,
              gift_reverse: me.gift_reverse,
              connected: true,
              last_seen: '',
              power_used_window: null,
              answered_qkey: null,
              chosen_level_qkey: null,
            }}
            onAction={() => {
              const kind = thresholdAlert.kind;
              setThresholdAlert(null);
              if (kind === 'mana') {
                setTab('power');
              } else if (canLaunchGiftReverse) {
                void handleLaunchGiftReverse();
              } else {
                setCharSheetOpen(true);
              }
            }}
            onDismiss={() => setThresholdAlert(null)}
          />
        )}

        {/* v6.0 GUANTO DI SFIDA (4 physical 2-minute mini-games!) */}
        {['gauntlet_setup', 'gauntlet_tutorial', 'gauntlet_live', 'gauntlet_results'].includes(game.phase) && (
          <GauntletHost
            snapshot={snapshot}
            isMaster={false}
            myToken={session?.token ?? null}
            masterToken={null}
          />
        )}

        {game.paused && (
          <div
            className="toy-card center"
            style={{ background: 'linear-gradient(180deg, #b38300, #5e4300)', borderColor: '#FFE98A', padding: 10 }}
          >
            <strong>{t('⏸️ PARTITA IN PAUSA', '⏸️ GAME PAUSED')}</strong> — {t('Attendi il Master', 'Wait for the Host')}
          </div>
        )}

        {toast && (
          <div
            role="status"
            className="pill cb-phase-enter"
            style={{
              alignSelf: 'center',
              background: '#D62839',
              fontSize: '0.84rem',
              padding: '6px 14px',
            }}
          >
            {toast}
          </div>
        )}

        {/* GIFT REVERSE instant launch banner (available ANY time from Round 2 onward when bar is full!) */}
        {canLaunchGiftReverse && (
          <button
            type="button"
            disabled={busy}
            onClick={handleLaunchGiftReverse}
            className="toy-btn toy-btn-red pulse-ready"
            style={{
              inlineSize: '100%',
              minBlockSize: 48,
              border: '3px solid #FFE98A',
              fontSize: '0.94rem',
              boxShadow: '0 0 18px rgba(255,215,0,0.65), 0 4px 0 #0A1428',
            }}
          >
            {t(
              `🎁 LANCIA GIFT REVERSE! (Livello ${myGrTier} · fino a ${myGrTier >= 3 ? 15 : myGrTier === 2 ? 10 : 5}🎁 o ${myGrTier >= 3 ? 10 : myGrTier === 2 ? 7 : 4}⚡)`,
              `🎁 LAUNCH GIFT REVERSE! (Level ${myGrTier} · up to ${myGrTier >= 3 ? 15 : myGrTier === 2 ? 10 : 5}🎁 or ${myGrTier >= 3 ? 10 : myGrTier === 2 ? 7 : 4}⚡)`,
            )}
          </button>
        )}

        {/* GIFT REVERSE Phase 1: On-track player swap selection */}
        {grPickingTargets && (
          <div className="col cb-phase-enter" style={{ gap: 8 }}>
            <Board
              players={players}
              characters={characters}
              completedRounds={game.completed_rounds}
              totalRounds={totalRounds}
              myPlayerId={me.id}
              boostPlayerId={activeBoostId}
              currentStage={game.stage}
              pulseMeKey={pulseMeKey}
              milestones={game.milestones}
              laneCount={game.custom_mode ? game.declared_players_count : undefined}
              giftReversePick={{
                casterId: game.gift_reverse_caster_id ?? null,
                tier: grActiveTier,
                requiredCount: grRequiredCount,
                isMeCaster: game.gift_reverse_caster_id === me.id,
                onConfirm: handleConfirmGrTargets,
                busy,
              }}
            />
          </div>
        )}

        {/* Round Start: 6-topic pool selector from 23 bilingual themes */}
        {game.phase === 'round_topic_pool' && (
          <TopicPoolSelector
            pickerPlayerId={game.pool_picker_player_id ?? null}
            myPlayerId={me.id}
            selectedTopics={game.round_topic_pool ?? []}
            deadline={game.pool_pick_deadline ?? null}
            players={players}
            characters={characters}
            roundNumber={game.round}
            stageNumber={game.stage}
            isFirstRound={game.stage === 1 && game.round === 1 && game.completed_rounds === 0}
            busy={busy}
            paused={game.paused}
            onToggle={handleTogglePoolTopic}
            onConfirm={handleConfirmTopicPool}
          />
        )}

        {/* Central Track Winner Topic / Mini-Game Picker (7 seconds from remaining 6-topic pool) */}
        {game.phase === 'topic_pick' && (
          <div className="col cb-phase-enter" style={{ gap: 8 }}>
            <Board
              players={players}
              characters={characters}
              completedRounds={game.completed_rounds}
              totalRounds={totalRounds}
              myPlayerId={me.id}
              boostPlayerId={activeBoostId}
              currentStage={game.stage}
              pulseMeKey={pulseMeKey}
              topicPick={{
                kind: game.topic_pick_kind === 'minigame' ? 'minigame' : 'normal',
                pickerPlayerId: game.topic_picker_player_id ?? null,
                deadline: game.topic_pick_deadline ?? null,
                isMePicker: game.topic_picker_player_id === me.id,
                availableTopics: availablePoolTopics,
                paused: game.paused,
                onPick: handleChooseTopic,
                busy,
              }}
            />
          </div>
        )}

        {/* Opening: 5s Countdown & Sleigh Puzzle */}
        {(game.phase === 'opening_countdown' || game.phase === 'opening_live') && (
          <OpeningSleighPhase
            mode={game.phase === 'opening_countdown' ? 'countdown' : 'live'}
            deadline={game.opening_deadline ?? null}
            puzzle={snapshot.opening_puzzle ?? null}
            myOpening={snapshot.my_opening ?? null}
            submittedCount={snapshot.opening_submitted_count ?? 0}
            totalPlayers={players.length}
            busy={busy}
            onSubmit={handleSubmitOpening}
          />
        )}

        {/* Compact Board-first LOBBY */}
        {game.phase === 'lobby' && (
          <div className="col cb-phase-enter" style={{ gap: 8 }}>
            <div className="toy-card row" style={{ gap: 10, padding: '8px 12px', alignItems: 'center' }}>
              <img
                src={avatarUrl(me.character_id)}
                alt={myChar?.name ?? ''}
                className="float-slow"
                style={{ inlineSize: 58, blockSize: 58, objectFit: 'contain', flexShrink: 0 }}
              />
              <div className="grow">
                <div className="txt-outline-lg" style={{ fontSize: '1.2rem', color: '#FFE98A', lineHeight: 1.1 }}>
                  {t('Pronto', 'Ready')}, {myChar?.short_name}!
                </div>
                <div className="muted" style={{ fontSize: '0.8rem' }}>
                  {t('Giocatori connessi:', 'Players joined:')} <strong>{players.length} / {game.custom_mode ? (game.declared_players_count ?? characters.length) : characters.length}</strong> · {t('Attendi il via!', 'Wait for start!')}
                </div>
              </div>
            </div>
            <div ref={boardSectionRef}>
              <Board
                players={players}
                characters={characters}
                completedRounds={0}
                totalRounds={totalRounds}
                myPlayerId={me.id}
                currentStage={1}
                pulseMeKey={pulseMeKey}
              />
            </div>
          </div>
        )}

        {/* Compact Board-first ROUND INTRO */}
        {game.phase === 'round_intro' && (
          <div className="col cb-phase-enter" style={{ gap: 8 }}>
            <div className="toy-card center col" style={{ gap: 4, paddingBlock: 9, paddingInline: 10 }}>
              <div className="row" style={{ justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span className="pill" style={{ background: game.stage === 6 ? '#C99700' : '#D62839' }}>
                  {game.stage === 6
                    ? t('⭐ TAPPA FINALE', '⭐ FINAL STAGE')
                    : t(`TAPPA ${game.stage} · MANCHE ${game.round}`, `STAGE ${game.stage} · ROUND ${game.round}`)}
                </span>
                <span className="pill" style={{ fontSize: '0.72rem', color: '#FFE98A' }}>
                  {quizzesPerRound} {t('quiz consecutivi', 'back-to-back quizzes')}
                </span>
              </div>
              <h2 className="txt-outline-lg" style={{ fontSize: '1.28rem', color: '#FFE98A' }}>
                {game.stage === 6 ? t('PREMIO RADDOPPIATI (×2)!', 'DOUBLE PRIZE POINTS (×2)!') : t('In posizione ai blocchi!', 'Take your marks!')}
              </h2>
              {game.completed_rounds === 0 && me.premio > 0 && (
                <span className="pill" style={{ background: '#2A9D5C', color: '#fff', fontSize: '0.72rem' }}>
                  {t(
                    `🛷 Slitta partita! +${me.premio} 🎁 → Parti dalla Casella ${Math.min(4, Math.max(1, me.premio))}!`,
                    `🛷 Sleigh launched! +${me.premio} 🎁 → Starting at Tile ${Math.min(4, Math.max(1, me.premio))}!`,
                  )}
                </span>
              )}
              {activeBoostIds.length > 0 && (() => {
                const baseSec = game.round_time_sec ?? 10;
                const boostNames = activeBoostIds
                  .map((id) => characters.find((c) => c.id === players.find((p) => p.id === id)?.character_id)?.short_name)
                  .filter(Boolean)
                  .join(' + ');
                return (
                  <p style={{ fontSize: '0.78rem', color: '#FFE98A', fontWeight: 700 }}>
                    {t(
                      `🐺 Boost attivo: ${boostNames} ${activeBoostIds.length > 1 ? 'hanno' : 'ha'} ${baseSec + 5} s, gli altri ${Math.max(3, baseSec - 5)} s!`,
                      `🐺 Boost active: ${boostNames} ${activeBoostIds.length > 1 ? 'get' : 'gets'} ${baseSec + 5}s, others ${Math.max(3, baseSec - 5)}s!`,
                    )}
                  </p>
                );
              })()}
            </div>
            <div ref={boardSectionRef}>
              <Board
                players={players}
                characters={characters}
                completedRounds={game.completed_rounds}
                totalRounds={totalRounds}
                myPlayerId={me.id}
                boostPlayerId={activeBoostId}
                currentStage={game.stage}
                pulseMeKey={pulseMeKey}
                milestones={game.milestones}
                laneCount={game.custom_mode ? game.declared_players_count : undefined}
              />
            </div>
          </div>
        )}

        {/* Mini live track always visible during quiz flow */}
        {(game.phase === 'question_prep' || game.phase === 'question_live' || game.phase === 'question_closed') && (
          <MiniTrack
            players={players}
            characters={characters}
            completedRounds={game.completed_rounds}
            totalRounds={totalRounds}
            myPlayerId={me.id}
            milestones={game.milestones}
            onOpenBoard={handleOpenBoard}
          />
        )}

        {game.phase === 'question_prep' && live_question && (
          <LevelPicker
            key={game.qkey ?? 'prep'}
            theme={live_question.theme}
            qIndex={game.q_index}
            totalQuizzes={quizzesPerRound}
            isFinal={game.stage === 6}
            prepDeadline={game.q_prep_deadline}
            chosenLevel={me.chosen_level}
            onChoose={handleChooseLevel}
            busy={busy}
            paused={game.paused}
            isMinigame={live_question.kind === 'minigame'}
            minigameTitle={localizedPrepTitle}
            minigameEmoji={live_question.variants?.emoji}
            minigameDurations={live_question.variants?.durations}
          />
        )}

        {(game.phase === 'minigame_tutorial' || game.phase === 'question_live' || game.phase === 'question_closed') && live_question && live_question.kind === 'minigame' && (
          <MinigameHost
            key={game.qkey ?? 'mg'}
            minigameId={String(live_question.variants?.minigame_id ?? '')}
            level={(game.stage === 6 ? 'advanced' : me.chosen_level ?? 'basic') as QuizLevel}
            openedAt={game.q_opened_at}
            allowedMs={me.allowed_ms}
            grStepPct={grStepPct}
            tutorialMode={game.phase === 'minigame_tutorial'}
            tutorialDeadline={game.minigame_tutorial_deadline ?? null}
            myAnswer={me.answer}
            closed={game.phase === 'question_closed'}
            paused={game.paused}
            characters={characters}
            onSubmit={handleMinigameSubmit}
            busy={busy}
          />
        )}

        {(game.phase === 'question_live' || game.phase === 'question_closed') && live_question && live_question.kind !== 'minigame' && (
          <QuizCard
            key={game.qkey ?? 'live'}
            question={live_question}
            level={isShot ? 'extreme' : me.chosen_level ?? 'basic'}
            openedAt={game.q_opened_at}
            allowedMs={me.allowed_ms}
            baseDurationMs={(game.round_time_sec ?? 10) * 1000}
            boostActive={activeBoostIds.length > 0}
            grStepPct={grStepPct}
            myAnswer={me.answer}
            closed={game.phase === 'question_closed'}
            paused={game.paused}
            isShotCaster={amShotCaster}
            onAnswer={handleAnswer}
            busy={busy}
          />
        )}

        {/* Rankings are strictly Master-triggered phases; once round reveal finishes, auto-return all players to the animated Board! */}
        {roundRevealDone ? (
          <div className="col cb-phase-enter" style={{ gap: 8 }}>
            <div className="toy-card center col" style={{ gap: 4, paddingBlock: 9, paddingInline: 10 }}>
              <span className="pill" style={{ background: '#2A9D5C', alignSelf: 'center', fontSize: '0.72rem' }}>
                {t('🏁 AVANZAMENTO IN PISTA!', '🏁 MOVING ON THE TRACK!')}
              </span>
              <div className="muted" style={{ fontSize: '0.8rem' }}>
                {t('Guarda le pedine avanzare!', 'Watch the pawns advance!')}{' '}
                {canUseManaNow
                  ? t('⚡ Il tuo MANAPOWER è pronto!', '⚡ Your MANAPOWER is ready!')
                  : t('Attendi la prossima manche del Master.', 'Wait for the Host to start the next round.')}
              </div>
            </div>
            <div ref={boardSectionRef}>
              <Board
                players={players}
                characters={characters}
                completedRounds={game.completed_rounds}
                totalRounds={totalRounds}
                myPlayerId={me.id}
                boostPlayerId={activeBoostId}
                currentStage={game.stage}
                pulseMeKey={pulseMeKey}
              />
            </div>
            <RevealCeremony
              kind="round"
              revealStep={game.reveal_step}
              revealOrder={game.reveal_order}
              revealedPlayerIds={game.revealed_player_ids}
              players={players}
              characters={characters}
              roundStats={round_stats}
            />
          </div>
        ) : (game.phase === 'round_results' || game.phase === 'overall_reveal' || game.phase === 'final_ceremony') && (
          <div className="cb-phase-enter">
            <RevealCeremony
              kind={game.reveal_kind ?? (game.phase === 'final_ceremony' ? 'final' : game.phase === 'overall_reveal' ? 'overall' : 'round')}
              revealStep={game.reveal_step}
              revealOrder={game.reveal_order}
              revealedPlayerIds={game.revealed_player_ids}
              players={players}
              characters={characters}
              roundStats={round_stats}
            />
          </div>
        )}

        {game.phase === 'mana_window' && (
          <div className="col cb-phase-enter" style={{ gap: 10 }}>
            <PowerCard
              game={game}
              me={me}
              players={players}
              characters={characters}
              onUsePower={handleUsePower}
              onTestPower={(targets, copiedPower) => {
                const mePl = players.find((p) => p.id === me.id);
                if (!mePl) return;
                setPreviewPowerEvent(
                  buildPowerPreviewEvent({
                    caster: mePl,
                    players,
                    characters,
                    manaThreshold,
                    copiedPower,
                    chosenTargets: targets,
                    roundTimeSec: game.round_time_sec ?? 10,
                    lang,
                  }),
                );
              }}
            />
            {power_events.some((e) => e.status === 'queued') && (
              <div className="toy-card center" style={{ padding: 10, fontSize: '0.86rem' }}>
                ⚡ <strong>{power_events.filter((e) => e.status === 'queued').length}</strong> {t('poteri in coda pronti a esplodere!', 'queued powers ready to unleash!')}
              </div>
            )}
          </div>
        )}

        {game.phase === 'finished' && (
          <div className="col cb-phase-enter" style={{ gap: 10 }}>
            <RevealCeremony
              kind="final"
              revealStep={players.length}
              players={players}
              characters={characters}
              roundStats={round_stats}
            />
            <button type="button" className="toy-btn toy-btn-gold" onClick={() => onNavigate('#/')}>
              {t('TORNA ALLA HOME', 'BACK TO HOME')}
            </button>
          </div>
        )}
      </main>

      {/* Live Track Overlay Sheet when tapping "🏁 Pista" during quiz/results/mana */}
      {boardSheetOpen && tab === 'board' && !boardInlineInPhase && (
        <div
          className="cb-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={t('Pista di gioco', 'Game track')}
          onClick={(e) => {
            if (e.target === e.currentTarget) setBoardSheetOpen(false);
          }}
        >
          <div className="cb-modal-sheet col" style={{ gap: 10 }}>
            <Board
              players={players}
              characters={characters}
              completedRounds={game.completed_rounds}
              totalRounds={totalRounds}
              myPlayerId={me.id}
              boostPlayerId={activeBoostId}
              currentStage={game.stage}
              pulseMeKey={pulseMeKey}
              onClose={() => setBoardSheetOpen(false)}
            />
            <button
              type="button"
              className="toy-btn toy-btn-gold"
              style={{ inlineSize: '100%' }}
              onClick={() => setBoardSheetOpen(false)}
            >
              {t('← TORNA AL GIOCO', '← BACK TO GAME')}
            </button>
          </div>
        </div>
      )}

      {/* Bottom Sheet Modals for Power / Feed (NO Leaderboard here — Master only!) */}
      {tab !== 'board' && (
        <div
          className="cb-modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setTab('board');
          }}
        >
          <div className="cb-modal-sheet">
            {tab === 'power' && (
              <PowerCard
                game={game}
                me={me}
                players={players}
                characters={characters}
                onUsePower={handleUsePower}
                onTestPower={(targets, copiedPower) => {
                  const mePl = players.find((p) => p.id === me.id);
                  if (!mePl) return;
                  setPreviewPowerEvent(
                    buildPowerPreviewEvent({
                      caster: mePl,
                      players,
                      characters,
                      manaThreshold,
                      copiedPower,
                      chosenTargets: targets,
                      roundTimeSec: game.round_time_sec ?? 10,
                      lang,
                    }),
                  );
                }}
                onClose={() => setTab('board')}
              />
            )}
            {tab === 'feed' && (
              <Feed events={events} characters={characters} onClose={() => setTab('board')} />
            )}
          </div>
        </div>
      )}

      {charSheetOpen && (
        <CharacterSheetModal
          game={game}
          players={players}
          characters={characters}
          myPlayer={players.find((p) => p.id === me.id) ?? {
            id: me.id,
            game_id: game.id,
            character_id: me.character_id,
            premio: me.premio,
            mana: me.mana,
            gift_reverse: me.gift_reverse,
            connected: true,
            last_seen: '',
            power_used_window: null,
            answered_qkey: null,
            chosen_level_qkey: null,
          }}
          onTestPower={() => {
            const mePl = players.find((p) => p.id === me.id);
            if (!mePl) return;
            setPreviewPowerEvent(
              buildPowerPreviewEvent({
                caster: mePl,
                players,
                characters,
                manaThreshold,
                roundTimeSec: game.round_time_sec ?? 10,
                lang,
              }),
            );
          }}
          onClose={() => setCharSheetOpen(false)}
        />
      )}

      {rulesOpen && (
        <RulesGuide
          characters={characters}
          manaThreshold={manaThreshold}
          giftReverseThreshold={giftReverseT1}
          giftReverseT2={giftReverseT2}
          giftReverseT3={giftReverseT3}
          roundTimeSec={game.round_time_sec ?? 10}
          quizzesPerRound={quizzesPerRound}
          includeMinigame={game.include_minigame ?? true}
          onClose={() => setRulesOpen(false)}
        />
      )}

      {game.phase === 'opening_ceremony' && (
        <OpeningSequence
          results={game.opening_results ?? []}
          characters={characters}
          myPlayerId={me.id}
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
        />
      )}

      {activePowerEvent && (
        <MangaSequence
          key={activePowerEvent.id}
          event={activePowerEvent}
          players={players}
          characters={characters}
          manaThreshold={manaThreshold}
          onFinish={handlePowerFinish}
        />
      )}

      {previewPowerEvent && (
        <MangaSequence
          key={previewPowerEvent.id}
          event={previewPowerEvent}
          players={players}
          characters={characters}
          manaThreshold={manaThreshold}
          isMaster
          previewBadge={`🧪 ${t('SIMULAZIONE · 0 MANA', 'PREVIEW · 0 MANA')}`}
          exitLabel={t('CHIUDI ANTEPRIMA', 'CLOSE PREVIEW')}
          onFinish={() => setPreviewPowerEvent(null)}
          onMasterExit={() => setPreviewPowerEvent(null)}
        />
      )}

      <BottomHUD
        centerLabel={centerLabel}
        centerVariant={centerVariant}
        centerDisabled={false}
        centerPulse={centerPulse}
        onCenter={onCenter}
        activeTab={tab}
        onTab={handleTabChange}
        boardSheetOpen={boardSheetOpen}
        onOpenBoard={handleOpenBoard}
        powerBadge={canUseManaNow}
        feedCount={0}
      />
    </>
  );
}
