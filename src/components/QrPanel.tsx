import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { buildJoinUrl } from '../lib/constants';
import { useLang } from '../lib/i18n';

export function QrPanel({ code }: { code: string }) {
  const { t } = useLang();
  const joinUrl = buildJoinUrl(code);
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(joinUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#0A1428', light: '#FFFFFF' },
    })
      .then((u) => {
        if (alive) setDataUrl(u);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, [joinUrl]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="toy-card-light center col" style={{ alignItems: 'center', gap: 10 }}>
      <div className="pill" style={{ background: '#D62839', color: '#fff', fontSize: '0.88rem' }}>
        {t('SCANSIONA PER GIOCARE', 'SCAN TO PLAY')}
      </div>
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={`QR code per entrare nella partita ${code}`}
          style={{
            inlineSize: 210,
            blockSize: 210,
            borderRadius: 16,
            border: '3px solid #0A1428',
            background: '#fff',
          }}
        />
      ) : (
        <div style={{ inlineSize: 210, blockSize: 210, display: 'grid', placeItems: 'center' }}>
          {t('Generazione QR...', 'Generating QR...')}
        </div>
      )}
      <div>
        <div style={{ fontSize: '0.78rem', fontWeight: 700, opacity: 0.7 }}>
          {t('CODICE PARTITA', 'GAME CODE')}
        </div>
        <div className="txt-outline" style={{ fontSize: '2rem', color: '#D62839', letterSpacing: '0.16em' }}>
          {code}
        </div>
      </div>
      <button type="button" className="toy-btn toy-btn-blue" onClick={copy} style={{ inlineSize: '100%' }}>
        {copied ? t('LINK COPIATO!', 'LINK COPIED!') : t('COPIA LINK INVITO', 'COPY INVITE LINK')}
      </button>
    </div>
  );
}
