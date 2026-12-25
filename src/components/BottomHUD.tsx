import { useLang } from '../lib/i18n';

interface BottomHUDProps {
  centerLabel: string;
  centerVariant: 'red' | 'green' | 'gold' | 'blue' | 'purple' | 'dark';
  centerDisabled?: boolean;
  centerPulse?: boolean;
  onCenter: () => void;
  activeTab: 'board' | 'power' | 'feed';
  onTab: (tab: 'board' | 'power' | 'feed') => void;
  boardSheetOpen?: boolean;
  onOpenBoard: () => void;
  powerBadge?: boolean;
  feedCount?: number;
}

export function BottomHUD({
  centerLabel,
  centerVariant,
  centerDisabled = false,
  centerPulse = false,
  onCenter,
  activeTab,
  onTab,
  boardSheetOpen = false,
  onOpenBoard,
  powerBadge = false,
  feedCount = 0,
}: BottomHUDProps) {
  const { t } = useLang();
  return (
    <nav className="bottom-hud" aria-label={t('Azioni principali', 'Main actions')}>
      <button
        type="button"
        className={`hud-icon-btn ${activeTab === 'board' && boardSheetOpen ? 'active' : ''}`}
        onClick={onOpenBoard}
        aria-label={t('Pista di gioco', 'Game track')}
      >
        <span style={{ fontSize: '1.15rem' }} aria-hidden="true">🏁</span>
        <span>{t('Pista', 'Track')}</span>
      </button>

      <button
        type="button"
        className={`toy-btn toy-btn-${centerVariant} ${centerPulse ? 'pulse-ready' : ''}`}
        disabled={centerDisabled}
        onClick={onCenter}
        style={{ fontSize: '0.95rem', minBlockSize: 54, paddingInline: 10 }}
      >
        {centerLabel}
      </button>

      <button
        type="button"
        className={`hud-icon-btn ${activeTab === 'power' ? 'active' : ''}`}
        onClick={() => onTab(activeTab === 'power' ? 'board' : 'power')}
        aria-label={t('Carta potere MANA', 'MANA power card')}
      >
        {powerBadge && <span className="badge-dot">!</span>}
        <span style={{ fontSize: '1.15rem' }} aria-hidden="true">⚡</span>
        <span>{t('Potere', 'Power')}</span>
      </button>

      <button
        type="button"
        className={`hud-icon-btn ${activeTab === 'feed' ? 'active' : ''}`}
        onClick={() => onTab(activeTab === 'feed' ? 'board' : 'feed')}
        aria-label={t('Feed azioni', 'Activity feed')}
      >
        {feedCount > 0 && <span className="badge-dot">{feedCount > 9 ? '9+' : feedCount}</span>}
        <span style={{ fontSize: '1.15rem' }} aria-hidden="true">📜</span>
        <span>Feed</span>
      </button>
    </nav>
  );
}
