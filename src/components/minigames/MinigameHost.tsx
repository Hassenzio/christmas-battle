import { useCallback, useEffect, useRef, useState } from 'react';
import { Confetti } from '../Confetti';
import { ALL_MINIGAMES } from '../../data/minigames';
import { LEVEL_META } from '../../lib/constants';
import { remainingMs } from '../../lib/clock';
import { haptics } from '../../lib/haptics';
import { sfx } from '../../lib/sfx';
import type { Character, MyAnswer, QuizLevel } from '../../lib/types';
import { CrucipuzzleGame } from './CrucipuzzleGame';
import { ImpiccatoGame } from './ImpiccatoGame';
import { IndovinaChiGame } from './IndovinaChiGame';
import { PuzzleGame } from './PuzzleGame';
import { SequenzaGame } from './SequenzaGame';
import { SudokuGame } from './SudokuGame';
import { TrovaDifferenzaGame } from './TrovaDifferenzaGame';
import { UnoGame } from './UnoGame';

interface MinigameHostProps {
  minigameId: string;
  level: QuizLevel;
  openedAt: string | null;
  allowedMs: number;
  myAnswer: MyAnswer | null;
  closed: boolean;
  characters: Character[];
  onSubmit: (solved: boolean) => void;
  busy?: boolean;
}

export function MinigameHost({
  minigameId,
  level,
  openedAt,
  allowedMs,
  myAnswer,
  closed,
  characters,
  onSubmit,
  busy = false,
}: MinigameHostProps) {
  const def = ALL_MINIGAMES[minigameId];
  const effectiveDeadlineIso = openedAt
    ? new Date(new Date(openedAt).getTime() + allowedMs).toISOString()
    : null;
  const [rem, setRem] = useState(() => remainingMs(effectiveDeadlineIso));
  const submittedRef = useRef(false);
  const lastSecRef = useRef(99);

  useEffect(() => {
    submittedRef.current = Boolean(myAnswer);
  }, [myAnswer]);

  const finishOnce = useCallback(
    (solved: boolean) => {
      if (submittedRef.current || closed) return;
      submittedRef.current = true;
      if (solved) {
        sfx.correct();
        haptics.win();
      } else {
        sfx.wrong();
        haptics.impact();
      }
      onSubmit(solved);
    },
    [closed, onSubmit],
  );

  useEffect(() => {
    if (closed || !effectiveDeadlineIso) return;
    const tick = () => {
      const r = remainingMs(effectiveDeadlineIso);
      setRem(r);
      const sec = Math.ceil(r / 1000);
      if (sec !== lastSecRef.current && sec <= 5 && sec > 0 && !myAnswer) {
        sfx.tick(sec <= 2);
      }
      lastSecRef.current = sec;
      if (r <= 0 && !submittedRef.current) {
        finishOnce(false);
      }
    };
    tick();
    const id = window.setInterval(tick, 120);
    return () => window.clearInterval(id);
  }, [effectiveDeadlineIso, closed, myAnswer, finishOnce]);

  if (!def) {
    return <div className="toy-card center">Mini-game non trovato ({minigameId})</div>;
  }

  const pct = Math.max(0, Math.min(1, rem / Math.max(1, allowedMs)));
  const secsDisplay = Math.ceil(rem / 1000);
  const ringR = 22;
  const ringC = 2 * Math.PI * ringR;
  const disabled = busy || Boolean(myAnswer) || closed;
  const solved = Boolean(myAnswer?.correct);

  return (
    <div className="toy-card col cb-phase-enter" style={{ gap: 10 }}>
      <Confetti active={solved} />

      <div className="row-between">
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <span className="pill" style={{ background: '#9D4EDD', color: '#fff' }}>
            🎮 MINI-GAME
          </span>
          <span
            className="pill"
            style={{
              background: LEVEL_META[level].color,
              color: level === 'medium' ? '#0A1428' : '#fff',
              fontSize: '0.7rem',
            }}
          >
            {LEVEL_META[level].label} · {LEVEL_META[level].points}
          </span>
        </div>

        <div
          className={!closed && secsDisplay <= 5 ? 'quiz-urgent' : undefined}
          style={{ position: 'relative', inlineSize: 52, blockSize: 52, flexShrink: 0, borderRadius: '50%' }}
        >
          <svg viewBox="0 0 52 52" style={{ inlineSize: '100%', blockSize: '100%', transform: 'rotate(-90deg)' }} aria-hidden="true">
            <circle cx="26" cy="26" r={ringR} fill="#071226" stroke="rgba(255,255,255,0.2)" strokeWidth="5" />
            <circle
              cx="26"
              cy="26"
              r={ringR}
              fill="none"
              stroke={closed ? '#42c97d' : secsDisplay <= 5 ? '#ff4d6d' : '#7BDFF2'}
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={ringC}
              strokeDashoffset={ringC * (closed ? 0 : 1 - pct)}
            />
          </svg>
          <span
            className="txt-outline"
            style={{
              position: 'absolute',
              inset: 0,
              display: 'grid',
              placeItems: 'center',
              fontSize: '1.05rem',
              color: secsDisplay <= 5 && !closed ? '#ff9aa2' : '#FFE98A',
            }}
          >
            {closed ? '✓' : secsDisplay}
          </span>
        </div>
      </div>

      <div className="txt-outline center" style={{ fontSize: '1.15rem', color: '#FFE98A' }}>
        {def.title}
      </div>

      {myAnswer || closed ? (
        <div
          className="center col"
          style={{
            padding: 16,
            borderRadius: 14,
            border: '3px solid #0A1428',
            background: solved
              ? 'linear-gradient(180deg, #42c97d, #1e5631)'
              : 'linear-gradient(180deg, #ff5a69, #931624)',
            gap: 4,
          }}
        >
          <div style={{ fontSize: '2rem' }}>{solved ? '🏆' : '⏰'}</div>
          <strong>
            {solved
              ? `RISOLTO in ${((myAnswer?.elapsed_ms ?? 0) / 1000).toFixed(2)} s!`
              : 'Tempo scaduto o non risolto!'}
          </strong>
          {solved && myAnswer?.minidoni !== null && (
            <span className="pill" style={{ background: '#0A1428', color: '#FFE98A' }}>
              +{Number(myAnswer?.minidoni ?? 0).toLocaleString('it-IT')} minidoni
            </span>
          )}
        </div>
      ) : (
        <>
          {def.type === 'trova_differenza' && (
            <TrovaDifferenzaGame def={def} level={level} disabled={disabled} onSolve={() => finishOnce(true)} />
          )}
          {def.type === 'sudoku' && (
            <SudokuGame def={def} level={level} disabled={disabled} onSolve={() => finishOnce(true)} />
          )}
          {def.type === 'sequenza' && (
            <SequenzaGame def={def} level={level} disabled={disabled} onSolve={() => finishOnce(true)} />
          )}
          {def.type === 'indovina_chi' && (
            <IndovinaChiGame
              def={def}
              level={level}
              characters={characters}
              disabled={disabled}
              onSolve={() => finishOnce(true)}
              onFail={() => finishOnce(false)}
            />
          )}
          {def.type === 'uno' && (
            <UnoGame def={def} level={level} disabled={disabled} onSolve={() => finishOnce(true)} />
          )}
          {def.type === 'puzzle' && (
            <PuzzleGame def={def} level={level} disabled={disabled} onSolve={() => finishOnce(true)} />
          )}
          {def.type === 'impiccato' && (
            <ImpiccatoGame
              def={def}
              level={level}
              disabled={disabled}
              onSolve={() => finishOnce(true)}
              onFail={() => finishOnce(false)}
            />
          )}
          {def.type === 'crucipuzzle' && (
            <CrucipuzzleGame def={def} level={level} disabled={disabled} onSolve={() => finishOnce(true)} />
          )}
        </>
      )}
    </div>
  );
}
