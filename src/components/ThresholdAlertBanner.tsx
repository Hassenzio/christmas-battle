import { useState } from 'react';
import { useLang } from '../lib/i18n';
import type { Game, Player } from '../lib/types';

interface ThresholdAlertBannerProps {
  kind: 'mana' | 'gr';
  grTier?: number;
  game: Game;
  players: Player[];
  me: Player;
  onAction: () => void;
  onDismiss: () => void;
}

const FREE_MANA_PHASES = new Set(['round_intro', 'round_results', 'overall_reveal', 'mana_window']);

function buildStrategicTip(
  kind: 'mana' | 'gr',
  grTier: number,
  game: Game,
  players: Player[],
  me: Player,
  lang: 'it' | 'en',
): string {
  const sorted = [...players].sort((a, b) => b.premio - a.premio || b.mana - a.mana);
  const myRank = sorted.findIndex((p) => p.id === me.id) + 1;
  const leader = sorted[0];
  const gap = leader ? Math.max(0, leader.premio - me.premio) : 0;
  const maxRivalMana = Math.max(0, ...players.filter((p) => p.id !== me.id).map((p) => p.mana));
  const manaTh = game.mana_threshold ?? 10;

  if (kind === 'mana') {
    if (me.character_id === 'bepi' && myRank === 1) {
      return lang === 'en'
        ? 'You are already #1 — consider using Bepi power now to widen the gap while draining #2 & #3!'
        : 'Sei già 1°! Usare BEPI ora allunga il distacco rubando PREMIO a chi ti insegue!';
    }
    if (me.character_id === 'enzo' && gap >= 10) {
      return lang === 'en'
        ? 'Perfect timing for ENZO: the leader is far ahead — erase 14 PRIZE and cripple rivals’ MANA right now!'
        : 'Momento perfetto per ENZO: il leader ha un bel margine — cancella 14 PREMIO e blocca il MANA dei rivali!';
    }
    if (gap <= 4) {
      return lang === 'en'
        ? 'Tight race! Unleashing MANAPOWER between rounds right now could shoot you into 1st place before the next milestone.'
        : 'Classifica cortissima! Lanciare il MANAPOWER tra una manche e l’altra può portarti subito in testa prima del prossimo traguardo!';
    }
    return lang === 'en'
      ? `You are #${myRank} (−${gap} PRIZE). Spend MANA on the next break — you also get a scaled refund so don't sit on capped MANA!`
      : `Sei #${myRank} (−${gap} PREMIO). Usalo alla prossima pausa manche: ottieni anche la ricarica MANA, non tenerlo fermo!`;
  }

  // GIFT REVERSE tip
  if (maxRivalMana >= manaTh - 1 && me.mana < manaTh - 2) {
    return lang === 'en'
      ? `A rival is nearly at MANA threshold (${maxRivalMana}/${manaTh})! Consider swapping ⚡ MANA with Gift Reverse L${grTier} to steal their power!`
      : `Un avversario è quasi a soglia MANA (${maxRivalMana}/${manaTh})! Valuta di scambiare ⚡ MANA con Gift Reverse L${grTier} per rubargli il colpo!`;
  }
  if (gap >= 6) {
    return lang === 'en'
      ? `Use Gift Reverse L${grTier} on 🎁 PRIZE against the leader right before a Milestone to steal their Guanto di Sfida lead!`
      : `Usa Gift Reverse L${grTier} sui 🎁 PREMIO del leader poco prima di un Traguardo per soffiargli il Guanto di Sfida!`;
  }
  return lang === 'en'
    ? 'Remember: wrong answers reset only the incomplete segment! Your completed L1/L2/L3 charge is safe until you fire.'
    : 'Ricorda: un errore azzera solo il segmento in corso! La carica L1/L2/L3 completata è al sicuro finché non la lanci.';
}

export function ThresholdAlertBanner({
  kind,
  grTier = 1,
  game,
  players,
  me,
  onAction,
  onDismiss,
}: ThresholdAlertBannerProps) {
  const { lang, t } = useLang();
  const [showTip, setShowTip] = useState(false);

  const canUseManaNow = FREE_MANA_PHASES.has(game.phase);
  const tip = buildStrategicTip(kind, grTier, game, players, me, lang);

  return (
    <div
      className="col"
      role="status"
      aria-live="assertive"
      style={{
        gap: 6,
        borderRadius: 16,
        padding: '10px 12px',
        border: `3px solid ${kind === 'mana' ? '#7BDFF2' : '#FDE047'}`,
        background:
          kind === 'mana'
            ? 'linear-gradient(135deg, #0C4A6E 0%, #1E1B4B 100%)'
            : 'linear-gradient(135deg, #713F12 0%, #7F1D1D 100%)',
        boxShadow:
          kind === 'mana'
            ? '0 0 22px rgba(123,223,242,0.65), 0 6px 0 #0A1428'
            : '0 0 22px rgba(253,224,71,0.65), 0 6px 0 #0A1428',
        animation: 'pulse-soft 1.4s ease-in-out infinite',
      }}
    >
      <div className="row-between" style={{ gap: 6 }}>
        <div style={{ fontWeight: 900, fontSize: '0.86rem', color: kind === 'mana' ? '#E0F2FE' : '#FEF08A' }}>
          {kind === 'mana'
            ? t('⚡ SOGLIA MANA RAGGIUNTA!', '⚡ MANA THRESHOLD REACHED!')
            : t(`🎄 GIFT REVERSE LIV. ${grTier} PRONTO!`, `🎄 GIFT REVERSE LV. ${grTier} READY!`)}
        </div>
        <button
          type="button"
          className="pill"
          style={{ background: 'rgba(0,0,0,0.4)', color: '#fff', minBlockSize: 28, paddingInline: 8, fontSize: '0.68rem' }}
          onClick={onDismiss}
        >
          ✕
        </button>
      </div>

      <div style={{ fontSize: '0.73rem', color: '#FFFFFF', lineHeight: 1.3 }}>
        {kind === 'mana'
          ? canUseManaNow
            ? t('✅ UTILIZZABILE ADESSO! Sei in pausa tra manche.', '✅ USABLE RIGHT NOW! Between rounds.')
            : t('🕒 Utilizzabile tra una manche e l’altra (Pausa Manche / Classifica / Finestra MANA).', '🕒 Usable between rounds (Round Break / Standings / MANA Window).')
          : t('🚨 UTILIZZABILE IN PARTITA (esclusi Opening, Mazzo 6 temi e Guanto)! Congela il gioco per scambiare PREMIO o MANA.', '🚨 USABLE DURING PLAY (except Opening, 6-Topic Pool & Gauntlet)! Freezes the match to swap PRIZE or MANA.')}
      </div>

      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`toy-btn ${kind === 'mana' ? 'toy-btn-blue' : 'toy-btn-gold'}`}
          style={{ minBlockSize: 34, fontSize: '0.72rem', paddingInline: 12, flex: 1 }}
          onClick={onAction}
        >
          {kind === 'mana'
            ? canUseManaNow
              ? t('⚡ LANCIA ORA', '⚡ CAST NOW')
              : t('⚡ VAI AI POTERI', '⚡ OPEN POWERS')
            : t('🎄 USA GIFT REVERSE', '🎄 USE GIFT REVERSE')}
        </button>
        <button
          type="button"
          className="pill"
          style={{ background: 'rgba(255,255,255,0.16)', color: '#FFE98A', minBlockSize: 34, fontSize: '0.72rem', cursor: 'pointer' }}
          onClick={() => setShowTip((v) => !v)}
        >
          💡 {showTip ? t('Nascondi tip', 'Hide tip') : t('Tip strategico', 'Strategic tip')}
        </button>
      </div>

      {showTip && (
        <div
          style={{
            background: 'rgba(6,14,32,0.72)',
            borderRadius: 10,
            padding: '7px 9px',
            fontSize: '0.72rem',
            color: '#FDE68A',
            border: '1px solid rgba(253,224,71,0.35)',
          }}
        >
          🧠 {tip}
        </div>
      )}
    </div>
  );
}
