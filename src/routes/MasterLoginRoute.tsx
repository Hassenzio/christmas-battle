import { useState } from 'react';
import { LogoBadge } from '../components/LogoBadge';
import { DEFAULT_MILESTONE_INPUT, MilestonesEditor } from '../components/MilestonesEditor';
import { api, sessionStore } from '../lib/api';
import { LanguageToggle, useLang } from '../lib/i18n';
import { sfx, unlockAudio } from '../lib/sfx';
import type { MilestoneKind } from '../lib/types';

const PRESETS = [
  { id: 'fast', labelIt: '⚡ Veloce', labelEn: '⚡ Quick', stages: 2, rounds: 2, quizzes: 3, includeFinal: true, manaThreshold: 7 },
  { id: 'evening', labelIt: '🎄 Serata', labelEn: '🎄 Party', stages: 3, rounds: 3, quizzes: 5, includeFinal: true, manaThreshold: 10 },
  { id: 'full', labelIt: '🏆 Completa', labelEn: '🏆 Full', stages: 5, rounds: 5, quizzes: 5, includeFinal: true, manaThreshold: 10 },
] as const;

export function MasterLoginRoute({ onNavigate }: { onNavigate: (hash: string) => void }) {
  const { lang, t } = useLang();
  const [pin, setPin] = useState('');
  const [code, setCode] = useState(sessionStore.getLastMasterCode() ?? '');
  const [mode, setMode] = useState<'create' | 'resume'>('create');
  const [stages, setStages] = useState(3);
  const [rounds, setRounds] = useState(3);
  const [quizzes, setQuizzes] = useState(5);
  const [includeFinal, setIncludeFinal] = useState(true);
  const [manaThreshold, setManaThreshold] = useState(10);
  const giftReverseThreshold = 4;
  const giftReverseT2 = 8;
  const giftReverseT3 = 12;
  const [grStepPct, setGrStepPct] = useState(25);
  const [roundTimeSec, setRoundTimeSec] = useState(10);
  const [includeMinigame, setIncludeMinigame] = useState(true);
  const [customMode, setCustomMode] = useState(false);
  const [declaredPlayersCount, setDeclaredPlayersCount] = useState(9);
  const [milestones, setMilestones] = useState<Array<{ id: string; tile: number; kind: MilestoneKind }>>(
    DEFAULT_MILESTONE_INPUT.map((m) => ({ ...m })),
  );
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
              grStepPct,
              giftReverseThreshold,
              giftReverseT2,
              giftReverseT3,
              customMode,
              declaredPlayersCount,
              milestones,
              gauntletDurationSec: 120,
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
      setErr(e2 instanceof Error ? e2.message : t('Errore autenticazione Master', 'Host login error'));
      sfx.wrong();
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="cb-content" style={{ justifyContent: 'center', gap: 12, paddingBlock: 14 }}>
      <LogoBadge compact />
      <LanguageToggle fullWidth />

      <div className="toy-card col" style={{ gap: 10 }}>
        <h1 className="txt-outline-lg center" style={{ fontSize: '1.45rem', color: '#FFE98A' }}>
          {t('👑 Regia Master', '👑 Host Console')}
        </h1>

        <div className="grid-2">
          <button
            type="button"
            className={`toy-btn ${mode === 'create' ? 'toy-btn-red' : 'toy-btn-dark'}`}
            style={{ minBlockSize: 44 }}
            onClick={() => setMode('create')}
          >
            {t('NUOVA', 'NEW')}
          </button>
          <button
            type="button"
            className={`toy-btn ${mode === 'resume' ? 'toy-btn-blue' : 'toy-btn-dark'}`}
            style={{ minBlockSize: 44 }}
            onClick={() => setMode('resume')}
          >
            {t('RIPRENDI', 'RESUME')}
          </button>
        </div>

        <form onSubmit={submit} className="col" style={{ gap: 10 }}>
          {mode === 'create' && (
            <div className="col" style={{ gap: 7 }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#FFE98A' }}>
                {t('Configura la sessione di gioco', 'Configure game session')}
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
                      key={p.id}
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
                      {lang === 'en' ? p.labelEn : p.labelIt}
                    </button>
                  );
                })}
              </div>

              <div className="stepper-row">
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{t('Tappe', 'Stages')}</div>
                  <div className="muted" style={{ fontSize: '0.7rem' }}>{t('Da 1 a 5 settori', '1 to 5 sectors')}</div>
                </div>
                <div className="stepper-ctrl">
                  <button type="button" className="stepper-btn" disabled={stages <= 1} onClick={() => setStages((s) => Math.max(1, s - 1))} aria-label={t('Riduci tappe', 'Decrease stages')}>−</button>
                  <strong className="txt-outline" style={{ minInlineSize: 22, textAlign: 'center', fontSize: '1.15rem', color: '#FFE98A' }}>{stages}</strong>
                  <button type="button" className="stepper-btn" disabled={stages >= 5} onClick={() => setStages((s) => Math.min(5, s + 1))} aria-label={t('Aumenta tappe', 'Increase stages')}>+</button>
                </div>
              </div>

              <div className="stepper-row">
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{t('Manche per tappa', 'Rounds per stage')}</div>
                  <div className="muted" style={{ fontSize: '0.7rem' }}>{t('Da 1 a 5 manche', '1 to 5 rounds')}</div>
                </div>
                <div className="stepper-ctrl">
                  <button type="button" className="stepper-btn" disabled={rounds <= 1} onClick={() => setRounds((r) => Math.max(1, r - 1))} aria-label={t('Riduci manche', 'Decrease rounds')}>−</button>
                  <strong className="txt-outline" style={{ minInlineSize: 22, textAlign: 'center', fontSize: '1.15rem', color: '#FFE98A' }}>{rounds}</strong>
                  <button type="button" className="stepper-btn" disabled={rounds >= 5} onClick={() => setRounds((r) => Math.min(5, r + 1))} aria-label={t('Aumenta manche', 'Increase rounds')}>+</button>
                </div>
              </div>

              <div className="stepper-row">
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{t('Quiz per manche', 'Quizzes per round')}</div>
                  <div className="muted" style={{ fontSize: '0.7rem' }}>{t('Consecutivi a tempo', 'Consecutive timed')}</div>
                </div>
                <div className="stepper-ctrl">
                  <button type="button" className="stepper-btn" disabled={quizzes <= 1} onClick={() => setQuizzes((q) => Math.max(1, q - 1))} aria-label={t('Riduci quiz', 'Decrease quizzes')}>−</button>
                  <strong className="txt-outline" style={{ minInlineSize: 22, textAlign: 'center', fontSize: '1.15rem', color: '#FFE98A' }}>{quizzes}</strong>
                  <button type="button" className="stepper-btn" disabled={quizzes >= 5} onClick={() => setQuizzes((q) => Math.min(5, q + 1))} aria-label={t('Aumenta quiz', 'Increase quizzes')}>+</button>
                </div>
              </div>

              <div className="stepper-row">
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{t('⚡ Soglia MANA', '⚡ MANA Threshold')}</div>
                  <div className="muted" style={{ fontSize: '0.7rem' }}>{t('Da 6 a 25 (ricarica per correttezza e velocità)', '6 to 25 (earned by accuracy & speed)')}</div>
                </div>
                <div className="stepper-ctrl">
                  <button type="button" className="stepper-btn" disabled={manaThreshold <= 6} onClick={() => setManaThreshold((m) => Math.max(6, m - 1))} aria-label={t('Riduci soglia MANA', 'Decrease MANA threshold')}>−</button>
                  <strong className="txt-outline" style={{ minInlineSize: 28, textAlign: 'center', fontSize: '1.15rem', color: '#7BDFF2' }}>{manaThreshold}</strong>
                  <button type="button" className="stepper-btn" disabled={manaThreshold >= 25} onClick={() => setManaThreshold((m) => Math.min(25, m + 1))} aria-label={t('Aumenta soglia MANA', 'Increase MANA threshold')}>+</button>
                </div>
              </div>

              <div className="stepper-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{t('🔄 % GIFT REVERSE per risposta esatta', '🔄 GIFT REVERSE % per correct answer')}</div>
                  <div className="muted" style={{ fontSize: '0.68rem' }}>{t('Barra 0–300% (3 livelli). Errore azzera solo il segmento incompleto.', '0–300% bar (3 levels). Wrong answer resets only the incomplete segment.')}</div>
                </div>
                <div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>
                  {[20, 25, 33, 50, 100].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      className="pill"
                      style={{
                        minBlockSize: 38,
                        paddingInline: 10,
                        background: grStepPct === pct ? '#F4C430' : 'rgba(255,255,255,0.1)',
                        color: grStepPct === pct ? '#0A1428' : '#fff',
                        fontSize: '0.74rem',
                      }}
                      onClick={() => setGrStepPct(pct)}
                    >
                      +{pct}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="stepper-row">
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{t('⏱️ Tempo risposta quiz', '⏱️ Quiz timer')}</div>
                  <div className="muted" style={{ fontSize: '0.7rem' }}>{t('Modificabile in Stand-By (5–120 s)', 'Adjustable in Stand-By (5–120 s)')}</div>
                </div>
                <div className="stepper-ctrl">
                  <button type="button" className="stepper-btn" disabled={roundTimeSec <= 5} onClick={() => setRoundTimeSec((s) => Math.max(5, s - 5))} aria-label={t('Riduci tempo quiz', 'Decrease quiz timer')}>−</button>
                  <strong className="txt-outline" style={{ minInlineSize: 36, textAlign: 'center', fontSize: '1.1rem', color: '#FFE98A' }}>{roundTimeSec}s</strong>
                  <button type="button" className="stepper-btn" disabled={roundTimeSec >= 120} onClick={() => setRoundTimeSec((s) => Math.min(120, s + 5))} aria-label={t('Aumenta tempo quiz', 'Increase quiz timer')}>+</button>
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
                  <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{t('🎮 Mini-Game a fine manche', '🎮 Mini-Game at round end')}</div>
                  <div className="muted" style={{ fontSize: '0.7rem' }}>{t('Sudoku, Puzzle, UNO, Impiccato e altri (30s+)', 'Sudoku, Puzzle, UNO, Hangman & more (30s+)')}</div>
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
                  <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{t('⭐ Tappa Finale (PREMIO ×2)', '⭐ Final Stage (PRIZE ×2)')}</div>
                  <div className="muted" style={{ fontSize: '0.7rem' }}>{t('Round bonus finale livello Advanced', 'Bonus final round at Advanced level')}</div>
                </div>
                <span className="pill" style={{ background: includeFinal ? '#2A9D5C' : '#334155', fontSize: '0.72rem' }}>
                  {includeFinal ? 'ON' : 'OFF'}
                </span>
              </button>

              {/* v6.0 Custom Mode & Declared Players */}
              <button
                type="button"
                className="stepper-row"
                style={{ cursor: 'pointer', textAlign: 'left', inlineSize: '100%' }}
                onClick={() => setCustomMode((v) => !v)}
                aria-pressed={customMode}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{t('🧸 Versione Custom (2–12 giocatori)', '🧸 Custom Mode (2–12 players)')}</div>
                  <div className="muted" style={{ fontSize: '0.7rem' }}>{t('Scala punteggi/pista e sblocca pedine da foto in lobby', 'Scales scoring/track & unlocks photo pawns in lobby')}</div>
                </div>
                <span className="pill" style={{ background: customMode ? '#8B5CF6' : '#334155', fontSize: '0.72rem' }}>
                  {customMode ? 'ON' : 'OFF'}
                </span>
              </button>

              {customMode && (
                <div className="stepper-row">
                  <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>{t('Numero giocatori', 'Player count')}</span>
                  <div className="row" style={{ gap: 6 }}>
                    <button type="button" className="pill" style={{ minInlineSize: 32, justifyContent: 'center', background: '#1E293B', color: '#fff' }} onClick={() => setDeclaredPlayersCount((n) => Math.max(2, n - 1))}>−</button>
                    <strong style={{ minInlineSize: 28, textAlign: 'center', color: '#FFE98A' }}>{declaredPlayersCount}</strong>
                    <button type="button" className="pill" style={{ minInlineSize: 32, justifyContent: 'center', background: '#1E293B', color: '#fff' }} onClick={() => setDeclaredPlayersCount((n) => Math.min(12, n + 1))}>+</button>
                  </div>
                </div>
              )}

              <div style={{ background: 'rgba(10,20,40,0.5)', borderRadius: 12, padding: 8, border: '1px solid rgba(255,255,255,0.12)' }}>
                <MilestonesEditor value={milestones} onChange={setMilestones} compact />
              </div>

              <div className="center muted" style={{ fontSize: '0.76rem' }}>
                {t('Totale:', 'Total:')} <strong>{totalRounds} {t('manche', 'rounds')}</strong> · <strong>{totalQuizzes} {t('quiz', 'quizzes')}</strong>
              </div>
            </div>
          )}

          {mode === 'resume' && (
            <div>
              <label htmlFor="m-code" style={{ fontSize: '0.82rem', fontWeight: 700, color: '#FFE98A' }}>
                {t('Codice partita', 'Game code')}
              </label>
              <input
                id="m-code"
                className="cb-input"
                maxLength={6}
                placeholder={t('ES. XMAS25', 'E.G. XMAS25')}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                required
                style={{ textAlign: 'center', letterSpacing: '0.16em' }}
              />
            </div>
          )}

          <div>
            <label htmlFor="m-pin" style={{ fontSize: '0.82rem', fontWeight: 700, color: '#FFE98A' }}>
              {mode === 'create' ? t('Scegli un PIN segreto (min 4 cifre)', 'Choose a secret PIN (min 4 digits)') : t('PIN Master', 'Host PIN')}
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
            {busy ? t('ATTENDI...', 'WAIT...') : mode === 'create' ? t('CREA PARTITA', 'CREATE GAME') : t('ENTRA IN REGIA', 'OPEN CONSOLE')}
          </button>
        </form>

        <button type="button" className="toy-btn toy-btn-dark" style={{ minBlockSize: 44 }} onClick={() => onNavigate('#/')}>
          ← HOME
        </button>
      </div>
    </main>
  );
}
