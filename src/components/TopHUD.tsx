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
  round_topic_pool: '6 TEMI!',
  topic_pick: 'TEMA!',
  question_prep: 'SCEGLI!',
  minigame_tutorial: 'GUIDA!',
  question_live: 'IN CORSO',
  question_closed: 'CHIUSA',
  round_results: 'CLASSIFICA',
  mana_window: 'MANA!',
  power_playing: 'POTERE!',
  gift_reverse: 'GIFT REV!',
  overall_reveal: 'GENERALE',
  final_ceremony: 'PODIO!',
  gauntlet_setup: 'GUANTO!',
  gauntlet_tutorial: 'SFIDA!',
  gauntlet_live: 'SFIDA LIVE',
  gauntlet_results: 'ESITO!',
  finished: 'FINALE',
};

const PHASE_LABEL_EN: Record<Game['phase'], string> = {
  lobby: 'WAITING',
  opening_countdown: 'SLEIGH!',
  opening_live: 'LAUNCH!',
  opening_ceremony: 'GIFTS!',
  round_intro: 'READY',
  round_topic_pool: '6 TOPICS!',
  topic_pick: 'TOPIC!',
  question_prep: 'PICK!',
  minigame_tutorial: 'GUIDE!',
  question_live: 'LIVE',
  question_closed: 'CLOSED',
  round_results: 'RESULTS',
  mana_window: 'MANA!',
  power_playing: 'POWER!',
  gift_reverse: 'GIFT REV!',
  overall_reveal: 'OVERALL',
  final_ceremony: 'PODIUM!',
  gauntlet_setup: 'GAUNTLET!',
  gauntlet_tutorial: 'DUEL!',
  gauntlet_live: 'LIVE DUEL',
  gauntlet_results: 'RESULT!',
  finished: 'FINAL',
};

export function TopHUD({ game, me, character, myRoundStat: _myRoundStat, connState, onOpenRules }: TopHUDProps) {
  const { lang, t } = useLang();
  const [muted, setMuted] = useState(isMuted());
  const [popKey, setPopKey] = useState<{ premio: number; gr: number; mana: number }>({ premio: 0, gr: 0, mana: 0 });
  const prevRef = useRef({ premio: me.premio, gr: me.gift_reverse ?? 0, mana: me.mana });
  const stage = locStage(game.stage, lang);
  const PHASE_LABEL = lang === 'en' ? PHASE_LABEL_EN : PHASE_LABEL_IT;
  const threshold = Math.max(6, game.mana_threshold ?? 10);
  const grVal = Math.max(0, Math.min(300, Math.round(me.gift_reverse ?? 0)));
  const grPct = Math.min(100, (grVal / 300) * 100);
  const grTier = Math.min(3, Math.floor(grVal / 100));
  const grSegPct = grTier >= 3 ? 100 : grVal % 100;
  const grReady = grTier >= 1;
  const manaPct = Math.min(100, (me.mana / threshold) * 100);
  const manaCharged = me.mana >= threshold;
  const manaReady = me.mana >= threshold;
  const overflow = Math.max(0, me.mana - threshold);

  useEffect(() => {
    const gr = me.gift_reverse ?? 0;
    const prev = prevRef.current;
    if (me.premio !== prev.premio || gr !== prev.gr || me.mana !== prev.mana) {
      setPopKey((k) => ({
        premio: me.premio !== prev.premio ? k.premio + 1 : k.premio,
        gr: gr !== prev.gr ? k.gr + 1 : k.gr,
        mana: me.mana !== prev.mana ? k.mana + 1 : k.mana,
      }));
      prevRef.current = { premio: me.premio, gr, mana: me.mana };
    }
  }, [me.premio, me.mana, me.gift_reverse]);

  return (
    <header className="top-hud" aria-label="Stato giocatore">
      <div
        className="hud-avatar-wrap"
        style={{ background: character ? `radial-gradient(circle at 30% 25%, #fff, ${character.color})` : undefined }}
      >
        <img src={portraitUrl(me.character_id, character)} alt={character?.short_name ?? me.character_id} />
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
          <span key={`gr-${popKey.gr}`} className={`hud-counter ${popKey.gr > 0 ? 'hud-pop' : ''}`} style={{ color: grReady ? '#FFE98A' : undefined }} title={`GIFT REVERSE (${grVal}% · L${grTier})`}>
            <span aria-hidden="true">🔄</span>
            <strong>{grTier > 0 ? `L${grTier}` : `${grSegPct}%`}</strong>
            {grTier > 0 && grTier < 3 && grSegPct > 0 && (
              <span style={{ fontSize: '0.56rem', opacity: 0.85 }}>+{grSegPct}%</span>
            )}
          </span>
          <span
            key={`ma-${popKey.mana}`}
            className={`hud-counter ${popKey.mana > 0 ? 'hud-pop' : ''}`}
            style={{ color: manaReady ? '#FFE98A' : manaCharged ? '#7BDFF2' : undefined }}
            title={`Punti MANA POWER${overflow > 0 ? ` (+${overflow})` : ''}`}
          >
            <span aria-hidden="true">⚡</span>
            <strong>{me.mana}</strong>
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
            aria-valuenow={grVal}
            aria-valuemin={0}
            aria-valuemax={300}
            aria-label={`GIFT REVERSE ${grVal}%`}
            title={`GIFT REVERSE ${grVal}% (L1=100%, L2=200%, L3=300%)`}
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
            <span
              data-gr-tick="1"
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: '33.33%',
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
                left: '66.66%',
                inlineSize: 2,
                background: grTier >= 2 ? '#42c97d' : '#FFE98A',
                boxShadow: '0 0 2px #0A1428',
              }}
            />
          </div>
        </div>
      </div>

      <div className="row" style={{ gap: 3, flexShrink: 0 }}>
        <LanguageToggle compact />
        {onOpenRules && (
          <button
            type="button"
            className="hud-icon-btn"
            style={{ minInlineSize: 34, minBlockSize: 34, padding: 2 }}
            onClick={onOpenRules}
            aria-label={t('Regolamento e guida di gioco', 'Rules and game guide')}
            title={t('Regolamento', 'Rules')}
          >
            <span style={{ fontSize: '1rem' }} aria-hidden="true">
              📖
            </span>
          </button>
        )}
        <button
          type="button"
          className="hud-icon-btn"
          style={{ minInlineSize: 34, minBlockSize: 34, padding: 2 }}
          onClick={() => setMuted(toggleMute())}
          aria-label={muted ? t('Attiva audio', 'Unmute audio') : t('Disattiva audio', 'Mute audio')}
        >
          <span style={{ fontSize: '1rem' }} aria-hidden="true">
            {muted ? '🔇' : '🔊'}
          </span>
        </button>
      </div>
    </header>
  );
}
