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
  round_intro: 'PRONTI',
  question_prep: 'SCEGLI!',
  question_live: 'IN CORSO',
  question_closed: 'CHIUSA',
  round_results: 'CLASSIFICA',
  mana_window: 'MANA!',
  power_playing: 'POTERE!',
  overall_reveal: 'GENERALE',
  final_ceremony: 'PODIO!',
  finished: 'FINALE',
};

const PHASE_LABEL_EN: Record<Game['phase'], string> = {
  lobby: 'WAITING',
  round_intro: 'READY',
  question_prep: 'PICK!',
  question_live: 'LIVE',
  question_closed: 'CLOSED',
  round_results: 'RESULTS',
  mana_window: 'MANA!',
  power_playing: 'POWER!',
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
          <span key={`mi-${popKey.mini}`} className={`hud-counter ${popKey.mini > 0 ? 'hud-pop' : ''}`} title="Minidoni manche corrente">
            <span aria-hidden="true">🍬</span>
            <strong>{myRoundStat ? Number(myRoundStat.minidoni).toLocaleString('it-IT') : '0'}</strong>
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

        <div className={`mana-bar ${manaReady ? 'ready' : ''}`} role="progressbar" aria-valuenow={Math.min(threshold, me.mana)} aria-valuemin={0} aria-valuemax={threshold} aria-label={`Barra MANA POWER (soglia ${threshold})`}>
          <div className={`mana-bar-fill ${manaCharged ? 'charged' : ''}`} style={{ inlineSize: `${manaPct}%` }} />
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
