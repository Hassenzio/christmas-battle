import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Confetti } from './Confetti';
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

/**
 * Sequenza animata Shonen Manga a 4 atti (~8.5 s):
 * 1) 0.0–1.8s: Cut-in diagonale + caricamento aura energetica del caster
 * 2) 1.8–4.2s: Flash + slam 3D della carta manga 2D + speed-lines rotanti + banner nome potere
 * 3) 4.2–6.0s: Onomatopea gigante + onda d'urto + coriandoli + shake impatto
 * 4) 6.0–8.5s: Scheda riepilogo + ingresso scaglionato dei delta punti di ogni giocatore
 */
export function MangaSequence({ event, players, characters, onFinish }: MangaSequenceProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const cutinRef = useRef<HTMLDivElement | null>(null);
  const chargePortraitRef = useRef<HTMLDivElement | null>(null);
  const splashRef = useRef<HTMLDivElement | null>(null);
  const speedRef = useRef<SVGSVGElement | null>(null);
  const shockRef = useRef<HTMLDivElement | null>(null);
  const bannerRef = useRef<HTMLDivElement | null>(null);
  const onomRef = useRef<HTMLDivElement | null>(null);
  const deltasRef = useRef<HTMLDivElement | null>(null);
  const flashRef = useRef<HTMLDivElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [burstOn, setBurstOn] = useState(false);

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
    setBurstOn(false);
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
    haptics.medium();

    if (reduce) {
      setBurstOn(true);
      const t = window.setTimeout(finishOnce, 3000);
      return () => window.clearTimeout(t);
    }

    const tl = gsap.timeline({ onComplete: finishOnce });

    // === ACT 1 (0.0–1.8s): Cut-in & Energy Charge ===
    if (cutinRef.current) {
      tl.fromTo(
        cutinRef.current,
        { xPercent: -120, opacity: 0, skewX: -12 },
        { xPercent: 0, opacity: 1, skewX: -12, duration: 0.4, ease: 'expo.out' },
        0,
      ).to(cutinRef.current, { opacity: 0, yPercent: -35, duration: 0.35, ease: 'power2.in' }, 1.5);
    }
    if (chargePortraitRef.current) {
      tl.fromTo(
        chargePortraitRef.current,
        { scale: 0.35, rotation: -30, opacity: 0 },
        { scale: 1.05, rotation: 0, opacity: 1, duration: 0.55, ease: 'back.out(2)' },
        0.1,
      )
        .to(chargePortraitRef.current, { scale: 1.22, duration: 0.75, ease: 'power1.inOut' }, 0.65)
        .to(chargePortraitRef.current, { scale: 2.1, opacity: 0, duration: 0.35, ease: 'power2.in' }, 1.5);
    }

    // === ACT 2 (1.8–4.2s): Full 2D Manga Card Slam ===
    if (flashRef.current) {
      tl.fromTo(
        flashRef.current,
        { opacity: 0.96 },
        { opacity: 0, duration: 0.36, ease: 'power2.out' },
        1.78,
      );
    }
    if (splashRef.current) {
      tl.fromTo(
        splashRef.current,
        { scale: 1.48, opacity: 0, rotateY: -35 },
        {
          scale: 1,
          opacity: 1,
          rotateY: 0,
          duration: 0.62,
          ease: 'expo.out',
          onStart: () => sfx.whoosh(),
        },
        1.8,
      );
    }
    if (speedRef.current) {
      tl.fromTo(
        speedRef.current,
        { opacity: 0, scale: 0.7, rotation: 0 },
        { opacity: 0.58, scale: 1.12, rotation: 36, duration: 2.4, ease: 'none' },
        1.85,
      );
    }
    if (bannerRef.current) {
      tl.fromTo(
        bannerRef.current,
        { xPercent: -125, opacity: 0 },
        { xPercent: 0, opacity: 1, duration: 0.45, ease: 'back.out(1.6)' },
        2.15,
      );
    }
    if (rootRef.current) {
      tl.to(rootRef.current, { x: -10, y: 5, duration: 0.06 }, 1.95)
        .to(rootRef.current, { x: 10, y: -5, duration: 0.06 })
        .to(rootRef.current, { x: -6, y: 3, duration: 0.06 })
        .to(rootRef.current, { x: 6, y: -3, duration: 0.06 })
        .to(rootRef.current, { x: 0, y: 0, duration: 0.08 });
    }

    // === ACT 3 (4.2–6.0s): Special Attack Onomatopoeia & Shockwave ===
    if (shockRef.current) {
      tl.fromTo(
        shockRef.current,
        { scale: 0.1, opacity: 0.95 },
        {
          scale: 2.8,
          opacity: 0,
          duration: 0.75,
          ease: 'power2.out',
          onStart: () => {
            setBurstOn(true);
            sfx.impact();
            haptics.impact();
          },
        },
        4.1,
      );
    }
    if (onomRef.current) {
      tl.fromTo(
        onomRef.current,
        { scale: 0.18, rotation: -24, opacity: 0 },
        { scale: 1.08, rotation: -7, opacity: 1, duration: 0.45, ease: 'back.out(2.4)' },
        4.12,
      ).to(onomRef.current, { scale: 1, duration: 0.25, ease: 'power1.out' }, 4.58);
    }
    if (rootRef.current) {
      tl.to(rootRef.current, { x: -9, y: 4, duration: 0.06 }, 4.22)
        .to(rootRef.current, { x: 9, y: -4, duration: 0.06 })
        .to(rootRef.current, { x: -5, y: 2, duration: 0.06 })
        .to(rootRef.current, { x: 0, y: 0, duration: 0.08 });
    }

    // === ACT 4 (6.0–8.5s): Outcome Summary & Staggered Deltas ===
    if (deltasRef.current) {
      tl.fromTo(
        deltasRef.current,
        { y: 72, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.48,
          ease: 'back.out(1.5)',
          onStart: () => sfx.reveal(),
        },
        5.55,
      );
      const pills = deltasRef.current.querySelectorAll('.manga-delta-pill');
      if (pills.length > 0) {
        tl.fromTo(
          pills,
          { scale: 0.4, opacity: 0, y: 18 },
          { scale: 1, opacity: 1, y: 0, duration: 0.34, stagger: 0.12, ease: 'back.out(2)' },
          5.85,
        );
      }
    }

    // Hold final card so everyone reads deltas clearly before closing (~8.5s total)
    tl.to({}, { duration: 2.55 });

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
        boxShadow: `inset 0 0 0 5px ${spec.accentB}, 0 0 42px ${spec.accentA}`,
        perspective: 960,
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`Potere attivato da ${casterChar?.name ?? ''}`}
    >
      <Confetti active={burstOn} />

      {/* ACT 1: Cut-in bar + Charging Caster Portrait */}
      <div
        ref={cutinRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: '18%',
          left: -12,
          right: -12,
          zIndex: 7,
          padding: '10px 16px',
          background: `linear-gradient(90deg, ${spec.accentA}, ${spec.accentB}, ${spec.accentA})`,
          borderTop: '4px solid #fff',
          borderBottom: '4px solid #0A1428',
          textAlign: 'center',
          boxShadow: `0 0 32px ${spec.accentA}`,
          pointerEvents: 'none',
        }}
      >
        <div className="txt-outline-lg" style={{ fontSize: '1.15rem', color: '#0A1428', letterSpacing: '0.08em' }}>
          ⚡ ATTIVAZIONE MANAPOWER! ⚡
        </div>
      </div>

      <div
        ref={chargePortraitRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          marginLeft: -86,
          marginTop: -86,
          inlineSize: 172,
          blockSize: 172,
          borderRadius: '50%',
          border: `6px solid ${spec.accentB}`,
          background: `radial-gradient(circle, ${spec.accentB} 0%, ${spec.accentA} 65%, #0A1428 100%)`,
          boxShadow: `0 0 44px ${spec.accentB}, 0 0 80px ${spec.accentA}`,
          zIndex: 6,
          overflow: 'clip',
          display: 'grid',
          placeItems: 'center',
          pointerEvents: 'none',
        }}
      >
        <img
          src={avatarUrl(caster?.character_id ?? event.power_id)}
          alt=""
          style={{ inlineSize: '90%', blockSize: '90%', objectFit: 'contain' }}
        />
      </div>

      {/* ACT 2: Full-bleed manga card splash */}
      <div
        ref={splashRef}
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 1,
          overflow: 'clip',
          opacity: 0,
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
                inlineSize: '82%',
                maxInlineSize: 350,
                objectFit: 'contain',
                filter: 'drop-shadow(0 16px 28px rgba(0,0,0,0.65)) contrast(1.1)',
              }}
            />
          </div>
        )}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(180deg, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0.06) 36%, rgba(0,0,0,0.2) 64%, rgba(0,0,0,0.9) 100%)',
          }}
        />
      </div>

      {/* Rotating radial manga speed-lines */}
      <svg
        ref={speedRef}
        viewBox="0 0 380 680"
        preserveAspectRatio="none"
        style={{
          position: 'absolute',
          inset: 0,
          inlineSize: '100%',
          blockSize: '100%',
          zIndex: 2,
          pointerEvents: 'none',
          opacity: 0,
        }}
        aria-hidden="true"
      >
        {Array.from({ length: 32 }, (_, i) => {
          const ang = (i / 32) * Math.PI * 2;
          const x1 = 190 + Math.cos(ang) * 110;
          const y1 = 340 + Math.sin(ang) * 180;
          const x2 = 190 + Math.cos(ang) * 500;
          const y2 = 340 + Math.sin(ang) * 620;
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={i % 2 === 0 ? '#FFFFFF' : spec.accentB}
              strokeWidth={i % 3 === 0 ? 4.5 : 2}
            />
          );
        })}
      </svg>

      <div className="manga-halftone" style={{ zIndex: 2 }} aria-hidden="true" />

      {/* Shockwave ring */}
      <div
        ref={shockRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          marginLeft: -90,
          marginTop: -90,
          inlineSize: 180,
          blockSize: 180,
          borderRadius: '50%',
          border: `10px solid ${spec.accentB}`,
          boxShadow: `0 0 28px ${spec.accentA}, inset 0 0 28px ${spec.accentB}`,
          zIndex: 4,
          opacity: 0,
          pointerEvents: 'none',
        }}
      />

      {/* Decorative Japanese kanji watermark */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: '13%',
          right: 10,
          zIndex: 3,
          writingMode: 'vertical-rl',
          fontSize: '3.8rem',
          fontWeight: 900,
          color: 'rgba(255,255,255,0.26)',
          textShadow: `0 0 22px ${spec.accentA}`,
          pointerEvents: 'none',
        }}
      >
        {spec.kanji}
      </div>

      {/* Single impact flash */}
      <div
        ref={flashRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background: '#fff',
          zIndex: 9,
          opacity: 0,
          pointerEvents: 'none',
        }}
      />

      {/* Top banner with power name */}
      <div ref={bannerRef} className="manga-banner" style={{ opacity: 0 }}>
        <div className="manga-banner-text">
          <div style={{ fontSize: '0.78rem', fontWeight: 800, color: spec.accentB, letterSpacing: '0.1em' }}>
            ⚡ {casterChar?.name ?? caster?.character_id}
            {event.copied_power ? ` COPIA ${effChar?.name}!` : ''}
          </div>
          <div
            className="txt-outline"
            style={{
              fontSize: '1.12rem',
              lineHeight: 1.15,
              color: '#FFFFFF',
              marginTop: 2,
            }}
          >
            {effChar?.power_name}
          </div>
        </div>
      </div>

      {/* ACT 3: Giant impact onomatopoeia */}
      <div
        ref={onomRef}
        className="txt-outline-lg"
        style={{
          position: 'relative',
          zIndex: 5,
          marginTop: 'auto',
          marginBottom: 14,
          fontSize: '3.1rem',
          color: spec.accentB,
          textShadow: `4px 4px 0 #000, 0 0 28px ${spec.accentA}`,
          letterSpacing: '0.07em',
          opacity: 0,
        }}
      >
        {spec.onomatopoeia}
      </div>

      {/* ACT 4: Bottom result card & staggered deltas */}
      <div ref={deltasRef} className="col" style={{ position: 'relative', zIndex: 6, inlineSize: '100%', gap: 8, opacity: 0 }}>
        {event.result?.summary && (
          <div
            style={{
              background: 'rgba(10, 14, 28, 0.94)',
              border: `3px solid ${spec.accentB}`,
              borderRadius: 16,
              padding: '10px 12px',
              textAlign: 'center',
              fontWeight: 700,
              fontSize: '0.96rem',
              boxShadow: `0 0 20px ${spec.accentA}88`,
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
                className="pill manga-delta-pill"
                style={{
                  background: '#0A1428',
                  border: `2.5px solid ${d.premio > 0 || d.mana > 0 ? '#42c97d' : '#ff5a69'}`,
                  padding: '5px 9px',
                }}
              >
                <img
                  src={portraitUrl(ch?.id ?? 'giovanni')}
                  alt=""
                  style={{ inlineSize: 24, blockSize: 24, borderRadius: '50%' }}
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
