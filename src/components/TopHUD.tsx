import { useState } from 'react';
import { getStageMeta, portraitUrl } from '../lib/constants';
import { isMuted, toggleMute } from '../lib/sfx';
import type { Character, Game, MeInfo, RoundStat } from '../lib/types';

interface TopHUDProps {
  game: Game;
  me: MeInfo;
  character: Character | undefined;
  myRoundStat: RoundStat | undefined;
  connState: 'connecting' | 'live' | 'reconnecting';
}

const PHASE_LABEL: Record<Game['phase'], string> = {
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

export function TopHUD({ game, me, character, myRoundStat, connState }: TopHUDProps) {
  const [muted, setMuted] = useState(isMuted());
  const stage = getStageMeta(game.stage);
  const manaPct = Math.min(100, (me.mana / 10) * 100);
  const manaCharged = me.mana >= 10;
  const manaReady = me.mana >= 11;
  const overflow = Math.max(0, me.mana - 10);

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
            {game.stage === 6 ? 'FIN' : `T${game.stage}·M${game.round}`} · {PHASE_LABEL[game.phase]}
          </span>
        </div>

        <div className="hud-row">
          <span className="hud-counter" title="Punti PREMIO">
            <span aria-hidden="true">🎁</span>
            <strong>{me.premio}</strong>
          </span>
          <span className="hud-counter" title="Minidoni manche corrente">
            <span aria-hidden="true">🍬</span>
            <strong>{myRoundStat ? Number(myRoundStat.minidoni).toLocaleString('it-IT') : '0'}</strong>
          </span>
          <span
            className="hud-counter"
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

        <div className={`mana-bar ${manaReady ? 'ready' : ''}`} role="progressbar" aria-valuenow={Math.min(10, me.mana)} aria-valuemin={0} aria-valuemax={10} aria-label="Barra MANA POWER">
          <div className={`mana-bar-fill ${manaCharged ? 'charged' : ''}`} style={{ inlineSize: `${manaPct}%` }} />
        </div>
      </div>

      <button
        type="button"
        className="hud-icon-btn"
        style={{ minInlineSize: 44, minBlockSize: 44 }}
        onClick={() => setMuted(toggleMute())}
        aria-label={muted ? 'Attiva audio' : 'Disattiva audio'}
      >
        <span style={{ fontSize: '1.15rem' }} aria-hidden="true">
          {muted ? '🔇' : '🔊'}
        </span>
      </button>
    </header>
  );
}
