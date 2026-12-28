import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { useLang } from '../lib/i18n';
import { sfx } from '../lib/sfx';
import type { PowerArchetype } from '../lib/types';

interface FunkoCustomModalProps {
  masterToken: string;
  onClose: () => void;
  onCreated: () => void;
}

const ARCHETYPES: Array<{ id: PowerArchetype; it: string; en: string; descIt: string; descEn: string; defaultParam: number }> = [
  { id: 'anti_leader', it: 'Anti-Leader (stile Bepi)', en: 'Anti-Leader (Bepi style)', descIt: 'Ruba fino a X PREMIO dai primi 2 leader + ricarica MANA.', descEn: 'Steals up to X PRIZE from top 2 leaders + MANA refund.', defaultParam: 4 },
  { id: 'steal_one', it: 'Furto Singolo (stile Elvira)', en: 'Single Steal (Elvira style)', descIt: 'Ruba fino a X PREMIO a 1 giocatore a scelta + MANA.', descEn: 'Steals up to X PRIZE from 1 target + MANA refund.', defaultParam: 8 },
  { id: 'steal_all', it: 'Furto di Massa (stile Angelo)', en: 'Mass Steal (Angelo style)', descIt: 'Ruba fino a X PREMIO da ciascun avversario.', descEn: 'Steals up to X PRIZE from every opponent.', defaultParam: 2 },
  { id: 'erase_three', it: 'Cancellazione ×3 (stile Roberto)', en: 'Triple Erase (Roberto style)', descIt: 'Cancella fino a X PREMIO a 3 avversari + bonus.', descEn: 'Erases up to X PRIZE from 3 rivals + bonus.', defaultParam: 9 },
  { id: 'gift_ally', it: 'Dono Strategico (stile Giovanni)', en: 'Strategic Gift (Giovanni style)', descIt: 'Regala X PREMIO a 1 giocatore + ricarica sé stesso.', descEn: 'Gifts X PRIZE to 1 rival + restores self.', defaultParam: 9 },
  { id: 'drain_mana', it: 'Drenaggio MANA (stile Enzo)', en: 'MANA Drain (Enzo style)', descIt: 'Drena fino a 3 MANA da 2 avversari + cancella X PREMIO.', descEn: 'Drains up to 3 MANA from 2 rivals + erases X PRIZE.', defaultParam: 6 },
  { id: 'time_boost', it: 'Bonus Tempo +5s/−5s (stile Marco)', en: 'Time Boost +5s/−5s (Marco style)', descIt: 'Guadagna +5s per domanda e toglie −5s agli altri.', descEn: 'Gets +5s per question and −5s to others.', defaultParam: 5 },
];

const PALETTE = ['#8B5CF6', '#EC4899', '#10B981', '#F59E0B', '#0EA5E9', '#EF4444', '#14B8A6', '#F97316'];

function drawFunkoCanvas(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement | null,
  bodyColor: string,
  accentColor: string,
  zoom: number,
  offsetY: number,
  buttonEyes: boolean,
  portraitOnly: boolean,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const S = canvas.width;
  ctx.clearRect(0, 0, S, S);

  const scale = S / 512;
  ctx.save();
  if (portraitOnly) {
    ctx.scale(scale * 1.48, scale * 1.48);
    ctx.translate(-82, -16);
  } else {
    ctx.scale(scale, scale);
  }

  // Gold-rimmed circular Funko stand
  if (!portraitOnly) {
    ctx.beginPath();
    ctx.ellipse(256, 466, 114, 24, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#181B22';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#FACC15';
    ctx.stroke();

    // Boots & legs
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(204, 376, 44, 86, 10);
    ctx.roundRect(264, 376, 44, 86, 10);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.ellipse(226, 462, 28, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(286, 462, 28, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Vinyl Body Torso & Arms
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = '#0A1428';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(184, 272, 144, 116, 26);
    ctx.fill();
    ctx.stroke();

    // Arms
    ctx.beginPath();
    ctx.roundRect(156, 280, 32, 82, 16);
    ctx.roundRect(324, 280, 32, 82, 16);
    ctx.fill();
    ctx.stroke();

    // Hands
    ctx.fillStyle = '#F0C7A5';
    ctx.beginPath();
    ctx.arc(172, 368, 15, 0, Math.PI * 2);
    ctx.arc(340, 368, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Chest Star Emblem
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.arc(256, 326, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#0A1428';
    ctx.stroke();
  }

  // Ears behind Funko head
  ctx.fillStyle = '#E8BA96';
  ctx.strokeStyle = '#0A1428';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(122, 178, 22, 28, 0, 0, Math.PI * 2);
  ctx.ellipse(390, 178, 22, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Oversized rounded-square Funko Pop head clip mask
  const hx = 128;
  const hy = 52;
  const hw = 256;
  const hh = 224;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(hx, hy, hw, hh, 74);
  ctx.clip();

  if (img) {
    // Stylized warm photo crop fitted inside vinyl head
    const imgRatio = img.width / Math.max(1, img.height);
    const drawW = imgRatio >= 1 ? hw * zoom * imgRatio : hw * zoom;
    const drawH = imgRatio >= 1 ? hh * zoom * 1.15 : (hh * zoom * 1.15) / imgRatio;
    const cx = hx + hw / 2;
    const cy = hy + hh / 2 + offsetY;
    ctx.filter = 'saturate(1.18) contrast(1.06) brightness(1.05)';
    ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
    ctx.filter = 'none';
    // Soft vinyl sheen gradient over photo
    const gloss = ctx.createRadialGradient(hx + 86, hy + 46, 12, hx + 128, hy + 112, 160);
    gloss.addColorStop(0, 'rgba(255,255,255,0.38)');
    gloss.addColorStop(0.55, 'rgba(255,255,255,0.03)');
    gloss.addColorStop(1, 'rgba(10,16,30,0.22)');
    ctx.fillStyle = gloss;
    ctx.fillRect(hx, hy, hw, hh);
  } else {
    const base = ctx.createRadialGradient(hx + 90, hy + 60, 20, hx + 128, hy + 112, 160);
    base.addColorStop(0, '#FFE4C4');
    base.addColorStop(1, '#D79E78');
    ctx.fillStyle = base;
    ctx.fillRect(hx, hy, hw, hh);
  }

  // Optional iconic Funko glossy black button eyes!
  if (buttonEyes) {
    for (const ex of [200, 312]) {
      ctx.beginPath();
      ctx.arc(ex, 168, 28, 0, Math.PI * 2);
      const eg = ctx.createRadialGradient(ex - 9, 158, 3, ex, 168, 28);
      eg.addColorStop(0, '#555C6B');
      eg.addColorStop(0.35, '#111319');
      eg.addColorStop(1, '#030407');
      ctx.fillStyle = eg;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(ex - 10, 156, 8, 5, -0.4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.52)';
      ctx.fill();
    }
    // Cute sculpted vinyl nose
    ctx.fillStyle = 'rgba(220,160,120,0.85)';
    ctx.strokeStyle = 'rgba(120,70,40,0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(256, 178);
    ctx.lineTo(246, 204);
    ctx.quadraticCurveTo(256, 210, 266, 204);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Glossy forehead rim specular highlight
  ctx.beginPath();
  ctx.ellipse(214, 90, 48, 16, -0.15, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.34)';
  ctx.fill();
  ctx.restore();

  // Head outer vinyl border
  ctx.strokeStyle = '#0A1428';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(hx, hy, hw, hh, 74);
  ctx.stroke();
  ctx.restore();
}

export function FunkoCustomModal({ masterToken, onClose, onCreated }: FunkoCustomModalProps) {
  const { lang, t } = useLang();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [name, setName] = useState('');
  const [powerName, setPowerName] = useState('');
  const [powerDesc, setPowerDesc] = useState('');
  const [color, setColor] = useState(PALETTE[0]);
  const [archetype, setArchetype] = useState<PowerArchetype>('anti_leader');
  const [powerParam, setPowerParam] = useState(4);
  const [zoom, setZoom] = useState(1.12);
  const [offsetY, setOffsetY] = useState(0);
  const [buttonEyes, setButtonEyes] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    drawFunkoCanvas(canvasRef.current, img, color, '#FDE047', zoom, offsetY, buttonEyes, false);
  }, [img, color, zoom, offsetY, buttonEyes]);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const im = new Image();
      im.onload = () => setImg(im);
      im.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const uploadBlob = async (blob: Blob): Promise<string> => {
    const uploadUrl = await api.generateCustomUploadUrl(masterToken);
    const res = await fetch(uploadUrl, {
      method: 'POST',
      headers: { 'Content-Type': blob.type || 'image/webp' },
      body: blob,
    });
    if (!res.ok) throw new Error('Upload immagine fallito');
    const json = (await res.json()) as { storageId: string };
    return json.storageId;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || name.trim().length < 2) {
      setErr(t('Inserisci il nome del personaggio (min 2 caratteri)', 'Enter character name (min 2 chars)'));
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      let avatarStorageId: string | null = null;
      let portraitStorageId: string | null = null;
      let fallbackDataUrl: string | null = null;

      if (canvasRef.current) {
        drawFunkoCanvas(canvasRef.current, img, color, '#FDE047', zoom, offsetY, buttonEyes, false);
        const avBlob = await new Promise<Blob | null>((resolve) =>
          canvasRef.current!.toBlob((b) => resolve(b), 'image/webp', 0.86),
        );
        const portraitCanvas = document.createElement('canvas');
        portraitCanvas.width = 256;
        portraitCanvas.height = 256;
        drawFunkoCanvas(portraitCanvas, img, color, '#FDE047', zoom, offsetY, buttonEyes, true);
        const ptBlob = await new Promise<Blob | null>((resolve) =>
          portraitCanvas.toBlob((b) => resolve(b), 'image/webp', 0.86),
        );

        try {
          if (avBlob) avatarStorageId = await uploadBlob(avBlob);
          if (ptBlob) portraitStorageId = await uploadBlob(ptBlob);
        } catch {
          fallbackDataUrl = portraitCanvas.toDataURL('image/webp', 0.72);
        }
      }

      const arch = ARCHETYPES.find((a) => a.id === archetype)!;
      await api.masterCreateCustomCharacter(masterToken, {
        name: name.trim(),
        powerName: powerName.trim() || (lang === 'en' ? arch.en : arch.it),
        powerDesc:
          powerDesc.trim() ||
          (lang === 'en' ? arch.descEn : arch.descIt).replace('X', String(powerParam)),
        color,
        accentColor: '#FDE047',
        powerArchetype: archetype,
        powerParam,
        avatarStorageId,
        portraitStorageId,
        avatarDataUrl: fallbackDataUrl,
      });
      sfx.fighterLock();
      onCreated();
      onClose();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : t('Errore creazione pedina', 'Error creating pawn'));
      sfx.wrong();
    } finally {
      setBusy(false);
    }
  };

  const selectedArch = ARCHETYPES.find((a) => a.id === archetype)!;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 120,
        background: 'rgba(4, 9, 20, 0.88)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
        overflowY: 'auto',
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className="toy-card col" style={{ maxInlineSize: 420, inlineSize: '100%', gap: 10, maxBlockSize: '92dvh', overflowY: 'auto' }}>
        <div className="row-between">
          <h2 className="txt-outline-lg" style={{ fontSize: '1.15rem', color: '#FFE98A', margin: 0 }}>
            {t('🧸 Crea Pedina Funko Pop', '🧸 Create Funko Pop Pawn')}
          </h2>
          <button type="button" className="pill" style={{ background: '#D62839', color: '#fff', minBlockSize: 34 }} onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="col" style={{ gap: 6, alignItems: 'center' }}>
          <canvas
            ref={canvasRef}
            width={512}
            height={512}
            style={{
              inlineSize: 152,
              blockSize: 152,
              borderRadius: 18,
              border: `3px solid ${color}`,
              background: 'radial-gradient(circle, rgba(255,255,255,0.16), rgba(6,14,32,0.92))',
            }}
          />
          <label className="toy-btn toy-btn-blue" style={{ minBlockSize: 38, fontSize: '0.78rem', cursor: 'pointer', paddingInline: 14 }}>
            📷 {img ? t('Cambia foto', 'Change photo') : t('Carica foto reale', 'Upload real photo')}
            <input type="file" accept="image/*" onChange={handleFile} style={{ display: 'none' }} />
          </label>
        </div>

        {img && (
          <div className="col" style={{ gap: 5, fontSize: '0.72rem' }}>
            <div className="row-between">
              <label>{t('Zoom volto', 'Face zoom')}: {zoom.toFixed(2)}×</label>
              <input type="range" min="0.8" max="2.4" step="0.04" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
            </div>
            <div className="row-between">
              <label>{t('Altezza volto', 'Face height')}: {offsetY}px</label>
              <input type="range" min="-60" max="60" step="2" value={offsetY} onChange={(e) => setOffsetY(Number(e.target.value))} />
            </div>
            <label className="row" style={{ gap: 6, cursor: 'pointer' }}>
              <input type="checkbox" checked={buttonEyes} onChange={(e) => setButtonEyes(e.target.checked)} />
              {t('Occhi neri lucidi stile Funko Pop', 'Glossy black Funko button eyes')}
            </label>
          </div>
        )}

        <form onSubmit={handleSubmit} className="col" style={{ gap: 8 }}>
          <input
            className="toy-input"
            placeholder={t('Nome personaggio (es. Giulia)', 'Character name (e.g. Alex)')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={20}
            required
          />
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            {PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={c}
                onClick={() => setColor(c)}
                style={{
                  inlineSize: 30,
                  blockSize: 30,
                  minInlineSize: 30,
                  minBlockSize: 30,
                  padding: 0,
                  flexShrink: 0,
                  borderRadius: '50%',
                  background: c,
                  border: color === c ? '3px solid #FFE98A' : '2px solid #0A1428',
                  boxShadow: color === c ? '0 0 10px rgba(255,233,138,0.85)' : 'none',
                  cursor: 'pointer',
                }}
              />
            ))}
          </div>
          <input
            className="toy-input"
            placeholder={t('Nome potere MANA (opzionale)', 'MANA power title (optional)')}
            value={powerName}
            onChange={(e) => setPowerName(e.target.value)}
            maxLength={120}
          />
          <select
            className="toy-input"
            value={archetype}
            onChange={(e) => {
              const id = e.target.value as PowerArchetype;
              setArchetype(id);
              const found = ARCHETYPES.find((a) => a.id === id);
              if (found) setPowerParam(found.defaultParam);
            }}
          >
            {ARCHETYPES.map((a) => (
              <option key={a.id} value={a.id}>
                {lang === 'en' ? a.en : a.it}
              </option>
            ))}
          </select>
          <div style={{ fontSize: '0.7rem', color: '#CBD5E1' }}>
            {(lang === 'en' ? selectedArch.descEn : selectedArch.descIt).replace('X', String(powerParam))}
          </div>
          {archetype !== 'time_boost' && (
            <div className="row-between" style={{ fontSize: '0.74rem' }}>
              <label>{t('Intensità effetto (X)', 'Effect power (X)')}: <b>{powerParam}</b></label>
              <input type="range" min="1" max="15" value={powerParam} onChange={(e) => setPowerParam(Number(e.target.value))} />
            </div>
          )}
          <textarea
            className="toy-input"
            rows={2}
            placeholder={t('Descrizione potere / personaggio (opzionale)', 'Power / character description (optional)')}
            value={powerDesc}
            onChange={(e) => setPowerDesc(e.target.value)}
            maxLength={240}
          />
          {err && <div style={{ color: '#FF6B6B', fontSize: '0.76rem', fontWeight: 700 }}>{err}</div>}
          <button type="submit" className="toy-btn toy-btn-green" disabled={busy} style={{ minBlockSize: 44 }}>
            {busy ? t('Salvataggio...', 'Saving...') : t('💾 CREA PEDINA FUNKO POP', '💾 CREATE FUNKO POP PAWN')}
          </button>
        </form>
      </div>
    </div>
  );
}
