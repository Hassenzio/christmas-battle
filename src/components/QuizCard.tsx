import { useEffect, useRef, useState } from 'react';
import { Confetti } from './Confetti';
import { remainingMs, serverNowMs } from '../lib/clock';
import { haptics } from '../lib/haptics';
import { locLevel, locTheme, useLang } from '../lib/i18n';
import { sfx } from '../lib/sfx';
import type { AnyLevel, LiveQuestion, MyAnswer, QuizLevel } from '../lib/types';

interface QuizCardProps {
  question: LiveQuestion;
  level: AnyLevel;
  openedAt: string | null;
  allowedMs: number;
  baseDurationMs?: number;
  boostActive?: boolean;
  grStepPct?: number;
  myAnswer: MyAnswer | null;
  closed: boolean;
  paused?: boolean;
  isShotCaster?: boolean;
  onAnswer: (choice: number) => void;
  busy?: boolean;
}

const KEY_COLORS = ['#E63946', '#1D6FD6', '#F4A261', '#2A9D8F'];
const KEY_LETTERS = ['A', 'B', 'C', 'D'];

export function QuizCard({
  question,
  level,
  openedAt,
  allowedMs,
  baseDurationMs = 10000,
  boostActive = false,
  grStepPct = 25,
  myAnswer,
  closed,
  paused = false,
  isShotCaster = false,
  onAnswer,
  busy = false,
}: QuizCardProps) {
  const effectiveDeadlineIso = openedAt
    ? new Date(new Date(openedAt).getTime() + allowedMs).toISOString()
    : null;
  const [rem, setRem] = useState(() => remainingMs(effectiveDeadlineIso));
  const lastSecRef = useRef<number>(99);

  useEffect(() => {
    if (closed || paused || !effectiveDeadlineIso) return;
    const tick = () => {
      const r = remainingMs(effectiveDeadlineIso);
      setRem(r);
      const sec = Math.ceil(r / 1000);
      if (sec !== lastSecRef.current && sec <= 3 && sec > 0 && !myAnswer) {
        sfx.tick(sec === 1);
      }
      lastSecRef.current = sec;
    };
    tick();
    const id = window.setInterval(tick, 80);
    return () => window.clearInterval(id);
  }, [effectiveDeadlineIso, closed, paused, myAnswer]);

  const { lang, t } = useLang();
  const variant = question.variants?.[level];
  const tMeta = locTheme(question.theme, lang);
  const revealedCorrect = question.correct_reveal?.[level];
  const displayText = lang === 'en' && variant?.text_en ? variant.text_en : variant?.text;
  const displayOptions: string[] =
    lang === 'en' && Array.isArray(variant?.options_en) ? variant.options_en : variant?.options ?? [];
  const pct = Math.max(0, Math.min(1, rem / Math.max(1, allowedMs)));
  const secsDisplay = Math.ceil(rem / 1000);
  const showBoost = question.kind === 'normal' && Boolean(boostActive) && allowedMs !== baseDurationMs;
  const expiredLocal = !closed && !paused && openedAt !== null && serverNowMs() > new Date(openedAt).getTime() + allowedMs;

  if (isShotCaster) {
    return (
      <div className="toy-card col center" style={{ gap: 12, paddingBlock: 22 }}>
        <div style={{ fontSize: '3rem' }} aria-hidden="true">⚡</div>
        <h2 className="txt-outline-lg" style={{ fontSize: '1.5rem', color: '#7BDFF2' }}>
          {t('SINGLE-SHOT IN CORSO!', 'SINGLE-SHOT LIVE!')}
        </h2>
        <p className="muted">
          {t(
            `Gli altri stanno rispondendo alla tua domanda EXTREME (${secsDisplay} s). Chi sbaglia ti regala fino a 3 PREMIO, chi indovina ti regala 1 MANA!`,
            `Others are answering your EXTREME question (${secsDisplay}s). Wrong answers grant up to 3 PRIZE, right answers grant 1 MANA!`,
          )}
        </p>
      </div>
    );
  }

  const levelColor =
    question.kind === 'shot'
      ? '#0096C7'
      : locLevel(level as QuizLevel, lang)?.color ?? '#D62839';
  const levelTextColor = level === 'medium' || question.kind === 'shot' ? '#0A1428' : '#FFFFFF';
  const isCorrectAnswer =
    myAnswer?.correct === true ||
    (revealedCorrect !== undefined && myAnswer?.choice === revealedCorrect);
  const showOutcome = closed && myAnswer !== null && (myAnswer.correct !== null || revealedCorrect !== undefined);

  return (
    <div className="toy-card col cb-phase-enter" style={{ gap: 12 }}>
      <Confetti active={Boolean(showOutcome && isCorrectAnswer)} />
      <div className="row-between">
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <span
            className="pill"
            style={{
              background: levelColor,
              color: levelTextColor,
            }}
          >
            {question.kind === 'shot'
              ? '⚡ EXTREME'
              : `${locLevel(level as QuizLevel, lang)?.label ?? level} · ${locLevel(level as QuizLevel, lang)?.points ?? ''}`}
          </span>
          <span className="pill" style={{ fontSize: '0.7rem' }}>
            {tMeta.emoji} {tMeta.label}
          </span>
          {showBoost && (
            <span className="pill" style={{ background: allowedMs > baseDurationMs ? '#FFB300' : '#D62839', color: allowedMs > baseDurationMs ? '#0A1428' : '#fff', fontSize: '0.68rem' }}>
              {allowedMs > baseDurationMs ? `🐺 ${Math.round(allowedMs / 1000)}s BOOST` : `🐺 ${Math.round(allowedMs / 1000)}s!`}
            </span>
          )}
        </div>

        {/* Enlarged SVG ring timer */}
        <div
          className={!closed && secsDisplay <= 3 ? 'quiz-urgent cb-countdown-urgent' : undefined}
          style={{ position: 'relative', inlineSize: 64, blockSize: 64, flexShrink: 0, borderRadius: '50%' }}
        >
          <svg viewBox="0 0 64 64" style={{ inlineSize: '100%', blockSize: '100%', transform: 'rotate(-90deg)' }} aria-hidden="true">
            <circle cx="32" cy="32" r={27} fill="#071226" stroke="rgba(255,255,255,0.2)" strokeWidth="6" />
            <circle
              cx="32"
              cy="32"
              r={27}
              fill="none"
              stroke={closed ? '#42c97d' : secsDisplay <= 3 ? '#ff4d6d' : secsDisplay <= 6 ? '#f97316' : '#FFE066'}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 27}
              strokeDashoffset={(2 * Math.PI * 27) * (closed ? 0 : 1 - pct)}
            />
          </svg>
          <span
            className="txt-outline"
            style={{
              position: 'absolute',
              inset: 0,
              display: 'grid',
              placeItems: 'center',
              fontSize: '1.45rem',
              color: secsDisplay <= 3 && !closed ? '#ff9aa2' : '#FFE98A',
            }}
          >
            {closed ? '✓' : secsDisplay}
          </span>
        </div>
      </div>

      {/* High-visibility full-width countdown bar */}
      {!closed && (
        <div
          className={`cb-countdown-bar ${secsDisplay <= 3 ? 'cb-countdown-urgent' : ''}`}
          role="timer"
          aria-live="off"
          aria-label={`Tempo rimasto ${secsDisplay} secondi`}
        >
          <div
            className={`cb-countdown-fill ${secsDisplay <= 3 ? 'urgent' : secsDisplay <= 6 ? 'warn' : ''}`}
            style={{ inlineSize: `${Math.round(pct * 100)}%` }}
          />
          <span className="cb-countdown-label">
            {secsDisplay <= 3 ? `⚠️ ${secsDisplay} s!` : `⏱️ ${secsDisplay} s`}
          </span>
        </div>
      )}

      <div
        style={{
          background: 'rgba(6, 15, 34, 0.72)',
          borderRadius: 16,
          border: '2px solid rgba(255,255,255,0.18)',
          padding: '14px 12px',
          minBlockSize: 78,
          display: 'grid',
          placeItems: 'center',
          textAlign: 'center',
        }}
      >
        <p style={{ fontSize: '1.12rem', fontWeight: 700, lineHeight: 1.3 }}>
          {displayText ?? t('Caricamento domanda...', 'Loading question...')}
        </p>
      </div>

      <div className="col" style={{ gap: 9 }}>
        {displayOptions.map((opt: string, idx: number) => {
          const isMine = myAnswer?.choice === idx;
          const isCorrectOpt = revealedCorrect === idx;
          let cls = 'quiz-opt';
          if (closed || myAnswer) {
            if (isCorrectOpt) cls += ' correct';
            else if (showOutcome && isMine && !isCorrectAnswer) cls += ' wrong';
            else if (isMine && !showOutcome) cls += ' selected';
          }
          const disabled = busy || Boolean(myAnswer) || closed || expiredLocal;
          return (
            <button
              key={idx}
              type="button"
              className={`${cls} quiz-opt-pop`}
              style={{ animationDelay: `${idx * 55}ms` }}
              disabled={disabled}
              onClick={() => {
                haptics.light();
                sfx.tap();
                onAnswer(idx);
              }}
            >
              <span className="quiz-opt-key" style={{ background: KEY_COLORS[idx] }}>
                {KEY_LETTERS[idx]}
              </span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>

      {myAnswer && (
        <div
          className="center"
          style={{
            padding: 10,
            borderRadius: 14,
            border: '2.5px solid #0A1428',
            background: !showOutcome
              ? 'linear-gradient(180deg, #1d6fd6, #11438f)'
              : isCorrectAnswer
                ? 'linear-gradient(180deg, #42c97d, #1e5631)'
                : 'linear-gradient(180deg, #ff5a69, #931624)',
            fontWeight: 700,
          }}
        >
          {!showOutcome ? (
            <span>
              ✓ {t('Risposta registrata!', 'Answer locked in!')} ({(myAnswer.elapsed_ms / 1000).toFixed(2)} s) — {t('Attendi la chiusura...', 'Waiting to close...')}
            </span>
          ) : isCorrectAnswer ? (
            <div className="col center" style={{ gap: 4 }}>
              <span>
                🎉 {t('ESATTO!', 'CORRECT!')} {(myAnswer.elapsed_ms / 1000).toFixed(2)} s
                {myAnswer.speed_rank ? ` · ${lang === 'en' ? `#${myAnswer.speed_rank} fastest` : `${myAnswer.speed_rank}° tra i corretti`}` : ''}
              </span>
              {question.kind === 'normal' ? (
                <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center', gap: 5, fontSize: '0.82rem' }}>
                  <span className="pill" style={{ background: '#0A1428', color: '#FFE98A' }}>+{myAnswer.premio_awarded ?? 0} 🎁 {t('PREMIO', 'PRIZE')}</span>
                  <span className="pill" style={{ background: '#0A1428', color: '#7BDFF2' }}>+{myAnswer.mana_awarded ?? 0} ⚡ MANA</span>
                  <span className="pill" style={{ background: '#0A1428', color: '#42c97d' }}>+{grStepPct}% 🔄 GR</span>
                </div>
              ) : (
                <span style={{ fontSize: '0.82rem' }}>{t('Difeso! 0 MANA persi · +1 MANA al caster', 'Defended! 0 MANA lost · +1 MANA to caster')}</span>
              )}
            </div>
          ) : (
            <div className="col center" style={{ gap: 3 }}>
              <span>
                😅 {myAnswer.choice === null ? t('Tempo scaduto!', "Time's up!") : t('Risposta errata!', 'Wrong answer!')}
              </span>
              <span style={{ fontSize: '0.8rem' }}>
                {question.kind === 'normal'
                  ? t('0 🎁 · 0 ⚡ · segmento GR incompleto azzerato', '0 🎁 · 0 ⚡ · incomplete GR segment reset')
                  : t('Perdi fino a 3 PREMIO (vanno al caster)', 'Lose up to 3 PRIZE (go to caster)')}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
