import { useState } from 'react';
import { LogoBadge } from '../components/LogoBadge';
import { api, sessionStore } from '../lib/api';

export function MasterLoginRoute({ onNavigate }: { onNavigate: (hash: string) => void }) {
  const [pin, setPin] = useState('');
  const [code, setCode] = useState(sessionStore.getLastMasterCode() ?? '');
  const [mode, setMode] = useState<'create' | 'resume'>('create');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const res =
        mode === 'create'
          ? await api.createGame(pin)
          : await api.masterLogin(code, pin);
      sessionStore.setMaster({
        gameId: res.game_id,
        code: res.code,
        masterToken: res.master_token,
      });
      onNavigate(`#/master/${res.code}`);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Errore autenticazione Master');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="cb-content" style={{ justifyContent: 'center', gap: 16 }}>
      <LogoBadge compact />

      <div className="toy-card col" style={{ gap: 12 }}>
        <h1 className="txt-outline-lg center" style={{ fontSize: '1.5rem', color: '#FFE98A' }}>
          👑 Regia Master
        </h1>

        <div className="grid-2">
          <button
            type="button"
            className={`toy-btn ${mode === 'create' ? 'toy-btn-red' : 'toy-btn-dark'}`}
            onClick={() => setMode('create')}
          >
            NUOVA
          </button>
          <button
            type="button"
            className={`toy-btn ${mode === 'resume' ? 'toy-btn-blue' : 'toy-btn-dark'}`}
            onClick={() => setMode('resume')}
          >
            RIPRENDI
          </button>
        </div>

        <form onSubmit={submit} className="col" style={{ gap: 10 }}>
          {mode === 'resume' && (
            <div>
              <label htmlFor="m-code" style={{ fontSize: '0.82rem', fontWeight: 700, color: '#FFE98A' }}>
                Codice partita
              </label>
              <input
                id="m-code"
                className="cb-input"
                maxLength={6}
                placeholder="ES. XMAS25"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                required
                style={{ textAlign: 'center', letterSpacing: '0.16em' }}
              />
            </div>
          )}
          <div>
            <label htmlFor="m-pin" style={{ fontSize: '0.82rem', fontWeight: 700, color: '#FFE98A' }}>
              {mode === 'create' ? 'Scegli un PIN segreto (min 4 cifre)' : 'PIN Master'}
            </label>
            <input
              id="m-pin"
              className="cb-input"
              type="password"
              inputMode="numeric"
              minLength={4}
              placeholder="••••"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              required
              style={{ textAlign: 'center', letterSpacing: '0.2em' }}
            />
          </div>

          {err && (
            <div style={{ color: '#ff9aa2', fontWeight: 700, fontSize: '0.86rem' }} role="alert">
              {err}
            </div>
          )}

          <button type="submit" className="toy-btn toy-btn-gold" disabled={busy || pin.length < 4}>
            {busy ? 'ATTENDI...' : mode === 'create' ? 'CREA PARTITA' : 'ENTRA IN REGIA'}
          </button>
        </form>

        <button type="button" className="toy-btn toy-btn-dark" onClick={() => onNavigate('#/')}>
          ← HOME
        </button>
      </div>
    </main>
  );
}
