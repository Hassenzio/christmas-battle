import { useEffect, useState, useCallback, useRef } from 'react';
import { api } from './api';
import { convexReactClient, fnRef } from './convexClient';
import { nudgeClock, syncClock } from './clock';
import type { Snapshot } from './types';

interface UseSnapshotOptions {
  gameId: string | null;
  token: string | null;
  isPlayer?: boolean;
  demoSnapshot?: Snapshot | null;
}

/**
 * Sottoscrizione reattiva WebSocket nativa a Convex (zero polling fisso!).
 * Usa convexReactClient.onUpdate() con fallback sicuro quando il client non è configurato o in demo.
 */
export function useGameSnapshot({ gameId, token, isPlayer = false, demoSnapshot = null }: UseSnapshotOptions) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(demoSnapshot);
  const [loading, setLoading] = useState<boolean>(!demoSnapshot && Boolean(gameId));
  const [error, setError] = useState<string | null>(null);
  const [connState, setConnState] = useState<'connecting' | 'live' | 'reconnecting'>(
    demoSnapshot ? 'live' : 'connecting',
  );
  const mountedRef = useRef(true);

  const fetchNow = useCallback(async () => {
    if (demoSnapshot || !gameId || !convexReactClient) return;
    try {
      const data = await api.getSnapshot(gameId, token);
      if (!mountedRef.current) return;
      nudgeClock(data.server_time);
      setSnapshot(data);
      setError(null);
      setLoading(false);
      setConnState('live');
    } catch (err) {
      if (!mountedRef.current) return;
      setError(err instanceof Error ? err.message : 'Errore di connessione');
      setLoading(false);
    }
  }, [gameId, token, demoSnapshot]);

  useEffect(() => {
    mountedRef.current = true;
    if (demoSnapshot) {
      setSnapshot(demoSnapshot);
      setLoading(false);
      setConnState('live');
      return () => {
        mountedRef.current = false;
      };
    }
    if (!gameId || !convexReactClient) return;

    void syncClock();

    const watch = convexReactClient.watchQuery(fnRef.getSnapshot, {
      game_id: gameId,
      token: token ?? null,
    });

    const handleUpdate = () => {
      if (!mountedRef.current) return;
      try {
        const result = watch.localQueryResult();
        if (result === undefined) return;
        const data = result as Snapshot;
        nudgeClock(data.server_time);
        setSnapshot(data);
        setError(null);
        setLoading(false);
        setConnState('live');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Errore di sincronizzazione');
        setLoading(false);
        setConnState('reconnecting');
      }
    };

    const unsubscribe = watch.onUpdate(handleUpdate);
    handleUpdate();

    // Heartbeat giocatore ogni 15 s
    const hbId =
      isPlayer && token
        ? window.setInterval(() => {
            void api.heartbeat(token).catch(() => undefined);
          }, 15000)
        : null;

    const onVisible = () => {
      if (document.visibilityState === 'visible') void syncClock();
    };
    const onOnline = () => {
      void syncClock();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);

    return () => {
      mountedRef.current = false;
      unsubscribe();
      if (hbId !== null) window.clearInterval(hbId);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, [gameId, token, isPlayer, demoSnapshot]);

  return { snapshot, loading, error, connState, refresh: fetchNow };
}
