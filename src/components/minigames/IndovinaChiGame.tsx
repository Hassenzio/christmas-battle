import { useState } from 'react';
import type { IndovinaChiDef } from '../../data/minigames';
import { portraitUrl } from '../../lib/constants';
import { haptics } from '../../lib/haptics';
import { useLang } from '../../lib/i18n';
import { sfx } from '../../lib/sfx';
import type { Character, CharacterId, QuizLevel } from '../../lib/types';

export function IndovinaChiGame({
  def,
  level,
  characters,
  disabled,
  onSolve,
  onFail,
}: {
  def: IndovinaChiDef;
  level: QuizLevel;
  characters: Character[];
  disabled: boolean;
  onSolve: () => void;
  onFail: () => void;
}) {
  const { t } = useLang();
  const [tries, setTries] = useState(0);
  const [eliminated, setEliminated] = useState<CharacterId[]>([]);
  const maxTries = level === 'basic' ? 3 : level === 'medium' ? 2 : 1;
  const clues = def.clues[level];

  const pick = (cid: CharacterId) => {
    if (disabled || eliminated.includes(cid)) return;
    haptics.light();
    if (cid === def.answer) {
      onSolve();
    } else {
      sfx.wrong();
      const nextTries = tries + 1;
      setTries(nextTries);
      setEliminated((prev) => [...prev, cid]);
      if (nextTries >= maxTries) onFail();
    }
  };

  return (
    <div className="col" style={{ gap: 8 }}>
      <div className="row-between" style={{ fontSize: '0.78rem', fontWeight: 700 }}>
        <span>{t('Chi è il personaggio segreto?', 'Who is the mystery character?')}</span>
        <span className="pill" style={{ background: '#D62839', fontSize: '0.7rem' }}>
          {t('Tentativi:', 'Tries:')} {maxTries - tries}/{maxTries}
        </span>
      </div>

      <div className="col" style={{ gap: 4, background: 'rgba(6,15,34,0.8)', border: '2px solid #FFE98A', borderRadius: 12, padding: 8 }}>
        {clues.map((c, i) => (
          <div key={i} style={{ fontSize: '0.8rem', fontWeight: 700 }}>
            🔎 {c}
          </div>
        ))}
      </div>

      <div className="arcade-roster">
        {characters.map((c) => {
          const out = eliminated.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              disabled={disabled || out}
              onClick={() => pick(c.id)}
              className={`arcade-slot ${out ? 'locked' : ''}`}
              style={{
                minBlockSize: 74,
                background: out ? 'rgba(15,23,42,0.7)' : `radial-gradient(circle, ${c.color}88, #0b1c38)`,
              }}
            >
              <img
                src={portraitUrl(c.id)}
                alt={c.short_name}
                style={{ inlineSize: 44, blockSize: 44, objectFit: 'contain', filter: out ? 'grayscale(1)' : undefined }}
              />
              <span style={{ fontSize: '0.68rem', fontWeight: 800 }}>{c.short_name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
