import { MILESTONE_KIND_META } from '../lib/constants';
import { useLang } from '../lib/i18n';
import type { MilestoneDef, MilestoneKind } from '../lib/types';

export const DEFAULT_MILESTONE_INPUT: Array<{ id: string; tile: number; kind: MilestoneKind }> = [
  { id: 'm1', tile: 10, kind: 'one_vs_one' },
  { id: 'm2', tile: 18, kind: 'team_vs_team' },
  { id: 'm3', tile: 26, kind: 'gold' },
  { id: 'm4', tile: 34, kind: 'one_vs_one' },
  { id: 'm5', tile: 42, kind: 'team_vs_team' },
  { id: 'm6', tile: 50, kind: 'gold' },
];

interface MilestonesEditorProps {
  value: Array<{ id: string; tile: number; kind: MilestoneKind; triggered?: boolean }>;
  onChange: (next: Array<{ id: string; tile: number; kind: MilestoneKind }>) => void;
  onSave?: () => void;
  busy?: boolean;
  compact?: boolean;
}

export function MilestonesEditor({ value, onChange, onSave, busy, compact }: MilestonesEditorProps) {
  const { lang, t } = useLang();

  const updateTile = (id: string, tile: number) => {
    const safe = Math.max(1, Math.min(58, Math.floor(tile || 1)));
    onChange(value.map((m) => (m.id === id ? { id: m.id, tile: safe, kind: m.kind } : { id: m.id, tile: m.tile, kind: m.kind })));
  };

  const tiles = value.map((m) => m.tile);
  const hasDup = new Set(tiles).size !== tiles.length;

  return (
    <div className="col" style={{ gap: 6 }}>
      <div className="row-between">
        <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#FFE98A' }}>
          {t('⚔️ 6 Traguardi Guanto di Sfida (caselle 1–58)', '⚔️ 6 Gauntlet Milestones (tiles 1–58)')}
        </span>
        <button
          type="button"
          className="pill"
          style={{ fontSize: '0.66rem', background: 'rgba(255,255,255,0.12)', color: '#fff', minBlockSize: 28 }}
          onClick={() => onChange(DEFAULT_MILESTONE_INPUT.map((m) => ({ ...m })))}
        >
          {t('Default', 'Default')}
        </button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: compact ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)', gap: 6 }}>
        {value.map((m) => {
          const meta = MILESTONE_KIND_META[m.kind];
          return (
            <div
              key={m.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 4,
                background: m.triggered ? 'rgba(30,41,59,0.55)' : meta.bg,
                border: `2px solid ${m.triggered ? '#64748B' : meta.color}`,
                borderRadius: 10,
                padding: '4px 6px',
                fontSize: '0.7rem',
              }}
            >
              <span style={{ fontWeight: 800, color: '#fff', whiteSpace: 'nowrap' }}>
                {m.triggered ? '✓' : meta.emoji} {lang === 'en' ? meta.labelEn : meta.labelIt}
              </span>
              <input
                type="number"
                min={1}
                max={58}
                disabled={Boolean(m.triggered)}
                value={m.tile}
                onChange={(e) => updateTile(m.id, Number(e.target.value))}
                style={{
                  inlineSize: 40,
                  textAlign: 'center',
                  background: '#0A1428',
                  color: '#FFE98A',
                  border: '1px solid rgba(255,255,255,0.28)',
                  borderRadius: 6,
                  padding: '2px 0',
                  fontWeight: 800,
                  fontSize: '0.76rem',
                }}
              />
            </div>
          );
        })}
      </div>
      {hasDup && (
        <div style={{ fontSize: '0.68rem', color: '#FF6B6B', fontWeight: 700 }}>
          {t('⚠️ Ogni traguardo deve stare su una casella diversa!', '⚠️ Each milestone must be on a distinct tile!')}
        </div>
      )}
      {onSave && (
        <button
          type="button"
          className="toy-btn toy-btn-blue"
          disabled={busy || hasDup}
          style={{ minBlockSize: 38, fontSize: '0.76rem' }}
          onClick={onSave}
        >
          {t('💾 SALVA TRAGUARDI SULLA PISTA', '💾 SAVE TRACK MILESTONES')}
        </button>
      )}
    </div>
  );
}

export function normalizeMilestonesForEditor(list?: MilestoneDef[]) {
  if (list && list.length === 6) return list;
  return DEFAULT_MILESTONE_INPUT.map((m) => ({ ...m, triggered: false, triggered_by: null }));
}
