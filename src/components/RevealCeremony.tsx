import { useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { avatarUrl, portraitUrl } from '../lib/constants';
import { haptics } from '../lib/haptics';
import { sfx } from '../lib/sfx';
import { Confetti } from './Confetti';
import { useLang } from '../lib/i18n';
import type { Character, Player, RoundStat } from '../lib/types';

interface RevealCeremonyProps {
  kind: 'round' | 'overall' | 'final';
  revealStep: number;
  revealOrder?: 'bottom_up' | 'top_down';
  revealedPlayerIds?: string[];
  players: Player[];
  characters: Character[];
  roundStats: RoundStat[];
}

export function RevealCeremony({
  kind,
  revealStep,
  revealOrder = 'bottom_up',
  revealedPlayerIds,
  players,
  characters,
  roundStats,
}: RevealCeremonyProps) {
  const { lang, t } = useLang();
  const cardRef = useRef<HTMLDivElement | null>(null);

  const ordered = useMemo(() => {
    if (kind === 'round') {
      return [...players]
        .map((p) => ({ p, st: roundStats.find((s) => s.player_id === p.id) }))
        .sort((a, b) => (a.st?.rank ?? 99) - (b.st?.rank ?? 99))
        .map(({ p, st }, idx) => ({
          p,
          ch: characters.find((c) => c.id === p.character_id),
          pos: st?.rank ?? idx + 1,
          scoreLabel: lang === 'en'
            ? `+${st?.premio_gain ?? 0} PRIZE · +${st?.mana_gain ?? 0} MANA`
            : `+${st?.premio_gain ?? 0} PREMIO · +${st?.mana_gain ?? 0} MANA`,
          timeLabel: `${((st?.total_ms ?? 0) / 1000).toFixed(2)} s${st?.correct_count !== undefined ? ` · ${st.correct_count} ✓` : ''}`,
          gainLabel: st ? `+${st.premio_gain} 🎁 ${st.mana_gain > 0 ? `· +${st.mana_gain} ⚡` : '· 0 ⚡'}` : '',
        }));
    }
    return [...players]
      .sort((a, b) => b.premio - a.premio || b.mana - a.mana)
      .map((p, idx) => ({
        p,
        ch: characters.find((c) => c.id === p.character_id),
        pos: idx + 1,
        scoreLabel: `${p.premio} ${lang === 'en' ? 'PRIZE points' : 'punti PREMIO'}`,
        timeLabel: `⚡ ${p.mana} MANA`,
        gainLabel: idx < 3 ? (lang === 'en' ? ['CHAMPION!', '2ND PLACE!', '3RD PLACE!'][idx] : ['CAMPIONE!', '2° POSTO!', '3° POSTO!'][idx]) : '',
      }));
  }, [kind, players, characters, roundStats, lang]);

  const n = ordered.length;
  const hasExplicitIds = Array.isArray(revealedPlayerIds) && revealedPlayerIds.length > 0;
  const visible = useMemo(() => {
    if (hasExplicitIds) {
      const set = new Set(revealedPlayerIds);
      return ordered.filter((item) => set.has(item.p.id));
    }
    if (revealStep <= 0) return [];
    return revealOrder === 'top_down'
      ? ordered.slice(0, Math.min(n, revealStep))
      : ordered.slice(Math.max(0, n - revealStep));
  }, [ordered, n, revealStep, revealOrder, hasExplicitIds, revealedPlayerIds]);

  const latest = useMemo(() => {
    if (hasExplicitIds) {
      const lastId = revealedPlayerIds![revealedPlayerIds!.length - 1];
      return ordered.find((item) => item.p.id === lastId) ?? null;
    }
    if (revealStep <= 0) return null;
    if (revealOrder === 'top_down') {
      return ordered[Math.min(n - 1, revealStep - 1)] ?? null;
    }
    return ordered[Math.max(0, n - revealStep)] ?? null;
  }, [ordered, n, revealStep, revealOrder, hasExplicitIds, revealedPlayerIds]);

  const isWinner = Boolean(latest && latest.pos === 1);
  const latestKey = latest?.p.id ?? null;

  useEffect(() => {
    if (!latestKey) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let timerId: number | null = null;
    if (isWinner) {
      sfx.fanfare();
      haptics.win();
    } else {
      sfx.drumroll();
      timerId = window.setTimeout(() => sfx.reveal(), 550);
      haptics.medium();
    }
    if (cardRef.current && !reduce) {
      gsap.fromTo(
        cardRef.current,
        { scale: 0.55, opacity: 0, rotateY: -90 },
        { scale: 1, opacity: 1, rotateY: 0, duration: 0.55, ease: 'back.out(1.6)' },
      );
    }
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [latestKey, isWinner]);

  const title =
    kind === 'final'
      ? t('🏆 PODIO FINALE', '🏆 FINAL PODIUM')
      : kind === 'overall'
        ? t('📊 CLASSIFICA GENERALE', '📊 OVERALL STANDINGS')
        : t('🎭 CLASSIFICA MANCHE', '🎭 ROUND STANDINGS');

  return (
    <div className="col" style={{ gap: 12 }}>
      <Confetti active={isWinner} />

      <div className="center">
        <span className="pill" style={{ background: '#D62839', fontSize: '0.8rem' }}>
          {title}
        </span>
      </div>

      {!latest ? (
        <div
          className="toy-card center col"
          style={{
            paddingBlock: 36,
            background: 'radial-gradient(circle at 50% 35%, #2a1847 0%, #091326 100%)',
          }}
        >
          <div style={{ fontSize: '3.2rem' }} className="float-slow" aria-hidden="true">🥁</div>
          <h2 className="txt-outline-lg" style={{ fontSize: '1.65rem', color: '#FFE98A' }}>
            {t('Rullo di tamburi...', 'Drumroll please...')}
          </h2>
          <p className="muted">
            {revealOrder === 'top_down'
              ? t(`Il Master sta per annunciare la classifica dal 1° al ${n}° posto!`, `Host is announcing standings from 1st to #${n}!`)
              : t(`Il Master sta per annunciare la classifica dal ${n}° al 1° posto!`, `Host is announcing standings from #${n} to 1st!`)}
          </p>
        </div>
      ) : (
        <div
          ref={cardRef}
          className="toy-card center col"
          style={{
            paddingBlock: isWinner ? 24 : 18,
            gap: 8,
            border: isWinner ? '4px solid #FFE98A' : '3px solid #0A1428',
            background: isWinner
              ? 'radial-gradient(circle at 50% 25%, #ffe98a 0%, #d97706 42%, #241038 100%)'
              : 'linear-gradient(180deg, rgba(35,66,118,0.96) 0%, rgba(10,22,48,0.98) 100%)',
            boxShadow: isWinner
              ? '0 0 36px rgba(255, 224, 102, 0.85), 0 8px 0 #0A1428'
              : 'var(--cb-shadow)',
          }}
        >
          {isWinner && (
            <div style={{ fontSize: '2.5rem', marginBottom: -10 }} aria-hidden="true">
              👑
            </div>
          )}
          <div
            className="pill"
            style={{
              alignSelf: 'center',
              background: isWinner ? '#0A1428' : '#D62839',
              color: '#FFE98A',
              fontSize: isWinner ? '1rem' : '0.88rem',
            }}
          >
            {lang === 'en' ? `#${latest.pos} PLACE` : `${latest.pos}° POSTO`}
          </div>

          <img
            src={avatarUrl(latest.p.character_id)}
            alt={latest.ch?.name ?? latest.p.character_id}
            style={{
              inlineSize: isWinner ? 168 : 122,
              blockSize: isWinner ? 168 : 122,
              marginInline: 'auto',
              objectFit: 'contain',
              filter: 'drop-shadow(0 10px 16px rgba(0,0,0,0.5))',
            }}
          />

          <h2 className="txt-outline-lg" style={{ fontSize: isWinner ? '2.1rem' : '1.65rem', color: '#FFFFFF' }}>
            {latest.ch?.name ?? latest.p.character_id}
          </h2>
          <div className="txt-outline" style={{ fontSize: '1.2rem', color: '#FFE98A' }}>
            {latest.scoreLabel}
          </div>
          <div style={{ fontSize: '0.88rem', fontWeight: 700, opacity: 0.92 }}>
            {latest.timeLabel}
          </div>
          {latest.gainLabel && (
            <span className="pill" style={{ alignSelf: 'center', background: '#0A1428', color: '#42C97D', fontSize: '0.88rem' }}>
              {latest.gainLabel}
            </span>
          )}
        </div>
      )}

      {/* 3-step podium once top 3 revealed on Final Ceremony */}
      {kind === 'final' && isWinner && ordered.length >= 3 && (
        <div
          className="toy-card"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1.15fr 1fr',
            gap: 6,
            alignItems: 'end',
            paddingTop: 18,
          }}
        >
          {[ordered[1], ordered[0], ordered[2]].map((item, i) => {
            const heights = [92, 128, 72];
            const colors = ['#94a3b8', '#f4c430', '#cd7f32'];
            const medals = ['🥈', '🥇', '🥉'];
            return (
              <div key={item.p.id} className="col center" style={{ gap: 4 }}>
                <img
                  src={portraitUrl(item.p.character_id)}
                  alt={item.ch?.short_name ?? ''}
                  style={{ inlineSize: i === 1 ? 64 : 50, blockSize: i === 1 ? 64 : 50, borderRadius: '50%', border: '3px solid #0A1428', background: item.ch?.color }}
                />
                <strong style={{ fontSize: '0.78rem' }}>{item.ch?.short_name}</strong>
                <div
                  style={{
                    blockSize: heights[i],
                    borderRadius: '14px 14px 8px 8px',
                    border: '3px solid #0A1428',
                    background: `linear-gradient(180deg, ${colors[i]}, #0A1428)`,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: 'var(--cb-font-display)',
                  }}
                >
                  <span style={{ fontSize: '1.35rem' }}>{medals[i]}</span>
                  <span>{item.p.premio}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Already revealed list */}
      {visible.length > 0 && (
        <div className="col" style={{ gap: 5 }}>
          {visible.map((item) => (
            <div
              key={item.p.id}
              className="row"
              style={{
                background: 'rgba(6, 15, 34, 0.78)',
                border: `2px solid ${item.pos === 1 ? '#FFE98A' : 'rgba(255,255,255,0.16)'}`,
                borderRadius: 12,
                padding: '6px 10px',
              }}
            >
              <strong style={{ inlineSize: 26, color: '#FFE98A' }}>{item.pos}°</strong>
              <img
                src={portraitUrl(item.p.character_id)}
                alt=""
                style={{ inlineSize: 30, blockSize: 30, borderRadius: '50%', border: '2px solid #0A1428', background: item.ch?.color }}
              />
              <span className="grow" style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                {item.ch?.short_name}
              </span>
              <span style={{ fontSize: '0.8rem', color: '#FFE98A', fontWeight: 700 }}>
                {item.gainLabel || item.scoreLabel}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
