import { useEffect, useMemo, useRef, useState } from 'react';
import { Board } from '../components/Board';
import { BottomHUD } from '../components/BottomHUD';
import { Feed } from '../components/Feed';
import { Leaderboard } from '../components/Leaderboard';
import { LevelPicker } from '../components/LevelPicker';
import { MangaSequence } from '../components/MangaSequence';
import { PowerCard } from '../components/PowerCard';
import { QuizCard } from '../components/QuizCard';
import { RevealCeremony } from '../components/RevealCeremony';
import { TopHUD } from '../components/TopHUD';
import { api, sessionStore } from '../lib/api';
import { avatarUrl } from '../lib/constants';
import { haptics } from '../lib/haptics';
import { sfx } from '../lib/sfx';
import { useGameSnapshot } from '../lib/store';
import type { CharacterId, QuizLevel, Snapshot } from '../lib/types';

interface PlayerRouteProps {
  code: string;
  onNavigate: (hash: string) => void;
  demoSnapshot?: Snapshot | null;
  demoTab?: 'board' | 'rank' | 'power' | 'feed';
  demoShowManga?: boolean;
}

export function PlayerRoute({
  code,
  onNavigate,
  demoSnapshot,
  demoTab = 'board',
  demoShowManga = false,
}: PlayerRouteProps) {
  const session = useMemo(() => (demoSnapshot ? null : sessionStore.getPlayer(code)), [demoSnapshot, code]);
  const [tab, setTab] = useState<'board' | 'rank' | 'power' | 'feed'>(demoTab);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const inFlightRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const lastSoundQkeyRef = useRef<string | null>(null);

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

  // FIX A1: riproduce effetto audio esatto/sbagliato SOLO alla chiusura della domanda quando il server svela l'esito
  useEffect(() => {
    if (!snapshot || !snapshot.me?.answer) return;
    const { game, me } = snapshot;
    if (
      game.phase === 'question_closed' &&
      me.answer &&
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

  // FIX M1: durante round_results nasconde in TopHUD/Board i guadagni delle posizioni NON ancora svelate da SVELA!
  // Posizionato prima del return condizionale per rispettare le Rules of Hooks (React #310).
  const maskedMe = useMemo(() => {
    if (!snapshot || !snapshot.me) return null;
    const { game: g, players: ps, round_stats: rs, me: curMe } = snapshot;
    if (g.phase !== 'round_results' || g.reveal_step >= ps.length) return curMe;
    const myStat = rs.find((s) => s.player_id === curMe.id);
    if (!myStat || myStat.rank === null) return curMe;
    const revealedThreshold = ps.length - g.reveal_step + 1;
    if (myStat.rank >= revealedThreshold) return curMe;
    return {
      ...curMe,
      premio: Math.max(0, curMe.premio - myStat.premio_gain),
      mana: Math.max(0, curMe.mana - myStat.mana_gain),
    };
  }, [snapshot]);

  if (loading || !snapshot || !snapshot.me) {
    return (
      <main className="cb-content" style={{ justifyContent: 'center', alignItems: 'center' }}>
        <div className="toy-card center col">
          <div style={{ fontSize: '2.5rem' }}>🎄</div>
          <p>{error || 'Connessione alla pista natalizia...'}</p>
          {error && (
            <button type="button" className="toy-btn toy-btn-gold" onClick={() => onNavigate(`#/join/${code}`)}>
              CAMBIA PEDINA
            </button>
          )}
        </div>
      </main>
    );
  }

  const { game, characters, players, live_question, round_stats, power_events, events, me } = snapshot;
  const myChar = characters.find((c) => c.id === me.character_id);
  const myRoundStat = round_stats.find((s) => s.player_id === me.id);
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

  // FIX B4: boost attivo solo nella manche corretta
  const activeBoostId = game.boost_round_key === `${game.stage}-${game.round}` ? game.boost_player_id : null;

  const handleChooseLevel = async (level: QuizLevel) => {
    if (demoSnapshot || !session || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    try {
      await api.chooseLevel(session.token, level);
      await refresh();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Errore scelta livello');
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
      showToast('✓ Risposta inviata!');
      await refresh();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Errore invio risposta');
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const handleUsePower = async (targets: string[], copiedPower?: CharacterId | null) => {
    if (demoSnapshot || !session) {
      showToast('Potere inviato in demo!');
      return;
    }
    await api.usePower(session.token, targets, copiedPower);
    showToast('⚡ Potere in coda! Attendi il via del Master!');
    await refresh();
  };

  // Bottom HUD contextual center button
  const manaReady = me.mana >= 11 && game.phase === 'mana_window';
  let centerLabel = 'LA PISTA';
  let centerVariant: 'red' | 'green' | 'gold' | 'blue' | 'purple' | 'dark' = 'green';
  let centerPulse = false;
  let onCenter = () => setTab('board');

  if (game.phase === 'question_prep') {
    centerLabel = 'SCEGLI LIVELLO';
    centerVariant = 'gold';
    centerPulse = !me.chosen_level;
  } else if (game.phase === 'question_live') {
    centerLabel = me.answer ? 'RISPOSTA DATA ✓' : 'RISPONDI ORA!';
    centerVariant = me.answer ? 'dark' : 'red';
    centerPulse = !me.answer && !amShotCaster;
  } else if (manaReady) {
    centerLabel = '⚡ USA POTERE!';
    centerVariant = 'purple';
    centerPulse = true;
    onCenter = () => setTab('power');
  } else if (game.phase === 'round_results' || game.phase === 'overall_reveal' || game.phase === 'final_ceremony') {
    centerLabel = 'SVELAMENTO 🎭';
    centerVariant = 'gold';
  }

  return (
    <>
      <TopHUD
        game={game}
        me={maskedMe ?? me}
        character={myChar}
        myRoundStat={myRoundStat}
        connState={connState}
      />

      <main className="cb-content with-hud" style={{ gap: 10 }}>
        {game.paused && (
          <div
            className="toy-card center"
            style={{ background: 'linear-gradient(180deg, #b38300, #5e4300)', borderColor: '#FFE98A', padding: 10 }}
          >
            <strong>⏸️ PARTITA IN PAUSA</strong> — Attendi il Master
          </div>
        )}

        {toast && (
          <div
            role="status"
            className="pill"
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

        {game.phase === 'lobby' && (
          <div className="toy-card center col" style={{ gap: 10, paddingBlock: 18 }}>
            <img
              src={avatarUrl(me.character_id)}
              alt={myChar?.name ?? ''}
              className="float-slow"
              style={{ inlineSize: 138, blockSize: 138, marginInline: 'auto', objectFit: 'contain' }}
            />
            <h1 className="txt-outline-lg" style={{ fontSize: '1.65rem', color: '#FFE98A' }}>
              Pronto, {myChar?.short_name}!
            </h1>
            <p className="muted" style={{ fontSize: '0.9rem' }}>
              Giocatori connessi: <strong>{players.length} / 7</strong>. Attendi il via del Master!
            </p>
            <Board
              players={players}
              characters={characters}
              completedRounds={0}
              myPlayerId={me.id}
              currentStage={1}
            />
          </div>
        )}

        {game.phase === 'round_intro' && (
          <div className="col" style={{ gap: 10 }}>
            <div className="toy-card center col" style={{ gap: 4, paddingBlock: 12 }}>
              <span className="pill" style={{ alignSelf: 'center', background: game.stage === 6 ? '#C99700' : '#D62839' }}>
                {game.stage === 6 ? '⭐ TAPPA FINALE' : `TAPPA ${game.stage} · MANCHE ${game.round}`}
              </span>
              <h2 className="txt-outline-lg" style={{ fontSize: '1.45rem', color: '#FFE98A' }}>
                {game.stage === 6 ? 'PREMIO RADDOPPIATI (×2)!' : 'In posizione ai blocchi!'}
              </h2>
              {game.boost_round_key === `${game.stage}-${game.round}` && game.boost_player_id && (
                <p style={{ fontSize: '0.84rem', color: '#FFE98A', fontWeight: 700 }}>
                  🐺 Boost attivo: {characters.find((c) => c.id === players.find((p) => p.id === game.boost_player_id)?.character_id)?.short_name} ha 15 s, gli altri 5 s!
                </p>
              )}
            </div>
            <Board
              players={players}
              characters={characters}
              completedRounds={game.completed_rounds}
              myPlayerId={me.id}
              boostPlayerId={game.boost_round_key === `${game.stage}-${game.round}` ? game.boost_player_id : null}
              currentStage={game.stage}
            />
          </div>
        )}

        {game.phase === 'question_prep' && live_question && (
          <LevelPicker
            theme={live_question.theme}
            qIndex={game.q_index}
            isFinal={game.stage === 6}
            prepDeadline={game.q_prep_deadline}
            chosenLevel={me.chosen_level}
            onChoose={handleChooseLevel}
            busy={busy}
          />
        )}

        {(game.phase === 'question_live' || game.phase === 'question_closed') && live_question && (
          <QuizCard
            question={live_question}
            level={isShot ? 'extreme' : me.chosen_level ?? 'basic'}
            openedAt={game.q_opened_at}
            allowedMs={me.allowed_ms}
            myAnswer={me.answer}
            closed={game.phase === 'question_closed'}
            isShotCaster={amShotCaster}
            onAnswer={handleAnswer}
            busy={busy}
          />
        )}

        {(game.phase === 'round_results' || game.phase === 'overall_reveal' || game.phase === 'final_ceremony') && (
          <RevealCeremony
            kind={game.reveal_kind ?? (game.phase === 'final_ceremony' ? 'final' : game.phase === 'overall_reveal' ? 'overall' : 'round')}
            revealStep={game.reveal_step}
            players={players}
            characters={characters}
            roundStats={round_stats}
          />
        )}

        {game.phase === 'mana_window' && (
          <div className="col" style={{ gap: 10 }}>
            <PowerCard
              game={game}
              me={me}
              players={players}
              characters={characters}
              onUsePower={handleUsePower}
            />
            {power_events.some((e) => e.status === 'queued') && (
              <div className="toy-card center" style={{ padding: 10, fontSize: '0.86rem' }}>
                ⚡ <strong>{power_events.filter((e) => e.status === 'queued').length}</strong> poteri in coda pronti a esplodere!
              </div>
            )}
          </div>
        )}

        {game.phase === 'finished' && (
          <div className="col" style={{ gap: 10 }}>
            <RevealCeremony
              kind="final"
              revealStep={players.length}
              players={players}
              characters={characters}
              roundStats={round_stats}
            />
            <button type="button" className="toy-btn toy-btn-gold" onClick={() => onNavigate('#/')}>
              TORNA ALLA HOME
            </button>
          </div>
        )}
      </main>

      {/* Bottom Sheet Modals for Rank / Power / Feed */}
      {tab !== 'board' && game.phase !== 'mana_window' && (
        <div
          className="cb-modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setTab('board');
          }}
        >
          <div className="cb-modal-sheet">
            {tab === 'rank' && (
              <Leaderboard
                mode={game.phase === 'question_closed' ? 'round' : 'overall'}
                players={players}
                characters={characters}
                roundStats={round_stats}
                boostPlayerId={activeBoostId}
                myPlayerId={me.id}
                onClose={() => setTab('board')}
              />
            )}
            {tab === 'power' && (
              <PowerCard
                game={game}
                me={me}
                players={players}
                characters={characters}
                onUsePower={handleUsePower}
                onClose={() => setTab('board')}
              />
            )}
            {tab === 'feed' && (
              <Feed events={events} characters={characters} onClose={() => setTab('board')} />
            )}
          </div>
        </div>
      )}

      {activePowerEvent && (
        <MangaSequence event={activePowerEvent} players={players} characters={characters} />
      )}

      <BottomHUD
        centerLabel={centerLabel}
        centerVariant={centerVariant}
        centerDisabled={false}
        centerPulse={centerPulse}
        onCenter={onCenter}
        activeTab={tab}
        onTab={setTab}
        powerBadge={me.mana >= 11 && game.phase === 'mana_window'}
        feedCount={0}
      />
    </>
  );
}
