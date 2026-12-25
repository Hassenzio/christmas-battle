import { useEffect, useState } from 'react';
import { Snow } from './components/Snow';
import { isAudioRunning, isMuted, startBgMusic, stopBgMusic, unlockAudio } from './lib/sfx';
import { HomeRoute } from './routes/HomeRoute';
import { JoinRoute } from './routes/JoinRoute';
import { MasterLoginRoute } from './routes/MasterLoginRoute';
import { MasterRoute } from './routes/MasterRoute';
import { PlayerRoute } from './routes/PlayerRoute';
import { assetUrl } from './lib/constants';
import type { Snapshot } from './lib/types';

function useHashRoute(): [string, (hash: string) => void] {
  const [hash, setHash] = useState(() => window.location.hash || '#/');

  useEffect(() => {
    const onHash = () => setHash(window.location.hash || '#/');
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = (next: string) => {
    window.location.hash = next;
    setHash(next);
    window.scrollTo({ top: 0 });
  };
  return [hash, navigate];
}

export function App() {
  const [hash, navigate] = useHashRoute();
  const [demoSnap, setDemoSnap] = useState<Snapshot | null>(null);

  useEffect(() => {
    const onGesture = () => {
      unlockAudio();
      if (!isMuted()) startBgMusic();
      if (isAudioRunning()) {
        window.removeEventListener('pointerdown', onGesture);
        window.removeEventListener('touchstart', onGesture);
        window.removeEventListener('click', onGesture);
      }
    };
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('touchstart', onGesture, { passive: true });
    window.addEventListener('click', onGesture, { passive: true });
    const onVis = () => {
      if (document.visibilityState === 'hidden') stopBgMusic();
      else if (!isMuted() && isAudioRunning()) startBgMusic();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('touchstart', onGesture);
      window.removeEventListener('click', onGesture);
      document.removeEventListener('visibilitychange', onVis);
      stopBgMusic();
    };
  }, []);

  // Dev-only demo mode completely excluded by bundler from production builds
  const demoMatch = import.meta.env.DEV ? hash.match(/^#\/demo\/([^/?]+)/) : null;
  const demoScreen = demoMatch ? demoMatch[1] : null;

  useEffect(() => {
    if (import.meta.env.DEV && demoScreen) {
      import('./demo/demoData').then((m) => setDemoSnap(m.buildDemoSnapshot(demoScreen)));
    } else {
      setDemoSnap(null);
    }
  }, [demoScreen]);

  const joinMatch = hash.match(/^#\/join\/([A-Za-z0-9]+)/);
  const playMatch = hash.match(/^#\/play\/([A-Za-z0-9]+)/);
  const masterMatch = hash.match(/^#\/master\/([A-Za-z0-9]+)/);

  const stageIdx = demoSnap?.game.stage ?? 1;

  return (
    <div className="cb-shell">
      <div
        className={`cb-backdrop cb-backdrop-s${Math.max(1, Math.min(6, stageIdx))}`}
        style={{ backgroundImage: `url(${assetUrl(`backdrops/stage${stageIdx}.webp`)})` }}
        aria-hidden="true"
      />
      <Snow />

      {import.meta.env.DEV && demoScreen && demoSnap ? (
        demoScreen === 'join' ? (
          <JoinRoute code="XMAS26" onNavigate={navigate} demoSnapshot={demoSnap} />
        ) : demoScreen === 'master' ? (
          <MasterRoute code="XMAS26" onNavigate={navigate} demoSnapshot={demoSnap} />
        ) : (
          <PlayerRoute
            code="XMAS26"
            onNavigate={navigate}
            demoSnapshot={demoSnap}
            demoTab={demoScreen === 'power' ? 'power' : demoScreen === 'rank' ? 'rank' : 'board'}
            demoShowManga={demoScreen === 'manga' || demoScreen === 'manga-elvira'}
          />
        )
      ) : joinMatch ? (
        <JoinRoute code={joinMatch[1].toUpperCase()} onNavigate={navigate} />
      ) : playMatch ? (
        <PlayerRoute code={playMatch[1].toUpperCase()} onNavigate={navigate} />
      ) : masterMatch ? (
        <MasterRoute code={masterMatch[1].toUpperCase()} onNavigate={navigate} />
      ) : hash === '#/master' ? (
        <MasterLoginRoute onNavigate={navigate} />
      ) : (
        <HomeRoute onNavigate={navigate} />
      )}
    </div>
  );
}
export default App;
