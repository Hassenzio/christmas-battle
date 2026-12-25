import { useMemo, useState } from 'react';
import type { CrucipuzzleDef } from '../../data/minigames';
import { haptics } from '../../lib/haptics';
import { useLang } from '../../lib/i18n';
import { sfx } from '../../lib/sfx';
import type { QuizLevel } from '../../lib/types';

const FILL_IT = 'ABCDEFGHILMNOPRSTUVZ';
const FILL_EN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function buildGrid(size: number, words: string[], seed: number, filler: string) {
  const grid: string[][] = Array.from({ length: size }, () => Array(size).fill(''));
  const wordCoords: Record<string, string[]> = {};

  words.forEach((word, wIdx) => {
    const horizontal = wIdx % 2 === 0;
    let placed = false;
    for (let attempt = 0; attempt < 40 && !placed; attempt++) {
      const r = horizontal
        ? (seed + wIdx * 3 + attempt) % size
        : (seed + attempt) % Math.max(1, size - word.length + 1);
      const c = horizontal
        ? (seed + attempt) % Math.max(1, size - word.length + 1)
        : (seed + wIdx * 2 + attempt) % size;

      let ok = true;
      for (let i = 0; i < word.length; i++) {
        const rr = horizontal ? r : r + i;
        const cc = horizontal ? c + i : c;
        if (grid[rr][cc] !== '' && grid[rr][cc] !== word[i]) {
          ok = false;
          break;
        }
      }
      if (ok) {
        const coords: string[] = [];
        for (let i = 0; i < word.length; i++) {
          const rr = horizontal ? r : r + i;
          const cc = horizontal ? c + i : c;
          grid[rr][cc] = word[i];
          coords.push(`${rr}-${cc}`);
        }
        wordCoords[word] = coords;
        placed = true;
      }
    }
    // Guaranteed fallback row/col placement if crowded
    if (!placed) {
      const row = wIdx % size;
      const coords: string[] = [];
      for (let i = 0; i < Math.min(size, word.length); i++) {
        grid[row][i] = word[i];
        coords.push(`${row}-${i}`);
      }
      wordCoords[word] = coords;
    }
  });

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c] === '') {
        grid[r][c] = filler[(seed * 7 + r * 11 + c * 5) % filler.length];
      }
    }
  }
  return { grid, wordCoords };
}

export function CrucipuzzleGame({
  def,
  level,
  disabled,
  onSolve,
}: {
  def: CrucipuzzleDef;
  level: QuizLevel;
  disabled: boolean;
  onSolve: () => void;
}) {
  const { lang, t } = useLang();
  const cfg = def.words[level];
  const filler = lang === 'en' ? FILL_EN : FILL_IT;
  const { grid, wordCoords } = useMemo(
    () => buildGrid(cfg.size, cfg.list, def.seed + level.length * 13, filler),
    [cfg.size, cfg.list, def.seed, level, filler],
  );
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);

  const foundCellSet = useMemo(() => {
    const s = new Set<string>();
    foundWords.forEach((w) => (wordCoords[w] ?? []).forEach((k) => s.add(k)));
    return s;
  }, [foundWords, wordCoords]);

  const tapCell = (r: number, c: number) => {
    if (disabled) return;
    const key = `${r}-${c}`;
    haptics.light();
    sfx.tap();
    const nextSel = selected.includes(key)
      ? selected.filter((k) => k !== key)
      : [...selected, key];
    setSelected(nextSel);

    // Check if any remaining word's exact letters are all selected!
    const newlyFound = cfg.list.find(
      (w) =>
        !foundWords.includes(w) &&
        (wordCoords[w] ?? []).length > 0 &&
        (wordCoords[w] ?? []).every((ck) => nextSel.includes(ck)),
    );
    if (newlyFound) {
      sfx.correct();
      const nextFound = [...foundWords, newlyFound];
      setFoundWords(nextFound);
      setSelected([]);
      if (nextFound.length === cfg.list.length) onSolve();
    }
  };

  return (
    <div className="col center" style={{ gap: 8 }}>
      <div style={{ fontSize: '0.76rem', textAlign: 'center', fontWeight: 700 }}>
        {t('Tocca tutte le lettere di ogni parola nascosta!', 'Tap every letter of each hidden word!')}
      </div>

      <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center', gap: 5 }}>
        {cfg.list.map((w) => {
          const ok = foundWords.includes(w);
          return (
            <span
              key={w}
              className="pill"
              style={{
                background: ok ? '#2A9D5C' : 'rgba(6,15,34,0.85)',
                textDecoration: ok ? 'line-through' : undefined,
                fontSize: '0.72rem',
              }}
            >
              {ok ? '✓ ' : ''}{w}
            </span>
          );
        })}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${cfg.size}, 1fr)`,
          gap: 3,
          inlineSize: '100%',
          maxInlineSize: 300,
          background: '#0A1428',
          padding: 4,
          borderRadius: 12,
          border: '3px solid #FFE98A',
        }}
      >
        {grid.map((row, r) =>
          row.map((ch, c) => {
            const key = `${r}-${c}`;
            const isFound = foundCellSet.has(key);
            const isSel = selected.includes(key);
            return (
              <button
                key={key}
                type="button"
                disabled={disabled}
                onClick={() => tapCell(r, c)}
                style={{
                  aspectRatio: '1',
                  borderRadius: 6,
                  border: isSel ? '2.5px solid #FFE98A' : '1.5px solid rgba(255,255,255,0.16)',
                  background: isFound ? '#2A9D5C' : isSel ? '#1D6FD6' : 'rgba(255,255,255,0.08)',
                  color: '#fff',
                  fontWeight: 800,
                  fontSize: cfg.size >= 7 ? '0.92rem' : '1.05rem',
                }}
              >
                {ch}
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}
