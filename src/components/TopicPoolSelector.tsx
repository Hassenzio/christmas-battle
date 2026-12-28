import { useEffect, useState } from 'react';
import { remainingMs } from '../lib/clock';
import { portraitUrl, THEME_META } from '../lib/constants';
import { haptics } from '../lib/haptics';
import { locTheme, useLang } from '../lib/i18n';
import { sfx } from '../lib/sfx';
import type { Character, Player } from '../lib/types';

interface TopicPoolSelectorProps {
  pickerPlayerId: string | null;
  myPlayerId?: string | null;
  selectedTopics: string[];
  deadline: string | null;
  players: Player[];
  characters: Character[];
  roundNumber: number;
  stageNumber: number;
  isFirstRound: boolean;
  isMaster?: boolean;
  busy?: boolean;
  paused?: boolean;
  onToggle?: (theme: string) => void;
  onConfirm?: (topics: string[]) => void;
  onMasterResolve?: () => void;
}

const ALL_TOPICS = Object.keys(THEME_META);
const MAX_POOL = 6;

export function TopicPoolSelector({
  pickerPlayerId,
  myPlayerId,
  selectedTopics,
  deadline,
  players,
  characters,
  roundNumber,
  stageNumber,
  isFirstRound,
  isMaster = false,
  busy = false,
  paused = false,
  onToggle,
  onConfirm,
  onMasterResolve,
}: TopicPoolSelectorProps) {
  const { lang, t } = useLang();
  const [rem, setRem] = useState(() => remainingMs(deadline));

  useEffect(() => {
    if (paused) return;
    if (!deadline) {
      setRem(0);
      return;
    }
    const tick = () => setRem(remainingMs(deadline));
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [deadline, paused]);

  const pickerPlayer = players.find((p) => p.id === pickerPlayerId) ?? null;
  const pickerChar = pickerPlayer
    ? characters.find((c) => c.id === pickerPlayer.character_id) ?? null
    : null;
  const isMePicker = Boolean(myPlayerId && pickerPlayerId && myPlayerId === pickerPlayerId);
  const secs = Math.ceil(rem / 1000);
  const pct = Math.max(0, Math.min(100, Math.round((rem / 18000) * 100)));
  const count = selectedTopics.length;
  const ready = count === MAX_POOL;

  return (
    <div
      className="toy-card col cb-phase-enter"
      style={{
        gap: 10,
        border: `3.5px solid ${isMePicker ? '#FFE98A' : '#7BDFF2'}`,
        background: 'linear-gradient(180deg, rgba(16, 32, 68, 0.97), rgba(6, 15, 34, 0.98))',
      }}
      role="region"
      aria-label={t('Selezione 6 argomenti della manche', 'Round 6-topic selection')}
    >
      <div className="row-between" style={{ gap: 6, flexWrap: 'wrap' }}>
        <span
          className="pill"
          style={{
            background: isMePicker ? '#F4C430' : '#1D6FD6',
            color: isMePicker ? '#0A1428' : '#FFFFFF',
            fontSize: '0.72rem',
          }}
        >
          📚 {stageNumber === 6 ? t('FINALE', 'FINAL') : t(`T${stageNumber}·M${roundNumber}`, `S${stageNumber}·R${roundNumber}`)} · {t('MAZZO DA 6', '6-TOPIC POOL')}
        </span>
        <div className="row" style={{ gap: 6 }}>
          <span
            className="pill"
            style={{
              background: ready ? '#2A9D5C' : '#0A1428',
              borderColor: ready ? '#FFE98A' : 'rgba(255,255,255,0.28)',
              color: ready ? '#FFFFFF' : '#FFE98A',
              fontSize: '0.78rem',
            }}
          >
            {count} / {MAX_POOL}
          </span>
          <span
            className={`pill ${secs <= 4 ? 'cb-countdown-urgent' : ''}`}
            style={{
              background: secs <= 4 ? '#D62839' : '#F4C430',
              color: secs <= 4 ? '#FFFFFF' : '#0A1428',
              fontSize: '0.8rem',
            }}
          >
            ⏱️ {secs}s
          </span>
        </div>
      </div>

      <div className="row" style={{ gap: 8, alignItems: 'center' }}>
        {pickerChar && (
          <img
            src={portraitUrl(pickerChar.id)}
            alt={pickerChar.short_name}
            style={{
              inlineSize: 42,
              blockSize: 42,
              borderRadius: '50%',
              border: '3px solid #FFE98A',
              background: pickerChar.color,
              flexShrink: 0,
            }}
          />
        )}
        <div className="grow" style={{ minInlineSize: 0 }}>
          <div className="txt-outline" style={{ fontSize: '1.02rem', color: '#FFE98A', lineHeight: 1.15 }}>
            {isMePicker
              ? t('TOCCA A TE! SCEGLI 6 ARGOMENTI', 'YOUR TURN! PICK 6 TOPICS')
              : t(
                  `${pickerChar?.short_name ?? 'Leader'} sta scegliendo i 6 argomenti...`,
                  `${pickerChar?.short_name ?? 'Leader'} is picking the 6 topics...`,
                )}
          </div>
          <div className="muted" style={{ fontSize: '0.72rem' }}>
            {isFirstRound
              ? t('Vincitore Slitta Iniziale · Scelta su 23 argomenti', 'Sleigh Opening Winner · Picking from 23 topics')
              : t('1° in Classifica Generale · Scelta su 23 argomenti', '#1 Overall Leader · Picking from 23 topics')}
          </div>
        </div>
      </div>

      <div className="cb-countdown-bar" style={{ blockSize: 24 }}>
        <div
          className={`cb-countdown-fill ${secs <= 4 ? 'urgent' : secs <= 8 ? 'warn' : ''}`}
          style={{ inlineSize: `${pct}%` }}
        />
        <span className="cb-countdown-label">
          {t(`${secs} s per completare il mazzo da 6`, `${secs} s left to pick 6 topics`)}
        </span>
      </div>

      {/* Responsive 2-column grid of all 23 bilingual topics */}
      <div
        className="scroll-box"
        style={{
          maxBlockSize: isMaster ? '44dvh' : '48dvh',
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 6,
          paddingRight: 2,
        }}
      >
        {ALL_TOPICS.map((key) => {
          const meta = locTheme(key, lang);
          const selected = selectedTopics.includes(key);
          const lockedOut = !selected && count >= MAX_POOL;
          const interactive = isMePicker && !busy && !lockedOut;
          return (
            <button
              key={key}
              type="button"
              disabled={!interactive}
              aria-pressed={selected}
              onClick={() => {
                if (!interactive) return;
                haptics.light();
                sfx.tap();
                onToggle?.(key);
              }}
              style={{
                minInlineSize: 0,
                minBlockSize: 50,
                borderRadius: 12,
                border: `2.5px solid ${selected ? '#FFE98A' : 'rgba(255,255,255,0.2)'}`,
                background: selected
                  ? meta.color
                  : lockedOut
                    ? 'rgba(15, 23, 42, 0.55)'
                    : 'rgba(12, 26, 52, 0.88)',
                color: '#FFFFFF',
                opacity: lockedOut ? 0.5 : 1,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 8px',
                textAlign: 'left',
                cursor: interactive ? 'pointer' : 'default',
                boxShadow: selected ? '0 0 12px rgba(255,233,138,0.55)' : undefined,
                transition: 'transform 120ms ease, border-color 120ms ease',
              }}
            >
              <span style={{ fontSize: '1.25rem', flexShrink: 0 }}>{meta.emoji}</span>
              <span
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  lineHeight: 1.15,
                  minInlineSize: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                }}
              >
                {meta.label}
              </span>
              {selected && (
                <span style={{ marginLeft: 'auto', fontSize: '0.82rem', flexShrink: 0 }}>✓</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="center muted" style={{ fontSize: '0.7rem', fontWeight: 700 }}>
        {t(
          'Se scade il tempo, gli argomenti mancanti verranno completati casualmente.',
          'If time expires, missing slots will be filled randomly.',
        )}
      </div>

      {isMePicker && (
        <button
          type="button"
          className={`toy-btn ${ready ? 'toy-btn-gold pulse-ready' : 'toy-btn-dark'}`}
          disabled={!ready || busy}
          onClick={() => {
            haptics.medium();
            sfx.roundStart();
            onConfirm?.(selectedTopics);
          }}
          style={{ inlineSize: '100%', minBlockSize: 50 }}
        >
          {ready
            ? t('✓ CONFERMA I 6 ARGOMENTI!', '✓ CONFIRM 6 TOPICS!')
            : t(`SCEGLI ANCORA ${MAX_POOL - count} ARGOMENTI (${count}/6)`, `PICK ${MAX_POOL - count} MORE (${count}/6)`)}
        </button>
      )}

      {isMaster && onMasterResolve && (
        <button
          type="button"
          className="toy-btn toy-btn-gold"
          disabled={busy}
          onClick={onMasterResolve}
          style={{ inlineSize: '100%', minBlockSize: 48 }}
        >
          {count > 0
            ? t(`🎲 CONFERMA & COMPLETA CASUALE (${count}/6)`, `🎲 CONFIRM & AUTO-FILL (${count}/6)`)
            : t('🎲 SCEGLI 6 ARGOMENTI CASUALI ORA', '🎲 PICK 6 RANDOM TOPICS NOW')}
        </button>
      )}
    </div>
  );
}
