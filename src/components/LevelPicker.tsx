import { useEffect, useState } from 'react';
import { remainingMs } from '../lib/clock';
import { haptics } from '../lib/haptics';
import { locLevel, locTheme, useLang } from '../lib/i18n';
import { sfx } from '../lib/sfx';
import type { QuizLevel } from '../lib/types';

interface LevelPickerProps {
  theme: string;
  qIndex: number;
  totalQuizzes?: number;
  isFinal: boolean;
  prepDeadline: string | null;
  chosenLevel: QuizLevel | null;
  onChoose: (level: QuizLevel) => void;
  busy?: boolean;
  paused?: boolean;
  isMinigame?: boolean;
  minigameTitle?: string;
  minigameEmoji?: string;
  minigameDurations?: { basic: number; medium: number; advanced: number };
}

export function LevelPicker({
  theme,
  qIndex,
  totalQuizzes = 5,
  isFinal,
  prepDeadline,
  chosenLevel,
  onChoose,
  busy = false,
  paused = false,
  isMinigame = false,
  minigameTitle,
  minigameEmoji,
  minigameDurations,
}: LevelPickerProps) {
  const { lang, t } = useLang();
  const [rem, setRem] = useState(() => remainingMs(prepDeadline));
  const tMeta = locTheme(theme, lang);

  useEffect(() => {
    if (paused) return;
    setRem(remainingMs(prepDeadline));
    const id = window.setInterval(() => setRem(remainingMs(prepDeadline)), 100);
    return () => window.clearInterval(id);
  }, [prepDeadline, paused]);

  const secs = Math.ceil(rem / 1000);
  const prepPct = Math.max(0, Math.min(100, Math.round((rem / (isMinigame ? 6000 : 5000)) * 100)));

  return (
    <div className="toy-card col cb-phase-enter" style={{ gap: 12 }}>
      <div className="row-between">
        <span className="pill" style={{ background: isMinigame ? '#9D4EDD' : isFinal ? '#C99700' : '#D62839', color: '#fff' }}>
          {isMinigame ? '🎮 MINI-GAME' : isFinal ? `⭐ FINALE · ${qIndex}/${totalQuizzes}` : `QUIZ ${qIndex} / ${totalQuizzes}`}
        </span>
        <span className={`pill ${secs <= 2 ? 'quiz-urgent cb-countdown-urgent' : ''}`} style={{ color: '#FFE98A', fontSize: '0.88rem' }}>
          ⏱️ {secs} s
        </span>
      </div>

      <div className={`cb-countdown-bar ${secs <= 2 ? 'cb-countdown-urgent' : ''}`} role="timer" aria-live="off">
        <div
          className={`cb-countdown-fill ${secs <= 2 ? 'urgent' : secs <= 3 ? 'warn' : ''}`}
          style={{ inlineSize: `${prepPct}%` }}
        />
        <span className="cb-countdown-label">{t(`Scegli in ${secs} s`, `Pick in ${secs}s`)}</span>
      </div>

      <div className="center" style={{ paddingBlock: 4 }}>
        <div className="float-slow" style={{ fontSize: '2.5rem' }} aria-hidden="true">
          {isMinigame ? minigameEmoji ?? '🎮' : tMeta.emoji}
        </div>
        <h2 className="txt-outline-lg" style={{ fontSize: '1.45rem', color: '#FFE98A' }}>
          {isMinigame ? minigameTitle ?? t('Sfida Logica', 'Logic Challenge') : tMeta.label}
        </h2>
        <p className="muted" style={{ fontSize: '0.84rem', marginTop: 4 }}>
          {isFinal
            ? t('Tappa Finale: livello ADVANCED obbligatorio (PREMIO ×2!)', 'Final Stage: ADVANCED level required (PRIZE ×2!)')
            : isMinigame
              ? t('Scegli difficoltà e tempo disponibile!', 'Pick difficulty and time available!')
              : t('Scegli la difficoltà! Chi non sceglie gioca BASIC.', 'Pick difficulty! Default is BASIC.')}
        </p>
      </div>

      {isFinal ? (
        <div
          className="toy-btn toy-btn-red"
          style={{ inlineSize: '100%', cursor: 'default', flexDirection: 'column', gap: 2, paddingBlock: 16 }}
        >
          <span style={{ fontSize: '1.1rem' }}>
            🔥 ADVANCED · +14 🎁 {t('PREMIO (+ bonus velocità ×2)', 'PRIZE (+ speed bonus ×2)')}{isMinigame && minigameDurations ? ` · ${minigameDurations.advanced}s` : ''}
          </span>
          <span style={{ fontSize: '0.82rem', fontFamily: 'var(--cb-font-body)' }}>
            {t('Attendi il VIA del Master!', 'Wait for the host to start!')}
          </span>
        </div>
      ) : (
        <div className="col" style={{ gap: 10 }}>
          {(['basic', 'medium', 'advanced'] as QuizLevel[]).map((lvl) => {
            const m = locLevel(lvl, lang);
            const selected = (chosenLevel ?? 'basic') === lvl && chosenLevel !== null;
            const dur = isMinigame && minigameDurations ? ` · ${minigameDurations[lvl]}s` : '';
            return (
              <button
                key={lvl}
                type="button"
                disabled={busy}
                onClick={() => {
                  haptics.light();
                  sfx.tap();
                  onChoose(lvl);
                }}
                className={`toy-btn ${lvl === 'basic' ? 'toy-btn-green' : lvl === 'medium' ? 'toy-btn-gold' : 'toy-btn-red'}`}
                style={{
                  inlineSize: '100%',
                  justifyContent: 'space-between',
                  paddingInline: 18,
                  outline: selected ? '4px solid #FFE98A' : 'none',
                  outlineOffset: 2,
                  transform: selected ? 'scale(1.02)' : undefined,
                }}
              >
                <span>{selected ? '✓ ' : ''}{m.label}{dur}</span>
                <span style={{ fontFamily: 'var(--cb-font-body)', fontWeight: 700, fontSize: '0.9rem' }}>
                  🎁 {m.desc}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
