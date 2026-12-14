import { resolveMediaUrl } from '../utils/designImages';

export function AddonPreviewIllustration({ previewStyle = 'custom', imageUrl = '', name = '' }) {
  if (imageUrl && imageUrl.trim()) {
    return (
      <img
        src={resolveMediaUrl(imageUrl)}
        alt={name}
        style={{
          width: '100%',
          maxHeight: '190px',
          objectFit: 'cover',
          borderRadius: '8px',
          border: '1px solid var(--border-color)'
        }}
      />
    );
  }

  const boxStyle = {
    width: '100%',
    height: '150px',
    borderRadius: '8px',
    border: '1px solid var(--border-color)',
    background: 'linear-gradient(135deg, rgba(197,155,39,0.12), rgba(197,155,39,0.03))',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  };

  switch (previewStyle) {
    case 'tassels':
      return (
        <div style={boxStyle}>
          <svg width="110" height="110" viewBox="0 0 110 110" fill="none">
            <path d="M22 25 Q55 58 88 25" stroke="#C59B27" strokeWidth="2.5" fill="none" />
            <circle cx="55" cy="44" r="6" fill="#C59B27" />
            <circle cx="43" cy="54" r="4" fill="#9A7214" />
            <circle cx="67" cy="54" r="4" fill="#9A7214" />
            <polygon points="43,58 37,84 49,84" fill="#B45309" opacity="0.9" />
            <polygon points="67,58 61,84 73,84" fill="#B45309" opacity="0.9" />
            <polygon points="55,50 47,90 63,90" fill="#7C2D12" />
            <line x1="55" y1="50" x2="55" y2="92" stroke="#FDE68A" strokeWidth="1.2" />
          </svg>
        </div>
      );
    case 'padded':
      return (
        <div style={boxStyle}>
          <svg width="120" height="100" viewBox="0 0 120 100" fill="none">
            <path d="M18 58 C18 32, 54 32, 56 58 C46 68, 28 68, 18 58 Z" fill="#FDE68A" fillOpacity="0.65" stroke="#C59B27" strokeWidth="2" />
            <path d="M64 58 C66 32, 102 32, 102 58 C92 68, 74 68, 64 58 Z" fill="#FDE68A" fillOpacity="0.65" stroke="#C59B27" strokeWidth="2" />
            <path d="M24 54 Q37 44 50 54" stroke="#9A7214" strokeWidth="1.4" strokeDasharray="3 3" />
            <path d="M70 54 Q83 44 96 54" stroke="#9A7214" strokeWidth="1.4" strokeDasharray="3 3" />
          </svg>
        </div>
      );
    case 'lining':
      return (
        <div style={boxStyle}>
          <svg width="120" height="100" viewBox="0 0 120 100" fill="none">
            <rect x="20" y="20" width="60" height="52" rx="6" fill="#7C2D12" fillOpacity="0.85" stroke="#C59B27" strokeWidth="1.5" />
            <rect x="38" y="30" width="62" height="52" rx="6" fill="#FEF3C7" stroke="#C59B27" strokeWidth="1.8" />
            <path d="M46 44 H92 M46 56 H92 M46 68 H80" stroke="#D97706" strokeWidth="1.5" strokeDasharray="4 3" />
          </svg>
        </div>
      );
    case 'fall_pico':
      return (
        <div style={boxStyle}>
          <svg width="120" height="100" viewBox="0 0 120 100" fill="none">
            <rect x="16" y="26" width="88" height="48" rx="4" fill="#B45309" fillOpacity="0.18" stroke="#C59B27" strokeWidth="1.8" />
            <rect x="22" y="54" width="76" height="16" fill="#C59B27" fillOpacity="0.35" stroke="#9A7214" strokeWidth="1.2" strokeDasharray="4 2" />
            <path d="M16 34 Q12 40 16 46 Q12 52 16 58 Q12 64 16 70" stroke="#9A7214" strokeWidth="1.8" />
            <path d="M104 34 Q108 40 104 46 Q108 52 104 58 Q108 64 104 70" stroke="#9A7214" strokeWidth="1.8" />
          </svg>
        </div>
      );
    case 'piping':
      return (
        <div style={boxStyle}>
          <svg width="120" height="100" viewBox="0 0 120 100" fill="none">
            <path d="M22 24 L42 24 L60 54 L78 24 L98 24 L104 78 L16 78 Z" fill="#1E293B" fillOpacity="0.12" stroke="var(--text-muted)" strokeWidth="1.5" />
            <path d="M42 24 L60 54 L78 24" stroke="#C59B27" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M16 78 L104 78" stroke="#C59B27" strokeWidth="3.5" strokeLinecap="round" />
          </svg>
        </div>
      );
    default:
      return (
        <div style={boxStyle}>
          <svg width="96" height="96" viewBox="0 0 96 96" fill="none">
            <circle cx="48" cy="48" r="28" stroke="#C59B27" strokeWidth="2" strokeDasharray="5 4" />
            <path d="M48 28 L53 43 L68 48 L53 53 L48 68 L43 53 L28 48 L43 43 Z" fill="#C59B27" fillOpacity="0.8" />
          </svg>
        </div>
      );
  }
}
