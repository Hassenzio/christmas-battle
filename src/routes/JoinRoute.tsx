import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { LogoBadge } from '../components/LogoBadge';
import { api, sessionStore } from '../lib/api';
import { avatarUrl, portraitUrl } from '../lib/constants';
import { haptics } from '../lib/haptics';
import { isMuted, sfx, toggleMute, unlockAudio } from '../lib/sfx';
import { useGameSnapshot } from '../lib/store';
import type { CharacterId, Snapshot } from '../lib/types';

interface JoinRouteProps {
  code: string;
  onNavigate: (hash: string) => void;
  demoSnapshot?: Snapshot | null;
}

export function JoinRoute({ code, onNavigate, demoSnapshot }: JoinRouteProps) {
  const [gameId, setGameId] = useState<string | null>(demoSnapshot?.game.id ?? null);
  const [lookupErr, setLookupErr] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<CharacterId | null>(null);
  const [locking, setLocking] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [muted, setMuted] = useState(isMuted());

  const existing = useMemo(() => sessionStore.getPlayer(code), [code]);
  const inFlightRef = useRef(false);
  const spotlightRef = useRef<HTMLDivElement | null>(null);
  const fighterImgRef = useRef<HTMLImageElement | null>(null);
  const flashRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (demoSnapshot) return;
    api
      .lookupGameByCode(code)
      .then((id) => {
        if (!id) setLookupErr('Partita non trovata. Controlla il QR code!');
        else setGameId(id);
      })
      .catch((e) => setLookupErr(e instanceof Error ? e.message : 'Errore di rete'));
  }, [code, demoSnapshot]);

  const { snapshot, loading } = useGameSnapshot({
    gameId,
    token: existing?.token ?? null,
    demoSnapshot,
  });

  // Auto-highlight first available fighter when snapshot arrives
  useEffect(() => {
    if (!snapshot || selectedId) return;
    const mine = existing?.characterId;
    if (mine && snapshot.characters.some((c) => c.id === mine)) {
      setSelectedId(mine);
      return;
    }
    const firstFree = snapshot.characters.find(
      (c) => !snapshot.players.some((p) => p.character_id === c.id),
    );
    setSelectedId((firstFree ?? snapshot.characters[0])?.id ?? null);
  }, [snapshot, selectedId, existing]);

  // 90s Arcade GSAP spotlight entrance whenever highlighted character changes
  useEffect(() => {
    if (!selectedId || !fighterImgRef.current) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const tl = gsap.timeline();
    tl.fromTo(
      fighterImgRef.current,
      { scale: 0.55, y: 26, rotation: -12, opacity: 0.4 },
      { scale: 1, y: 0, rotation: 0, opacity: 1, duration: 0.42, ease: 'back.out(2.2)' },
    ).to(fighterImgRef.current, {
      scaleX: 1.07,
      scaleY: 0.94,
      duration: 0.08,
      ease: 'power1.inOut',
    }).to(fighterImgRef.current, {
      scaleX: 1,
      scaleY: 1,
      duration: 0.14,
      ease: 'elastic.out(1.2, 0.4)',
    });
    return () => {
      tl.kill();
    };
  }, [selectedId]);

  const highlightFighter = (charId: CharacterId, locked: boolean) => {
    if (locking || locked) return;
    unlockAudio();
    haptics.light();
    sfx.selectHover();
    setErr(null);
    setSelectedId(charId);
  };

  const confirmCharacter = async () => {
    if (!selectedId) return;
    if (demoSnapshot) {
      onNavigate('#/demo/board');
      return;
    }
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setLocking(true);
    setErr(null);
    unlockAudio();
    haptics.impact();
    sfx.fighterLock();

    // 90s Arcade lock-in flash & jump!
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduce && fighterImgRef.current && flashRef.current) {
      const tl = gsap.timeline();
      tl.fromTo(flashRef.current, { opacity: 0.85 }, { opacity: 0, duration: 0.32, ease: 'power2.out' }, 0)
        .to(fighterImgRef.current, { scaleX: 1.25, scaleY: 0.78, duration: 0.09 }, 0)
        .to(fighterImgRef.current, { y: -24, scaleX: 0.9, scaleY: 1.2, duration: 0.18, ease: 'power2.out' })
        .to(fighterImgRef.current, { y: 0, scaleX: 1, scaleY: 1, duration: 0.22, ease: 'bounce.out' });
    }

    try {
      const [res] = await Promise.all([
        api.joinGame(code, selectedId, existing?.token ?? null),
        new Promise((r) => window.setTimeout(r, 620)),
      ]);
      sessionStore.setPlayer({
        gameId: res.game_id,
        code: code.toUpperCase(),
        playerId: res.player_id,
        characterId: res.character_id,
        token: res.token,
      });
      onNavigate(`#/play/${code.toUpperCase()}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Errore selezione pedina');
      sfx.wrong();
      setLocking(false);
    } finally {
      inFlightRef.current = false;
    }
  };

  if (lookupErr) {
    return (
      <main className="cb-content" style={{ justifyContent: 'center' }}>
        <LogoBadge compact />
        <div className="toy-card center col">
          <h2 className="txt-outline" style={{ color: '#ff9aa2' }}>Ops!</h2>
          <p>{lookupErr}</p>
          <button type="button" className="toy-btn toy-btn-gold" onClick={() => onNavigate('#/')}>
            TORNA ALLA HOME
          </button>
        </div>
      </main>
    );
  }

  const activeChar = snapshot?.characters.find((c) => c.id === selectedId) ?? snapshot?.characters[0];
  const activeTaken = activeChar
    ? snapshot?.players.some((p) => p.character_id === activeChar.id) && existing?.characterId !== activeChar.id
    : false;
  const isMyExisting = Boolean(activeChar && existing?.characterId === activeChar.id);

  return (
    <main className="cb-content" style={{ gap: 10, paddingBlock: 10 }}>
      {/* Arcade Header Bar */}
      <div className="row-between" style={{ paddingInline: 2 }}>
        <span className="pill" style={{ background: '#D62839', fontSize: '0.74rem' }}>
          🎮 PLAYER SELECT · {code.toUpperCase()}
        </span>
        <button
          type="button"
          className="hud-icon-btn"
          style={{ minInlineSize: 44, minBlockSize: 44 }}
          onClick={() => setMuted(toggleMute())}
          aria-label={muted ? 'Attiva audio' : 'Disattiva audio'}
        >
          <span style={{ fontSize: '1.1rem' }} aria-hidden="true">{muted ? '🔇' : '🔊'}</span>
        </button>
      </div>

      {existing && (
        <button
          type="button"
          className="toy-btn toy-btn-green pulse-ready"
          onClick={() => onNavigate(`#/play/${code.toUpperCase()}`)}
          style={{ inlineSize: '100%', minBlockSize: 46, fontSize: '0.92rem' }}
        >
          ↩️ RIENTRA COME {existing.characterId.toUpperCase()}
        </button>
      )}

      {err && (
        <div
          className="toy-card"
          style={{ borderColor: '#ff5a69', background: 'rgba(147,22,36,0.92)', fontSize: '0.86rem', textAlign: 'center', padding: 10 }}
          role="alert"
        >
          {err}
        </div>
      )}

      {loading || !snapshot || !activeChar ? (
        <div className="toy-card center" style={{ paddingBlock: 32 }}>
          <div style={{ fontSize: '2.2rem', marginBottom: 8 }}>🕹️</div>
          Caricamento lottatori natalizi...
        </div>
      ) : (
        <>
          {/* 90s Arcade Spotlight Stage */}
          <div
            ref={spotlightRef}
            className={`arcade-select-stage ${locking ? 'arcade-locking' : ''}`}
            style={{
              background: `radial-gradient(circle at 50% 42%, ${activeChar.color}cc 0%, #0c1d3a 68%, #071022 100%)`,
            }}
          >
            <div className="arcade-sunburst" aria-hidden="true" />
            <div ref={flashRef} className="arcade-lock-flash" aria-hidden="true" />

            <div className="arcade-p1-banner">
              <span className="pill" style={{ background: '#FFE98A', color: '#0A1428', fontSize: '0.7rem' }}>
                {locking ? '✨ READY! ✨' : 'P1 SELECT'}
              </span>
              <span className="pill" style={{ fontSize: '0.68rem', background: 'rgba(10,20,40,0.75)' }}>
                {snapshot.players.length}/7 IN PISTA
              </span>
            </div>

            <div className="arcade-fighter-wrap">
              <img
                ref={fighterImgRef}
                src={avatarUrl(activeChar.id)}
                alt={activeChar.name}
                className="arcade-fighter-img"
              />
            </div>

            <div className="arcade-fighter-info">
              <h1
                className="txt-outline-lg"
                style={{ fontSize: '1.75rem', color: '#FFE98A', lineHeight: 1 }}
              >
                {activeChar.name}
              </h1>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#7BDFF2', marginTop: 3, letterSpacing: '0.02em' }}>
                ⚡ {activeChar.power_name}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.88)', marginTop: 2, lineHeight: 1.2 }}>
                {activeChar.power_desc}
              </div>
            </div>
          </div>

          {/* 90s Roster Grid (7 fighters) */}
          <div className="arcade-roster" role="listbox" aria-label="Scegli il tuo personaggio">
            {snapshot.characters.map((c) => {
              const taken = snapshot.players.some((p) => p.character_id === c.id);
              const isMine = existing?.characterId === c.id;
              const locked = taken && !isMine;
              const isSel = selectedId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="option"
                  aria-selected={isSel}
                  disabled={locked || locking}
                  onClick={() => highlightFighter(c.id, locked)}
                  className={`arcade-slot ${isSel ? 'selected' : ''} ${locked ? 'locked' : ''}`}
                  style={{
                    background: locked
                      ? 'rgba(15, 23, 42, 0.72)'
                      : `radial-gradient(circle at 50% 35%, ${c.color}88 0%, #0b1c38 80%)`,
                  }}
                >
                  {isSel && <span className="arcade-p1-tag">P1</span>}
                  {locked && <span className="arcade-taken-tag">PRESO</span>}
                  <img
                    src={portraitUrl(c.id)}
                    alt={c.short_name}
                    style={{
                      inlineSize: 54,
                      blockSize: 54,
                      objectFit: 'contain',
                      filter: locked ? 'grayscale(1) brightness(0.6)' : 'drop-shadow(0 3px 4px rgba(0,0,0,0.5))',
                    }}
                  />
                  <span className="txt-outline" style={{ fontSize: '0.72rem', color: isSel ? '#FFE98A' : '#fff' }}>
                    {c.short_name}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={activeTaken || locking}
            onClick={confirmCharacter}
            className={`toy-btn ${activeTaken ? 'toy-btn-dark' : 'toy-btn-gold'} ${!activeTaken && !locking ? 'pulse-ready' : ''}`}
            style={{ inlineSize: '100%', minBlockSize: 54, fontSize: '1.1rem' }}
          >
            {locking
              ? `🎉 ${activeChar.short_name.toUpperCase()} IN PISTA!`
              : activeTaken
                ? 'PEDINA GIÀ SCELTA'
                : isMyExisting
                  ? `↩️ RIENTRA CON ${activeChar.short_name.toUpperCase()}`
                  : `🎮 CONFERMA ${activeChar.short_name.toUpperCase()}!`}
          </button>
        </>
      )}
    </main>
  );
}
