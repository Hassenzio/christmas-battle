interface BottomHUDProps {
  centerLabel: string;
  centerVariant: 'red' | 'green' | 'gold' | 'blue' | 'purple' | 'dark';
  centerDisabled?: boolean;
  centerPulse?: boolean;
  onCenter: () => void;
  activeTab: 'board' | 'rank' | 'power' | 'feed';
  onTab: (tab: 'board' | 'rank' | 'power' | 'feed') => void;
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
  powerBadge = false,
  feedCount = 0,
}: BottomHUDProps) {
  return (
    <nav className="bottom-hud" aria-label="Azioni principali">
      <button
        type="button"
        className={`hud-icon-btn ${activeTab === 'rank' ? 'active' : ''}`}
        onClick={() => onTab(activeTab === 'rank' ? 'board' : 'rank')}
        aria-label="Classifica"
      >
        <span style={{ fontSize: '1.15rem' }} aria-hidden="true">🏆</span>
        <span>Classifica</span>
      </button>

      <button
        type="button"
        className={`toy-btn toy-btn-${centerVariant} ${centerPulse ? 'pulse-ready' : ''}`}
        disabled={centerDisabled}
        onClick={onCenter}
        style={{ fontSize: '0.98rem', minBlockSize: 54, paddingInline: 10 }}
      >
        {centerLabel}
      </button>

      <button
        type="button"
        className={`hud-icon-btn ${activeTab === 'power' ? 'active' : ''}`}
        onClick={() => onTab(activeTab === 'power' ? 'board' : 'power')}
        aria-label="Carta potere MANA"
      >
        {powerBadge && <span className="badge-dot">!</span>}
        <span style={{ fontSize: '1.15rem' }} aria-hidden="true">⚡</span>
        <span>Potere</span>
      </button>

      <button
        type="button"
        className={`hud-icon-btn ${activeTab === 'feed' ? 'active' : ''}`}
        onClick={() => onTab(activeTab === 'feed' ? 'board' : 'feed')}
        aria-label="Feed azioni"
      >
        {feedCount > 0 && <span className="badge-dot">{feedCount > 9 ? '9+' : feedCount}</span>}
        <span style={{ fontSize: '1.15rem' }} aria-hidden="true">📜</span>
        <span>Feed</span>
      </button>
    </nav>
  );
}
