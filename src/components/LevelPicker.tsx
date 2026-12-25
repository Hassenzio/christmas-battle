import { useEffect, useState } from 'react';
import { getThemeMeta, LEVEL_META } from '../lib/constants';
import { remainingMs } from '../lib/clock';
import { haptics } from '../lib/haptics';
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
}: LevelPickerProps) {
  const [rem, setRem] = useState(() => remainingMs(prepDeadline));
  const tMeta = getThemeMeta(theme);

  useEffect(() => {
    const id = window.setInterval(() => setRem(remainingMs(prepDeadline)), 100);
    return () => window.clearInterval(id);
  }, [prepDeadline]);

  const secs = Math.ceil(rem / 1000);

  return (
    <div className="toy-card col cb-phase-enter" style={{ gap: 12 }}>
      <div className="row-between">
        <span className="pill" style={{ background: isFinal ? '#C99700' : '#D62839', color: '#fff' }}>
          {isFinal ? `⭐ FINALE · ${qIndex}/${totalQuizzes}` : `QUIZ ${qIndex} / ${totalQuizzes}`}
        </span>
        <span className={`pill ${secs <= 2 ? 'quiz-urgent' : ''}`} style={{ color: '#FFE98A' }}>
          ⏱️ {secs} s
        </span>
      </div>

      <div className="center" style={{ paddingBlock: 4 }}>
        <div className="float-slow" style={{ fontSize: '2.5rem' }} aria-hidden="true">{tMeta.emoji}</div>
        <h2 className="txt-outline-lg" style={{ fontSize: '1.55rem', color: '#FFE98A' }}>
          {tMeta.label}
        </h2>
        <p className="muted" style={{ fontSize: '0.88rem', marginTop: 4 }}>
          {isFinal
            ? 'Tappa Finale: livello ADVANCED obbligatorio (PREMIO ×2!)'
            : 'Scegli la difficoltà! Chi non sceglie gioca BASIC.'}
        </p>
      </div>

      {isFinal ? (
        <div
          className="toy-btn toy-btn-red"
          style={{ inlineSize: '100%', cursor: 'default', flexDirection: 'column', gap: 2, paddingBlock: 16 }}
        >
          <span style={{ fontSize: '1.25rem' }}>🔥 ADVANCED · 3 MINIDONI</span>
          <span style={{ fontSize: '0.82rem', fontFamily: 'var(--cb-font-body)' }}>
            Attendi il VIA del Master!
          </span>
        </div>
      ) : (
        <div className="col" style={{ gap: 10 }}>
          {(['basic', 'medium', 'advanced'] as QuizLevel[]).map((lvl) => {
            const m = LEVEL_META[lvl];
            const selected = (chosenLevel ?? 'basic') === lvl && chosenLevel !== null;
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
                <span>{selected ? '✓ ' : ''}{m.label}</span>
                <span style={{ fontFamily: 'var(--cb-font-body)', fontWeight: 700, fontSize: '0.9rem' }}>
                  🍬 {m.desc}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
