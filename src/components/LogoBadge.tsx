export function LogoBadge({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className="center"
      style={{
        paddingBlock: compact ? 6 : 12,
        userSelect: 'none',
      }}
    >
      <div
        style={{
          display: 'inline-block',
          position: 'relative',
          padding: compact ? '8px 18px' : '14px 24px',
          borderRadius: 24,
          border: '4px solid #0A1428',
          background:
            'linear-gradient(180deg, #ff5864 0%, #d62839 50%, #931624 100%)',
          boxShadow: '0 7px 0 #0A1428, 0 14px 28px rgba(0,0,0,0.48), inset 0 4px 0 rgba(255,255,255,0.4)',
          transform: 'rotate(-2deg)',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: -16,
            left: '50%',
            transform: 'translateX(-50%)',
            fontSize: compact ? '1.3rem' : '1.9rem',
            filter: 'drop-shadow(0 3px 0 #0A1428)',
          }}
          aria-hidden="true"
        >
          🎅⭐
        </div>
        <div
          className="txt-outline-lg"
          style={{
            fontSize: compact ? '1.5rem' : '2.2rem',
            lineHeight: 0.95,
            color: '#FFE98A',
            letterSpacing: '0.03em',
          }}
        >
          CHRISTMAS
        </div>
        <div
          className="txt-outline-lg"
          style={{
            fontSize: compact ? '1.85rem' : '2.75rem',
            lineHeight: 0.95,
            color: '#FFFFFF',
            letterSpacing: '0.05em',
            marginTop: -2,
          }}
        >
          BATTLE
        </div>
      </div>
    </div>
  );
}
