import { useState } from 'react';
import { LogoBadge } from '../components/LogoBadge';
import { CHARACTER_ORDER, portraitUrl } from '../lib/constants';
import { isBackendConfigured } from '../lib/convexClient';
import { LanguageToggle, useLang } from '../lib/i18n';

export function HomeRoute({ onNavigate }: { onNavigate: (hash: string) => void }) {
  const [code, setCode] = useState('');
  const { t } = useLang();

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = code.trim().toUpperCase();
    if (clean.length === 6) onNavigate(`#/join/${clean}`);
  };

  return (
    <main className="cb-content" style={{ justifyContent: 'center', gap: 16, paddingBlock: 20 }}>
      <LogoBadge />

      <LanguageToggle fullWidth />

      {/* Parade of the 7 Funko Pop characters */}
      <div
        className="row"
        style={{
          justifyContent: 'center',
          gap: 4,
          flexWrap: 'nowrap',
          paddingInline: 2,
        }}
        aria-label={t('I 7 sfidanti di Christmas Battle', 'The 7 Christmas Battle contenders')}
      >
        {CHARACTER_ORDER.map((id, i) => (
          <div
            key={id}
            className="hop-idle"
            style={{
              inlineSize: 42,
              blockSize: 42,
              flexShrink: 0,
              borderRadius: '50%',
              border: '2.5px solid #0A1428',
              background: 'radial-gradient(circle at 30% 25%, #fff, #1e5631)',
              boxShadow: '0 4px 0 #0A1428',
              overflow: 'clip',
              animationDelay: `${i * 0.14}s`,
            }}
          >
            <img src={portraitUrl(id)} alt={id} style={{ inlineSize: '100%', blockSize: '100%', objectFit: 'cover' }} />
          </div>
        ))}
      </div>

      <div className="toy-card col" style={{ gap: 12 }}>
        <p className="center" style={{ fontWeight: 700, color: '#E6F0FF' }}>
          {t(
            '5 tappe natalizie, 1 finale infuocata, 7 poteri manga da scatenare dal tuo smartphone!',
            '5 holiday stages, 1 fiery finale, 7 manga powers to unleash from your smartphone!',
          )}
        </p>

        {!isBackendConfigured && (
          <div
            style={{
              background: 'rgba(214,40,57,0.3)',
              border: '2px solid #ff5a69',
              borderRadius: 12,
              padding: 10,
              fontSize: '0.82rem',
              textAlign: 'center',
            }}
          >
            ⚠️ {t('Backend Convex non configurato (VITE_CONVEX_URL).', 'Convex backend not configured (VITE_CONVEX_URL).')}
          </div>
        )}

        <form onSubmit={handleJoin} className="col" style={{ gap: 8 }}>
          <label htmlFor="join-code-input" style={{ fontSize: '0.85rem', fontWeight: 700, color: '#FFE98A' }}>
            {t('Hai un codice partita?', 'Have a game code?')}
          </label>
          <div className="row" style={{ gap: 8 }}>
            <input
              id="join-code-input"
              className="cb-input"
              placeholder={t('ES. XMAS25', 'E.G. XMAS25')}
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              style={{ textAlign: 'center', letterSpacing: '0.18em', fontFamily: 'var(--cb-font-display)' }}
            />
            <button type="submit" className="toy-btn toy-btn-green" disabled={code.trim().length !== 6}>
              {t('ENTRA', 'JOIN')}
            </button>
          </div>
        </form>

        <button
          type="button"
          className="toy-btn toy-btn-gold"
          onClick={() => onNavigate('#/master')}
          style={{ inlineSize: '100%', fontSize: '1.1rem' }}
        >
          {t('👑 SONO IL MASTER', '👑 I AM THE HOST')}
        </button>
      </div>

      <p className="center muted" style={{ fontSize: '0.78rem' }}>
        {t(
          'I giocatori entrano direttamente inquadrando il QR code mostrato dal Master.',
          "Players join directly by scanning the host's QR code.",
        )}
      </p>
    </main>
  );
}
