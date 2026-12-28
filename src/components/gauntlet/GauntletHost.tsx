import { useEffect, useState } from 'react';
import { CatchMouseGame } from './CatchMouseGame';
import { HpFunkyWizardGame } from './HpFunkyWizardGame';
import { ObstacleRelayGame } from './ObstacleRelayGame';
import { TabooTimeGame } from './TabooTimeGame';
import { api } from '../../lib/api';
import { remainingMs } from '../../lib/clock';
import { GAUNTLET_GAME_META, MILESTONE_KIND_META, portraitUrl } from '../../lib/constants';
import { haptics } from '../../lib/haptics';
import { useLang } from '../../lib/i18n';
import { sfx } from '../../lib/sfx';
import type { GauntletMinigameId, Snapshot } from '../../lib/types';

interface GauntletHostProps {
  snapshot: Snapshot;
  isMaster: boolean;
  myToken: string | null;
  masterToken: string | null;
}

const GAME_ORDER: GauntletMinigameId[] = ['topo', 'wizard', 'taboo', 'ostacoli'];

export function GauntletHost({ snapshot, isMaster, myToken, masterToken }: GauntletHostProps) {
  const { lang, t } = useLang();
  const { game, players, characters, me } = snapshot;
  const ag = game.active_gauntlet;
  const [goldMode, setGoldMode] = useState<'one_vs_one' | 'team_vs_team'>('one_vs_one');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [remMs, setRemMs] = useState(120000);
  const [tutRemMs, setTutRemMs] = useState(8000);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setSelectedIds([]);
    setErr(null);
  }, [ag?.milestone_id, ag?.setup_step, goldMode]);

  useEffect(() => {
    if (game.phase !== 'gauntlet_live' || !ag?.deadline) return;
    if (game.paused) {
      const refNow = game.paused_at ? Date.parse(game.paused_at) : Date.now();
      setRemMs(Math.max(0, Date.parse(ag.deadline) - refNow));
      return;
    }
    const tick = () => setRemMs(remainingMs(ag.deadline));
    tick();
    const id = window.setInterval(tick, 180);
    return () => window.clearInterval(id);
  }, [game.phase, ag?.deadline, game.paused, game.paused_at]);

  useEffect(() => {
    if (game.phase !== 'gauntlet_tutorial' || !ag?.tutorial_deadline || game.paused) return;
    const tick = () => setTutRemMs(remainingMs(ag.tutorial_deadline));
    tick();
    const id = window.setInterval(tick, 150);
    return () => window.clearInterval(id);
  }, [game.phase, ag?.tutorial_deadline, game.paused]);

  if (!ag) return null;

  const meta = MILESTONE_KIND_META[ag.kind];
  const activator = players.find((p) => p.id === ag.activator_id);
  const activatorChar = characters.find((c) => c.id === activator?.character_id);
  const isActivator = Boolean(me && me.id === ag.activator_id);
  const canConfigure = isActivator || isMaster;
  const auth = isMaster ? { masterToken } : { token: myToken };

  const others = players.filter((p) => p.id !== ag.activator_id);
  const effMode: 'one_vs_one' | 'team_vs_team' =
    ag.kind === 'gold' ? (ag.resolved_mode ?? goldMode) : ag.kind;
  const isTeam = effMode === 'team_vs_team';

  const togglePick = (pid: string) => {
    if (!canConfigure) return;
    sfx.tap();
    haptics.light();
    if (!isTeam) {
      setSelectedIds([pid]);
    } else {
      setSelectedIds((prev) =>
        prev.includes(pid) ? prev.filter((x) => x !== pid) : prev.length < Math.max(1, others.length - 1) ? [...prev, pid] : prev,
      );
    }
  };

  const confirmRivals = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api.gauntletSelectRivals(auth, ag.kind === 'gold' ? goldMode : undefined, selectedIds);
      sfx.fighterLock();
    } catch (e) {
      setErr(e instanceof Error ? e.message : t('Errore selezione', 'Selection error'));
      sfx.wrong();
    } finally {
      setBusy(false);
    }
  };

  const chooseMinigame = async (mg: GauntletMinigameId) => {
    setBusy(true);
    setErr(null);
    try {
      await api.gauntletSelectMinigame(auth, mg);
      sfx.roundStart();
    } catch (e) {
      setErr(e instanceof Error ? e.message : t('Errore avvio', 'Launch error'));
      sfx.wrong();
    } finally {
      setBusy(false);
    }
  };

  const scores = snapshot.gauntlet_scores ?? [];
  const scoreById = new Map(scores.map((s) => [s.player_id, s]));
  const sumSide = (ids: string[]) => ids.reduce((acc, id) => acc + (scoreById.get(id)?.score ?? 0), 0);
  const liveScoreA =
    ag.minigame === 'taboo' && ag.taboo_state
      ? ag.taboo_state.pos_a * 10 + ag.taboo_state.guessed_a
      : ag.minigame === 'ostacoli'
        ? `${Math.round(ag.team_a_ids.reduce((acc, id) => acc + (scoreById.get(id)?.progress ?? 0), 0) / Math.max(1, ag.team_a_ids.length))}%`
        : sumSide(ag.team_a_ids);
  const liveScoreB =
    ag.minigame === 'taboo' && ag.taboo_state
      ? ag.taboo_state.pos_b * 10 + ag.taboo_state.guessed_b
      : ag.minigame === 'ostacoli'
        ? `${Math.round(ag.team_b_ids.reduce((acc, id) => acc + (scoreById.get(id)?.progress ?? 0), 0) / Math.max(1, ag.team_b_ids.length))}%`
        : sumSide(ag.team_b_ids);
  const elapsedSec = Math.max(0, ag.duration_sec - Math.ceil(remMs / 1000));
  const mm = String(Math.floor(Math.max(0, remMs) / 60000)).padStart(2, '0');
  const ss = String(Math.floor((Math.max(0, remMs) % 60000) / 1000)).padStart(2, '0');
  const isParticipant = Boolean(me && (ag.team_a_ids.includes(me.id) || ag.team_b_ids.includes(me.id)));
  const isLiveTeam = ag.resolved_mode === 'team_vs_team';
  const fmtDur = (sec: number) =>
    sec % 60 === 0
      ? t(`${sec / 60} min`, `${sec / 60} min`)
      : t(`${sec}s`, `${sec}s`);
  const nameOf = (pid: string) =>
    characters.find((c) => c.id === players.find((p) => p.id === pid)?.character_id)?.short_name ?? '?';
  const labelSideA = isLiveTeam
    ? t('TEAM A', 'TEAM A')
    : nameOf(ag.team_a_ids[0] ?? ag.activator_id);
  const labelSideB = isLiveTeam
    ? t('TEAM B', 'TEAM B')
    : nameOf(ag.team_b_ids[0] ?? '');

  const masterTimerBar = isMaster && masterToken ? (
    <div
      className="col"
      style={{
        gap: 5,
        background: 'rgba(15, 23, 42, 0.86)',
        border: '1.5px solid rgba(253,224,71,0.45)',
        borderRadius: 12,
        padding: '6px 8px',
      }}
    >
      <div className="row-between" style={{ fontSize: '0.7rem', fontWeight: 800 }}>
        <span style={{ color: '#FDE047' }}>⏱️ {t('Controllo Master Tempo', 'Host Timer Control')}</span>
        <span style={{ color: '#E2E8F0' }}>{ag.duration_sec}s</span>
      </div>
      <div className="row" style={{ gap: 5, flexWrap: 'wrap', justifyContent: 'center' }}>
        {game.phase !== 'gauntlet_live'
          ? ([60, 90, 120, 150, 180] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                disabled={busy}
                className="pill"
                style={{
                  minBlockSize: 32,
                  paddingInline: 9,
                  fontSize: '0.7rem',
                  background: ag.duration_sec === sec ? '#FDE047' : 'rgba(10,20,40,0.85)',
                  color: ag.duration_sec === sec ? '#0A1428' : '#E2E8F0',
                }}
                onClick={() => {
                  setBusy(true);
                  void api.masterSetGauntletDuration(masterToken, sec).finally(() => setBusy(false));
                }}
              >
                {sec}s
              </button>
            ))
          : ([-15, 15, 30] as const).map((delta) => (
              <button
                key={delta}
                type="button"
                disabled={busy}
                className="pill"
                style={{
                  minBlockSize: 32,
                  paddingInline: 11,
                  fontSize: '0.72rem',
                  background: delta < 0 ? '#7F1D1D' : '#14532D',
                  borderColor: delta < 0 ? '#F87171' : '#4ADE80',
                  color: '#fff',
                }}
                onClick={() => {
                  setBusy(true);
                  void api.masterAdjustGauntletDuration(masterToken, delta).finally(() => setBusy(false));
                }}
              >
                {delta > 0 ? `+${delta}s` : `${delta}s`}
              </button>
            ))}
      </div>
    </div>
  ) : null;

  // ==================== PHASE 1: SETUP ====================
  if (game.phase === 'gauntlet_setup') {
    return (
      <div className="toy-card col" style={{ gap: 10, border: `3px solid ${meta.color}` }}>
        <div className="row-between">
          <span className="pill" style={{ background: meta.bg, borderColor: meta.color, color: meta.color, fontWeight: 900 }}>
            {meta.emoji} {t(`GUANTO #${ag.tile}`, `GAUNTLET #${ag.tile}`)} · {lang === 'en' ? meta.labelEn : meta.labelIt}
          </span>
          {ag.is_gold && (
            <span className="pill" style={{ background: '#713F12', color: '#FDE047', fontSize: '0.68rem' }}>
              ×1.5 {t('PREMI', 'REWARDS')}
            </span>
          )}
        </div>

        <div className="row" style={{ gap: 8 }}>
          {activatorChar && (
            <img
              src={portraitUrl(activatorChar.id, activatorChar)}
              alt=""
              style={{ inlineSize: 44, blockSize: 44, borderRadius: '50%', border: `3px solid ${meta.color}`, objectFit: 'cover', background: activatorChar.color }}
            />
          )}
          <div style={{ fontSize: '0.84rem', lineHeight: 1.25 }}>
            <b style={{ color: '#FFE98A' }}>{activatorChar?.short_name ?? '—'}</b>{' '}
            {t('ha superato il traguardo intermedio!', 'crossed the intermediate milestone!')}
            <div className="muted" style={{ fontSize: '0.72rem' }}>
              {ag.setup_step === 'choose_mode_rivals'
                ? t('Scelta modalità e avversari / squadre', 'Choosing mode & opponents / teams')
                : t(`Scelta del mini-game fisico (${fmtDur(ag.duration_sec)})`, `Choosing physical mini-game (${fmtDur(ag.duration_sec)})`)}
            </div>
          </div>
        </div>

        {masterTimerBar}

        {!canConfigure ? (
          <div className="center col" style={{ paddingBlock: 20, gap: 6 }}>
            <span style={{ fontSize: '2.4rem' }}>⚔️</span>
            <b style={{ color: '#FFE98A' }}>
              {t(`Attendi la scelta di ${activatorChar?.short_name ?? 'chi ha attivato'}...`, `Waiting for ${activatorChar?.short_name ?? 'activator'}...`)}
            </b>
          </div>
        ) : ag.setup_step === 'choose_mode_rivals' ? (
          <div className="col" style={{ gap: 8 }}>
            {ag.kind === 'gold' && (
              <div className="grid-2" style={{ gap: 6 }}>
                <button
                  type="button"
                  className={`toy-btn ${goldMode === 'one_vs_one' ? 'toy-btn-red' : 'toy-btn-dark'}`}
                  style={{ minBlockSize: 42, fontSize: '0.78rem' }}
                  onClick={() => setGoldMode('one_vs_one')}
                >
                  🥊 1 VS 1
                </button>
                <button
                  type="button"
                  className={`toy-btn ${goldMode === 'team_vs_team' ? 'toy-btn-blue' : 'toy-btn-dark'}`}
                  style={{ minBlockSize: 42, fontSize: '0.78rem' }}
                  onClick={() => setGoldMode('team_vs_team')}
                >
                  🛡️ TEAM VS TEAM
                </button>
              </div>
            )}

            <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#FFE98A' }}>
              {!isTeam
                ? t('Scegli 1 avversario da sfidare:', 'Pick 1 opponent to duel:')
                : others.length === 1
                  ? t('Solo 2 giocatori: sfida diretta!', '2 players: direct duel!')
                  : t('Scegli i tuoi compagni (gli altri andranno nel Team B):', 'Pick your teammates (others form Team B):')}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
              {others.map((p) => {
                const ch = characters.find((c) => c.id === p.character_id);
                const sel = selectedIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => togglePick(p.id)}
                    style={{
                      background: sel ? (isTeam ? '#0C4A6E' : '#7F1D1D') : 'rgba(10,20,40,0.7)',
                      border: `2.5px solid ${sel ? (isTeam ? '#38BDF8' : '#FF6B6B') : 'rgba(255,255,255,0.18)'}`,
                      borderRadius: 12,
                      padding: 6,
                      color: '#fff',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 3,
                      cursor: 'pointer',
                      fontSize: '0.7rem',
                      fontWeight: 800,
                    }}
                  >
                    <img
                      src={portraitUrl(p.character_id, ch)}
                      alt=""
                      style={{ inlineSize: 38, blockSize: 38, borderRadius: '50%', objectFit: 'cover', background: ch?.color }}
                    />
                    <span>{ch?.short_name ?? p.character_id}</span>
                    {sel && <span style={{ fontSize: '0.6rem', color: '#FDE047' }}>{isTeam ? 'TEAM A' : t('SFIDATO', 'RIVAL')}</span>}
                  </button>
                );
              })}
            </div>

            {err && <div style={{ color: '#FF6B6B', fontSize: '0.74rem', fontWeight: 700 }}>{err}</div>}
            <button
              type="button"
              className="toy-btn toy-btn-gold"
              disabled={busy || (!isTeam ? selectedIds.length !== 1 : others.length > 1 && selectedIds.length === 0)}
              onClick={confirmRivals}
              style={{ minBlockSize: 46 }}
            >
              {t('CONFERMA & SCEGLI SFIDA →', 'CONFIRM & PICK GAME →')}
            </button>
          </div>
        ) : (
          <div className="col" style={{ gap: 8 }}>
            <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#FFE98A' }}>
              {t(`Scegli il mini-game fisico (${fmtDur(ag.duration_sec)}):`, `Choose the physical mini-game (${fmtDur(ag.duration_sec)}):`)}
            </div>
            <div className="grid-2" style={{ gap: 8 }}>
              {GAME_ORDER.map((gid) => {
                const gmeta = GAUNTLET_GAME_META[gid];
                const disabledTaboo = gid === 'taboo' && !isTeam;
                return (
                  <button
                    key={gid}
                    type="button"
                    disabled={busy || disabledTaboo}
                    onClick={() => chooseMinigame(gid)}
                    style={{
                      background: disabledTaboo ? 'rgba(15,23,42,0.55)' : 'rgba(10,20,40,0.85)',
                      border: `2.5px solid ${disabledTaboo ? '#475569' : gmeta.color}`,
                      borderRadius: 14,
                      padding: 10,
                      textAlign: 'left',
                      color: '#fff',
                      opacity: disabledTaboo ? 0.55 : 1,
                      cursor: disabledTaboo ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    <span style={{ fontSize: '1.5rem' }}>{gmeta.emoji}</span>
                    <b style={{ fontSize: '0.8rem', color: disabledTaboo ? '#94A3B8' : gmeta.color }}>{lang === 'en' ? gmeta.nameEn : gmeta.nameIt}</b>
                    <span style={{ fontSize: '0.66rem', color: '#CBD5E1', lineHeight: 1.25 }}>
                      {disabledTaboo
                        ? t('Disponibile solo in modalità Team vs Team', 'Available in Team vs Team mode only')
                        : (lang === 'en' ? gmeta.descEn : gmeta.descIt)}
                    </span>
                  </button>
                );
              })}
            </div>
            {err && <div style={{ color: '#FF6B6B', fontSize: '0.74rem', fontWeight: 700 }}>{err}</div>}
          </div>
        )}
      </div>
    );
  }

  // ==================== PHASE 2: TUTORIAL ====================
  if (game.phase === 'gauntlet_tutorial' && ag.minigame) {
    const gmeta = GAUNTLET_GAME_META[ag.minigame];
    return (
      <div className="toy-card col center" style={{ gap: 10, border: `3px solid ${gmeta.color}` }}>
        <span className="pill" style={{ background: gmeta.color, color: '#0A1428', fontWeight: 900 }}>
          {gmeta.emoji} {lang === 'en' ? gmeta.nameEn : gmeta.nameIt} · {Math.ceil(tutRemMs / 1000)}s
        </span>
        <div style={{ fontSize: '0.82rem', color: '#E2E8F0', lineHeight: 1.4 }}>
          {lang === 'en' ? gmeta.descEn : gmeta.descIt}
        </div>
        <div className="row-between" style={{ inlineSize: '100%', fontSize: '0.74rem', background: 'rgba(10,20,40,0.6)', padding: 8, borderRadius: 10 }}>
          <span style={{ color: '#38BDF8', fontWeight: 800 }}>
            {isLiveTeam ? `🟦 A: ${ag.team_a_ids.map(nameOf).join(', ')}` : `🟦 ${labelSideA}`}
          </span>
          <span>VS</span>
          <span style={{ color: '#F87171', fontWeight: 800 }}>
            {isLiveTeam ? `🟥 B: ${ag.team_b_ids.map(nameOf).join(', ')}` : `${labelSideB} 🟥`}
          </span>
        </div>
        {masterTimerBar}
        {isMaster ? (
          <button
            type="button"
            className="toy-btn toy-btn-green"
            style={{ inlineSize: '100%', minBlockSize: 46 }}
            onClick={() => masterToken && api.masterStartGauntlet(masterToken).catch(() => undefined)}
          >
            🚀 {t('AVVIA SFIDA ORA', 'START CHALLENGE NOW')}
          </button>
        ) : (
          <div className="muted" style={{ fontSize: '0.76rem' }}>
            {t(`Preparati! La sfida di ${fmtDur(ag.duration_sec)} sta per iniziare…`, `Get ready! The ${fmtDur(ag.duration_sec)} challenge is starting…`)}
          </div>
        )}
      </div>
    );
  }

  // ==================== PHASE 3: LIVE ====================
  if (game.phase === 'gauntlet_live' && ag.minigame) {
    const gmeta = GAUNTLET_GAME_META[ag.minigame];
    return (
      <div className="col" style={{ gap: 8, inlineSize: '100%' }}>
        <div
          className="row-between"
          style={{
            background: 'rgba(6,14,32,0.92)',
            border: `2.5px solid ${meta.color}`,
            borderRadius: 14,
            padding: '6px 10px',
          }}
        >
          <span style={{ fontSize: '0.74rem', fontWeight: 900, color: '#38BDF8' }}>
            🟦 {isLiveTeam ? '' : `${labelSideA}: `}{liveScoreA}
          </span>
          <span style={{ fontSize: '0.86rem', fontWeight: 900, color: '#FDE047' }}>
            {gmeta.emoji} {mm}:{ss} {game.paused ? '⏸' : ''}
          </span>
          <span style={{ fontSize: '0.74rem', fontWeight: 900, color: '#F87171' }}>
            {isLiveTeam ? '' : `${labelSideB}: `}{liveScoreB} 🟥
          </span>
        </div>

        {masterTimerBar}

        {!isParticipant && !isMaster && ag.minigame !== 'taboo' && (
          <div className="pill center" style={{ justifyContent: 'center', background: 'rgba(139,92,246,0.28)', borderColor: '#C084FC', fontSize: '0.72rem' }}>
            👀 {t('Modalità Spettatore — Fai il tifo dal vivo!', 'Spectator Mode — Cheer them on live!')}
          </div>
        )}

        {ag.minigame === 'topo' && (
          <CatchMouseGame token={myToken} isParticipant={isParticipant} elapsedSec={elapsedSec} durationSec={ag.duration_sec} paused={game.paused} initialScore={me ? scoreById.get(me.id)?.score ?? 0 : 0} />
        )}
        {ag.minigame === 'wizard' && (
          <HpFunkyWizardGame token={myToken} isParticipant={isParticipant} elapsedSec={elapsedSec} durationSec={ag.duration_sec} paused={game.paused} initialScore={me ? scoreById.get(me.id)?.score ?? 0 : 0} />
        )}
        {ag.minigame === 'taboo' && (
          <TabooTimeGame
            ag={ag}
            tabooCard={snapshot.taboo_card}
            players={players}
            characters={characters}
            myPlayerId={me?.id ?? null}
            myToken={myToken}
            masterToken={masterToken}
            isMaster={isMaster}
            elapsedSec={elapsedSec}
            durationSec={ag.duration_sec}
            paused={game.paused}
            pausedAt={game.paused_at}
          />
        )}
        {ag.minigame === 'ostacoli' && (
          <ObstacleRelayGame
            ag={ag}
            scores={scores}
            players={players}
            characters={characters}
            myPlayerId={me?.id ?? null}
            token={myToken}
            elapsedSec={elapsedSec}
            durationSec={ag.duration_sec}
            paused={game.paused}
          />
        )}

        {isMaster && (
          <button
            type="button"
            className="toy-btn toy-btn-red"
            style={{ minBlockSize: 44 }}
            onClick={() => masterToken && api.masterFinishGauntlet(masterToken).catch(() => undefined)}
          >
            🏁 {t('CHIUDI SFIDA & ASSEGNA PREMI', 'END CHALLENGE & AWARD PRIZES')}
          </button>
        )}
      </div>
    );
  }

  // ==================== PHASE 4: RESULTS ====================
  if (game.phase === 'gauntlet_results' && ag.results) {
    const res = ag.results;
    const winnerAward =
      res.winner_side !== 'tie' ? res.awards.find((a) => a.side === res.winner_side) : null;
    const winnerName = winnerAward
      ? (characters.find((c) => c.id === winnerAward.character_id)?.short_name ?? winnerAward.character_id)
      : '';
    return (
      <div className="toy-card col" style={{ gap: 10, border: '3px solid #FDE047' }}>
        <div className="center col" style={{ gap: 4 }}>
          <span style={{ fontSize: '2.2rem' }}>{res.winner_side === 'tie' ? '🤝' : '🏆'}</span>
          <h2 className="txt-outline-lg" style={{ color: '#FFE98A', fontSize: '1.25rem', margin: 0 }}>
            {res.winner_side === 'tie'
              ? t('PAREGGIO EPICO!', 'EPIC TIE!')
              : isLiveTeam
                ? t(`VITTORIA TEAM ${res.winner_side}!`, `TEAM ${res.winner_side} WINS!`)
                : t(`VITTORIA: ${winnerName.toUpperCase()}!`, `${winnerName.toUpperCase()} WINS!`)}
          </h2>
          <div style={{ fontSize: '0.76rem', color: '#CBD5E1' }}>
            {isLiveTeam
              ? `🟦 ${res.team_a_total} (${t('media', 'avg')} ${res.team_a_norm}) · 🟥 ${res.team_b_total} (${t('media', 'avg')} ${res.team_b_norm})`
              : `🟦 ${labelSideA}: ${res.team_a_total} · 🟥 ${labelSideB}: ${res.team_b_total}`}
          </div>
        </div>

        <div className="col" style={{ gap: 5 }}>
          {res.awards.map((aw) => {
            const ch = characters.find((c) => c.id === aw.character_id);
            return (
              <div
                key={aw.player_id}
                className="row-between"
                style={{
                  background: aw.side === 'A' ? 'rgba(14,165,233,0.18)' : 'rgba(239,68,68,0.18)',
                  border: `2px solid ${aw.is_mvp ? '#FDE047' : aw.side === 'A' ? '#38BDF8' : '#F87171'}`,
                  borderRadius: 12,
                  padding: '6px 8px',
                  fontSize: '0.74rem',
                }}
              >
                <div className="row" style={{ gap: 6 }}>
                  <img
                    src={portraitUrl(aw.character_id, ch)}
                    alt=""
                    style={{ inlineSize: 30, blockSize: 30, borderRadius: '50%', objectFit: 'cover', background: ch?.color }}
                  />
                  <span>
                    <b>{ch?.short_name ?? aw.character_id}</b> {aw.is_mvp ? '👑MVP' : ''}
                    <div className="muted" style={{ fontSize: '0.64rem' }}>
                      {t('Punti sfida', 'Score')}: {aw.score}
                    </div>
                  </span>
                </div>
                <div style={{ fontWeight: 900, textAlign: 'right' }}>
                  {aw.d_premio > 0 && <span style={{ color: '#42C97D', marginRight: 6 }}>+{aw.d_premio}🎁</span>}
                  {aw.d_mana > 0 && <span style={{ color: '#7BDFF2' }}>+{aw.d_mana}⚡</span>}
                </div>
              </div>
            );
          })}
        </div>

        {isMaster && (
          <button
            type="button"
            className="toy-btn toy-btn-gold"
            style={{ minBlockSize: 46 }}
            onClick={() => masterToken && api.masterCloseGauntlet(masterToken).catch(() => undefined)}
          >
            ➡️ {t('PROSEGUI PARTITA', 'CONTINUE GAME')}
          </button>
        )}
      </div>
    );
  }

  return null;
}
