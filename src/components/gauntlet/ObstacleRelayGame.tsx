import { useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api';
import { portraitUrl } from '../../lib/constants';
import { haptics } from '../../lib/haptics';
import { useLang } from '../../lib/i18n';
import { sfx } from '../../lib/sfx';
import type { ActiveGauntlet, Character, GauntletScoreRow, Player } from '../../lib/types';

interface ObstacleRelayGameProps {
  ag: ActiveGauntlet;
  scores: GauntletScoreRow[];
  players: Player[];
  characters: Character[];
  myPlayerId: string | null;
  token: string | null;
  elapsedSec?: number;
  durationSec?: number;
  paused?: boolean;
}

interface Hurdle {
  id: number;
  x: number; // 0..100 right-to-left
  emoji: string;
}

export function ObstacleRelayGame({
  ag,
  scores,
  players,
  characters,
  myPlayerId,
  token,
  elapsedSec = 0,
  durationSec = 120,
  paused = false,
}: ObstacleRelayGameProps) {
  const { t } = useLang();
  const isRelay = ag.resolved_mode === 'team_vs_team';
  const ratio = Math.min(1, Math.max(0, elapsedSec / Math.max(30, durationSec)));
  const phaseTier = ratio < 0.25 ? 1 : ratio < 0.5 ? 2 : ratio < 0.75 ? 3 : 4;
  const maxHurdles = phaseTier;
  const baseMoveRate = phaseTier === 1 ? 1.6 : phaseTier === 2 ? 2.15 : phaseTier === 3 ? 2.9 : 3.6;
  const minSpawnGap = phaseTier === 1 ? 34 : phaseTier === 2 ? 26 : phaseTier === 3 ? 17 : 13;
  const jumpDurationMs = phaseTier === 1 ? 560 : phaseTier === 2 ? 500 : phaseTier === 3 ? 450 : 410;
  const stunMs = phaseTier === 1 ? 420 : phaseTier === 2 ? 520 : phaseTier === 3 ? 650 : 740;
  const knockbackPct = phaseTier === 4 ? 2.5 : phaseTier === 3 ? 1.5 : 0;
  const mySide: 'A' | 'B' | null = myPlayerId
    ? ag.team_a_ids.includes(myPlayerId)
      ? 'A'
      : ag.team_b_ids.includes(myPlayerId)
        ? 'B'
        : null
    : null;
  const myTeamIds = mySide === 'A' ? ag.team_a_ids : mySide === 'B' ? ag.team_b_ids : [];
  const myLegIdx = myPlayerId ? myTeamIds.indexOf(myPlayerId) : -1;
  const rowByPlayer = new Map(scores.map((s) => [s.player_id, s]));

  // In Relay mode, only the first unfinished teammate runs; once finished_leg=true, baton passes!
  const prevLegDone = !isRelay || myLegIdx <= 0 || Boolean(rowByPlayer.get(myTeamIds[myLegIdx - 1])?.finished_leg);
  const myFinished = Boolean(myPlayerId && rowByPlayer.get(myPlayerId)?.finished_leg);
  const canRun = Boolean(mySide && prevLegDone && !myFinished && !paused);

  const [progress, setProgress] = useState(() => (myPlayerId ? rowByPlayer.get(myPlayerId)?.progress ?? 0 : 0));
  const [score, setScore] = useState(() => (myPlayerId ? rowByPlayer.get(myPlayerId)?.score ?? 0 : 0));
  const [jumping, setJumping] = useState(false);
  const [stumble, setStumble] = useState(false);
  const [hurdles, setHurdles] = useState<Hurdle[]>([]);
  const [batonAlert, setBatonAlert] = useState(false);
  const prevUnlockedRef = useRef(canRun);
  const hurdleIdRef = useRef(1);
  const hurdlesRef = useRef<Hurdle[]>([]);
  const progressRef = useRef(progress);
  const scoreRef = useRef(score);
  const lastSyncKeyRef = useRef(`${score}:${progress}`);
  const jumpingRef = useRef(false);
  const speedRef = useRef(0);
  const stumbleRef = useRef(false);

  useEffect(() => {
    progressRef.current = progress;
    scoreRef.current = score;
  }, [progress, score]);

  useEffect(() => {
    if (!prevUnlockedRef.current && canRun && isRelay && myLegIdx > 0) {
      sfx.batonPass();
      haptics.success();
      setBatonAlert(true);
      window.setTimeout(() => setBatonAlert(false), 1800);
    }
    prevUnlockedRef.current = canRun;
  }, [canRun, isRelay, myLegIdx]);

  // Game tick: move hurdles & handle collision outside state updater (StrictMode-safe!)
  useEffect(() => {
    if (!canRun) return;
    let spawnTick = 0;
    let stunTimer: number | null = null;
    const loop = window.setInterval(() => {
      speedRef.current = Math.max(0, speedRef.current - 0.14);

      const moveRate = baseMoveRate + speedRef.current * 0.44;
      spawnTick += 1;
      const spawnEvery = Math.max(minSpawnGap, Math.round(minSpawnGap + 8 - speedRef.current * 1.4));

      const next: Hurdle[] = [];
      let hit = false;
      for (const h of hurdlesRef.current) {
        const nx = h.x - moveRate;
        if (nx < 24 && nx > 12 && !jumpingRef.current && !stumbleRef.current) {
          hit = true;
        } else if (nx > -8) {
          next.push({ ...h, x: nx });
        }
      }
      if (spawnTick >= spawnEvery && next.length < maxHurdles) {
        spawnTick = 0;
        const emojis = ['🎁', '⛄', '🪨', '🎄'];
        next.push({
          id: hurdleIdRef.current++,
          x: 102,
          emoji: emojis[Math.floor(Math.random() * emojis.length)],
        });
      }
      hurdlesRef.current = next;
      setHurdles(next);

      if (hit) {
        stumbleRef.current = true;
        setStumble(true);
        speedRef.current = 0.2;
        if (knockbackPct > 0) {
          const backProg = Math.max(0, Math.round((progressRef.current - knockbackPct) * 10) / 10);
          progressRef.current = backProg;
          setProgress(backProg);
        }
        sfx.wrong();
        haptics.medium();
        if (stunTimer) window.clearTimeout(stunTimer);
        stunTimer = window.setTimeout(() => {
          stumbleRef.current = false;
          setStumble(false);
        }, stunMs);
      }
    }, 65);
    return () => {
      window.clearInterval(loop);
      if (stunTimer) window.clearTimeout(stunTimer);
    };
  }, [canRun, baseMoveRate, minSpawnGap, maxHurdles, stunMs, knockbackPct]);

  // Sync progress to Convex every 1.25s only when changed + final flush on pause/unmount
  useEffect(() => {
    if (!token || !mySide || myFinished) return;
    const flush = () => {
      const key = `${scoreRef.current}:${progressRef.current}`;
      if (key === lastSyncKeyRef.current) return;
      lastSyncKeyRef.current = key;
      void api
        .gauntletSyncScore(token, scoreRef.current, progressRef.current, progressRef.current >= 100)
        .catch(() => undefined);
    };
    if (paused) {
      flush();
      return;
    }
    const id = window.setInterval(flush, 1250);
    return () => {
      window.clearInterval(id);
      flush();
    };
  }, [token, mySide, myFinished, paused]);

  const handleRunTap = () => {
    if (!canRun || stumbleRef.current) return;
    haptics.light();
    sfx.tap();
    speedRef.current = Math.min(7, speedRef.current + 1.15);
    const step = 2.6 + (myFinished ? 0 : speedRef.current * 0.16);
    const nextProg = Math.min(100, Math.round((progressRef.current + step) * 10) / 10);
    const nextScore = scoreRef.current + 2;
    progressRef.current = nextProg;
    scoreRef.current = nextScore;
    setProgress(nextProg);
    setScore(nextScore);
    if (nextProg >= 100 && token) {
      sfx.fanfare();
      haptics.success();
      const bonusScore = nextScore + 25;
      scoreRef.current = bonusScore;
      void api.gauntletSyncScore(token, bonusScore, 100, true).catch(() => undefined);
      setScore(bonusScore);
    }
  };

  const handleJump = () => {
    if (!canRun || jumpingRef.current) return;
    jumpingRef.current = true;
    setJumping(true);
    sfx.hop();
    haptics.light();
    setScore((s) => s + 1);
    window.setTimeout(() => {
      jumpingRef.current = false;
      setJumping(false);
    }, jumpDurationMs);
  };

  const teamAvg = (ids: string[]) => {
    if (ids.length === 0) return 0;
    const sum = ids.reduce((acc, id) => {
      const p = id === myPlayerId ? progress : (rowByPlayer.get(id)?.progress ?? 0);
      return acc + p;
    }, 0);
    return Math.round(sum / ids.length);
  };

  const pctA = teamAvg(ag.team_a_ids);
  const pctB = teamAvg(ag.team_b_ids);
  const nameOf = (pid?: string) =>
    characters.find((c) => c.id === players.find((p) => p.id === pid)?.character_id)?.short_name ?? '?';
  const lblA = isRelay ? 'TEAM A' : nameOf(ag.team_a_ids[0]).toUpperCase();
  const lblB = isRelay ? 'TEAM B' : nameOf(ag.team_b_ids[0]).toUpperCase();
  const mePlayer = players.find((p) => p.id === myPlayerId);
  const meChar = characters.find((c) => c.id === mePlayer?.character_id);

  return (
    <div className="col" style={{ gap: 8, inlineSize: '100%' }}>
      {/* Relay / Race Team Overview Bars */}
      <div className="col" style={{ gap: 4, background: 'rgba(6,14,32,0.85)', borderRadius: 12, padding: 8, border: '1.5px solid rgba(255,255,255,0.2)' }}>
        <div className="row-between" style={{ fontSize: '0.7rem', fontWeight: 800 }}>
          <span style={{ color: '#38BDF8' }}>🟦 {lblA} {pctA}%</span>
          <span style={{ color: '#FDE047' }}>{isRelay ? t('🎽 STAFFETTA', '🎽 RELAY') : '🏃 1 VS 1'}</span>
          <span style={{ color: '#F87171' }}>🟥 {lblB} {pctB}%</span>
        </div>
        {phaseTier >= 3 && (
          <div className="pill center" style={{ justifyContent: 'center', background: '#991B1B', borderColor: '#FDE047', fontSize: '0.66rem', fontWeight: 900 }}>
            {phaseTier === 4
              ? t('⚡ FOLLIA FINALE: raffica ostacoli & urto −2.5%!', '⚡ FINAL RUSH: hurdle storm & −2.5% knockback!')
              : t('🔥 SPRINT INFERNALE: velocità alta & urto −1.5%!', '🔥 HARDCORE SPRINT: high speed & −1.5% knockback!')}
          </div>
        )}
        <div style={{ position: 'relative', blockSize: 10, borderRadius: 6, background: '#1E293B', overflow: 'hidden' }}>
          <div style={{ blockSize: '100%', inlineSize: `${pctA}%`, background: '#38BDF8', transition: 'width 0.2s' }} />
        </div>
        <div style={{ position: 'relative', blockSize: 10, borderRadius: 6, background: '#1E293B', overflow: 'hidden' }}>
          <div style={{ blockSize: '100%', inlineSize: `${pctB}%`, background: '#F87171', transition: 'width 0.2s' }} />
        </div>
      </div>

      {batonAlert && (
        <div className="pill center" style={{ background: '#FACC15', color: '#0A1428', fontWeight: 900, fontSize: '0.9rem', justifyContent: 'center' }}>
          🍬 {t('TESTIMONE RICEVUTO! CORRI!!', 'BATON RECEIVED! GO!!')}
        </div>
      )}

      {/* Snowy Running Track Lane */}
      <div
        style={{
          position: 'relative',
          blockSize: 148,
          inlineSize: '100%',
          borderRadius: 18,
          border: '3px solid #FDE047',
          background: 'linear-gradient(180deg, #0C4A6E 0%, #38BDF8 42%, #7F1D1D 43%, #991B1B 100%)',
          overflow: 'hidden',
          boxShadow: '0 8px 0 #0A1428',
        }}
      >
        <div style={{ position: 'absolute', top: 6, right: 10, fontSize: '0.72rem', fontWeight: 900, color: '#FEF08A' }}>
          {t(`Frazione: ${Math.round(progress)}%`, `Leg: ${Math.round(progress)}%`)} · 🏁
        </div>
        {/* Track stripes */}
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 26, borderBottom: '3px dashed rgba(255,255,255,0.55)' }} />

        {/* Hurdles */}
        {hurdles.map((h) => (
          <div
            key={h.id}
            style={{
              position: 'absolute',
              left: `${h.x}%`,
              bottom: 18,
              fontSize: '1.9rem',
              transform: 'translateX(-50%)',
              pointerEvents: 'none',
            }}
          >
            {h.emoji}
          </div>
        ))}

        {/* Player Funko Runner */}
        <div
          style={{
            position: 'absolute',
            left: '18%',
            bottom: jumping ? 78 : 18,
            transition: 'bottom 0.22s cubic-bezier(0.22, 1, 0.36, 1)',
            transform: stumble ? 'rotate(-24deg)' : 'rotate(0deg)',
          }}
        >
          {meChar ? (
            <img
              src={portraitUrl(meChar.id, meChar)}
              alt=""
              style={{
                inlineSize: 48,
                blockSize: 48,
                borderRadius: '50%',
                border: '3px solid #FFE98A',
                background: meChar.color,
                objectFit: 'cover',
              }}
            />
          ) : (
            <span style={{ fontSize: '2.2rem' }}>🏃</span>
          )}
        </div>

        {/* Waiting / Finished Overlay inside lane */}
        {!canRun && mySide && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(6,14,32,0.72)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'column',
              gap: 4,
              textAlign: 'center',
              padding: 10,
            }}
          >
            <span style={{ fontSize: '1.6rem' }}>{myFinished ? '🏁' : '🎽'}</span>
            <b style={{ color: '#FFE98A', fontSize: '0.86rem' }}>
              {myFinished
                ? isRelay
                  ? t('Testimone passato! Fai il tifo!', 'Baton passed! Cheer your team!')
                  : t('TRAGUARDO RAGGIUNTO!', 'FINISH LINE CROSSED!')
                : t(`Frazione #${myLegIdx + 1}: preparati al cambio!`, `Leg #${myLegIdx + 1}: get ready for handoff!`)}
            </b>
          </div>
        )}
      </div>

      {/* Ergonomic Dual Thumb Controls: CORRI + SALTA */}
      <div className="grid-2" style={{ gap: 10 }}>
        <button
          type="button"
          className="toy-btn toy-btn-green"
          style={{ minBlockSize: 64, fontSize: '0.96rem', touchAction: 'manipulation' }}
          disabled={!canRun}
          onPointerDown={handleRunTap}
        >
          👟 {t('CORRI! (TAP)', 'RUN! (TAP)')}
        </button>
        <button
          type="button"
          className="toy-btn toy-btn-gold"
          style={{ minBlockSize: 64, fontSize: '0.96rem', touchAction: 'manipulation' }}
          disabled={!canRun}
          onPointerDown={handleJump}
        >
          🦘 {t('SALTA!', 'JUMP!')}
        </button>
      </div>
    </div>
  );
}
