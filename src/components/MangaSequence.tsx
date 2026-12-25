import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { avatarUrl, MANGA_SPECS, portraitUrl, splashUrl } from '../lib/constants';
import { haptics } from '../lib/haptics';
import { sfx } from '../lib/sfx';
import type { Character, CharacterId, Player, PowerEvent } from '../lib/types';

interface MangaSequenceProps {
  event: PowerEvent;
  players: Player[];
  characters: Character[];
  onFinish?: () => void;
}

export function MangaSequence({ event, players, characters, onFinish }: MangaSequenceProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const splashRef = useRef<HTMLDivElement | null>(null);
  const bannerRef = useRef<HTMLDivElement | null>(null);
  const onomRef = useRef<HTMLDivElement | null>(null);
  const deltasRef = useRef<HTMLDivElement | null>(null);
  const flashRef = useRef<HTMLDivElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const caster = players.find((p) => p.id === event.caster_id);
  const casterChar = characters.find((c) => c.id === event.power_id);
  const effId: CharacterId = event.copied_power ?? event.power_id;
  const effChar = characters.find((c) => c.id === effId);
  const spec = MANGA_SPECS[effId];
  const hasSplashAsset = effId !== 'humberto';

  const onFinishRef = useRef(onFinish);
  const doneRef = useRef(false);
  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    setImgFailed(!hasSplashAsset);
    doneRef.current = false;
  }, [event.id, effId, hasSplashAsset]);

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const finishOnce = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      onFinishRef.current?.();
    };
    sfx.powerCharge();
    haptics.impact();

    if (reduce) {
      const t = window.setTimeout(finishOnce, 2600);
      return () => window.clearTimeout(t);
    }

    const tl = gsap.timeline({ onComplete: finishOnce });

    // Safe single brief impact frame (never strobing >3 flashes/sec!)
    if (flashRef.current) {
      tl.fromTo(
        flashRef.current,
        { opacity: 0.92 },
        { opacity: 0, duration: 0.28, ease: 'power2.out' },
        0,
      );
    }
    if (splashRef.current) {
      tl.fromTo(
        splashRef.current,
        { scale: 1.35, opacity: 0, rotateY: -22 },
        { scale: 1, opacity: 1, rotateY: 0, duration: 0.48, ease: 'expo.out' },
        0.04,
      );
    }
    if (bannerRef.current) {
      tl.fromTo(
        bannerRef.current,
        { xPercent: -120, opacity: 0 },
        { xPercent: 0, opacity: 1, duration: 0.35, ease: 'back.out(1.4)' },
        0.22,
      );
    }
    if (onomRef.current) {
      tl.fromTo(
        onomRef.current,
        { scale: 0.2, rotation: -18, opacity: 0 },
        {
          scale: 1,
          rotation: -8,
          opacity: 1,
          duration: 0.38,
          ease: 'back.out(2)',
          onStart: () => sfx.impact(),
        },
        0.65,
      );
    }
    // Gentle impact shake on root container (2 subtle beats)
    if (rootRef.current) {
      tl.to(rootRef.current, { x: -8, y: 4, duration: 0.06 }, 0.68)
        .to(rootRef.current, { x: 8, y: -4, duration: 0.06 })
        .to(rootRef.current, { x: -4, y: 2, duration: 0.06 })
        .to(rootRef.current, { x: 0, y: 0, duration: 0.08 });
    }
    if (deltasRef.current) {
      tl.fromTo(
        deltasRef.current,
        { y: 60, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.42, ease: 'back.out(1.4)' },
        1.45,
      );
    }
    tl.to({}, { duration: 2.3 });

    return () => {
      tl.kill();
    };
  }, [event.id]);

  const deltas = event.result?.deltas ?? {};
  const deltaEntries = Object.entries(deltas).map(([pid, d]) => {
    const p = players.find((x) => x.id === pid);
    const ch = p ? characters.find((c) => c.id === p.character_id) : undefined;
    return { pid, ch, d };
  });

  return (
    <div
      ref={rootRef}
      className="manga-overlay"
      style={{
        background: spec.bgDark,
        boxShadow: `inset 0 0 0 4px ${spec.accentB}, 0 0 40px ${spec.accentA}`,
        perspective: 900,
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`Potere attivato da ${casterChar?.name ?? ''}`}
    >
      {/* Full-bleed manga splash or stylish fallback (Humberto until quota reset) */}
      <div
        ref={splashRef}
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 1,
          overflow: 'clip',
        }}
      >
        {hasSplashAsset && !imgFailed ? (
          <img
            src={splashUrl(effId)}
            alt={effChar?.name ?? effId}
            onError={() => setImgFailed(true)}
            style={{
              inlineSize: '100%',
              blockSize: '100%',
              objectFit: 'cover',
              objectPosition: 'center top',
            }}
          />
        ) : (
          <div
            style={{
              inlineSize: '100%',
              blockSize: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: `radial-gradient(circle at 50% 42%, ${spec.accentB} 0%, ${spec.accentA} 42%, ${spec.bgDark} 100%)`,
            }}
          >
            <img
              src={avatarUrl(effId)}
              alt={effChar?.name ?? effId}
              style={{
                inlineSize: '78%',
                maxInlineSize: 340,
                objectFit: 'contain',
                filter: 'drop-shadow(0 16px 28px rgba(0,0,0,0.65)) contrast(1.08)',
              }}
            />
          </div>
        )}
        {/* Dark vignette for ultra-crisp text legibility */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(180deg, rgba(0,0,0,0.68) 0%, rgba(0,0,0,0.08) 38%, rgba(0,0,0,0.22) 66%, rgba(0,0,0,0.88) 100%)',
          }}
        />
      </div>

      {/* Radial SVG manga speed-lines */}
      <svg
        viewBox="0 0 380 680"
        preserveAspectRatio="none"
        style={{ position: 'absolute', inset: 0, inlineSize: '100%', blockSize: '100%', zIndex: 2, pointerEvents: 'none', opacity: 0.45 }}
        aria-hidden="true"
      >
        {Array.from({ length: 28 }, (_, i) => {
          const ang = (i / 28) * Math.PI * 2;
          const x1 = 190 + Math.cos(ang) * 120;
          const y1 = 340 + Math.sin(ang) * 190;
          const x2 = 190 + Math.cos(ang) * 460;
          const y2 = 340 + Math.sin(ang) * 580;
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={i % 2 === 0 ? '#FFFFFF' : spec.accentB}
              strokeWidth={i % 3 === 0 ? 4 : 2}
            />
          );
        })}
      </svg>

      <div className="manga-halftone" style={{ zIndex: 2 }} aria-hidden="true" />

      {/* Decorative Japanese kanji watermark */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: '12%',
          right: 10,
          zIndex: 3,
          writingMode: 'vertical-rl',
          fontSize: '3.6rem',
          fontWeight: 900,
          color: 'rgba(255,255,255,0.22)',
          textShadow: `0 0 18px ${spec.accentA}`,
          pointerEvents: 'none',
        }}
      >
        {spec.kanji}
      </div>

      {/* Single safe impact flash */}
      <div
        ref={flashRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background: '#fff',
          zIndex: 8,
          opacity: 0,
          pointerEvents: 'none',
        }}
      />

      {/* Top banner with power name */}
      <div ref={bannerRef} className="manga-banner">
        <div className="manga-banner-text">
          <div style={{ fontSize: '0.78rem', fontWeight: 800, color: spec.accentB, letterSpacing: '0.1em' }}>
            ⚡ {casterChar?.name ?? caster?.character_id}
            {event.copied_power ? ` COPIA ${effChar?.name}!` : ''}
          </div>
          <div
            className="txt-outline"
            style={{
              fontSize: '1.08rem',
              lineHeight: 1.15,
              color: '#FFFFFF',
              marginTop: 2,
            }}
          >
            {effChar?.power_name}
          </div>
        </div>
      </div>

      {/* Impact onomatopoeia positioned over lower chest so face & spirit stay unobstructed */}
      <div
        ref={onomRef}
        className="txt-outline-lg"
        style={{
          position: 'relative',
          zIndex: 5,
          marginTop: 'auto',
          marginBottom: 14,
          fontSize: '2.8rem',
          color: spec.accentB,
          textShadow: `4px 4px 0 #000, 0 0 22px ${spec.accentA}`,
          letterSpacing: '0.06em',
        }}
      >
        {spec.onomatopoeia}
      </div>

      {/* Bottom result card & floating deltas */}
      <div ref={deltasRef} className="col" style={{ position: 'relative', zIndex: 6, inlineSize: '100%', gap: 8 }}>
        {event.result?.summary && (
          <div
            style={{
              background: 'rgba(10, 14, 28, 0.92)',
              border: `3px solid ${spec.accentB}`,
              borderRadius: 16,
              padding: '10px 12px',
              textAlign: 'center',
              fontWeight: 700,
              fontSize: '0.95rem',
            }}
          >
            {event.result.summary}
          </div>
        )}

        {deltaEntries.length > 0 && (
          <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
            {deltaEntries.map(({ pid, ch, d }) => (
              <div
                key={pid}
                className="pill"
                style={{
                  background: '#0A1428',
                  border: `2px solid ${d.premio > 0 || d.mana > 0 ? '#42c97d' : '#ff5a69'}`,
                  padding: '4px 8px',
                }}
              >
                <img
                  src={portraitUrl(ch?.id ?? 'giovanni')}
                  alt=""
                  style={{ inlineSize: 22, blockSize: 22, borderRadius: '50%' }}
                />
                <span>{ch?.short_name}</span>
                {d.premio !== 0 && (
                  <span style={{ color: d.premio > 0 ? '#42c97d' : '#ff6b6b' }}>
                    {d.premio > 0 ? `+${d.premio}` : d.premio}🎁
                  </span>
                )}
                {d.mana !== 0 && (
                  <span style={{ color: d.mana > 0 ? '#7BDFF2' : '#ff9aa2' }}>
                    {d.mana > 0 ? `+${d.mana}` : d.mana}⚡
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
