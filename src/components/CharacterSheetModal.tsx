import { computeBoardPositions } from '../lib/board';
import { avatarUrl } from '../lib/constants';
import { locCharacter, locMangaSpec, scaledManaRefund, useLang } from '../lib/i18n';
import type { Character, Game, Player } from '../lib/types';

interface CharacterSheetModalProps {
  game: Game;
  players: Player[];
  characters: Character[];
  myPlayer: Player;
  onTestPower?: () => void;
  onClose: () => void;
}

export function CharacterSheetModal({ game, players, characters, myPlayer, onTestPower, onClose }: CharacterSheetModalProps) {
  const { lang, t } = useLang();
  const manaThreshold = game.mana_threshold ?? 10;
  const rawChar = characters.find((c) => c.id === myPlayer.character_id);
  if (!rawChar) return null;
  const ch = locCharacter(rawChar, lang, manaThreshold);
  const spec = locMangaSpec(ch.id, lang);

  const standings = [...players].sort((a, b) => b.premio - a.premio || b.mana - a.mana);
  const myRank = standings.findIndex((p) => p.id === myPlayer.id) + 1;
  const opponents = standings.filter((p) => p.id !== myPlayer.id);
  const positions = computeBoardPositions(players, game.completed_rounds, game.total_rounds ?? 26);
  const myTile = positions[myPlayer.id] ?? 0;
  const grPct = myPlayer.gift_reverse ?? 0;
  const grTier = grPct >= 300 ? 3 : grPct >= 200 ? 2 : grPct >= 100 ? 1 : 0;

  // Simulazione live fedele al backend (inclusi BEPI, ENZO con drenaggio MANA, ricariche scalate e tutti gli archetipi custom_*)
  let simNote = '';
  if (ch.id === 'bepi') {
    const r5 = scaledManaRefund(5, manaThreshold);
    const top2 = opponents.slice(0, 2);
    const total = top2.reduce((acc, o) => acc + Math.min(o.premio, 4), 0);
    const names = top2.map((o) => `${characters.find((c) => c.id === o.character_id)?.short_name ?? '?'} (−${Math.min(o.premio, 4)}🎁)`).join(', ');
    simNote = t(`Preleveresti +${total} 🎁 dai leader: ${names || 'nessuno'} (+${r5} ⚡ MANA).`, `You'd steal +${total} 🎁 from top rivals: ${names || 'none'} (+${r5} ⚡ MANA).`);
  } else if (ch.id === 'enzo') {
    const leaderPremio = Math.max(0, ...opponents.map((o) => o.premio));
    const lines = opponents.slice(0, 4).map((o) => {
      const loss = leaderPremio > 0 && o.premio > 0 ? Math.min(o.premio, o.premio >= leaderPremio ? 14 : Math.max(1, Math.round(14 * (o.premio / leaderPremio)))) : 0;
      return `${characters.find((c) => c.id === o.character_id)?.short_name ?? '?'} −${loss}🎁`;
    });
    const drainTot = opponents.slice(0, 3).reduce((acc, o) => acc + Math.min(o.mana, 2), 0);
    const cap = Math.max(1, manaThreshold - 2);
    const gain = Math.min(cap, scaledManaRefund(3, manaThreshold) + Math.min(4, drainTot));
    simNote = t(
      `Annulla: ${lines.join(' · ') || 'nessuno'} · drena fino a ${drainTot}⚡ da 3 rivali (+${gain}⚡ per te).`,
      `Erase: ${lines.join(' · ') || 'none'} · drain up to ${drainTot}⚡ from 3 rivals (+${gain}⚡ to you).`,
    );
  } else if (ch.id === 'angelo') {
    const total = opponents.reduce((acc, o) => acc + Math.min(o.premio, 2), 0);
    simNote = t(`Rubi +${total} 🎁 totali da ${opponents.length} avversari.`, `Steal +${total} 🎁 total across ${opponents.length} rivals.`);
  } else if (ch.id === 'elvira') {
    const r5 = scaledManaRefund(5, manaThreshold);
    const top = opponents[0];
    const take = top ? Math.min(top.premio, 10) : 0;
    simNote = t(`Massimo furto sul 1° (${characters.find((c) => c.id === top?.character_id)?.short_name ?? '—'}): +${take} 🎁 (+${r5} ⚡ MANA).`, `Max steal from #1: +${take} 🎁 (+${r5} ⚡ MANA).`);
  } else if (ch.id === 'roberto') {
    const r5 = scaledManaRefund(5, manaThreshold);
    const hit = opponents.slice(0, 3).reduce((acc, o) => acc + Math.min(o.premio, 10), 0);
    simNote = t(`Puoi cancellare fino a ${hit} 🎁 ai primi 3 rivali (+5 🎁, +${r5} ⚡ MANA).`, `Can erase up to ${hit} 🎁 across top 3 rivals (+5 🎁, +${r5} ⚡ MANA).`);
  } else if (ch.id === 'giovanni') {
    const r7 = scaledManaRefund(7, manaThreshold);
    simNote = t(`Regali +10 🎁 a 1 giocatore e ottieni +5 🎁 + ${r7} ⚡ MANA.`, `Gift +10 🎁 to 1 player and gain +5 🎁 + ${r7} ⚡ MANA.`);
  } else if (ch.id === 'marco') {
    const r5 = scaledManaRefund(5, manaThreshold);
    const baseSec = game.round_time_sec ?? 10;
    simNote = t(`Prossima manche: tu ${baseSec + 5}s, gli altri ${Math.max(3, baseSec - 5)}s (+${r5} ⚡ MANA).`, `Next round: you ${baseSec + 5}s, rivals ${Math.max(3, baseSec - 5)}s (+${r5} ⚡ MANA).`);
  } else if (ch.id === 'salvatore') {
    simNote = t(`Sfidi ${opponents.length} avversari con quiz Extreme (−3 🎁 a chi sbaglia; chi indovina non perde MANA).`, `Challenge ${opponents.length} rivals with Extreme quiz (−3 🎁 on miss; right answers lose 0 MANA).`);
  } else if (ch.id === 'humberto') {
    simNote = t('Puoi copiare uno qualsiasi degli altri poteri attivi in partita (inclusi BEPI, ENZO e custom)!', 'Can copy any other active power in the match (including BEPI, ENZO & custom)!');
  } else if (ch.id.startsWith('custom_')) {
    const arch = ch.power_archetype ?? 'anti_leader';
    const param = Math.max(1, Math.min(20, Math.floor(ch.power_param ?? 5)));
    if (arch === 'steal_one') {
      const r5 = scaledManaRefund(5, manaThreshold);
      const take = opponents[0] ? Math.min(opponents[0].premio, param) : 0;
      simNote = t(`Ruba fino a ${take} 🎁 a 1 bersaglio (+${r5} ⚡ MANA).`, `Steal up to ${take} 🎁 from 1 target (+${r5} ⚡ MANA).`);
    } else if (arch === 'steal_all') {
      const r3 = scaledManaRefund(3, manaThreshold);
      const tot = opponents.reduce((acc, o) => acc + Math.min(o.premio, param), 0);
      simNote = t(`Ruba fino a ${tot} 🎁 totali da tutti (+${r3} ⚡ MANA).`, `Steal up to ${tot} 🎁 total from everyone (+${r3} ⚡ MANA).`);
    } else if (arch === 'erase_three') {
      const r5 = scaledManaRefund(5, manaThreshold);
      const hit = opponents.slice(0, 3).reduce((acc, o) => acc + Math.min(o.premio, param), 0);
      simNote = t(`Cancella fino a ${hit} 🎁 a 3 rivali (+4 🎁, +${r5} ⚡ MANA).`, `Erase up to ${hit} 🎁 from 3 rivals (+4 🎁, +${r5} ⚡ MANA).`);
    } else if (arch === 'gift_ally') {
      const r6 = scaledManaRefund(6, manaThreshold);
      simNote = t(`Dona +${param} 🎁 a 1 giocatore (+5 🎁, +${r6} ⚡ MANA per te).`, `Gift +${param} 🎁 to 1 player (+5 🎁, +${r6} ⚡ MANA to self).`);
    } else if (arch === 'anti_leader') {
      const r5 = scaledManaRefund(5, manaThreshold);
      const tot = opponents.slice(0, 2).reduce((acc, o) => acc + Math.min(o.premio, param), 0);
      simNote = t(`Preleva fino a ${tot} 🎁 dai primi 2 leader (+${r5} ⚡ MANA).`, `Steal up to ${tot} 🎁 from top 2 leaders (+${r5} ⚡ MANA).`);
    } else if (arch === 'drain_mana') {
      const md = opponents.slice(0, 2).reduce((acc, o) => acc + Math.min(o.mana, 3), 0);
      const gain = Math.min(Math.max(1, manaThreshold - 2), scaledManaRefund(3, manaThreshold) + Math.min(4, md));
      simNote = t(`Drena fino a ${md} ⚡ e cancella ${param} 🎁 a 2 rivali (+${gain} ⚡ per te).`, `Drain up to ${md} ⚡ & erase ${param} 🎁 from 2 rivals (+${gain} ⚡ to you).`);
    } else {
      const r5 = scaledManaRefund(5, manaThreshold);
      simNote = t(`Bonus tempo +5s per te / −5s agli altri (+${r5} ⚡ MANA).`, `Time boost +5s you / −5s rivals (+${r5} ⚡ MANA).`);
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 110,
        background: 'rgba(4,9,20,0.86)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
      }}
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="toy-card col"
        style={{ maxInlineSize: 400, inlineSize: '100%', gap: 10, maxBlockSize: '90dvh', overflowY: 'auto', border: `3px solid ${ch.color}` }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="row-between">
          <div className="row" style={{ gap: 8 }}>
            <img
              src={avatarUrl(ch.id, ch)}
              alt={ch.short_name}
              style={{ inlineSize: 64, blockSize: 64, objectFit: 'contain', filter: `drop-shadow(0 0 10px ${ch.color})` }}
            />
            <div>
              <h2 className="txt-outline-lg" style={{ margin: 0, color: '#FFE98A', fontSize: '1.2rem' }}>{ch.name}</h2>
              <span className="pill" style={{ background: ch.color, fontSize: '0.62rem', marginTop: 2 }}>
                {spec.tagline}
              </span>
            </div>
          </div>
          <button type="button" className="pill" style={{ background: '#D62839', color: '#fff', minBlockSize: 34 }} onClick={onClose}>
            ✕
          </button>
        </div>

        {/* Live Stats Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5, textAlign: 'center' }}>
          <div style={{ background: 'rgba(10,20,40,0.8)', borderRadius: 10, padding: '6px 2px', fontSize: '0.68rem' }}>
            <div style={{ fontWeight: 900, color: '#FFE98A', fontSize: '0.95rem' }}>#{myRank}</div>
            <div className="muted">{t('Pos', 'Rank')}</div>
          </div>
          <div style={{ background: 'rgba(10,20,40,0.8)', borderRadius: 10, padding: '6px 2px', fontSize: '0.68rem' }}>
            <div style={{ fontWeight: 900, color: '#42C97D', fontSize: '0.95rem' }}>{myPlayer.premio}</div>
            <div className="muted">🎁</div>
          </div>
          <div style={{ background: 'rgba(10,20,40,0.8)', borderRadius: 10, padding: '6px 2px', fontSize: '0.68rem' }}>
            <div style={{ fontWeight: 900, color: '#7BDFF2', fontSize: '0.95rem' }}>{myPlayer.mana}/{manaThreshold}</div>
            <div className="muted">⚡</div>
          </div>
          <div style={{ background: 'rgba(10,20,40,0.8)', borderRadius: 10, padding: '6px 2px', fontSize: '0.68rem' }}>
            <div style={{ fontWeight: 900, color: '#FDE047', fontSize: '0.95rem' }}>#{myTile}</div>
            <div className="muted">{t('Casella', 'Tile')}</div>
          </div>
        </div>

        {/* MANAPOWER Section */}
        <div style={{ background: 'rgba(10,20,40,0.72)', border: `2px solid ${ch.color}`, borderRadius: 14, padding: 10 }}>
          <div className="row-between" style={{ marginBottom: 4 }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 900, color: '#7BDFF2' }}>
              ⚡ MANAPOWER ({myPlayer.mana >= manaThreshold ? t('PRONTO!', 'READY!') : `${myPlayer.mana}/${manaThreshold}`})
            </span>
          </div>
          <div style={{ fontWeight: 900, fontSize: '0.86rem', color: '#FFE98A', marginBottom: 4 }}>{ch.power_name}</div>
          <div style={{ fontSize: '0.76rem', color: '#E2E8F0', lineHeight: 1.35 }}>{ch.power_desc}</div>
          {simNote && (
            <div style={{ marginTop: 8, padding: 6, borderRadius: 8, background: 'rgba(255,255,255,0.08)', fontSize: '0.72rem', color: '#A7F3D0', fontWeight: 700 }}>
              🎯 {t('Se lo lanci ora:', 'If cast now:')} {simNote}
            </div>
          )}
          <div className="muted" style={{ fontSize: '0.68rem', marginTop: 6 }}>
            🕒 {t('Attivabile TRA UNA MANCHE E L’ALTRA (Pausa manche / Classifica / Finestra MANA).', 'Can be used BETWEEN ROUNDS (Round Break / Standings / MANA Window).')}
          </div>
          {onTestPower && (
            <button
              type="button"
              className="toy-btn toy-btn-purple"
              style={{ inlineSize: '100%', minBlockSize: 40, fontSize: '0.78rem', marginTop: 8 }}
              onClick={() => {
                onClose();
                onTestPower();
              }}
            >
              🧪 {t('TESTA IL TUO POTERE (Anteprima gratis)', 'TEST YOUR POWER (Free preview)')}
            </button>
          )}
        </div>

        {/* GIFT REVERSE Attacks Breakdown */}
        <div style={{ background: 'rgba(10,20,40,0.72)', border: '2px solid #FDE047', borderRadius: 14, padding: 10 }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 900, color: '#FDE047', marginBottom: 4 }}>
            🎄 GIFT REVERSE ({grPct}% · {grTier > 0 ? `L${grTier} ${t('PRONTO!', 'READY!')}` : t('in carica', 'charging')})
          </div>
          <div style={{ fontSize: '0.72rem', color: '#E2E8F0', lineHeight: 1.35 }}>
            {t('Scambia a tua scelta SOLO 🎁 PREMIO oppure SOLO ⚡ MANA con un avversario:', 'Swap EITHER 🎁 PRIZE OR ⚡ MANA (never both) with 1 rival:')}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, marginTop: 6, textAlign: 'center', fontSize: '0.68rem' }}>
            <div style={{ background: grTier >= 1 ? '#065F46' : '#1E293B', borderRadius: 8, padding: 4 }}><b>L1 (100%)</b><div>5🎁 / 4⚡</div></div>
            <div style={{ background: grTier >= 2 ? '#065F46' : '#1E293B', borderRadius: 8, padding: 4 }}><b>L2 (200%)</b><div>10🎁 / 7⚡</div></div>
            <div style={{ background: grTier >= 3 ? '#065F46' : '#1E293B', borderRadius: 8, padding: 4 }}><b>L3 (300%)</b><div>15🎁 / 10⚡</div></div>
          </div>
          <div className="muted" style={{ fontSize: '0.68rem', marginTop: 6 }}>
            🕒 {t('Attivabile in partita (esclusi Opening, Mazzo 6 temi, Guanto di Sfida e animazioni).', 'Usable during play (except Opening, 6-Topic Pool, Gauntlet & animations).')}
          </div>
        </div>

        <button type="button" className="toy-btn toy-btn-gold" style={{ minBlockSize: 42 }} onClick={onClose}>
          {t('CHIUDI SCHEDA', 'CLOSE SHEET')}
        </button>
      </div>
    </div>
  );
}
