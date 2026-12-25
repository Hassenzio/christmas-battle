import { useMemo, useState } from 'react';
import type { SudokuDef } from '../../data/minigames';
import { haptics } from '../../lib/haptics';
import { useLang } from '../../lib/i18n';
import { sfx } from '../../lib/sfx';
import type { QuizLevel } from '../../lib/types';

export function SudokuGame({
  def,
  level,
  disabled,
  onSolve,
}: {
  def: SudokuDef;
  level: QuizLevel;
  disabled: boolean;
  onSolve: () => void;
}) {
  const { t } = useLang();
  const blankSet = useMemo(() => new Set(def.blanks[level].map(([r, c]) => `${r}-${c}`)), [def, level]);
  const [grid, setGrid] = useState<Array<Array<number | null>>>(() =>
    def.solution.map((row, r) => row.map((v, c) => (blankSet.has(`${r}-${c}`) ? null : v))),
  );
  const [active, setActive] = useState<[number, number] | null>(() => def.blanks[level][0] ?? null);

  const pickSymbol = (symIdx: number) => {
    if (disabled || !active) return;
    const [r, c] = active;
    if (!blankSet.has(`${r}-${c}`)) return;
    haptics.light();
    sfx.tap();
    const next = grid.map((row, ri) => row.map((v, ci) => (ri === r && ci === c ? symIdx : v)));
    setGrid(next);

    // Check solved
    const complete = next.every((row, ri) => row.every((v, ci) => v === def.solution[ri][ci]));
    if (complete) {
      onSolve();
      return;
    }
    // Auto-select next empty cell
    for (const [br, bc] of def.blanks[level]) {
      if (next[br][bc] === null) {
        setActive([br, bc]);
        break;
      }
    }
  };

  return (
    <div className="col" style={{ gap: 8, alignItems: 'center' }}>
      <div className="muted" style={{ fontSize: '0.76rem', textAlign: 'center' }}>
        {t('Ogni simbolo deve comparire', 'Each symbol must appear')} <strong>{t('1 sola volta', 'once')}</strong> {t('per riga, colonna e blocco 2×2!', 'per row, column, and 2×2 box!')}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 4,
          inlineSize: '100%',
          maxInlineSize: 248,
          background: '#0A1428',
          padding: 5,
          borderRadius: 14,
          border: '3px solid #FFE98A',
        }}
      >
        {grid.map((row, r) =>
          row.map((val, c) => {
            const isBlank = blankSet.has(`${r}-${c}`);
            const isSel = active && active[0] === r && active[1] === c;
            const isWrong = isBlank && val !== null && val !== def.solution[r][c];
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                disabled={disabled || !isBlank}
                onClick={() => isBlank && setActive([r, c])}
                style={{
                  aspectRatio: '1',
                  minBlockSize: 50,
                  borderRadius: 10,
                  border: isSel ? '3px solid #FFE98A' : '2px solid rgba(255,255,255,0.18)',
                  background: !isBlank
                    ? 'rgba(30, 58, 104, 0.92)'
                    : isWrong
                      ? 'rgba(214,40,57,0.45)'
                      : 'rgba(255,255,255,0.08)',
                  fontSize: '1.35rem',
                  fontWeight: 800,
                  color: '#fff',
                  marginRight: c === 1 ? 4 : 0,
                  marginBottom: r === 1 ? 4 : 0,
                }}
              >
                {val !== null ? def.symbols[val] : ''}
              </button>
            );
          }),
        )}
      </div>

      <div className="grid-2" style={{ inlineSize: '100%', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
        {def.symbols.map((sym, idx) => (
          <button
            key={idx}
            type="button"
            disabled={disabled || !active}
            onClick={() => pickSymbol(idx)}
            className="toy-btn toy-btn-blue"
            style={{ minBlockSize: 48, fontSize: '1.3rem', padding: 0 }}
          >
            {sym}
          </button>
        ))}
      </div>
    </div>
  );
}
