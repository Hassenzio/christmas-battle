import { useState } from 'react';
import { LogoBadge } from '../components/LogoBadge';
import { api, sessionStore } from '../lib/api';
import { sfx, unlockAudio } from '../lib/sfx';

const PRESETS = [
  { label: '⚡ Veloce', stages: 2, rounds: 2, quizzes: 3, includeFinal: true, manaThreshold: 7 },
  { label: '🎄 Serata', stages: 3, rounds: 3, quizzes: 5, includeFinal: true, manaThreshold: 10 },
  { label: '🏆 Completa', stages: 5, rounds: 5, quizzes: 5, includeFinal: true, manaThreshold: 10 },
] as const;

export function MasterLoginRoute({ onNavigate }: { onNavigate: (hash: string) => void }) {
  const [pin, setPin] = useState('');
  const [code, setCode] = useState(sessionStore.getLastMasterCode() ?? '');
  const [mode, setMode] = useState<'create' | 'resume'>('create');
  const [stages, setStages] = useState(3);
  const [rounds, setRounds] = useState(3);
  const [quizzes, setQuizzes] = useState(5);
  const [includeFinal, setIncludeFinal] = useState(true);
  const [manaThreshold, setManaThreshold] = useState(10);
  const [roundTimeSec, setRoundTimeSec] = useState(10);
  const [includeMinigame, setIncludeMinigame] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const totalRounds = stages * rounds + (includeFinal ? 1 : 0);
  const totalQuizzes = totalRounds * quizzes;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    unlockAudio();
    sfx.tap();
    setBusy(true);
    setErr(null);
    try {
      const res =
        mode === 'create'
          ? await api.createGame(pin, {
              stagesCount: stages,
              roundsPerStage: rounds,
              quizzesPerRound: quizzes,
              includeFinal,
              manaThreshold,
              roundTimeSec,
              includeMinigame,
            })
          : await api.masterLogin(code, pin);
      sessionStore.setMaster({
        gameId: res.game_id,
        code: res.code,
        masterToken: res.master_token,
      });
      sfx.roundStart();
      onNavigate(`#/master/${res.code}`);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Errore autenticazione Master');
      sfx.wrong();
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="cb-content" style={{ justifyContent: 'center', gap: 12, paddingBlock: 14 }}>
      <LogoBadge compact />

      <div className="toy-card col" style={{ gap: 10 }}>
        <h1 className="txt-outline-lg center" style={{ fontSize: '1.45rem', color: '#FFE98A' }}>
          👑 Regia Master
        </h1>

        <div className="grid-2">
          <button
            type="button"
            className={`toy-btn ${mode === 'create' ? 'toy-btn-red' : 'toy-btn-dark'}`}
            style={{ minBlockSize: 44 }}
            onClick={() => setMode('create')}
          >
            NUOVA
          </button>
          <button
            type="button"
            className={`toy-btn ${mode === 'resume' ? 'toy-btn-blue' : 'toy-btn-dark'}`}
            style={{ minBlockSize: 44 }}
            onClick={() => setMode('resume')}
          >
            RIPRENDI
          </button>
        </div>

        <form onSubmit={submit} className="col" style={{ gap: 10 }}>
          {mode === 'create' && (
            <div className="col" style={{ gap: 7 }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#FFE98A' }}>
                Configura la sessione di gioco
              </div>
              <div className="grid-3" style={{ gap: 6 }}>
                {PRESETS.map((p) => {
                  const active =
                    stages === p.stages &&
                    rounds === p.rounds &&
                    quizzes === p.quizzes &&
                    includeFinal === p.includeFinal;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      className={`pill ${active ? '' : ''}`}
                      style={{
                        minBlockSize: 40,
                        justifyContent: 'center',
                        background: active ? '#F4C430' : 'rgba(255,255,255,0.1)',
                        color: active ? '#0A1428' : '#fff',
                        fontSize: '0.7rem',
                      }}
                      onClick={() => {
                        sfx.tap();
                        setStages(p.stages);
                        setRounds(p.rounds);
                        setQuizzes(p.quizzes);
                        setIncludeFinal(p.includeFinal);
                        setManaThreshold(p.manaThreshold);
                      }}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>

              <div className="stepper-row">
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>Tappe</div>
                  <div className="muted" style={{ fontSize: '0.7rem' }}>Da 1 a 5 settori</div>
                </div>
                <div className="stepper-ctrl">
                  <button type="button" className="stepper-btn" disabled={stages <= 1} onClick={() => setStages((s) => Math.max(1, s - 1))} aria-label="Riduci tappe">−</button>
                  <strong className="txt-outline" style={{ minInlineSize: 22, textAlign: 'center', fontSize: '1.15rem', color: '#FFE98A' }}>{stages}</strong>
                  <button type="button" className="stepper-btn" disabled={stages >= 5} onClick={() => setStages((s) => Math.min(5, s + 1))} aria-label="Aumenta tappe">+</button>
                </div>
              </div>

              <div className="stepper-row">
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>Manche per tappa</div>
                  <div className="muted" style={{ fontSize: '0.7rem' }}>Da 1 a 5 manche</div>
                </div>
                <div className="stepper-ctrl">
                  <button type="button" className="stepper-btn" disabled={rounds <= 1} onClick={() => setRounds((r) => Math.max(1, r - 1))} aria-label="Riduci manche">−</button>
                  <strong className="txt-outline" style={{ minInlineSize: 22, textAlign: 'center', fontSize: '1.15rem', color: '#FFE98A' }}>{rounds}</strong>
                  <button type="button" className="stepper-btn" disabled={rounds >= 5} onClick={() => setRounds((r) => Math.min(5, r + 1))} aria-label="Aumenta manche">+</button>
                </div>
              </div>

              <div className="stepper-row">
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>Quiz per manche</div>
                  <div className="muted" style={{ fontSize: '0.7rem' }}>Consecutivi a tempo</div>
                </div>
                <div className="stepper-ctrl">
                  <button type="button" className="stepper-btn" disabled={quizzes <= 1} onClick={() => setQuizzes((q) => Math.max(1, q - 1))} aria-label="Riduci quiz">−</button>
                  <strong className="txt-outline" style={{ minInlineSize: 22, textAlign: 'center', fontSize: '1.15rem', color: '#FFE98A' }}>{quizzes}</strong>
                  <button type="button" className="stepper-btn" disabled={quizzes >= 5} onClick={() => setQuizzes((q) => Math.min(5, q + 1))} aria-label="Aumenta quiz">+</button>
                </div>
              </div>

              <div className="stepper-row">
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>⚡ Soglia MANA</div>
                  <div className="muted" style={{ fontSize: '0.7rem' }}>Da 6 a 20 (ricarica scalata anti-loop)</div>
                </div>
                <div className="stepper-ctrl">
                  <button type="button" className="stepper-btn" disabled={manaThreshold <= 6} onClick={() => setManaThreshold((m) => Math.max(6, m - 1))} aria-label="Riduci soglia MANA">−</button>
                  <strong className="txt-outline" style={{ minInlineSize: 28, textAlign: 'center', fontSize: '1.15rem', color: '#7BDFF2' }}>{manaThreshold}</strong>
                  <button type="button" className="stepper-btn" disabled={manaThreshold >= 20} onClick={() => setManaThreshold((m) => Math.min(20, m + 1))} aria-label="Aumenta soglia MANA">+</button>
                </div>
              </div>

              <div className="stepper-row">
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>⏱️ Tempo risposta quiz</div>
                  <div className="muted" style={{ fontSize: '0.7rem' }}>Modificabile in ogni manche (5–60 s)</div>
                </div>
                <div className="stepper-ctrl">
                  <button type="button" className="stepper-btn" disabled={roundTimeSec <= 5} onClick={() => setRoundTimeSec((s) => Math.max(5, s - 1))} aria-label="Riduci tempo quiz">−</button>
                  <strong className="txt-outline" style={{ minInlineSize: 30, textAlign: 'center', fontSize: '1.1rem', color: '#FFE98A' }}>{roundTimeSec}s</strong>
                  <button type="button" className="stepper-btn" disabled={roundTimeSec >= 60} onClick={() => setRoundTimeSec((s) => Math.min(60, s + 5))} aria-label="Aumenta tempo quiz">+</button>
                </div>
              </div>

              <button
                type="button"
                className="stepper-row"
                style={{ cursor: 'pointer', textAlign: 'left', inlineSize: '100%' }}
                onClick={() => setIncludeMinigame((v) => !v)}
                aria-pressed={includeMinigame}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>🎮 Mini-Game a fine manche</div>
                  <div className="muted" style={{ fontSize: '0.7rem' }}>Sudoku, Puzzle, UNO, Impiccato e altri (30s+)</div>
                </div>
                <span className="pill" style={{ background: includeMinigame ? '#2A9D5C' : '#334155', fontSize: '0.72rem' }}>
                  {includeMinigame ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                className="stepper-row"
                style={{ cursor: 'pointer', textAlign: 'left', inlineSize: '100%' }}
                onClick={() => setIncludeFinal((v) => !v)}
                aria-pressed={includeFinal}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>⭐ Tappa Finale (PREMIO ×2)</div>
                  <div className="muted" style={{ fontSize: '0.7rem' }}>Round bonus finale livello Advanced</div>
                </div>
                <span className="pill" style={{ background: includeFinal ? '#2A9D5C' : '#334155', fontSize: '0.72rem' }}>
                  {includeFinal ? 'ON' : 'OFF'}
                </span>
              </button>

              <div className="center muted" style={{ fontSize: '0.76rem' }}>
                Totale: <strong>{totalRounds} manche</strong> · <strong>{totalQuizzes} quiz</strong>
              </div>
            </div>
          )}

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

        <button type="button" className="toy-btn toy-btn-dark" style={{ minBlockSize: 44 }} onClick={() => onNavigate('#/')}>
          ← HOME
        </button>
      </div>
    </main>
  );
}
