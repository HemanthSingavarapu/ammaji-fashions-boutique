const SPARKLE_RAYS = [
  { angle: 0, dist: 54, color: '#10B981', size: 7, delay: '0.18s' },
  { angle: 40, dist: 58, color: '#C59B27', size: 6, delay: '0.22s' },
  { angle: 85, dist: 52, color: '#34D399', size: 8, delay: '0.2s' },
  { angle: 130, dist: 58, color: '#F59E0B', size: 6, delay: '0.25s' },
  { angle: 175, dist: 54, color: '#10B981', size: 7, delay: '0.19s' },
  { angle: 220, dist: 60, color: '#C59B27', size: 6, delay: '0.24s' },
  { angle: 265, dist: 52, color: '#34D399', size: 8, delay: '0.21s' },
  { angle: 315, dist: 56, color: '#F59E0B', size: 6, delay: '0.23s' }
];

function SuccessCelebration({ size = 86, variant = 'success', noMargin = false }) {
  const isReview = variant === 'review';
  const strokeMain = isReview ? '#D97706' : '#059669';
  const bgMain = isReview ? '#FEF3C7' : '#ECFDF5';
  const ringBorder = isReview ? '#F59E0B' : '#10B981';

  return (
    <div
      style={{
        position: 'relative',
        width: `${size}px`,
        height: `${size}px`,
        margin: noMargin ? '0' : '0 auto 1.35rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      <style>{`
        @keyframes ammajiPopBounce {
          0% { transform: scale(0.35); opacity: 0; }
          60% { transform: scale(1.12); opacity: 1; }
          82% { transform: scale(0.95); }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes ammajiRingRipple {
          0% { transform: scale(0.85); opacity: 0.75; }
          100% { transform: scale(1.55); opacity: 0; }
        }
        @keyframes ammajiCheckDraw {
          0% { stroke-dashoffset: 48; }
          100% { stroke-dashoffset: 0; }
        }
        @keyframes ammajiSparkleFly {
          0% { transform: translate(-50%, -50%) scale(0.2); opacity: 0; }
          25% { opacity: 1; }
          100% { transform: translate(calc(-50% + var(--tx)), calc(-50% + var(--ty))) scale(1); opacity: 0; }
        }
        @keyframes ammajiSuccessCardEnter {
          0% { opacity: 0; transform: translateY(18px) scale(0.97); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        .ammaji-success-enter {
          animation: ammajiSuccessCardEnter 0.45s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>

      {/* Expanding ripple ring */}
      <span
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          border: `2px solid ${ringBorder}`,
          animation: 'ammajiRingRipple 1.15s cubic-bezier(0.16, 1, 0.3, 1) 0.15s 2'
        }}
      />

      {/* Radiating sparkle dots */}
      {SPARKLE_RAYS.map((ray, idx) => {
        const rad = (ray.angle * Math.PI) / 180;
        const tx = `${Math.round(Math.cos(rad) * ray.dist)}px`;
        const ty = `${Math.round(Math.sin(rad) * ray.dist)}px`;
        return (
          <span
            key={idx}
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: `${ray.size}px`,
              height: `${ray.size}px`,
              borderRadius: idx % 2 === 0 ? '50%' : '2px',
              backgroundColor: ray.color,
              '--tx': tx,
              '--ty': ty,
              opacity: 0,
              animation: `ammajiSparkleFly 0.9s cubic-bezier(0.16, 1, 0.3, 1) ${ray.delay} forwards`
            }}
          />
        );
      })}

      {/* Main animated badge circle + check path */}
      <div
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: '50%',
          backgroundColor: bgMain,
          border: `2px solid ${ringBorder}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: `0 8px 24px ${isReview ? 'rgba(217,119,6,0.22)' : 'rgba(16,185,129,0.25)'}`,
          animation: 'ammajiPopBounce 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards'
        }}
      >
        {isReview ? (
          <svg width={Math.round(size * 0.48)} height={Math.round(size * 0.48)} viewBox="0 0 24 24" fill="none" stroke={strokeMain} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" />
            <polyline points="12 7 12 12 15.5 14" />
          </svg>
        ) : (
          <svg width={Math.round(size * 0.5)} height={Math.round(size * 0.5)} viewBox="0 0 24 24" fill="none" stroke={strokeMain} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
            <polyline
              points="4 12.5 9.5 18 20 6.5"
              style={{
                strokeDasharray: 48,
                strokeDashoffset: 48,
                animation: 'ammajiCheckDraw 0.45s ease-out 0.25s forwards'
              }}
            />
          </svg>
        )}
      </div>
    </div>
  );
}

export default SuccessCelebration;
