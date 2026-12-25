import { useState } from 'react';
import type { TrovaDiffDef } from '../../data/minigames';
import { haptics } from '../../lib/haptics';
import { useLang } from '../../lib/i18n';
import { sfx } from '../../lib/sfx';
import type { QuizLevel } from '../../lib/types';

export function TrovaDifferenzaGame({
  def,
  level,
  disabled,
  onSolve,
}: {
  def: TrovaDiffDef;
  level: QuizLevel;
  disabled: boolean;
  onSolve: () => void;
}) {
  const { t } = useLang();
  const diffCount = level === 'basic' ? 2 : level === 'medium' ? 3 : 4;
  const targetItems = def.items.slice(0, diffCount);
  const [found, setFound] = useState<string[]>([]);

  const tapItem = (id: string, isDiff: boolean) => {
    if (disabled || !isDiff || found.includes(id)) return;
    haptics.light();
    sfx.tap();
    const next = [...found, id];
    setFound(next);
    if (next.length >= diffCount) {
      onSolve();
    }
  };

  return (
    <div className="col" style={{ gap: 8 }}>
      <div className="row-between" style={{ fontSize: '0.78rem', fontWeight: 700 }}>
        <span>{t('Trova', 'Find')} <strong>{diffCount}</strong> {t('differenze nella scena sotto!', 'differences in the scene below!')}</span>
        <span className="pill" style={{ background: '#2A9D5C', fontSize: '0.7rem' }}>
          {found.length} / {diffCount}
        </span>
      </div>

      {/* Original scene */}
      <div
        style={{
          position: 'relative',
          blockSize: 132,
          borderRadius: 14,
          border: '2.5px solid #0A1428',
          background: def.bg,
          overflow: 'clip',
        }}
        aria-label={t('Immagine originale', 'Original scene')}
      >
        <span className="pill" style={{ position: 'absolute', top: 4, left: 4, fontSize: '0.62rem', padding: '1px 6px' }}>
          {t('ORIGINALE', 'ORIGINAL')}
        </span>
        {def.decoy.map((d, i) => (
          <span
            key={i}
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: `${d.x}%`,
              top: `${d.y}%`,
              transform: 'translate(-50%, -50%)',
              fontSize: d.size ?? 24,
              pointerEvents: 'none',
            }}
          >
            {d.emoji}
          </span>
        ))}
        {def.items.map((it) => (
          <span
            key={it.id}
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: `${it.x}%`,
              top: `${it.y}%`,
              transform: 'translate(-50%, -50%)',
              fontSize: it.size ?? 24,
              pointerEvents: 'none',
            }}
          >
            {it.base}
          </span>
        ))}
      </div>

      {/* Modified interactive scene */}
      <div
        style={{
          position: 'relative',
          blockSize: 148,
          borderRadius: 14,
          border: '3px solid #FFE98A',
          background: def.bg,
          overflow: 'clip',
        }}
        aria-label={t('Tocca le differenze qui', 'Tap differences here')}
      >
        <span className="pill" style={{ position: 'absolute', top: 4, left: 4, background: '#D62839', fontSize: '0.62rem', padding: '1px 6px', zIndex: 2 }}>
          {t('TOCCA LE DIFFERENZE', 'TAP THE DIFFERENCES')}
        </span>
        {def.decoy.map((d, i) => (
          <span
            key={i}
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: `${d.x}%`,
              top: `${d.y}%`,
              transform: 'translate(-50%, -50%)',
              fontSize: d.size ?? 24,
              pointerEvents: 'none',
            }}
          >
            {d.emoji}
          </span>
        ))}
        {def.items.map((it) => {
          const isDiff = targetItems.some((t) => t.id === it.id);
          const isFound = found.includes(it.id);
          return (
            <button
              key={it.id}
              type="button"
              disabled={disabled}
              onClick={() => tapItem(it.id, isDiff)}
              aria-label={it.label}
              style={{
                position: 'absolute',
                left: `${it.x}%`,
                top: `${it.y}%`,
                transform: 'translate(-50%, -50%)',
                minInlineSize: 44,
                minBlockSize: 44,
                display: 'grid',
                placeItems: 'center',
                borderRadius: '50%',
                border: isFound ? '3px solid #42c97d' : '2px solid transparent',
                background: isFound ? 'rgba(66,201,125,0.28)' : 'transparent',
                fontSize: it.size ?? 24,
                zIndex: 3,
              }}
            >
              {isDiff ? it.alt : it.base}
            </button>
          );
        })}
      </div>
    </div>
  );
}
