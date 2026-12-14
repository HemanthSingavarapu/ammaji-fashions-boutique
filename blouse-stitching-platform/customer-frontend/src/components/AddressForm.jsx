import { useState } from 'react';
import { lookupPincodeDetails } from '../utils/locationLookup';

const EMPTY_FORM = {
  label: 'Home',
  name: '',
  mobile: '',
  houseNo: '',
  street: '',
  city: '',
  state: '',
  pincode: '',
  isDefault: false
};

export default function AddressForm({
  initialValues,
  submitLabel = 'Save Address',
  saving = false,
  onSubmit,
  onCancel,
  showDefaultCheckbox = true
}) {
  const [form, setForm] = useState(() => ({
    ...EMPTY_FORM,
    ...(initialValues || {})
  }));
  const [error, setError] = useState('');
  const [lookingUpPin, setLookingUpPin] = useState(false);

  const handlePinChange = async (val) => {
    const clean = val.replace(/\D/g, '').slice(0, 6);
    setForm((prev) => ({ ...prev, pincode: clean }));
    if (clean.length === 6) {
      setLookingUpPin(true);
      try {
        const res = await lookupPincodeDetails(clean);
        if (res.ok) {
          setForm((prev) => ({
            ...prev,
            city: prev.city.trim() ? prev.city : (res.district || prev.city),
            state: prev.state.trim() ? prev.state : (res.state || prev.state)
          }));
        }
      } finally {
        setLookingUpPin(false);
      }
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    const digitsMobile = form.mobile.replace(/\D/g, '');
    if (!form.name.trim()) {
      setError('Recipient name is required.');
      return;
    }
    if (digitsMobile.length < 10) {
      setError('Enter a valid 10-digit phone number.');
      return;
    }
    if (!form.houseNo.trim()) {
      setError('House / Flat / Building is required.');
      return;
    }
    if (!form.street.trim()) {
      setError('Area / Street / Landmark is required.');
      return;
    }
    if (!/^\d{6}$/.test(form.pincode.trim())) {
      setError('Enter a valid 6-digit PIN code.');
      return;
    }
    onSubmit({
      ...form,
      name: form.name.trim(),
      mobile: digitsMobile.slice(-10),
      houseNo: form.houseNo.trim(),
      street: form.street.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      pincode: form.pincode.trim()
    });
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      {error && (
        <div style={{ backgroundColor: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', padding: '0.6rem 0.85rem', borderRadius: '6px', fontSize: '0.82rem', fontWeight: 600 }}>
          {error}
        </div>
      )}

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)', marginRight: '0.25rem' }}>Address Type:</span>
        {['Home', 'Work', 'Other'].map((tag) => {
          const active = form.label === tag;
          return (
            <button
              key={tag}
              type="button"
              onClick={() => setForm((prev) => ({ ...prev, label: tag }))}
              style={{
                padding: '0.3rem 0.75rem',
                fontSize: '0.76rem',
                fontWeight: 600,
                borderRadius: '999px',
                border: active ? '1px solid var(--primary-color)' : '1px solid var(--border-color)',
                backgroundColor: active ? 'var(--btn-bg)' : 'var(--bg-surface)',
                color: active ? 'var(--btn-text)' : 'var(--text-main)',
                cursor: 'pointer'
              }}
            >
              {tag}
            </button>
          );
        })}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
        <div>
          <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.25rem' }}>Recipient Name *</label>
          <input
            type="text"
            className="form-control"
            placeholder="Full name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
        </div>
        <div>
          <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.25rem' }}>Phone Number *</label>
          <input
            type="tel"
            className="form-control"
            placeholder="10-digit mobile number"
            maxLength={10}
            value={form.mobile}
            onChange={(e) => setForm({ ...form, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) })}
            required
          />
        </div>
      </div>

      <div>
        <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.25rem' }}>House No, Flat, Building *</label>
        <input
          type="text"
          className="form-control"
          placeholder="e.g. Flat 204, Sri Sai Residency, D.No 45-12-8"
          value={form.houseNo}
          onChange={(e) => setForm({ ...form, houseNo: e.target.value })}
          required
        />
      </div>

      <div>
        <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.25rem' }}>Area, Street, Landmark *</label>
        <input
          type="text"
          className="form-control"
          placeholder="e.g. Akkayyapalem Main Road"
          value={form.street}
          onChange={(e) => setForm({ ...form, street: e.target.value })}
          required
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem' }}>
        <div>
          <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.25rem' }}>
            PIN Code * {lookingUpPin ? '(Looking up...)' : ''}
          </label>
          <input
            type="text"
            className="form-control"
            placeholder="6-digit PIN"
            maxLength={6}
            value={form.pincode}
            onChange={(e) => handlePinChange(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.25rem' }}>City / Town</label>
          <input
            type="text"
            className="form-control"
            placeholder="Visakhapatnam"
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
          />
        </div>
        <div>
          <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.25rem' }}>State</label>
          <input
            type="text"
            className="form-control"
            placeholder="Andhra Pradesh"
            value={form.state}
            onChange={(e) => setForm({ ...form, state: e.target.value })}
          />
        </div>
      </div>

      {showDefaultCheckbox && (
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.84rem', color: 'var(--text-main)', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={Boolean(form.isDefault)}
            onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
          />
          <span>Make this my default delivery address</span>
        </label>
      )}

      <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
        <button type="submit" disabled={saving} className="btn btn-primary" style={{ flex: 1, padding: '0.7rem 1rem' }}>
          {saving ? 'Saving...' : submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn btn-outline" style={{ padding: '0.7rem 1rem' }}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
