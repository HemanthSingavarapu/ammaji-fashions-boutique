import { useEffect, useState } from 'react';
import api from '../services/api';
import { getOrderPaidAndBalance } from '../utils/orderActions';

const ALTERATION_ISSUES = [
  'Tight Fit (Bust / Waist)',
  'Loose Fit — Need Taking In',
  'Sleeve Length Adjustment',
  'Neck Depth / Shoulder Drop',
  'Hook / Zip / Finishing Fix'
];

export function PayBalanceModal({ order, onClose, onSuccess }) {
  const { balanceAmt } = getOrderPaidAndBalance(order);
  const [upiInfo, setUpiInfo] = useState(null);
  const [loadingUpi, setLoadingUpi] = useState(true);
  const [utrNumber, setUtrNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!order?.id) return;
    setLoadingUpi(true);
    api
      .get(`/payments/upi-info?orderId=${order.id}&mode=balance`)
      .then((res) => setUpiInfo(res.data))
      .catch(() => {})
      .finally(() => setLoadingUpi(false));
  }, [order?.id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const clean = utrNumber.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    if (clean.length < 10 || clean.length > 22) {
      setError('Please enter a valid 10–22 character UPI Reference / UTR number.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post(`/orders/${order.id}/pay-balance`, { utrNumber: clean });
      onSuccess?.(res.data);
      onClose?.();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to submit balance payment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 4200,
        padding: '1rem'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '440px',
          maxWidth: '100%',
          maxHeight: '90vh',
          overflowY: 'auto',
          backgroundColor: 'var(--bg-surface)',
          color: 'var(--text-main)',
          border: '1px solid var(--border-color)',
          borderRadius: '10px',
          padding: '1.5rem',
          boxShadow: '0 20px 44px rgba(0,0,0,0.3)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
          <div>
            <div style={{ fontSize: '0.7rem', letterSpacing: '0.14em', textTransform: 'uppercase', color: '#C59B27', fontWeight: 700 }}>
              FINAL BALANCE PAYMENT
            </div>
            <h3 style={{ margin: '0.2rem 0 0 0', fontFamily: 'var(--font-serif)', fontSize: '1.35rem' }}>
              Pay Remaining Balance (₹{balanceAmt})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'none', border: 'none', fontSize: '1.15rem', cursor: 'pointer', color: 'var(--text-muted)' }}
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: '0 0 1rem 0' }}>
          Order <strong>#{order.orderNumber}</strong> • Scan the studio UPI QR or pay to the UPI ID below, then enter your 12-digit UTR reference number.
        </p>

        {loadingUpi ? (
          <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            Loading UPI QR details...
          </div>
        ) : (
          <div style={{ backgroundColor: 'var(--bg-surface-elevated)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '1rem', textAlign: 'center', marginBottom: '1rem' }}>
            {upiInfo?.qrCodeUrl && (
              <img
                src={upiInfo.qrCodeUrl}
                alt="UPI Payment QR"
                style={{ width: '165px', height: '165px', borderRadius: '8px', background: '#fff', padding: '6px', marginBottom: '0.6rem' }}
              />
            )}
            <div style={{ fontSize: '0.84rem', marginBottom: '0.35rem' }}>
              UPI ID: <strong style={{ fontFamily: 'monospace' }}>{upiInfo?.upiVpa || 'ammajifashions@upi'}</strong>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(upiInfo?.upiVpa || '');
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="btn btn-outline"
              style={{ padding: '0.25rem 0.65rem', fontSize: '0.74rem' }}
            >
              {copied ? '✓ Copied UPI ID' : 'Copy UPI ID'}
            </button>
          </div>
        )}

        {error && (
          <div style={{ backgroundColor: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', padding: '0.6rem 0.85rem', borderRadius: '6px', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.85rem' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <label className="form-label" style={{ fontSize: '0.78rem' }}>
            Enter UPI Reference / 12-Digit UTR Number *
          </label>
          <input
            type="text"
            className="form-control"
            placeholder="e.g. 412345678901"
            value={utrNumber}
            onChange={(e) => setUtrNumber(e.target.value.toUpperCase())}
            required
            style={{ marginBottom: '0.85rem', fontFamily: 'monospace' }}
          />
          <div style={{ display: 'flex', gap: '0.6rem' }}>
            <button type="submit" disabled={submitting} className="btn btn-primary" style={{ flex: 1, padding: '0.65rem 1rem' }}>
              {submitting ? 'Submitting...' : `Submit Balance UTR (₹${balanceAmt})`}
            </button>
            <button type="button" onClick={onClose} className="btn btn-outline" style={{ padding: '0.65rem 1rem' }}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AlterationRequestModal({ order, daysLeft, onClose, onSuccess }) {
  const [issue, setIssue] = useState(ALTERATION_ISSUES[0]);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post(`/orders/${order.id}/request-alteration`, {
        issue,
        note: note.trim()
      });
      onSuccess?.(res.data);
      onClose?.();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to submit alteration request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 4200,
        padding: '1rem'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '460px',
          maxWidth: '100%',
          backgroundColor: 'var(--bg-surface)',
          color: 'var(--text-main)',
          border: '1px solid var(--border-color)',
          borderRadius: '10px',
          padding: '1.5rem',
          boxShadow: '0 20px 44px rgba(0,0,0,0.3)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <div>
            <div style={{ fontSize: '0.7rem', letterSpacing: '0.14em', textTransform: 'uppercase', color: '#C59B27', fontWeight: 700 }}>
              FREE 7-DAY FIT GUARANTEE
            </div>
            <h3 style={{ margin: '0.2rem 0 0 0', fontFamily: 'var(--font-serif)', fontSize: '1.35rem' }}>
              Request Free Alteration
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'none', border: 'none', fontSize: '1.15rem', cursor: 'pointer', color: 'var(--text-muted)' }}
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: '0 0 1rem 0' }}>
          Order <strong>#{order.orderNumber}</strong> • {daysLeft} day{daysLeft === 1 ? '' : 's'} remaining in your free fitting adjustment window.
        </p>

        {error && (
          <div style={{ backgroundColor: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', padding: '0.6rem 0.85rem', borderRadius: '6px', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.85rem' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '0.85rem' }}>
            <label className="form-label" style={{ fontSize: '0.78rem' }}>What needs adjustment? *</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
              {ALTERATION_ISSUES.map((opt) => {
                const active = issue === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setIssue(opt)}
                    style={{
                      padding: '0.35rem 0.7rem',
                      borderRadius: '999px',
                      fontSize: '0.76rem',
                      fontWeight: 600,
                      border: active ? '1px solid var(--primary-color)' : '1px solid var(--border-color)',
                      backgroundColor: active ? 'var(--btn-bg)' : 'var(--bg-surface-elevated)',
                      color: active ? 'var(--btn-text)' : 'var(--text-main)',
                      cursor: 'pointer'
                    }}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ marginBottom: '1rem' }}>
            <label className="form-label" style={{ fontSize: '0.78rem' }}>Exact Adjustment Notes (e.g. inches)</label>
            <textarea
              className="form-control"
              rows={3}
              placeholder="e.g. Slightly tight by 0.5 inch around chest, shorten sleeve by 1 inch..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.6rem' }}>
            <button type="submit" disabled={submitting} className="btn btn-primary" style={{ flex: 1, padding: '0.65rem 1rem' }}>
              {submitting ? 'Submitting...' : 'Submit Alteration Ticket'}
            </button>
            <button type="button" onClick={onClose} className="btn btn-outline" style={{ padding: '0.65rem 1rem' }}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
