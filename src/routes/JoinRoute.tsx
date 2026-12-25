import { useEffect, useMemo, useRef, useState } from 'react';
import { LogoBadge } from '../components/LogoBadge';
import { api, sessionStore } from '../lib/api';
import { avatarUrl } from '../lib/constants';
import { haptics } from '../lib/haptics';
import { sfx } from '../lib/sfx';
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
  const [busy, setBusy] = useState<CharacterId | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const existing = useMemo(() => sessionStore.getPlayer(code), [code]);
  const inFlightRef = useRef(false);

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

  const selectCharacter = async (charId: CharacterId) => {
    if (demoSnapshot) {
      onNavigate('#/demo/board');
      return;
    }
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(charId);
    setErr(null);
    try {
      const res = await api.joinGame(code, charId, existing?.token ?? null);
      haptics.medium();
      sfx.correct();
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
    } finally {
      inFlightRef.current = false;
      setBusy(null);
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

  return (
    <main className="cb-content" style={{ gap: 12, paddingBlock: 16 }}>
      <LogoBadge compact />

      <div className="center">
        <span className="pill" style={{ background: '#D62839', fontSize: '0.84rem' }}>
          PARTITA {code.toUpperCase()}
        </span>
        <h1 className="txt-outline-lg" style={{ fontSize: '1.65rem', color: '#FFE98A', marginTop: 8 }}>
          Scegli la tua pedina!
        </h1>
        <p className="muted" style={{ fontSize: '0.86rem' }}>
          Tocca il tuo Funko Pop personale per entrare in pista.
        </p>
      </div>

      {existing && (
        <button
          type="button"
          className="toy-btn toy-btn-green pulse-ready"
          onClick={() => onNavigate(`#/play/${code.toUpperCase()}`)}
          style={{ inlineSize: '100%' }}
        >
          RIENTRA COME {existing.characterId.toUpperCase()}
        </button>
      )}

      {err && (
        <div className="toy-card" style={{ borderColor: '#ff5a69', background: 'rgba(147,22,36,0.9)', fontSize: '0.88rem', textAlign: 'center' }} role="alert">
          {err}
        </div>
      )}

      {loading || !snapshot ? (
        <div className="toy-card center">Caricamento delle 7 pedine...</div>
      ) : (
        <div className="grid-2" style={{ gap: 10 }}>
          {snapshot.characters.map((c) => {
            const takenBy = snapshot.players.find((p) => p.character_id === c.id);
            const isMine = existing?.characterId === c.id;
            const locked = Boolean(takenBy) && !isMine;
            return (
              <button
                key={c.id}
                type="button"
                disabled={locked || busy !== null}
                onClick={() => selectCharacter(c.id)}
                className="toy-card col center"
                style={{
                  gap: 6,
                  padding: '10px 8px',
                  borderColor: isMine ? '#FFE98A' : '#0A1428',
                  background: locked
                    ? 'rgba(12, 22, 42, 0.6)'
                    : `radial-gradient(circle at 50% 30%, ${c.color}55 0%, rgba(12,29,58,0.96) 72%)`,
                  opacity: locked ? 0.52 : 1,
                }}
              >
                <img
                  src={avatarUrl(c.id)}
                  alt={c.name}
                  style={{
                    inlineSize: 104,
                    blockSize: 104,
                    objectFit: 'contain',
                    filter: locked ? 'grayscale(0.9)' : 'drop-shadow(0 6px 10px rgba(0,0,0,0.45))',
                  }}
                />
                <span className="txt-outline" style={{ fontSize: '1.1rem', color: isMine ? '#FFE98A' : '#fff' }}>
                  {c.name}
                </span>
                <span
                  className="pill"
                  style={{
                    fontSize: '0.68rem',
                    background: locked ? '#334155' : isMine ? '#2A9D5C' : c.color,
                  }}
                >
                  {busy === c.id ? 'ENTRATA...' : locked ? 'GIÀ SCELTA' : isMine ? 'LA TUA PEDINA' : 'DISPONIBILE'}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </main>
  );
}
