import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Confetti } from './Confetti';
import { avatarUrl, portraitUrl, splashUrl } from '../lib/constants';
import { haptics } from '../lib/haptics';
import { locCharacter, locMangaSpec, useLang } from '../lib/i18n';
import { sfx } from '../lib/sfx';
import type { Character, CharacterId, Player, PowerEvent } from '../lib/types';

interface MangaSequenceProps {
  event: PowerEvent;
  players: Player[];
  characters: Character[];
  manaThreshold?: number;
  isMaster?: boolean;
  exitLabel?: string;
  previewBadge?: string;
  onFinish?: () => void;
  onMasterExit?: () => void;
}

/**
 * Sequenza animata Shonen Manga a 4 atti (~8.4 s) differenziata per ciascuno dei 7 personaggi:
 * - grido di battaglia unico (`spec.cry` + `spec.subCry`)
 * - effetto sonoro firmato (`sfx.powerSignature(motif)`)
 * - animazione / SVG tematico unico per ogni potere
 * - failsafe temporale indipendente (10.2 s) + pulsante CHIUDI immediato per il Master
 */
export function MangaSequence({
  event,
  players,
  characters,
  manaThreshold = 10,
  isMaster = false,
  exitLabel,
  previewBadge,
  onFinish,
  onMasterExit,
}: MangaSequenceProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const cutinRef = useRef<HTMLDivElement | null>(null);
  const chargePortraitRef = useRef<HTMLDivElement | null>(null);
  const splashRef = useRef<HTMLDivElement | null>(null);
  const speedRef = useRef<SVGSVGElement | null>(null);
  const motifRef = useRef<HTMLDivElement | null>(null);
  const shockRef = useRef<HTMLDivElement | null>(null);
  const bannerRef = useRef<HTMLDivElement | null>(null);
  const cryRef = useRef<HTMLDivElement | null>(null);
  const onomRef = useRef<HTMLDivElement | null>(null);
  const deltasRef = useRef<HTMLDivElement | null>(null);
  const flashRef = useRef<HTMLDivElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [burstOn, setBurstOn] = useState(false);
  const [phaseStep, setPhaseStep] = useState<1 | 2 | 3>(1);

  const { lang, t } = useLang();
  const caster = players.find((p) => p.id === event.caster_id);
  const rawCasterChar = characters.find((c) => c.id === event.power_id);
  const casterChar = rawCasterChar ? locCharacter(rawCasterChar, lang, manaThreshold) : undefined;
  const effId: CharacterId = event.copied_power ?? event.power_id;
  const rawEffChar = characters.find((c) => c.id === effId);
  const effChar = rawEffChar ? locCharacter(rawEffChar, lang, manaThreshold) : undefined;
  const spec = locMangaSpec(effId, lang);
  const hasSplashAsset = effId !== 'humberto';

  const onFinishRef = useRef(onFinish);
  const doneRef = useRef(false);
  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    setImgFailed(!hasSplashAsset);
    setBurstOn(false);
    setPhaseStep(1);
    doneRef.current = false;
  }, [event.id, effId, hasSplashAsset]);

  const triggerManualClose = () => {
    doneRef.current = true;
    if (onMasterExit) {
      onMasterExit();
    } else {
      onFinishRef.current?.();
    }
  };

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const finishOnce = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      onFinishRef.current?.();
    };

    // Hard wall-clock failsafe so backgrounded/throttled mobile tabs never hang power_playing
    const failsafeId = window.setTimeout(finishOnce, reduce ? 3800 : 11200);
    const step2Id = window.setTimeout(() => setPhaseStep(2), reduce ? 900 : 2800);
    const step3Id = window.setTimeout(() => setPhaseStep(3), reduce ? 1800 : 5800);

    sfx.powerCharge();
    haptics.medium();

    if (reduce) {
      setBurstOn(true);
      const t = window.setTimeout(finishOnce, 3400);
      return () => {
        window.clearTimeout(t);
        window.clearTimeout(step2Id);
        window.clearTimeout(step3Id);
        window.clearTimeout(failsafeId);
      };
    }

    const tl = gsap.timeline({ onComplete: finishOnce });
    const m = spec.motif;

    // === ACT 1 (0.0–1.8s): Cut-in with unique character battle cry & charging portrait ===
    if (cutinRef.current) {
      tl.fromTo(
        cutinRef.current,
        { xPercent: -120, opacity: 0, skewX: m === 'digital' ? 0 : -10 },
        { xPercent: 0, opacity: 1, skewX: m === 'digital' ? 0 : -10, duration: 0.42, ease: 'expo.out' },
        0,
      ).to(cutinRef.current, { opacity: 0, yPercent: -40, duration: 0.35, ease: 'power2.in' }, 1.5);
    }

    if (chargePortraitRef.current) {
      if (m === 'fire') {
        tl.fromTo(
          chargePortraitRef.current,
          { scale: 0.2, rotation: -540, opacity: 0 },
          { scale: 1.08, rotation: 0, opacity: 1, duration: 0.72, ease: 'back.out(1.8)' },
          0.08,
        ).to(chargePortraitRef.current, { scale: 2.2, rotation: 180, opacity: 0, duration: 0.38, ease: 'power2.in' }, 1.48);
      } else if (m === 'tropical') {
        tl.fromTo(
          chargePortraitRef.current,
          { scale: 0.4, y: 60, opacity: 0 },
          { scale: 1.05, y: 0, opacity: 1, duration: 0.45, ease: 'back.out(2)' },
          0.08,
        )
          .to(chargePortraitRef.current, { rotation: -12, x: -16, duration: 0.22, ease: 'sine.inOut' })
          .to(chargePortraitRef.current, { rotation: 12, x: 16, duration: 0.22, ease: 'sine.inOut' })
          .to(chargePortraitRef.current, { rotation: -10, x: -12, duration: 0.22, ease: 'sine.inOut' })
          .to(chargePortraitRef.current, { scale: 2, opacity: 0, duration: 0.3, ease: 'power2.in' }, 1.5);
      } else if (m === 'digital') {
        tl.fromTo(
          chargePortraitRef.current,
          { scale: 0.7, opacity: 0, x: -18 },
          { scale: 1.05, opacity: 1, x: 18, duration: 0.14, ease: 'steps(2)' },
          0.08,
        )
          .to(chargePortraitRef.current, { x: -12, duration: 0.08 })
          .to(chargePortraitRef.current, { x: 8, duration: 0.08 })
          .to(chargePortraitRef.current, { x: 0, scale: 1.15, duration: 0.8 })
          .to(chargePortraitRef.current, { scaleY: 0.08, scaleX: 2.2, opacity: 0, duration: 0.25 }, 1.52);
      } else {
        tl.fromTo(
          chargePortraitRef.current,
          { scale: 0.35, rotation: m === 'koala' ? 20 : -28, opacity: 0 },
          { scale: 1.06, rotation: 0, opacity: 1, duration: 0.55, ease: 'back.out(2)' },
          0.1,
        )
          .to(chargePortraitRef.current, { scale: 1.24, duration: 0.72, ease: 'power1.inOut' }, 0.65)
          .to(chargePortraitRef.current, { scale: 2.1, opacity: 0, duration: 0.34, ease: 'power2.in' }, 1.48);
      }
    }

    // === ACT 2 (1.8–4.2s): Full 2D Manga Card Slam + Signature Audio ===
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
        m === 'arrow'
          ? { scale: 1.55, x: 80, y: -60, opacity: 0 }
          : m === 'digital'
            ? { scale: 1.25, opacity: 0, skewX: 12 }
            : { scale: 1.48, opacity: 0, rotateY: -32 },
        {
          scale: 1,
          x: 0,
          y: 0,
          skewX: 0,
          opacity: 1,
          rotateY: 0,
          duration: 0.62,
          ease: 'expo.out',
          onStart: () => sfx.powerSignature(m),
        },
        1.8,
      );
    }
    if (speedRef.current) {
      tl.fromTo(
        speedRef.current,
        { opacity: 0, scale: 0.7, rotation: 0 },
        { opacity: 0.58, scale: 1.12, rotation: m === 'fire' || m === 'sun' ? 95 : 32, duration: 2.4, ease: 'none' },
        1.85,
      );
    }
    if (bannerRef.current) {
      tl.fromTo(
        bannerRef.current,
        { xPercent: -125, opacity: 0 },
        { xPercent: 0, opacity: 1, duration: 0.45, ease: 'back.out(1.6)' },
        2.12,
      );
    }
    if (cryRef.current) {
      tl.fromTo(
        cryRef.current,
        { scale: 0.5, y: 24, opacity: 0 },
        { scale: 1, y: 0, opacity: 1, duration: 0.38, ease: 'back.out(2)' },
        2.45,
      );
    }

    // Character-specific animated SVG motif choreography
    if (motifRef.current) {
      const items = motifRef.current.querySelectorAll('.motif-anim');
      if (m === 'arrow' && items.length > 0) {
        tl.fromTo(
          items,
          { x: -340, y: -200, opacity: 0 },
          { x: 340, y: 200, opacity: 1, duration: 0.48, stagger: 0.28, ease: 'power3.in' },
          2.05,
        );
      } else if (m === 'koala' && items.length >= 2) {
        tl.fromTo(items[0], { xPercent: -110, opacity: 0 }, { xPercent: -10, opacity: 0.92, duration: 0.65, ease: 'expo.out' }, 2.1)
          .fromTo(items[1], { xPercent: 110, opacity: 0 }, { xPercent: 10, opacity: 0.92, duration: 0.65, ease: 'expo.out' }, 2.1)
          .to(items, { xPercent: 0, duration: 0.28, ease: 'power4.in' }, 3.85);
      } else if (m === 'ribbon' && items.length > 0) {
        tl.fromTo(
          items,
          { strokeDashoffset: 900, opacity: 0.95 },
          { strokeDashoffset: 0, duration: 1.5, stagger: 0.2, ease: 'power2.inOut' },
          2.05,
        );
      } else if (m === 'sun' && items.length > 0) {
        tl.fromTo(
          items[0],
          { rotation: 0, scale: 0.6, opacity: 0 },
          { rotation: 180, scale: 1.15, opacity: 0.85, duration: 2.8, ease: 'power1.out' },
          1.9,
        );
        if (items[1]) {
          tl.fromTo(items[1], { rotation: 0 }, { rotation: -720, duration: 2.8, ease: 'power2.inOut' }, 1.9);
        }
      } else if (m === 'fire' && items.length > 0) {
        tl.fromTo(
          items[0],
          { rotation: 0, scale: 0.4, opacity: 0 },
          { rotation: 540, scale: 1.25, opacity: 0.88, duration: 2.6, ease: 'power2.out' },
          1.95,
        );
      } else if (m === 'digital' && items.length > 0) {
        tl.fromTo(
          items,
          { scale: 0.2, opacity: 0, y: 20 },
          { scale: 1, opacity: 0.92, y: 0, duration: 0.28, stagger: 0.14, ease: 'back.out(2)' },
          2.05,
        );
      }
    }

    // Distinct screen-shake feel
    if (rootRef.current) {
      if (m === 'digital') {
        tl.to(rootRef.current, { x: -12, duration: 0.04 }, 1.95)
          .to(rootRef.current, { x: 12, duration: 0.04 })
          .to(rootRef.current, { x: -8, duration: 0.04 })
          .to(rootRef.current, { x: 8, duration: 0.04 })
          .to(rootRef.current, { x: 0, duration: 0.05 });
      } else if (m !== 'ribbon' && m !== 'tropical') {
        tl.to(rootRef.current, { x: -10, y: 5, duration: 0.06 }, 1.95)
          .to(rootRef.current, { x: 10, y: -5, duration: 0.06 })
          .to(rootRef.current, { x: -6, y: 3, duration: 0.06 })
          .to(rootRef.current, { x: 6, y: -3, duration: 0.06 })
          .to(rootRef.current, { x: 0, y: 0, duration: 0.08 });
      }
    }

    // === ACT 3 (4.2–6.0s): Impact Onomatopoeia & Shockwave ===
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
        { scale: 1.08, rotation: -6, opacity: 1, duration: 0.45, ease: 'back.out(2.4)' },
        4.12,
      ).to(onomRef.current, { scale: 1, duration: 0.25, ease: 'power1.out' }, 4.58);
    }
    if (rootRef.current) {
      tl.to(rootRef.current, { x: -8, y: 4, duration: 0.06 }, 4.22)
        .to(rootRef.current, { x: 8, y: -4, duration: 0.06 })
        .to(rootRef.current, { x: 0, y: 0, duration: 0.08 });
    }

    // === ACT 4 (5.6–8.4s): Outcome Summary & Staggered Deltas ===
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
          { scale: 1, opacity: 1, y: 0, duration: 0.34, stagger: 0.11, ease: 'back.out(2)' },
          5.85,
        );
      }
    }

    // Hold final card briefly so STEP 3/3 BEFORE -> AFTER table is clearly readable (~9.6s total)
    tl.to({}, { duration: 3.45 });

    return () => {
      window.clearTimeout(step2Id);
      window.clearTimeout(step3Id);
      window.clearTimeout(failsafeId);
      tl.kill();
    };
  }, [event.id, spec.motif]);

  const deltas = event.result?.deltas ?? {};
  const deltaEntries = Object.entries(deltas).map(([pid, d]) => {
    const p = players.find((x) => x.id === pid);
    const ch = p ? characters.find((c) => c.id === p.character_id) : undefined;
    return { pid, ch, d };
  });
  const impacts = Array.isArray(event.result?.impacts) ? event.result!.impacts! : [];
  const targetPlayers = (event.targets ?? [])
    .map((tid) => {
      const p = players.find((x) => x.id === tid);
      const ch = p ? characters.find((c) => c.id === p.character_id) : undefined;
      return ch ? { tid, ch } : null;
    })
    .filter((x): x is { tid: string; ch: Character } => x !== null);

  const m = spec.motif;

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

      {previewBadge && (
        <div
          className="pill"
          style={{
            position: 'absolute',
            top: 'max(10px, env(safe-area-inset-top, 0px))',
            left: 10,
            zIndex: 45,
            background: '#7C3AED',
            borderColor: '#FFE98A',
            color: '#FFE98A',
            fontSize: '0.68rem',
            fontWeight: 900,
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
            maxInlineSize: 'calc(100% - 125px)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {previewBadge}
        </div>
      )}

      {/* Master-only unmistakable top-right skip button */}
      {isMaster && (
        <button
          type="button"
          onClick={triggerManualClose}
          className="pill"
          style={{
            position: 'absolute',
            top: 'max(10px, env(safe-area-inset-top, 0px))',
            right: 10,
            zIndex: 30,
            minBlockSize: 40,
            paddingInline: 12,
            background: '#0A1428',
            borderColor: '#FFE98A',
            color: '#FFE98A',
            fontSize: '0.76rem',
            cursor: 'pointer',
          }}
        >
          ⏭️ {t('CHIUDI', 'CLOSE')}
        </button>
      )}

      {/* ACT 1: Character-unique battle cry cut-in bar */}
      <div
        ref={cutinRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: '17%',
          left: -14,
          right: -14,
          zIndex: 7,
          padding: '11px 16px',
          background: `linear-gradient(90deg, ${spec.accentA}, ${spec.accentB}, ${spec.accentA})`,
          borderTop: '4px solid #fff',
          borderBottom: '4px solid #0A1428',
          textAlign: 'center',
          boxShadow: `0 0 32px ${spec.accentA}`,
          pointerEvents: 'none',
        }}
      >
        <div className="txt-outline-lg" style={{ fontSize: '1.08rem', color: '#0A1428', letterSpacing: '0.04em' }}>
          {spec.cry}
        </div>
      </div>

      {/* ACT 1: Charging Caster Portrait */}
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
            className={m === 'tropical' ? 'manga-salsa-sway' : undefined}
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
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              background: `radial-gradient(circle at 50% 42%, ${spec.accentB} 0%, ${spec.accentA} 44%, ${spec.bgDark} 100%)`,
            }}
          >
            {/* Humberto Caribbean prism + copied power badge */}
            <div className={m === 'tropical' ? 'manga-salsa-sway' : undefined} style={{ position: 'relative' }}>
              <img
                src={avatarUrl(event.power_id)}
                alt={casterChar?.name ?? event.power_id}
                style={{
                  inlineSize: '66%',
                  maxInlineSize: 280,
                  marginInline: 'auto',
                  display: 'block',
                  objectFit: 'contain',
                  filter: 'drop-shadow(0 14px 26px rgba(0,0,0,0.65))',
                }}
              />
              {event.copied_power && (
                <div
                  className="pill"
                  style={{
                    position: 'absolute',
                    bottom: -8,
                    right: 12,
                    background: '#0A1428',
                    border: '3px solid #FFE98A',
                    padding: '4px 9px',
                  }}
                >
                  <img src={portraitUrl(event.copied_power)} alt="" style={{ inlineSize: 28, blockSize: 28, borderRadius: '50%' }} />
                  <span style={{ color: '#FFE98A', fontSize: '0.72rem' }}>COPIA {effChar?.short_name}!</span>
                </div>
              )}
            </div>
          </div>
        )}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(180deg, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.08) 38%, rgba(0,0,0,0.22) 66%, rgba(0,0,0,0.92) 100%)',
          }}
        />
      </div>

      {/* CHARACTER-UNIQUE SVG/MOTION MOTIF LAYER */}
      <div
        ref={motifRef}
        aria-hidden="true"
        style={{ position: 'absolute', inset: 0, zIndex: 3, pointerEvents: 'none', overflow: 'clip' }}
      >
        {m === 'fire' && (
          <>
            <svg viewBox="0 0 380 680" className="motif-anim" style={{ position: 'absolute', inset: 0, inlineSize: '100%', blockSize: '100%', opacity: 0 }}>
              <defs>
                <radialGradient id="fireVortex" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#FFE98A" stopOpacity="0.55" />
                  <stop offset="55%" stopColor="#FF5722" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#2B0909" stopOpacity="0" />
                </radialGradient>
              </defs>
              <circle cx="190" cy="340" r="190" fill="url(#fireVortex)" />
              {Array.from({ length: 8 }, (_, i) => (
                <path
                  key={i}
                  d="M190,340 Q260,220 190,120"
                  fill="none"
                  stroke={i % 2 === 0 ? '#FFD166' : '#FF5722'}
                  strokeWidth="7"
                  strokeLinecap="round"
                  transform={`rotate(${i * 45} 190 340)`}
                  opacity="0.72"
                />
              ))}
            </svg>
            {Array.from({ length: 10 }, (_, i) => (
              <span
                key={i}
                className="manga-ember-rise"
                style={{
                  position: 'absolute',
                  bottom: 100 + (i % 3) * 40,
                  left: `${8 + i * 9}%`,
                  fontSize: i % 2 === 0 ? '1.35rem' : '0.95rem',
                  animationDelay: `${i * 0.18}s`,
                }}
              >
                {i % 2 === 0 ? '🔥' : '✨'}
              </span>
            ))}
          </>
        )}

        {m === 'koala' && (
          <>
            <div
              className="motif-anim"
              style={{
                position: 'absolute',
                top: '28%',
                left: 0,
                fontSize: '5.5rem',
                filter: 'drop-shadow(0 0 18px #E040FB)',
                opacity: 0,
              }}
            >
              🦾
            </div>
            <div
              className="motif-anim"
              style={{
                position: 'absolute',
                top: '28%',
                right: 0,
                fontSize: '5.5rem',
                transform: 'scaleX(-1)',
                filter: 'drop-shadow(0 0 18px #FF4D8D)',
                opacity: 0,
              }}
            >
              🦾
            </div>
            {Array.from({ length: 7 }, (_, i) => (
              <span
                key={i}
                className="manga-float-heart"
                style={{
                  position: 'absolute',
                  bottom: 120 + (i % 3) * 50,
                  left: `${12 + i * 12}%`,
                  fontSize: i % 2 === 0 ? '1.5rem' : '1.15rem',
                  animationDelay: `${i * 0.25}s`,
                }}
              >
                {i % 3 === 0 ? '👻' : i % 2 === 0 ? '💜' : '🐨'}
              </span>
            ))}
          </>
        )}

        {m === 'arrow' && (
          <svg viewBox="0 0 380 680" style={{ position: 'absolute', inset: 0, inlineSize: '100%', blockSize: '100%' }}>
            {[160, 320, 480].map((y, idx) => (
              <g key={y} className="motif-anim" opacity="0">
                <line x1="-180" y1={y - 120} x2="120" y2={y + 60} stroke="#7BDFF2" strokeWidth={idx === 1 ? 12 : 7} strokeLinecap="round" />
                <polygon points={`135,${y + 68} 96,${y + 68} 116,${y + 38}`} fill="#FFFFFF" />
              </g>
            ))}
          </svg>
        )}

        {m === 'ribbon' && (
          <svg viewBox="0 0 380 680" style={{ position: 'absolute', inset: 0, inlineSize: '100%', blockSize: '100%' }}>
            <path
              className="motif-anim"
              d="M-20,160 C110,40 270,300 400,140"
              fill="none"
              stroke="#00BFA5"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray="900"
              strokeDashoffset="900"
            />
            <path
              className="motif-anim"
              d="M400,360 C240,220 140,480 -20,340"
              fill="none"
              stroke="#F4D35E"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray="900"
              strokeDashoffset="900"
            />
            <path
              className="motif-anim"
              d="M-20,520 C120,420 260,600 400,480"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray="900"
              strokeDashoffset="900"
            />
          </svg>
        )}

        {m === 'digital' && (
          <>
            <div
              className="manga-scanlines"
              style={{
                position: 'absolute',
                inset: 0,
                backgroundImage:
                  'repeating-linear-gradient(0deg, rgba(0,176,255,0.12) 0px 2px, transparent 2px 8px)',
              }}
            />
            {[
              { top: '20%', left: '6%', text: '0101 ERR::EXTREME' },
              { top: '34%', right: '6%', text: 'CPU 999% ⚡' },
              { top: '48%', left: '10%', text: 'QUIZ.LOAD(MAX)' },
              { top: '58%', right: '8%', text: '11001011 // SHOT' },
            ].map((win, idx) => (
              <div
                key={idx}
                className="motif-anim"
                style={{
                  position: 'absolute',
                  top: win.top,
                  left: win.left,
                  right: win.right,
                  padding: '5px 8px',
                  borderRadius: 6,
                  border: '2px solid #90E0EF',
                  background: 'rgba(4,25,46,0.88)',
                  color: '#7BDFF2',
                  fontFamily: 'monospace',
                  fontWeight: 700,
                  fontSize: '0.7rem',
                  boxShadow: '0 0 12px #00B0FF',
                  opacity: 0,
                }}
              >
                {win.text}
              </div>
            ))}
          </>
        )}

        {m === 'sun' && (
          <svg viewBox="0 0 380 680" style={{ position: 'absolute', inset: 0, inlineSize: '100%', blockSize: '100%' }}>
            <g className="motif-anim" transform="translate(190 320)" opacity="0">
              {Array.from({ length: 12 }, (_, i) => (
                <polygon
                  key={i}
                  points="0,-40 16,-220 -16,-220"
                  fill={i % 2 === 0 ? '#FFE66D' : '#FFB300'}
                  opacity="0.48"
                  transform={`rotate(${i * 30})`}
                />
              ))}
            </g>
            <g className="motif-anim" transform="translate(190 320)">
              <circle r="76" fill="none" stroke="#FFE66D" strokeWidth="5" strokeDasharray="10 8" opacity="0.7" />
              <line x1="0" y1="0" x2="0" y2="-56" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" />
              <line x1="0" y1="0" x2="36" y2="18" stroke="#D62839" strokeWidth="5" strokeLinecap="round" />
            </g>
          </svg>
        )}

        {m === 'tropical' && (
          <>
            {Array.from({ length: 8 }, (_, i) => (
              <span
                key={i}
                className="manga-ember-rise"
                style={{
                  position: 'absolute',
                  bottom: 90 + (i % 3) * 45,
                  left: `${8 + i * 11}%`,
                  fontSize: '1.6rem',
                  animationDelay: `${i * 0.2}s`,
                }}
              >
                {i % 3 === 0 ? '🌴' : i % 2 === 0 ? '🎶' : '💃'}
              </span>
            ))}
          </>
        )}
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
          top: '14%',
          right: 10,
          zIndex: 3,
          writingMode: 'vertical-rl',
          fontSize: '3.6rem',
          fontWeight: 900,
          color: 'rgba(255,255,255,0.28)',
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

      {/* Top banner with 3-step indicator + power name + unique battle cry pill */}
      <div className="col" style={{ position: 'relative', zIndex: 5, inlineSize: '100%', gap: 6, marginTop: previewBadge ? 44 : 0 }}>
        <div
          className="row"
          style={{
            justifyContent: 'center',
            gap: 5,
            background: 'rgba(10, 14, 28, 0.9)',
            border: '2px solid rgba(255,233,138,0.65)',
            borderRadius: 99,
            padding: '4px 8px',
            alignSelf: 'center',
            maxInlineSize: previewBadge ? '96%' : '82%',
            flexWrap: 'wrap',
          }}
        >
          {([
            [1, t('1/3 CHI ATTACCA', '1/3 ATTACKER')],
            [2, t('2/3 EFFETTO', '2/3 EFFECT')],
            [3, t('3/3 PRIMA → DOPO', '3/3 BEFORE → AFTER')],
          ] as const).map(([n, lbl]) => (
            <span
              key={n}
              style={{
                fontSize: '0.62rem',
                fontWeight: 900,
                padding: '2px 7px',
                borderRadius: 99,
                background: phaseStep === n ? '#FFE98A' : 'transparent',
                color: phaseStep === n ? '#0A1428' : '#BDD2EE',
                whiteSpace: 'nowrap',
              }}
            >
              {lbl}
            </span>
          ))}
        </div>
        <div ref={bannerRef} className="manga-banner" style={{ opacity: 0 }}>
          <div className="manga-banner-text">
            <div style={{ fontSize: '0.78rem', fontWeight: 800, color: spec.accentB, letterSpacing: '0.09em' }}>
              ⚡ {casterChar?.name ?? caster?.character_id}
              {event.copied_power ? ` ${t('COPIA', 'COPIES')} ${effChar?.name}!` : ''}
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
            {phaseStep === 1 && effChar?.power_desc && (
              <div style={{ fontSize: '0.72rem', color: '#E6F0FF', marginTop: 3, lineHeight: 1.2 }}>
                {effChar.power_desc}
              </div>
            )}
          </div>
        </div>

        {/* STEP 2/3 Visual Caster -> Target action badge */}
        {phaseStep >= 2 && targetPlayers.length > 0 && (
          <div
            className="row"
            style={{
              alignSelf: 'center',
              gap: 6,
              background: 'rgba(10, 14, 28, 0.92)',
              border: `2.5px solid ${spec.accentB}`,
              borderRadius: 99,
              padding: '4px 10px',
              flexWrap: 'wrap',
              justifyContent: 'center',
            }}
          >
            <img src={portraitUrl(event.power_id)} alt="" style={{ inlineSize: 24, blockSize: 24, borderRadius: '50%' }} />
            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#FFE98A' }}>{casterChar?.short_name}</span>
            <span style={{ fontSize: '0.9rem', color: spec.accentB }}>➜</span>
            {targetPlayers.map(({ tid, ch }) => (
              <span key={tid} className="row" style={{ gap: 3, fontSize: '0.72rem', fontWeight: 800 }}>
                <img src={portraitUrl(ch.id)} alt="" style={{ inlineSize: 22, blockSize: 22, borderRadius: '50%' }} />
                <span>{ch.short_name}</span>
              </span>
            ))}
          </div>
        )}

        <div
          ref={cryRef}
          className="pill"
          style={{
            alignSelf: 'center',
            background: spec.accentA,
            color: ['marco', 'angelo', 'salvatore'].includes(effId) ? '#0A1428' : '#FFFFFF',
            border: '2.5px solid #FFFFFF',
            fontSize: '0.76rem',
            padding: '4px 12px',
            boxShadow: `0 0 18px ${spec.accentB}`,
            opacity: 0,
            textAlign: 'center',
          }}
        >
          “{spec.cry}”
        </div>
      </div>

      {/* ACT 3: Giant impact onomatopoeia */}
      <div
        ref={onomRef}
        className="txt-outline-lg center"
        style={{
          position: 'relative',
          zIndex: 5,
          marginTop: 'auto',
          marginBottom: 12,
          fontSize: '2.7rem',
          color: spec.accentB,
          textShadow: `4px 4px 0 #000, 0 0 28px ${spec.accentA}`,
          letterSpacing: '0.06em',
          opacity: 0,
        }}
      >
        {spec.subCry}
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
              fontSize: '0.94rem',
              boxShadow: `0 0 20px ${spec.accentA}88`,
            }}
          >
            {event.result.summary}
          </div>
        )}

        {impacts.length > 0 ? (
          <div
            className="col"
            style={{
              gap: 5,
              background: 'rgba(6, 12, 26, 0.94)',
              border: '2.5px solid #FFE98A',
              borderRadius: 14,
              padding: '8px 10px',
            }}
          >
            <div className="center" style={{ fontSize: '0.68rem', fontWeight: 900, color: '#FFE98A', letterSpacing: '0.06em' }}>
              {t('CONSEGUENZE (PRIMA → DOPO)', 'CONSEQUENCES (BEFORE → AFTER)')}
            </div>
            {impacts.map((imp) => {
              const ch = characters.find((c) => c.id === imp.character_id);
              const premChanged = imp.premio_before !== imp.premio_after;
              const manaChanged = imp.mana_before !== imp.mana_after;
              return (
                <div
                  key={`${imp.player_id}-${imp.role}`}
                  className="row-between manga-delta-pill"
                  style={{
                    gap: 6,
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    background: 'rgba(255,255,255,0.06)',
                    borderRadius: 10,
                    padding: '4px 8px',
                  }}
                >
                  <div className="row" style={{ gap: 5, minInlineSize: 0 }}>
                    <img src={portraitUrl(imp.character_id)} alt="" style={{ inlineSize: 22, blockSize: 22, borderRadius: '50%' }} />
                    <span>{ch?.short_name ?? imp.character_id}</span>
                  </div>
                  <div className="row" style={{ gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    {premChanged && (
                      <span style={{ color: imp.premio_after > imp.premio_before ? '#42c97d' : '#ff6b6b' }}>
                        🎁 {imp.premio_before}→{imp.premio_after}
                      </span>
                    )}
                    {manaChanged && (
                      <span style={{ color: imp.mana_after > imp.mana_before ? '#7BDFF2' : '#ff9aa2' }}>
                        ⚡ {imp.mana_before}→{imp.mana_after}
                      </span>
                    )}
                    {!premChanged && !manaChanged && (
                      <span style={{ color: '#FFE98A', fontSize: '0.7rem' }}>
                        {imp.role === 'caster' ? t('Lanciante', 'Caster') : t('Nessuna variazione', 'No change')}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : deltaEntries.length > 0 && (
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

      {/* Prominent Master-only return button always visible at the bottom */}
      {isMaster && (
        <button
          type="button"
          onClick={triggerManualClose}
          className="toy-btn toy-btn-gold"
          style={{
            position: 'relative',
            zIndex: 30,
            inlineSize: '100%',
            minBlockSize: 50,
            marginTop: 10,
            fontSize: '0.94rem',
            flexShrink: 0,
          }}
        >
          ← {exitLabel ?? t('TORNA ALLA CONSOLE MASTER', 'BACK TO HOST CONSOLE')}
        </button>
      )}
    </div>
  );
}
