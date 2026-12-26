import { useEffect, useRef, useState } from 'react';
import { portraitUrl } from '../lib/constants';
import { LanguageToggle, locStage, useLang } from '../lib/i18n';
import { isMuted, toggleMute } from '../lib/sfx';
import type { Character, Game, MeInfo, RoundStat } from '../lib/types';

interface TopHUDProps {
  game: Game;
  me: MeInfo;
  character: Character | undefined;
  myRoundStat: RoundStat | undefined;
  connState: 'connecting' | 'live' | 'reconnecting';
  onOpenRules?: () => void;
}

const PHASE_LABEL_IT: Record<Game['phase'], string> = {
  lobby: 'IN ATTESA',
  opening_countdown: 'SLITTA!',
  opening_live: 'DECOLLO',
  opening_ceremony: 'REGALI!',
  round_intro: 'PRONTI',
  topic_pick: 'TEMA!',
  question_prep: 'SCEGLI!',
  question_live: 'IN CORSO',
  question_closed: 'CHIUSA',
  round_results: 'CLASSIFICA',
  mana_window: 'MANA!',
  power_playing: 'POTERE!',
  gift_reverse: 'GIFT REV!',
  overall_reveal: 'GENERALE',
  final_ceremony: 'PODIO!',
  finished: 'FINALE',
};

const PHASE_LABEL_EN: Record<Game['phase'], string> = {
  lobby: 'WAITING',
  opening_countdown: 'SLEIGH!',
  opening_live: 'LAUNCH!',
  opening_ceremony: 'GIFTS!',
  round_intro: 'READY',
  topic_pick: 'TOPIC!',
  question_prep: 'PICK!',
  question_live: 'LIVE',
  question_closed: 'CLOSED',
  round_results: 'RESULTS',
  mana_window: 'MANA!',
  power_playing: 'POWER!',
  gift_reverse: 'GIFT REV!',
  overall_reveal: 'OVERALL',
  final_ceremony: 'PODIUM!',
  finished: 'FINAL',
};

export function TopHUD({ game, me, character, myRoundStat, connState, onOpenRules }: TopHUDProps) {
  const { lang, t } = useLang();
  const [muted, setMuted] = useState(isMuted());
  const [popKey, setPopKey] = useState<{ premio: number; mini: number; mana: number }>({ premio: 0, mini: 0, mana: 0 });
  const prevRef = useRef({ premio: me.premio, mini: myRoundStat?.minidoni ?? 0, mana: me.mana });
  const stage = locStage(game.stage, lang);
  const PHASE_LABEL = lang === 'en' ? PHASE_LABEL_EN : PHASE_LABEL_IT;
  const threshold = Math.max(6, game.mana_threshold ?? 10);
  const grT1 = Math.max(2, game.gift_reverse_threshold ?? 4);
  const grT2 = Math.max(grT1 + 1, game.gift_reverse_t2 ?? Math.max(grT1 + 1, 8));
  const grT3 = Math.max(grT2 + 1, game.gift_reverse_t3 ?? Math.max(grT2 + 1, 12));
  const grVal = me.gift_reverse ?? 0;
  const grPct = Math.min(100, (grVal / grT3) * 100);
  const grTier = grVal >= grT3 ? 3 : grVal >= grT2 ? 2 : grVal >= grT1 ? 1 : 0;
  const grReady = grTier >= 1;
  const manaPct = Math.min(100, (me.mana / threshold) * 100);
  const manaCharged = me.mana >= threshold;
  const manaReady = me.mana >= threshold;
  const overflow = Math.max(0, me.mana - threshold);

  useEffect(() => {
    const mini = myRoundStat?.minidoni ?? 0;
    const prev = prevRef.current;
    if (me.premio !== prev.premio || mini !== prev.mini || me.mana !== prev.mana) {
      setPopKey((k) => ({
        premio: me.premio !== prev.premio ? k.premio + 1 : k.premio,
        mini: mini !== prev.mini ? k.mini + 1 : k.mini,
        mana: me.mana !== prev.mana ? k.mana + 1 : k.mana,
      }));
      prevRef.current = { premio: me.premio, mini, mana: me.mana };
    }
  }, [me.premio, me.mana, myRoundStat?.minidoni]);

  return (
    <header className="top-hud" aria-label="Stato giocatore">
      <div
        className="hud-avatar-wrap"
        style={{ background: character ? `radial-gradient(circle at 30% 25%, #fff, ${character.color})` : undefined }}
      >
        <img src={portraitUrl(me.character_id)} alt={character?.short_name ?? me.character_id} />
        <span
          className="hud-turn-dot"
          style={{
            background:
              connState === 'live'
                ? '#38f28d'
                : connState === 'reconnecting'
                  ? '#ff5a69'
                  : '#ffd166',
          }}
          title={connState === 'live' ? 'Online' : 'Riconnessione'}
        />
      </div>

      <div className="hud-stats">
        <div className="hud-row">
          <span
            className="txt-outline"
            style={{
              fontSize: '0.88rem',
              color: '#FFE98A',
              whiteSpace: 'nowrap',
              overflow: 'clip',
              textOverflow: 'ellipsis',
            }}
          >
            {character?.short_name ?? me.character_id}
          </span>
          <span
            className="pill"
            style={{
              padding: '1px 7px',
              fontSize: '0.68rem',
              background: game.phase === 'question_live' ? '#D62839' : stage.color,
            }}
          >
            {game.stage === 6 ? 'FIN' : `${lang === 'en' ? 'S' : 'T'}${game.stage}·${lang === 'en' ? 'R' : 'M'}${game.round}`} · {PHASE_LABEL[game.phase]}
          </span>
        </div>

        <div className="hud-row">
          <span key={`pr-${popKey.premio}`} className={`hud-counter ${popKey.premio > 0 ? 'hud-pop' : ''}`} title="Punti PREMIO">
            <span aria-hidden="true">🎁</span>
            <strong>{me.premio}</strong>
          </span>
          <span key={`mi-${popKey.mini}`} className={`hud-counter ${popKey.mini > 0 ? 'hud-pop' : ''}`} style={{ color: grReady ? '#FFE98A' : undefined }} title={`GIFT REVERSE (${grT1}/${grT2}/${grT3})`}>
            <span aria-hidden="true">🔄</span>
            <strong>{Number(grVal).toLocaleString(lang === 'en' ? 'en-US' : 'it-IT')}</strong>
            <span style={{ fontSize: '0.6rem', opacity: 0.85 }}>/{grT3}{grTier > 0 ? ` S${grTier}` : ''}</span>
          </span>
          <span
            key={`ma-${popKey.mana}`}
            className={`hud-counter ${popKey.mana > 0 ? 'hud-pop' : ''}`}
            style={{ color: manaReady ? '#FFE98A' : manaCharged ? '#7BDFF2' : undefined }}
            title="Punti MANA POWER"
          >
            <span aria-hidden="true">⚡</span>
            <strong>{me.mana}</strong>
            {overflow > 0 && (
              <span style={{ fontSize: '0.68rem', color: '#FFE98A' }}>(+{overflow})</span>
            )}
          </span>
        </div>

        <div className="row" style={{ gap: 4 }}>
          <div className={`mana-bar ${manaReady ? 'ready' : ''}`} style={{ flex: 1 }} role="progressbar" aria-valuenow={Math.min(threshold, me.mana)} aria-valuemin={0} aria-valuemax={threshold} aria-label={`MANA (${threshold})`}>
            <div className={`mana-bar-fill ${manaCharged ? 'charged' : ''}`} style={{ inlineSize: `${manaPct}%` }} />
          </div>
          <div
            className={`mana-bar ${grReady ? 'ready' : ''}`}
            style={{ flex: 1, position: 'relative' }}
            role="progressbar"
            aria-valuenow={Math.min(grT3, grVal)}
            aria-valuemin={0}
            aria-valuemax={grT3}
            aria-label={`GIFT REVERSE (${grT1}/${grT2}/${grT3})`}
            title={`GIFT REVERSE ${grVal} — ${grT1} / ${grT2} / ${grT3}`}
          >
            <div
              className="mana-bar-fill"
              style={{
                inlineSize: `${grPct}%`,
                background: grReady
                  ? 'linear-gradient(90deg, #ff5a69, #FFE98A, #42c97d)'
                  : 'linear-gradient(90deg, #2A9D5C, #FFE98A)',
              }}
            />
            {/* Milestone ticks for Tier 1 & Tier 2 */}
            <span
              data-gr-tick="1"
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: `${(grT1 / grT3) * 100}%`,
                inlineSize: 2,
                background: grTier >= 1 ? '#42c97d' : '#FFE98A',
                boxShadow: '0 0 2px #0A1428',
              }}
            />
            <span
              data-gr-tick="2"
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: `${(grT2 / grT3) * 100}%`,
                inlineSize: 2,
                background: grTier >= 2 ? '#42c97d' : '#FFE98A',
                boxShadow: '0 0 2px #0A1428',
              }}
            />
          </div>
        </div>
      </div>

      <div className="row" style={{ gap: 3 }}>
        <LanguageToggle compact />
        {onOpenRules && (
          <button
            type="button"
            className="hud-icon-btn"
            style={{ minInlineSize: 40, minBlockSize: 40 }}
            onClick={onOpenRules}
            aria-label={t('Regolamento e guida di gioco', 'Rules and game guide')}
            title={t('Regolamento', 'Rules')}
          >
            <span style={{ fontSize: '1.1rem' }} aria-hidden="true">
              📖
            </span>
          </button>
        )}
        <button
          type="button"
          className="hud-icon-btn"
          style={{ minInlineSize: 40, minBlockSize: 40 }}
          onClick={() => setMuted(toggleMute())}
          aria-label={muted ? t('Attiva audio', 'Unmute audio') : t('Disattiva audio', 'Mute audio')}
        >
          <span style={{ fontSize: '1.1rem' }} aria-hidden="true">
            {muted ? '🔇' : '🔊'}
          </span>
        </button>
      </div>
    </header>
  );
}
