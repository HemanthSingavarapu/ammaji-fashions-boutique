import { useEffect, useState } from 'react';

function ServerWakeBanner() {
  const [isWaking, setIsWaking] = useState(false);

  useEffect(() => {
    const onWaking = (e) => {
      setIsWaking(Boolean(e?.detail?.active));
    };
    window.addEventListener('api:waking', onWaking);
    return () => window.removeEventListener('api:waking', onWaking);
  }, []);

  if (!isWaking) return null;

  return (
    <div className="server-wake-banner" role="status" aria-live="polite">
      <span className="server-wake-spinner" aria-hidden="true" />
      <span>Waking up Ammaji Atelier server — loading designs shortly...</span>
    </div>
  );
}

export default ServerWakeBanner;
