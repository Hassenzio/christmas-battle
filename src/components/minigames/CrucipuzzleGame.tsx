import { useMemo, useState } from 'react';
import type { CrucipuzzleDef } from '../../data/minigames';
import { haptics } from '../../lib/haptics';
import { useLang } from '../../lib/i18n';
import { sfx } from '../../lib/sfx';
import type { QuizLevel } from '../../lib/types';

const FILL_IT = 'ABCDEFGHILMNOPRSTUVZ';
const FILL_EN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function buildGrid(size: number, words: string[], seed: number, filler: string) {
  const grid: string[][] = Array.from({ length: size }, () => Array(size).fill(''));
  const wordCoords: Record<string, string[]> = {};

  // Place longest words first for maximum collision-free success
  const ordered = [...words].sort((a, b) => b.length - a.length);

  const canPlace = (word: string, r: number, c: number, horizontal: boolean) => {
    for (let i = 0; i < word.length; i++) {
      const rr = horizontal ? r : r + i;
      const cc = horizontal ? c + i : c;
      if (rr >= size || cc >= size) return false;
      if (grid[rr][cc] !== '' && grid[rr][cc] !== word[i]) return false;
    }
    return true;
  };

  ordered.forEach((word, wIdx) => {
    const preferHoriz = wIdx % 2 === 0;
    let placed = false;

    const tryOrientation = (horizontal: boolean) => {
      const maxR = horizontal ? size : Math.max(1, size - word.length + 1);
      const maxC = horizontal ? Math.max(1, size - word.length + 1) : size;
      for (let dr = 0; dr < maxR && !placed; dr++) {
        for (let dc = 0; dc < maxC && !placed; dc++) {
          const r = (seed + wIdx * 3 + dr) % maxR;
          const c = (seed + wIdx * 2 + dc) % maxC;
          if (canPlace(word, r, c, horizontal)) {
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
      }
    };

    tryOrientation(preferHoriz);
    if (!placed) tryOrientation(!preferHoriz);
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
          gridTemplateColumns: `repeat(${cfg.size}, minmax(0, 1fr))`,
          gap: 3,
          inlineSize: '100%',
          maxInlineSize: 320,
          background: '#0A1428',
          padding: 5,
          borderRadius: 12,
          border: '3px solid #FFE98A',
          boxSizing: 'border-box',
          overflow: 'hidden',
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
                  inlineSize: '100%',
                  minInlineSize: 0,
                  minBlockSize: 0,
                  padding: 0,
                  aspectRatio: '1',
                  boxSizing: 'border-box',
                  display: 'grid',
                  placeItems: 'center',
                  borderRadius: 6,
                  border: isSel ? '2.5px solid #FFE98A' : '1.5px solid rgba(255,255,255,0.16)',
                  background: isFound ? '#2A9D5C' : isSel ? '#1D6FD6' : 'rgba(255,255,255,0.08)',
                  color: '#fff',
                  fontWeight: 800,
                  fontSize: cfg.size >= 7 ? '0.84rem' : '0.95rem',
                  lineHeight: 1,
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
