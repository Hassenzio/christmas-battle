import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { Confetti } from '../components/Confetti';
import { LogoBadge } from '../components/LogoBadge';
import { RulesGuide } from '../components/RulesGuide';
import { api, sessionStore } from '../lib/api';
import { avatarUrl, portraitUrl, registerCustomCharacterUrls } from '../lib/constants';
import { haptics } from '../lib/haptics';
import { LanguageToggle, locCharacter, useLang } from '../lib/i18n';
import { isMuted, sfx, toggleMute, unlockAudio } from '../lib/sfx';
import { useGameSnapshot } from '../lib/store';
import type { CharacterId, Snapshot } from '../lib/types';

interface JoinRouteProps {
  code: string;
  onNavigate: (hash: string) => void;
  demoSnapshot?: Snapshot | null;
}

const FIGHTER_STATS: Record<string, { power: number; style: number; chaos: number }> = {
  giovanni: { power: 88, style: 92, chaos: 96 },
  elvira: { power: 94, style: 86, chaos: 90 },
  roberto: { power: 98, style: 80, chaos: 95 },
  angelo: { power: 84, style: 96, chaos: 82 },
  salvatore: { power: 92, style: 84, chaos: 98 },
  marco: { power: 86, style: 90, chaos: 88 },
  humberto: { power: 96, style: 98, chaos: 94 },
  bepi: { power: 93, style: 95, chaos: 91 },
  enzo: { power: 99, style: 97, chaos: 100 },
};

export function JoinRoute({ code, onNavigate, demoSnapshot }: JoinRouteProps) {
  const [gameId, setGameId] = useState<string | null>(demoSnapshot?.game.id ?? null);
  const [lookupErr, setLookupErr] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<CharacterId | null>(null);
  const [locking, setLocking] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [muted, setMuted] = useState(isMuted());
  const [rulesOpen, setRulesOpen] = useState(false);
  const { lang, t } = useLang();

  const existing = useMemo(() => sessionStore.getPlayer(code), [code]);
  const inFlightRef = useRef(false);
  const fighterImgRef = useRef<HTMLImageElement | null>(null);
  const auraRingRef = useRef<HTMLDivElement | null>(null);
  const readyStampRef = useRef<HTMLDivElement | null>(null);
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

  useEffect(() => {
    if (!snapshot) return;
    registerCustomCharacterUrls(snapshot.characters);
    if (selectedId) return;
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

  // Enhanced 90s Arcade GSAP spotlight entrance on character switch
  useEffect(() => {
    if (!selectedId || !fighterImgRef.current) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const tl = gsap.timeline();
    tl.fromTo(
      fighterImgRef.current,
      { scale: 0.42, x: -34, y: 28, rotation: -18, opacity: 0.25 },
      { scale: 1.06, x: 0, y: -4, rotation: 0, opacity: 1, duration: 0.46, ease: 'back.out(2.2)' },
    )
      .to(fighterImgRef.current, { scaleX: 1.1, scaleY: 0.9, y: 0, duration: 0.1, ease: 'power1.inOut' })
      .to(fighterImgRef.current, { scaleX: 1, scaleY: 1, duration: 0.22, ease: 'elastic.out(1.2, 0.35)' });

    if (auraRingRef.current) {
      tl.fromTo(
        auraRingRef.current,
        { scale: 0.45, opacity: 0.9 },
        { scale: 1.25, opacity: 0.25, duration: 0.55, ease: 'power2.out' },
        0,
      );
    }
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

    // Extended ~1.4s 90s Arcade lock-in celebration!
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduce) {
      const tl = gsap.timeline();
      if (flashRef.current) {
        tl.fromTo(flashRef.current, { opacity: 0.92 }, { opacity: 0, duration: 0.42, ease: 'power2.out' }, 0);
      }
      if (readyStampRef.current) {
        tl.fromTo(
          readyStampRef.current,
          { scale: 2.2, rotation: -18, opacity: 0 },
          { scale: 1, rotation: -6, opacity: 1, duration: 0.4, ease: 'back.out(2)' },
          0.12,
        );
      }
      if (fighterImgRef.current) {
        tl.to(fighterImgRef.current, { scaleX: 1.28, scaleY: 0.74, duration: 0.1 }, 0)
          .to(fighterImgRef.current, { y: -32, scaleX: 0.88, scaleY: 1.22, rotation: 8, duration: 0.24, ease: 'power2.out' })
          .to(fighterImgRef.current, { y: 0, scaleX: 1.12, scaleY: 0.88, rotation: 0, duration: 0.16, ease: 'bounce.out' })
          .to(fighterImgRef.current, { y: -18, scale: 1.08, rotation: -6, duration: 0.2, ease: 'power2.out' })
          .to(fighterImgRef.current, { y: 0, scale: 1, rotation: 0, duration: 0.24, ease: 'bounce.out' });
      }
    }

    try {
      const [res] = await Promise.all([
        api.joinGame(code, selectedId, existing?.token ?? null),
        new Promise((r) => window.setTimeout(r, reduce ? 350 : 1380)),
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
          <h2 className="txt-outline" style={{ color: '#ff9aa2' }}>{t('Ops!', 'Oops!')}</h2>
          <p>{lookupErr}</p>
          <button type="button" className="toy-btn toy-btn-gold" onClick={() => onNavigate('#/')}>
            {t('TORNA ALLA HOME', 'BACK HOME')}
          </button>
        </div>
      </main>
    );
  }

  const rawActiveChar = snapshot?.characters.find((c) => c.id === selectedId) ?? snapshot?.characters[0];
  const activeChar = rawActiveChar ? locCharacter(rawActiveChar, lang, snapshot?.game.mana_threshold ?? 10) : undefined;
  const activeStats = activeChar ? FIGHTER_STATS[activeChar.id] : { power: 90, style: 90, chaos: 90 };
  const activeTaken = activeChar
    ? snapshot?.players.some((p) => p.character_id === activeChar.id) && existing?.characterId !== activeChar.id
    : false;
  const isMyExisting = Boolean(activeChar && existing?.characterId === activeChar.id);

  return (
    <main className="cb-content" style={{ gap: 9, paddingBlock: 10 }}>
      <Confetti active={locking} />

      <div className="row-between" style={{ paddingInline: 2 }}>
        <span className="pill" style={{ background: '#D62839', fontSize: '0.74rem' }}>
          🎮 PLAYER SELECT · {code.toUpperCase()}
        </span>
        <div className="row" style={{ gap: 4 }}>
          {snapshot && (
            <button
              type="button"
              className="hud-icon-btn"
              style={{ minInlineSize: 44, minBlockSize: 44 }}
              onClick={() => {
                unlockAudio();
                sfx.tap();
                setRulesOpen(true);
              }}
              aria-label="Leggi regolamento"
              title="Regolamento"
            >
              <span style={{ fontSize: '1.1rem' }} aria-hidden="true">📖</span>
            </button>
          )}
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
      </div>

      {/* Session-start language selector for every player */}
      <LanguageToggle fullWidth />

      {existing && (
        <button
          type="button"
          className="toy-btn toy-btn-green pulse-ready"
          onClick={() => onNavigate(`#/play/${code.toUpperCase()}`)}
          style={{ inlineSize: '100%', minBlockSize: 46, fontSize: '0.92rem' }}
        >
          ↩️ {t('RIENTRA COME', 'REJOIN AS')} {existing.characterId.toUpperCase()}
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
          {t('Caricamento lottatori natalizi...', 'Loading holiday contenders...')}
        </div>
      ) : (
        <>
          <div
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
                {snapshot.players.length}/{snapshot.game.custom_mode ? (snapshot.game.declared_players_count ?? snapshot.characters.length) : snapshot.characters.length} {t('IN PISTA', 'ON TRACK')}
              </span>
            </div>

            <div className="arcade-fighter-wrap">
              <div
                ref={auraRingRef}
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inlineSize: 138,
                  blockSize: 138,
                  borderRadius: '50%',
                  border: `4px solid ${activeChar.accent_color || '#FFE98A'}`,
                  boxShadow: `0 0 26px ${activeChar.color}`,
                  pointerEvents: 'none',
                }}
              />
              <img
                ref={fighterImgRef}
                src={avatarUrl(activeChar.id, activeChar)}
                alt={activeChar.name}
                className="arcade-fighter-img"
              />
              {locking && (
                <div
                  ref={readyStampRef}
                  className="txt-outline-lg"
                  style={{
                    position: 'absolute',
                    top: '40%',
                    padding: '6px 14px',
                    borderRadius: 12,
                    border: '4px solid #0A1428',
                    background: '#FFE98A',
                    color: '#D62839',
                    fontSize: '1.45rem',
                    boxShadow: '0 6px 0 #0A1428',
                    zIndex: 5,
                  }}
                >
                  READY! 🎄
                </div>
              )}
            </div>

            <div className="arcade-fighter-info">
              <h1 className="txt-outline-lg" style={{ fontSize: '1.65rem', color: '#FFE98A', lineHeight: 1 }}>
                {activeChar.name}
              </h1>
              <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#7BDFF2', marginTop: 3 }}>
                ⚡ {activeChar.power_name}
              </div>

              {/* 90s arcade attribute bars */}
              <div className="col" style={{ gap: 3, marginTop: 5 }}>
                {([
                  ['⚡ POT', activeStats.power, '#a855f7'],
                  [t('🎄 STILE', '🎄 STYLE'), activeStats.style, '#42c97d'],
                  [t('🔥 CAOS', '🔥 CHAOS'), activeStats.chaos, '#ff5a69'],
                ] as const).map(([lbl, val, clr]) => (
                  <div key={lbl} className="row" style={{ gap: 6, fontSize: '0.62rem', fontWeight: 800 }}>
                    <span style={{ inlineSize: 48, textAlign: 'left', color: '#FFE98A' }}>{lbl}</span>
                    <div style={{ flex: 1, blockSize: 7, borderRadius: 99, background: 'rgba(255,255,255,0.16)', overflow: 'clip' }}>
                      <div
                        style={{
                          inlineSize: `${val}%`,
                          blockSize: '100%',
                          background: clr,
                          transition: 'inline-size 360ms cubic-bezier(0.22, 1, 0.36, 1)',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div
            className="arcade-roster"
            style={{ gridTemplateColumns: snapshot.characters.length === 9 ? 'repeat(3, 1fr)' : undefined }}
            role="listbox"
            aria-label="Scegli il tuo personaggio"
          >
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
                  {locked && <span className="arcade-taken-tag">{t('PRESO', 'TAKEN')}</span>}
                  <img
                    src={portraitUrl(c.id, c)}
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
              ? `🎉 ${activeChar.short_name.toUpperCase()} ${t('IN PISTA!', 'ON TRACK!')}`
              : activeTaken
                ? t('PEDINA GIÀ SCELTA', 'ALREADY TAKEN')
                : isMyExisting
                  ? `↩️ ${t('RIENTRA CON', 'REJOIN AS')} ${activeChar.short_name.toUpperCase()}`
                  : `🎮 ${t('CONFERMA', 'CONFIRM')} ${activeChar.short_name.toUpperCase()}!`}
          </button>

          {rulesOpen && (
            <RulesGuide
              characters={snapshot.characters}
              manaThreshold={snapshot.game.mana_threshold ?? 10}
              roundTimeSec={snapshot.game.round_time_sec ?? 10}
              quizzesPerRound={snapshot.game.quizzes_per_round ?? 5}
              includeMinigame={snapshot.game.include_minigame ?? true}
              onClose={() => setRulesOpen(false)}
            />
          )}
        </>
      )}
    </main>
  );
}
