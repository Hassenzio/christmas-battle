import { useEffect, useRef, useState } from 'react';
import { remainingMs } from '../lib/clock';
import { haptics } from '../lib/haptics';
import { useLang } from '../lib/i18n';
import { sfx } from '../lib/sfx';
import type { MyOpeningSubmission, OpeningPuzzleView } from '../lib/types';

interface OpeningSleighPhaseProps {
  mode: 'countdown' | 'live';
  deadline: string | null;
  puzzle: OpeningPuzzleView | null;
  myOpening: MyOpeningSubmission | null;
  submittedCount: number;
  totalPlayers: number;
  isMaster?: boolean;
  busy?: boolean;
  onSubmit?: (sequence: number[]) => void;
  onMasterLaunchNow?: () => void;
  onMasterCloseNow?: () => void;
}

export function OpeningSleighPhase({
  mode,
  deadline,
  puzzle,
  myOpening,
  submittedCount,
  totalPlayers,
  isMaster = false,
  busy = false,
  onSubmit,
  onMasterLaunchNow,
  onMasterCloseNow,
}: OpeningSleighPhaseProps) {
  const { lang, t } = useLang();
  const [rem, setRem] = useState(() => remainingMs(deadline));
  const [picked, setPicked] = useState<number[]>([]);
  const lastSecRef = useRef<number>(99);

  useEffect(() => {
    setPicked([]);
  }, [puzzle?.id, mode]);

  useEffect(() => {
    if (!deadline) {
      setRem(0);
      return;
    }
    const tick = () => {
      const r = remainingMs(deadline);
      setRem(r);
      const sec = Math.ceil(r / 1000);
      if (sec !== lastSecRef.current && sec > 0) {
        if (mode === 'countdown' && sec <= 5) {
          sfx.tick(sec <= 2);
          if (!isMaster) haptics.light();
        } else if (mode === 'live' && sec <= 5 && !myOpening) {
          sfx.tick(sec <= 2);
        }
      }
      lastSecRef.current = sec;
    };
    tick();
    const id = window.setInterval(tick, 80);
    return () => window.clearInterval(id);
  }, [deadline, mode, isMaster, myOpening]);

  if (mode === 'countdown') {
    const totalMs = 5000;
    const secs = Math.max(0, Math.ceil(rem / 1000));
    const pct = Math.max(0, Math.min(100, Math.round((rem / totalMs) * 100)));
    const isGo = secs === 0;
    return (
      <div
        className="toy-card col center cb-phase-enter"
        style={{
          gap: 12,
          paddingBlock: 20,
          alignItems: 'center',
          background:
            'radial-gradient(circle at 50% 25%, rgba(214,40,57,0.45) 0%, rgba(12,29,58,0.96) 72%)',
          border: '3.5px solid #FFE98A',
          boxShadow: '0 0 28px rgba(255,215,0,0.42), var(--cb-shadow)',
        }}
      >
        <span
          className="pill"
          style={{ background: '#F4C430', color: '#0A1428', fontSize: '0.78rem', letterSpacing: '0.06em' }}
        >
          {t('🛷 OPENING · PARTENZA DELLA SLITTA', '🛷 OPENING · SLEIGH LAUNCH')}
        </span>

        <div className="float-slow" style={{ fontSize: '3.4rem', lineHeight: 1 }} aria-hidden="true">
          🎅🛷✨
        </div>

        {/* Big 5-second countdown ring */}
        <div
          className={secs <= 3 && !isGo ? 'cb-countdown-urgent' : undefined}
          style={{ position: 'relative', inlineSize: 108, blockSize: 108, borderRadius: '50%', marginInline: 'auto' }}
        >
          <svg viewBox="0 0 108 108" style={{ inlineSize: '100%', blockSize: '100%', transform: 'rotate(-90deg)' }} aria-hidden="true">
            <circle cx="54" cy="54" r={46} fill="#071226" stroke="rgba(255,255,255,0.2)" strokeWidth="8" />
            <circle
              cx="54"
              cy="54"
              r={46}
              fill="none"
              stroke={secs <= 2 ? '#ff4d6d' : '#FFE066'}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 46}
              strokeDashoffset={(2 * Math.PI * 46) * (1 - pct / 100)}
            />
          </svg>
          <span
            className="txt-outline-lg"
            style={{
              position: 'absolute',
              inset: 0,
              display: 'grid',
              placeItems: 'center',
              fontSize: isGo ? '2.3rem' : '3.2rem',
              color: secs <= 2 && !isGo ? '#ff9aa2' : '#FFE98A',
            }}
          >
            {isGo ? '🚀' : secs}
          </span>
        </div>

        <div className={`cb-countdown-bar ${secs <= 2 && !isGo ? 'cb-countdown-urgent' : ''}`} role="timer" aria-live="off">
          <div
            className={`cb-countdown-fill ${secs <= 2 ? 'urgent' : secs <= 3 ? 'warn' : ''}`}
            style={{ inlineSize: `${pct}%` }}
          />
          <span className="cb-countdown-label">
            {isGo
              ? t('VIA AL ROMPICAPO!', 'START PUZZLE!')
              : t(`Si parte tra ${secs} s...`, `Launching in ${secs}s...`)}
          </span>
        </div>

        <div
          className="col center"
          style={{
            gap: 6,
            inlineSize: '100%',
            background: 'rgba(6,15,34,0.78)',
            borderRadius: 14,
            border: '2px solid rgba(255,233,138,0.35)',
            padding: '10px 10px',
          }}
        >
          <strong style={{ color: '#FFE98A', fontSize: '0.84rem' }}>
            {t('Preparati! Risolvi il rompicapo più veloce e preciso!', 'Get ready! Solve the puzzle fastest & accurately!')}
          </strong>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: 6,
              inlineSize: '100%',
              marginTop: 2,
            }}
          >
            <div style={{ background: 'rgba(244,196,48,0.2)', border: '1.5px solid #FFE98A', borderRadius: 10, padding: '6px 4px', textAlign: 'center', minInlineSize: 0 }}>
              <div style={{ fontSize: '1rem' }}>🥇</div>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#FFE98A' }}>1°</div>
              <div style={{ fontSize: '0.74rem', fontWeight: 900 }}>+3 🎁</div>
            </div>
            <div style={{ background: 'rgba(148,163,184,0.2)', border: '1.5px solid #CBD5E1', borderRadius: 10, padding: '6px 4px', textAlign: 'center', minInlineSize: 0 }}>
              <div style={{ fontSize: '1rem' }}>🥈🥉</div>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#E2E8F0' }}>2° · 3°</div>
              <div style={{ fontSize: '0.74rem', fontWeight: 900 }}>+2 🎁</div>
            </div>
            <div style={{ background: 'rgba(42,157,92,0.2)', border: '1.5px solid #42C97D', borderRadius: 10, padding: '6px 4px', textAlign: 'center', minInlineSize: 0 }}>
              <div style={{ fontSize: '1rem' }}>🎄</div>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#86EFAC' }}>{t('Altri', 'Others')}</div>
              <div style={{ fontSize: '0.74rem', fontWeight: 900 }}>+1 🎁</div>
            </div>
          </div>
          <span className="muted" style={{ fontSize: '0.72rem' }}>
            {t('I regali determinano il tuo vantaggio iniziale sulla pista!', 'Starting gifts give you a head start on the track!')}
          </span>
        </div>

        {isMaster && onMasterLaunchNow && (
          <button
            type="button"
            className="toy-btn toy-btn-gold"
            disabled={busy}
            style={{ inlineSize: '100%' }}
            onClick={onMasterLaunchNow}
          >
            {t('🚀 AVVIA ROMPICAPO ORA', '🚀 START PUZZLE NOW')}
          </button>
        )}
      </div>
    );
  }

  // LIVE PUZZLE MODE
  const totalMs = 20000;
  const secs = Math.max(0, Math.ceil(rem / 1000));
  const pct = Math.max(0, Math.min(100, Math.round((rem / totalMs) * 100)));
  const title = puzzle ? (lang === 'en' ? puzzle.title_en : puzzle.title_it) : t('Accendi la Slitta!', 'Launch the Sleigh!');
  const prompt = puzzle
    ? lang === 'en'
      ? puzzle.prompt_en ?? ''
      : puzzle.prompt_it ?? ''
    : '';
  const tiles = puzzle?.tiles ?? [];

  const toggleTile = (tileIdx: number) => {
    if (busy || myOpening || isMaster) return;
    haptics.light();
    sfx.tap();
    setPicked((prev) => {
      if (prev.includes(tileIdx)) {
        return prev.filter((x) => x !== tileIdx);
      }
      if (prev.length >= 4) return prev;
      return [...prev, tileIdx];
    });
  };

  const removeSlot = (slotPos: number) => {
    if (busy || myOpening || isMaster) return;
    haptics.light();
    sfx.tap();
    setPicked((prev) => prev.filter((_, idx) => idx !== slotPos));
  };

  const handleSubmit = () => {
    if (picked.length !== 4 || !onSubmit || busy || myOpening) return;
    haptics.medium();
    sfx.sleighLaunch();
    onSubmit(picked);
  };

  return (
    <div
      className="toy-card col cb-phase-enter"
      style={{
        gap: 10,
        border: '3px solid #FFE98A',
      }}
    >
      <div className="row-between" style={{ gap: 8 }}>
        <div className="col" style={{ gap: 2, minInlineSize: 0 }}>
          <span className="pill" style={{ background: '#D62839', alignSelf: 'flex-start', fontSize: '0.68rem' }}>
            {t('🛷 SFIDA D\'APERTURA', '🛷 OPENING CHALLENGE')}
          </span>
          <h2 className="txt-outline" style={{ fontSize: '1.12rem', color: '#FFE98A', lineHeight: 1.15 }}>
            {puzzle?.emoji ?? '🛷'} {title}
          </h2>
        </div>

        {/* 64x64 ring timer */}
        <div
          className={secs <= 5 && !myOpening ? 'quiz-urgent cb-countdown-urgent' : undefined}
          style={{ position: 'relative', inlineSize: 64, blockSize: 64, flexShrink: 0, borderRadius: '50%' }}
        >
          <svg viewBox="0 0 64 64" style={{ inlineSize: '100%', blockSize: '100%', transform: 'rotate(-90deg)' }} aria-hidden="true">
            <circle cx="32" cy="32" r={27} fill="#071226" stroke="rgba(255,255,255,0.2)" strokeWidth="6" />
            <circle
              cx="32"
              cy="32"
              r={27}
              fill="none"
              stroke={myOpening ? '#42c97d' : secs <= 5 ? '#ff4d6d' : secs <= 10 ? '#f97316' : '#FFE066'}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 27}
              strokeDashoffset={(2 * Math.PI * 27) * (myOpening ? 0 : 1 - pct / 100)}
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
              color: secs <= 5 && !myOpening ? '#ff9aa2' : '#FFE98A',
            }}
          >
            {myOpening ? '✓' : secs}
          </span>
        </div>
      </div>

      <div className={`cb-countdown-bar ${secs <= 5 && !myOpening ? 'cb-countdown-urgent' : ''}`} role="timer" aria-live="off">
        <div
          className={`cb-countdown-fill ${secs <= 5 ? 'urgent' : secs <= 10 ? 'warn' : ''}`}
          style={{ inlineSize: `${pct}%` }}
        />
        <span className="cb-countdown-label">
          {t(`${secs} s · Pronti: ${submittedCount}/${totalPlayers}`, `${secs}s · Submitted: ${submittedCount}/${totalPlayers}`)}
        </span>
      </div>

      {myOpening ? (
        <div
          className="col center"
          style={{
            padding: 16,
            borderRadius: 14,
            border: '3px solid #0A1428',
            background: myOpening.correct
              ? 'linear-gradient(180deg, #42c97d, #1e5631)'
              : 'linear-gradient(180deg, #1d6fd6, #11438f)',
            gap: 6,
          }}
        >
          <div style={{ fontSize: '2.3rem' }}>{myOpening.correct ? '🛷✨' : '🛷'}</div>
          <strong style={{ fontSize: '1.04rem', color: '#FFE98A' }}>
            {myOpening.correct
              ? t('SLITTA PRONTA AL DECOLLO!', 'SLEIGH READY FOR TAKEOFF!')
              : t('Sequenza inviata!', 'Sequence submitted!')}
          </strong>
          <div style={{ fontSize: '0.88rem', fontWeight: 700 }}>
            {t(
              `⏱️ Tempo: ${(myOpening.elapsed_ms / 1000).toFixed(2)} s · Motori accesi: ${myOpening.accuracy}/4`,
              `⏱️ Time: ${(myOpening.elapsed_ms / 1000).toFixed(2)}s · Engines lit: ${myOpening.accuracy}/4`,
            )}
          </div>
          <span className="pill" style={{ background: 'rgba(10,20,40,0.8)', color: '#E6F0FF', fontSize: '0.74rem' }}>
            {t(
              `In attesa degli altri (${submittedCount}/${totalPlayers})...`,
              `Waiting for others (${submittedCount}/${totalPlayers})...`,
            )}
          </span>
        </div>
      ) : (
        <>
          <div
            style={{
              background: 'rgba(6,15,34,0.78)',
              borderRadius: 12,
              border: '2px solid rgba(255,255,255,0.16)',
              padding: '8px 10px',
              textAlign: 'center',
              fontSize: '0.88rem',
              fontWeight: 700,
              lineHeight: 1.3,
            }}
          >
            {prompt}
          </div>

          {/* 4 Sleigh reactor slots showing picked order */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: 6,
            }}
          >
            {[0, 1, 2, 3].map((slotPos) => {
              const tileIdx = picked[slotPos];
              const tile = tileIdx !== undefined ? tiles.find((x) => x.idx === tileIdx) : undefined;
              return (
                <button
                  key={slotPos}
                  type="button"
                  disabled={!tile || isMaster || busy}
                  onClick={() => removeSlot(slotPos)}
                  aria-label={
                    tile
                      ? t(`Rimuovi passo ${slotPos + 1}`, `Remove step ${slotPos + 1}`)
                      : t(`Passo ${slotPos + 1} vuoto`, `Step ${slotPos + 1} empty`)
                  }
                  style={{
                    minInlineSize: 0,
                    minBlockSize: 64,
                    padding: '4px 3px',
                    borderRadius: 12,
                    border: `2.5px ${tile ? 'solid #FFE98A' : 'dashed rgba(255,255,255,0.32)'}`,
                    background: tile
                      ? 'linear-gradient(180deg, #2b4c7e, #12264a)'
                      : 'rgba(6,15,34,0.55)',
                    color: '#fff',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 2,
                    cursor: tile && !isMaster ? 'pointer' : 'default',
                  }}
                >
                  <span style={{ fontSize: '0.62rem', fontWeight: 900, color: '#FFE98A' }}>{slotPos + 1}°</span>
                  <span style={{ fontSize: '1.15rem', lineHeight: 1 }}>{tile ? tile.emoji : '·'}</span>
                  <span
                    style={{
                      fontSize: '0.62rem',
                      fontWeight: 700,
                      inlineSize: '100%',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      textAlign: 'center',
                    }}
                  >
                    {tile ? (lang === 'en' ? tile.label_en : tile.label_it) : '—'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 2x2 tappable toy tiles */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 8,
            }}
          >
            {tiles.map((tile) => {
              const chosenPos = picked.indexOf(tile.idx);
              const selected = chosenPos !== -1;
              return (
                <button
                  key={tile.idx}
                  type="button"
                  data-opening-tile="1"
                  disabled={busy || isMaster}
                  onClick={() => toggleTile(tile.idx)}
                  style={{
                    position: 'relative',
                    minInlineSize: 0,
                    minBlockSize: 74,
                    padding: '10px 8px',
                    borderRadius: 14,
                    border: `3px solid ${selected ? '#FFE98A' : '#0A1428'}`,
                    background: selected
                      ? 'linear-gradient(180deg, #2A9D5C, #1b653c)'
                      : 'linear-gradient(180deg, #f8fafc, #dbeafe)',
                    color: selected ? '#FFFFFF' : '#0A1428',
                    boxShadow: selected ? '0 0 12px rgba(255,233,138,0.55), 0 4px 0 #0A1428' : '0 4px 0 #0A1428',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    fontWeight: 800,
                    fontSize: '0.84rem',
                    lineHeight: 1.15,
                    cursor: isMaster ? 'default' : 'pointer',
                  }}
                >
                  {selected && (
                    <span
                      style={{
                        position: 'absolute',
                        top: 4,
                        right: 4,
                        background: '#FFE98A',
                        color: '#0A1428',
                        borderRadius: 99,
                        padding: '1px 7px',
                        fontSize: '0.68rem',
                        fontWeight: 900,
                        border: '1.5px solid #0A1428',
                      }}
                    >
                      {chosenPos + 1}°
                    </span>
                  )}
                  <span style={{ fontSize: '1.45rem', lineHeight: 1 }}>{tile.emoji}</span>
                  <span style={{ textAlign: 'center', overflowWrap: 'anywhere' }}>
                    {lang === 'en' ? tile.label_en : tile.label_it}
                  </span>
                </button>
              );
            })}
          </div>

          {!isMaster && (
            <div className="row" style={{ gap: 8 }}>
              <button
                type="button"
                className="toy-btn toy-btn-dark"
                disabled={busy || picked.length === 0}
                style={{ minInlineSize: 56, paddingInline: 12 }}
                aria-label={t('Ricomincia sequenza', 'Reset sequence')}
                onClick={() => {
                  haptics.light();
                  sfx.tap();
                  setPicked([]);
                }}
              >
                ↺
              </button>
              <button
                type="button"
                className={`toy-btn toy-btn-gold grow ${picked.length === 4 ? 'pulse-ready' : ''}`}
                disabled={busy || picked.length !== 4}
                onClick={handleSubmit}
                style={{ fontSize: '0.94rem' }}
              >
                {picked.length === 4
                  ? t('🛷 FAI PARTIRE LA SLITTA!', '🛷 LAUNCH THE SLEIGH!')
                  : t(`Scegli ancora ${4 - picked.length}…`, `Pick ${4 - picked.length} more…`)}
              </button>
            </div>
          )}
        </>
      )}

      {isMaster && onMasterCloseNow && (
        <button
          type="button"
          className="toy-btn toy-btn-red"
          disabled={busy}
          style={{ inlineSize: '100%' }}
          onClick={onMasterCloseNow}
        >
          {t(`⏹️ CHIUDI PROVA E ASSEGNA REGALI (${submittedCount}/${totalPlayers})`, `⏹️ CLOSE & AWARD GIFTS (${submittedCount}/${totalPlayers})`)}
        </button>
      )}
    </div>
  );
}
