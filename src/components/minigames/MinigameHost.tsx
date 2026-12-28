import { useCallback, useEffect, useRef, useState } from 'react';
import { Confetti } from '../Confetti';
import { ALL_MINIGAMES, localizeMinigame, type AnyMinigameDef, type UnoCard, type UnoColor } from '../../data/minigames';
import { assetUrl, portraitUrl } from '../../lib/constants';
import { remainingMs } from '../../lib/clock';
import { haptics } from '../../lib/haptics';
import { locLevel, useLang } from '../../lib/i18n';
import { sfx } from '../../lib/sfx';
import type { Character, MyAnswer, QuizLevel } from '../../lib/types';
import { CrucipuzzleGame } from './CrucipuzzleGame';
import { ImpiccatoGame } from './ImpiccatoGame';
import { IndovinaChiGame } from './IndovinaChiGame';
import { MinigameDemo } from './MinigameDemo';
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
  grStepPct?: number;
  tutorialMode?: boolean;
  tutorialDeadline?: string | null;
  myAnswer: MyAnswer | null;
  closed: boolean;
  paused?: boolean;
  characters: Character[];
  onSubmit: (solved: boolean) => void;
  busy?: boolean;
}

const UNO_BG: Record<UnoColor, string> = {
  red: '#D62839',
  green: '#2A9D5C',
  blue: '#1D6FD6',
  gold: '#E9A800',
};

function findUnoSolution(top: UnoCard, hand: UnoCard[], need: number): UnoCard[] {
  const dfs = (curTop: UnoCard, rem: UnoCard[], path: UnoCard[]): UnoCard[] | null => {
    if (path.length >= need) return path;
    for (let i = 0; i < rem.length; i++) {
      const c = rem[i];
      if (c.color === curTop.color || c.value === curTop.value) {
        const nextRem = rem.filter((_, idx) => idx !== i);
        const found = dfs(c, nextRem, [...path, c]);
        if (found) return found;
      }
    }
    return null;
  };
  return dfs(top, hand, []) ?? [];
}

function MinigameSolution({
  def,
  level,
  characters,
}: {
  def: AnyMinigameDef;
  level: QuizLevel;
  characters: Character[];
}) {
  if (def.type === 'trova_differenza') {
    const diffCount = level === 'basic' ? 2 : level === 'medium' ? 3 : 4;
    const targets = def.items.slice(0, diffCount);
    return (
      <div className="col" style={{ gap: 4, inlineSize: '100%' }}>
        {targets.map((it) => (
          <div key={it.id} className="row-between" style={{ background: 'rgba(10,20,40,0.85)', borderRadius: 10, padding: '5px 9px', fontSize: '0.8rem' }}>
            <span style={{ fontWeight: 700, color: '#FFE98A' }}>{it.label}</span>
            <span>{it.base} → {it.alt}</span>
          </div>
        ))}
      </div>
    );
  }

  if (def.type === 'sudoku') {
    return (
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 3,
          maxInlineSize: 168,
          marginInline: 'auto',
          background: '#0A1428',
          padding: 4,
          borderRadius: 10,
        }}
      >
        {def.solution.flatMap((row, r) =>
          row.map((val, c) => (
            <div
              key={`${r}-${c}`}
              style={{
                blockSize: 34,
                borderRadius: 6,
                background: (Math.floor(r / 2) + Math.floor(c / 2)) % 2 === 0 ? '#1d3966' : '#264b82',
                display: 'grid',
                placeItems: 'center',
                fontSize: '1.1rem',
              }}
            >
              {def.symbols[val]}
            </div>
          )),
        )}
      </div>
    );
  }

  if (def.type === 'sequenza') {
    return (
      <div className="col" style={{ gap: 4, inlineSize: '100%' }}>
        {def.items[level].map((item, idx) => (
          <div key={idx} className="row" style={{ gap: 6, background: 'rgba(10,20,40,0.85)', borderRadius: 9, padding: '4px 9px', fontSize: '0.78rem', textAlign: 'left' }}>
            <span className="pill" style={{ background: '#F4C430', color: '#0A1428', padding: '1px 6px', fontSize: '0.68rem' }}>
              {idx + 1}°
            </span>
            <span style={{ fontWeight: 700 }}>{item}</span>
          </div>
        ))}
      </div>
    );
  }

  if (def.type === 'indovina_chi') {
    const ch = characters.find((c) => c.id === def.answer);
    return (
      <div className="row" style={{ justifyContent: 'center', gap: 10, background: 'rgba(10,20,40,0.85)', borderRadius: 12, padding: '8px 14px' }}>
        <img
          src={portraitUrl(def.answer)}
          alt={ch?.short_name ?? def.answer}
          style={{ inlineSize: 44, blockSize: 44, borderRadius: '50%', background: ch?.color, border: '2px solid #FFE98A' }}
        />
        <strong style={{ fontSize: '1.05rem', color: '#FFE98A' }}>
          {ch?.name ?? def.answer.toUpperCase()}
        </strong>
      </div>
    );
  }

  if (def.type === 'uno') {
    const chain = findUnoSolution(def.topCard, def.hand, def.needPlays[level]);
    return (
      <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center', gap: 5 }}>
        <span className="pill" style={{ background: UNO_BG[def.topCard.color], color: '#fff', fontSize: '0.76rem' }}>
          {def.topCard.value}
        </span>
        {chain.map((card, i) => (
          <span key={i} className="row" style={{ gap: 4 }}>
            <span aria-hidden="true">→</span>
            <span className="pill" style={{ background: UNO_BG[card.color], color: '#fff', fontSize: '0.76rem' }}>
              {card.value}
            </span>
          </span>
        ))}
      </div>
    );
  }

  if (def.type === 'puzzle') {
    return (
      <div className="col center" style={{ gap: 4 }}>
        <img
          src={assetUrl(def.image)}
          alt={def.label}
          style={{ inlineSize: 136, blockSize: 136, objectFit: 'cover', borderRadius: 12, border: '3px solid #FFE98A', marginInline: 'auto' }}
        />
        <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#FFE98A' }}>{def.label}</span>
      </div>
    );
  }

  if (def.type === 'impiccato') {
    const info = def.words[level];
    return (
      <div className="col center" style={{ gap: 3 }}>
        <span className="pill" style={{ alignSelf: 'center', background: '#0A1428', border: '2px solid #FFE98A', color: '#FFE98A', fontSize: '1.05rem', letterSpacing: '0.1em' }}>
          {info.word}
        </span>
        <span style={{ fontSize: '0.72rem', opacity: 0.9 }}>{info.hint}</span>
      </div>
    );
  }

  return (
    <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center', gap: 5 }}>
      {def.words[level].list.map((w) => (
        <span key={w} className="pill" style={{ background: '#0A1428', border: '2px solid #42c97d', color: '#FFE98A', fontSize: '0.76rem' }}>
          {w}
        </span>
      ))}
    </div>
  );
}

export function MinigameHost({
  minigameId,
  level,
  openedAt,
  allowedMs,
  grStepPct = 25,
  tutorialMode = false,
  tutorialDeadline = null,
  myAnswer,
  closed,
  paused = false,
  characters,
  onSubmit,
  busy = false,
}: MinigameHostProps) {
  const { lang, t } = useLang();
  const rawDef = ALL_MINIGAMES[minigameId];
  const def = rawDef ? localizeMinigame(rawDef, lang) : undefined;
  const effectiveDeadlineIso = openedAt
    ? new Date(new Date(openedAt).getTime() + allowedMs).toISOString()
    : null;
  const [rem, setRem] = useState(() => remainingMs(effectiveDeadlineIso));
  const [demoDone, setDemoDone] = useState(false);
  const [localSolved, setLocalSolved] = useState<boolean | null>(null);
  const submittedRef = useRef(false);
  const lastSecRef = useRef(99);

  useEffect(() => {
    setDemoDone(true);
    setLocalSolved(null);
  }, [minigameId]);

  const finishDemo = useCallback(() => setDemoDone(true), []);

  useEffect(() => {
    submittedRef.current = Boolean(myAnswer);
  }, [myAnswer]);

  const finishOnce = useCallback(
    (solved: boolean) => {
      if (submittedRef.current || closed) return;
      submittedRef.current = true;
      setLocalSolved(solved);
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
    if (closed || paused || tutorialMode || !effectiveDeadlineIso) return;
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
  }, [effectiveDeadlineIso, closed, paused, tutorialMode, myAnswer, finishOnce]);

  if (!def) {
    return <div className="toy-card center">{t('Mini-game non trovato', 'Mini-game not found')} ({minigameId})</div>;
  }

  const pct = Math.max(0, Math.min(1, rem / Math.max(1, allowedMs)));
  const secsDisplay = Math.ceil(rem / 1000);
  const disabled = busy || Boolean(myAnswer) || closed;
  const solved = myAnswer
    ? myAnswer.correct === true || (myAnswer.correct === null && myAnswer.choice === 1)
    : localSolved === true;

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
              background: locLevel(level, lang).color,
              color: level === 'medium' ? '#0A1428' : '#fff',
              fontSize: '0.7rem',
            }}
          >
            {locLevel(level, lang).label} · {locLevel(level, lang).points}
          </span>
        </div>

        <div
          className={!closed && !tutorialMode && secsDisplay <= 8 ? 'quiz-urgent cb-countdown-urgent' : undefined}
          style={{ position: 'relative', inlineSize: 64, blockSize: 64, flexShrink: 0, borderRadius: '50%' }}
        >
          <svg viewBox="0 0 64 64" style={{ inlineSize: '100%', blockSize: '100%', transform: 'rotate(-90deg)' }} aria-hidden="true">
            <circle cx="32" cy="32" r={27} fill="#071226" stroke="rgba(255,255,255,0.2)" strokeWidth="6" />
            <circle
              cx="32"
              cy="32"
              r={27}
              fill="none"
              stroke={closed ? '#42c97d' : tutorialMode ? '#7BDFF2' : secsDisplay <= 8 ? '#ff4d6d' : secsDisplay <= 15 ? '#f97316' : '#7BDFF2'}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 27}
              strokeDashoffset={(2 * Math.PI * 27) * (closed || tutorialMode ? 0 : 1 - pct)}
            />
          </svg>
          <span
            className="txt-outline"
            style={{
              position: 'absolute',
              inset: 0,
              display: 'grid',
              placeItems: 'center',
              fontSize: tutorialMode ? '1.35rem' : '1.4rem',
              color: !tutorialMode && secsDisplay <= 8 && !closed ? '#ff9aa2' : '#FFE98A',
            }}
          >
            {closed ? '✓' : tutorialMode ? '📖' : secsDisplay}
          </span>
        </div>
      </div>

      {/* High-visibility full-width mini-game countdown bar */}
      {!closed && !tutorialMode && (
        <div
          className={`cb-countdown-bar ${secsDisplay <= 8 ? 'cb-countdown-urgent' : ''}`}
          role="timer"
          aria-live="off"
          aria-label={`Tempo rimasto mini-game ${secsDisplay} secondi`}
        >
          <div
            className={`cb-countdown-fill ${secsDisplay <= 8 ? 'urgent' : secsDisplay <= 15 ? 'warn' : ''}`}
            style={{ inlineSize: `${Math.round(pct * 100)}%` }}
          />
          <span className="cb-countdown-label">
            {secsDisplay <= 8 ? `⚠️ ${secsDisplay} s!` : `⏱️ ${secsDisplay} s`}
          </span>
        </div>
      )}

      <div className="txt-outline center" style={{ fontSize: '1.15rem', color: '#FFE98A' }}>
        {def.title}
      </div>

      {tutorialMode ? (
        <MinigameDemo type={def.type} title={def.title} tutorialMode deadline={tutorialDeadline} />
      ) : myAnswer || closed ? (
        <div
          className="center col"
          style={{
            padding: 16,
            borderRadius: 14,
            border: '3px solid #0A1428',
            background: solved
              ? 'linear-gradient(180deg, #42c97d, #1e5631)'
              : 'linear-gradient(180deg, #ff5a69, #931624)',
            gap: 5,
          }}
        >
          <div style={{ fontSize: '2rem' }}>{solved ? '🏆' : '⏰'}</div>
          <strong>
            {solved
              ? `${t('RISOLTO in', 'SOLVED in')} ${((myAnswer?.elapsed_ms ?? 0) / 1000).toFixed(2)} s${myAnswer?.speed_rank ? ` · ${lang === 'en' ? `#${myAnswer.speed_rank} fastest` : `${myAnswer.speed_rank}° tra i corretti`}` : ''}!`
              : t('Tempo scaduto o non risolto!', "Time's up or unsolved!")}
          </strong>
          {closed && solved && (
            <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center', gap: 5, fontSize: '0.8rem' }}>
              <span className="pill" style={{ background: '#0A1428', color: '#FFE98A' }}>+{myAnswer?.premio_awarded ?? 0} 🎁 {t('PREMIO', 'PRIZE')}</span>
              <span className="pill" style={{ background: '#0A1428', color: '#7BDFF2' }}>+{myAnswer?.mana_awarded ?? 0} ⚡ MANA</span>
              <span className="pill" style={{ background: '#0A1428', color: '#42c97d' }}>+{grStepPct}% 🔄 GR</span>
            </div>
          )}
          {closed && !solved && (
            <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>
              {t('0 🎁 · 0 ⚡ · segmento GR incompleto azzerato', '0 🎁 · 0 ⚡ · incomplete GR segment reset')}
            </span>
          )}
          {closed ? (
            <div
              className="col"
              style={{
                marginTop: 8,
                paddingTop: 8,
                borderTop: '2px dashed rgba(255,255,255,0.45)',
                inlineSize: '100%',
                gap: 6,
              }}
            >
              <strong style={{ fontSize: '0.8rem', color: '#FFE98A', letterSpacing: '0.04em' }}>
                ✓ {t('SOLUZIONE CORRETTA', 'CORRECT SOLUTION')}
              </strong>
              <MinigameSolution def={def} level={level} characters={characters} />
            </div>
          ) : (
            <span style={{ fontSize: '0.76rem', opacity: 0.92, marginTop: 4 }}>
              {t('Attendi la chiusura per vedere la soluzione...', 'Wait for closing to view the solution...')}
            </span>
          )}
        </div>
      ) : !demoDone ? (
        <MinigameDemo type={def.type} title={def.title} onDone={finishDemo} />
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
