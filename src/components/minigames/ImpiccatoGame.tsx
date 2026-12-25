import { useState } from 'react';
import type { ImpiccatoDef } from '../../data/minigames';
import { haptics } from '../../lib/haptics';
import { useLang } from '../../lib/i18n';
import { sfx } from '../../lib/sfx';
import type { QuizLevel } from '../../lib/types';

const ALPHA_IT = 'ABCDEFGHILMNOPQRSTUVZ'.split('');
const ALPHA_EN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export function ImpiccatoGame({
  def,
  level,
  disabled,
  onSolve,
  onFail,
}: {
  def: ImpiccatoDef;
  level: QuizLevel;
  disabled: boolean;
  onSolve: () => void;
  onFail: () => void;
}) {
  const { lang } = useLang();
  const ALPHA = lang === 'en' ? ALPHA_EN : ALPHA_IT;
  const cfg = def.words[level];
  const target = cfg.word.toUpperCase();
  const [guessed, setGuessed] = useState<string[]>([]);
  const errors = guessed.filter((ch) => !target.includes(ch)).length;

  const guess = (ch: string) => {
    if (disabled || guessed.includes(ch)) return;
    haptics.light();
    const next = [...guessed, ch];
    setGuessed(next);

    if (target.includes(ch)) {
      sfx.tap();
      const allFound = target
        .split('')
        .every((c) => c === ' ' || next.includes(c));
      if (allFound) onSolve();
    } else {
      sfx.wrong();
      const nextErr = next.filter((c) => !target.includes(c)).length;
      if (nextErr >= cfg.maxErrors) onFail();
    }
  };

  return (
    <div className="col center" style={{ gap: 8 }}>
      <div className="row-between" style={{ inlineSize: '100%', fontSize: '0.78rem', fontWeight: 700 }}>
        <span style={{ color: '#FFE98A' }}>💡 {cfg.hint}</span>
        <span className="pill" style={{ background: errors >= cfg.maxErrors - 1 ? '#D62839' : '#2A9D5C', fontSize: '0.7rem' }}>
          ❤️ {Math.max(0, cfg.maxErrors - errors)}/{cfg.maxErrors}
        </span>
      </div>

      {/* Masked word */}
      <div
        className="row"
        style={{
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: 5,
          padding: '10px 8px',
          background: 'rgba(6,15,34,0.82)',
          borderRadius: 12,
          border: '2px solid #FFE98A',
          inlineSize: '100%',
        }}
      >
        {target.split('').map((c, i) =>
          c === ' ' ? (
            <span key={i} style={{ inlineSize: 12 }} />
          ) : (
            <span
              key={i}
              className="txt-outline"
              style={{
                inlineSize: 22,
                textAlign: 'center',
                borderBottom: '3px solid #FFE98A',
                fontSize: '1.15rem',
                color: guessed.includes(c) ? '#42c97d' : '#fff',
              }}
            >
              {guessed.includes(c) ? c : '_'}
            </span>
          ),
        )}
      </div>

      {/* On-screen Italian keyboard */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, inlineSize: '100%' }}>
        {ALPHA.map((ch) => {
          const used = guessed.includes(ch);
          const hit = used && target.includes(ch);
          return (
            <button
              key={ch}
              type="button"
              disabled={disabled || used}
              onClick={() => guess(ch)}
              style={{
                minBlockSize: 38,
                borderRadius: 8,
                border: '2px solid #0A1428',
                background: !used ? '#1e3a68' : hit ? '#2A9D5C' : '#552028',
                color: !used ? '#fff' : hit ? '#fff' : 'rgba(255,255,255,0.45)',
                fontWeight: 800,
                fontSize: '0.9rem',
              }}
            >
              {ch}
            </button>
          );
        })}
      </div>
    </div>
  );
}
