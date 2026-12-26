import { useMemo, useState } from 'react';
import type { SequenzaDef } from '../../data/minigames';
import { haptics } from '../../lib/haptics';
import { useLang } from '../../lib/i18n';
import { sfx } from '../../lib/sfx';
import type { QuizLevel } from '../../lib/types';

function deterministicShuffle(arr: string[]): string[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = (i * 7 + 3) % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  if (out.every((v, i) => v === arr[i]) && out.length > 1) {
    [out[0], out[1]] = [out[1], out[0]];
  }
  return out;
}

export function SequenzaGame({
  def,
  level,
  disabled,
  onSolve,
}: {
  def: SequenzaDef;
  level: QuizLevel;
  disabled: boolean;
  onSolve: () => void;
}) {
  const { t } = useLang();
  const correct = def.items[level];
  const pool = useMemo(() => deterministicShuffle(correct), [correct]);
  const [picked, setPicked] = useState<string[]>([]);
  const [wrongFlash, setWrongFlash] = useState(false);

  const tapItem = (item: string) => {
    if (disabled || picked.includes(item)) return;
    haptics.light();
    sfx.tap();
    const expected = correct[picked.length];
    if (item === expected) {
      const next = [...picked, item];
      setPicked(next);
      if (next.length === correct.length) onSolve();
    } else {
      sfx.wrong();
      haptics.medium();
      setWrongFlash(true);
      window.setTimeout(() => setWrongFlash(false), 350);
    }
  };

  return (
    <div className="col" style={{ gap: 8 }}>
      <div style={{ fontSize: '0.8rem', fontWeight: 700, textAlign: 'center', color: '#FFE98A' }}>
        {def.prompt}
      </div>

      {/* Built order */}
      <div
        className="col"
        style={{
          gap: 4,
          background: wrongFlash ? 'rgba(214,40,57,0.35)' : 'rgba(6,15,34,0.72)',
          border: '2px solid rgba(255,255,255,0.2)',
          borderRadius: 12,
          padding: 8,
          minBlockSize: 56,
        }}
      >
        <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#7BDFF2' }}>
          {t('Sequenza', 'Sequence')} ({picked.length}/{correct.length}):
        </div>
        <div className="row" style={{ flexWrap: 'wrap', gap: 5 }}>
          {picked.map((p, i) => (
            <span key={p} className="pill" style={{ background: '#2A9D5C', fontSize: '0.72rem' }}>
              {i + 1}. {p}
            </span>
          ))}
          {picked.length === 0 && <span className="muted" style={{ fontSize: '0.74rem' }}>{t('Tocca il 1° elemento qui sotto!', 'Tap the 1st item below!')}</span>}
        </div>
      </div>

      {/* Available items */}
      <div className="col" style={{ gap: 6 }}>
        {pool
          .filter((item) => !picked.includes(item))
          .map((item) => (
            <button
              key={item}
              type="button"
              disabled={disabled}
              onClick={() => tapItem(item)}
              className="quiz-opt"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-start',
                textAlign: 'left',
                minBlockSize: 44,
                padding: '8px 14px',
                fontSize: '0.88rem',
              }}
            >
              <span>{item}</span>
            </button>
          ))}
      </div>
    </div>
  );
}
