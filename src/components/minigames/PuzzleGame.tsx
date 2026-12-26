import { useMemo, useState } from 'react';
import type { PuzzleDef } from '../../data/minigames';
import { assetUrl } from '../../lib/constants';
import { haptics } from '../../lib/haptics';
import { useLang } from '../../lib/i18n';
import { sfx } from '../../lib/sfx';
import type { QuizLevel } from '../../lib/types';

function makeShuffled(total: number): number[] {
  const arr = Array.from({ length: total }, (_, i) => i);
  for (let i = total - 1; i > 0; i--) {
    const j = (i * 5 + 1) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  if (arr.every((v, i) => v === i) && total > 1) {
    [arr[0], arr[1]] = [arr[1], arr[0]];
  }
  return arr;
}

export function PuzzleGame({
  def,
  level,
  disabled,
  onSolve,
}: {
  def: PuzzleDef;
  level: QuizLevel;
  disabled: boolean;
  onSolve: () => void;
}) {
  const { t } = useLang();
  const cols = level === 'basic' ? 2 : 3;
  const rows = level === 'advanced' ? 3 : 2;
  const total = cols * rows;
  const initial = useMemo(() => makeShuffled(total), [total, def.id]);
  const [tiles, setTiles] = useState<number[]>(initial);
  const [selected, setSelected] = useState<number | null>(null);
  const imgUrl = assetUrl(def.image);

  const tapTile = (pos: number) => {
    if (disabled) return;
    haptics.light();
    sfx.tap();
    if (selected === null) {
      setSelected(pos);
      return;
    }
    if (selected === pos) {
      setSelected(null);
      return;
    }
    const next = [...tiles];
    [next[selected], next[pos]] = [next[pos], next[selected]];
    setTiles(next);
    setSelected(null);
    if (next.every((v, i) => v === i)) {
      onSolve();
    }
  };

  return (
    <div className="col center" style={{ gap: 8 }}>
      <div className="muted" style={{ fontSize: '0.76rem', textAlign: 'center' }}>
        {t('Tocca 2 tessere per scambiarle e ricomporre', 'Tap 2 tiles to swap and rebuild')} <strong>{def.label}</strong>!
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gap: 3,
          inlineSize: '100%',
          maxInlineSize: 280,
          background: '#0A1428',
          padding: 4,
          borderRadius: 12,
          border: '3px solid #FFE98A',
          boxSizing: 'border-box',
          overflow: 'hidden',
        }}
      >
        {tiles.map((pieceIdx, pos) => {
          const pieceCol = pieceIdx % cols;
          const pieceRow = Math.floor(pieceIdx / cols);
          const posX = cols > 1 ? (pieceCol / (cols - 1)) * 100 : 0;
          const posY = rows > 1 ? (pieceRow / (rows - 1)) * 100 : 0;
          const isSel = selected === pos;
          const isOk = pieceIdx === pos;
          return (
            <button
              key={pos}
              type="button"
              disabled={disabled}
              onClick={() => tapTile(pos)}
              aria-label={`${t('Tessera', 'Tile')} ${pos + 1}`}
              style={{
                inlineSize: '100%',
                minInlineSize: 0,
                minBlockSize: 0,
                padding: 0,
                boxSizing: 'border-box',
                aspectRatio: '4 / 3',
                borderRadius: 6,
                border: isSel ? '3px solid #FFE98A' : isOk ? '2px solid #42c97d' : '2px solid rgba(255,255,255,0.2)',
                backgroundImage: `url(${imgUrl})`,
                backgroundSize: `${cols * 100}% ${rows * 100}%`,
                backgroundPosition: `${posX}% ${posY}%`,
                transform: isSel ? 'scale(0.95)' : undefined,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
