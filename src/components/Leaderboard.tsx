import { portraitUrl } from '../lib/constants';
import { useLang } from '../lib/i18n';
import type { Character, Player, RoundStat } from '../lib/types';

interface LeaderboardProps {
  mode: 'overall' | 'round';
  players: Player[];
  characters: Character[];
  roundStats: RoundStat[];
  boostPlayerId?: string | null;
  myPlayerId?: string | null;
  onClose?: () => void;
}

export function Leaderboard({
  mode,
  players,
  characters,
  roundStats,
  boostPlayerId,
  myPlayerId,
  onClose,
}: LeaderboardProps) {
  const { t } = useLang();
  const medals = ['🥇', '🥈', '🥉'];
  const rows =
    mode === 'overall'
      ? [...players]
          .sort((a, b) => b.premio - a.premio || b.mana - a.mana)
          .map((p, idx) => ({
            p,
            ch: characters.find((c) => c.id === p.character_id),
            pos: idx + 1,
            primary: `${p.premio}`,
            sub: `⚡ ${p.mana} MANA`,
            badge: null as string | null,
          }))
      : [...players]
          .map((p) => {
            const st = roundStats.find((s) => s.player_id === p.id);
            return { p, st };
          })
          .sort((a, b) => {
            const ra = a.st?.rank ?? 99;
            const rb = b.st?.rank ?? 99;
            if (ra !== rb) return ra - rb;
            return (b.st?.premio_gain ?? 0) - (a.st?.premio_gain ?? 0) || (b.st?.mana_gain ?? 0) - (a.st?.mana_gain ?? 0) || (a.st?.total_ms ?? 99999) - (b.st?.total_ms ?? 99999);
          })
          .map(({ p, st }, idx) => ({
            p,
            ch: characters.find((c) => c.id === p.character_id),
            pos: st?.rank ?? idx + 1,
            primary: `+${st?.premio_gain ?? 0}`,
            sub: `${((st?.total_ms ?? 0) / 1000).toFixed(1)} s${st?.correct_count !== undefined ? ` · ${st.correct_count} ✓` : ''}`,
            badge: st && st.mana_gain > 0 ? `+${st.mana_gain}⚡` : '0⚡',
          }));

  const label = mode === 'overall' ? t('🏆 Classifica Generale', '🏆 Overall Standings') : t('🎁 Risultati Manche', '🎁 Round Results');

  return (
    <div className="toy-card col" style={{ gap: 10 }}>
      <div className="row-between">
        <h2 className="txt-outline" style={{ fontSize: '1.25rem', color: '#FFE98A' }}>
          {label}
        </h2>
        {onClose && (
          <button type="button" className="pill" onClick={onClose} aria-label={t('Chiudi classifica', 'Close standings')}>
            {t('Chiudi ✕', 'Close ✕')}
          </button>
        )}
      </div>

      <div className="col scroll-box" style={{ maxBlockSize: '58dvh', gap: 7 }}>
        {rows.map(({ p, ch, pos, primary, sub, badge }) => {
          const isMe = p.id === myPlayerId;
          return (
            <div
              key={p.id}
              className="row"
              style={{
                background: isMe
                  ? 'linear-gradient(90deg, rgba(244,196,48,0.28), rgba(20,47,89,0.92))'
                  : 'rgba(6, 15, 34, 0.78)',
                border: `2.5px solid ${isMe ? '#FFE98A' : pos === 1 ? '#F4C430' : '#0A1428'}`,
                borderRadius: 16,
                padding: '7px 10px',
              }}
            >
              <span className="txt-outline" style={{ inlineSize: 28, textAlign: 'center', fontSize: '1.15rem' }}>
                {medals[pos - 1] ?? pos}
              </span>
              <div
                style={{
                  inlineSize: 38,
                  blockSize: 38,
                  borderRadius: 12,
                  border: '2px solid #0A1428',
                  background: ch?.color ?? '#333',
                  overflow: 'clip',
                  flexShrink: 0,
                }}
              >
                <img src={portraitUrl(p.character_id)} alt={ch?.short_name ?? p.character_id} style={{ inlineSize: '100%', blockSize: '100%', objectFit: 'cover' }} />
              </div>
              <div className="grow" style={{ minInlineSize: 0 }}>
                <div className="row" style={{ gap: 4 }}>
                  <strong style={{ fontSize: '0.96rem' }}>{ch?.short_name ?? p.character_id}</strong>
                  {p.id === boostPlayerId && <span title="Boost tempo attivo">🐺</span>}
                </div>
                <div style={{ fontSize: '0.76rem', color: '#BDD2EE' }}>
                  {sub}
                  {badge && <span style={{ marginLeft: 6, color: '#FFE98A', fontWeight: 700 }}>{badge}</span>}
                </div>
              </div>
              <div className="txt-outline" style={{ fontSize: '1.3rem', color: '#FFE98A' }}>
                {primary} <span style={{ fontSize: '0.85rem' }}>{mode === 'overall' ? '🎁' : '🍬'}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
