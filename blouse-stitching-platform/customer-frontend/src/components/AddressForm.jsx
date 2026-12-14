import { useCallback, useEffect, useRef, useState } from 'react';
import {
  combineCityAndDistrict,
  detectCurrentLocation,
  lookupPincodeDetails,
  splitCityAndDistrict
} from '../utils/locationLookup';
import { MapPinIcon } from './Icons';

const EMPTY_FORM = {
  label: '',
  name: '',
  mobile: '',
  houseNo: '',
  street: '',
  city: '',
  district: '',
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
  const [form, setForm] = useState(() => {
    const parsed = splitCityAndDistrict(initialValues?.city);
    return {
      ...EMPTY_FORM,
      ...(initialValues || {}),
      city: parsed.city,
      district: initialValues?.district || parsed.district
    };
  });
  const [error, setError] = useState('');
  const [lookingUpPin, setLookingUpPin] = useState(false);
  const [detectingGps, setDetectingGps] = useState(false);
  const [pinStatus, setPinStatus] = useState(null);
  const lookupSeqRef = useRef(0);

  const handleUseCurrentGps = async () => {
    setError('');
    setDetectingGps(true);
    try {
      const res = await detectCurrentLocation({ persistNavbar: false });
      setForm((prev) => ({
        ...prev,
        houseNo: prev.houseNo.trim() || res.houseNo || prev.houseNo,
        street: res.street || res.area || prev.street,
        city: res.city || res.area || res.district || '',
        district: res.district || '',
        state: res.state || '',
        pincode: res.pincode || prev.pincode
      }));
      if (res.msg) {
        setPinStatus({ ok: true, msg: res.msg });
      }
    } catch (err) {
      setError(err.message || 'Unable to detect your current location.');
    } finally {
      setDetectingGps(false);
    }
  };

  const fetchAndApplyPin = useCallback(async (cleanPin) => {
    const seq = ++lookupSeqRef.current;
    setLookingUpPin(true);
    setPinStatus(null);
    try {
      const res = await lookupPincodeDetails(cleanPin, { persistNavbar: false });
      if (seq !== lookupSeqRef.current) return;
      if (res.ok) {
        setForm((prev) => ({
          ...prev,
          city: res.city || res.area || res.district || '',
          district: res.district || '',
          state: res.state || ''
        }));
        setPinStatus({ ok: true, msg: res.msg });
      } else {
        setForm((prev) => ({
          ...prev,
          city: '',
          district: '',
          state: ''
        }));
        setPinStatus({ ok: false, msg: res.msg });
      }
    } finally {
      if (seq === lookupSeqRef.current) {
        setLookingUpPin(false);
      }
    }
  }, []);

  useEffect(() => {
    const initPin = String(initialValues?.pincode || '').replace(/\D/g, '').slice(0, 6);
    if (initPin.length === 6 && (!form.city.trim() || !form.district.trim() || !form.state.trim())) {
      fetchAndApplyPin(initPin);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePinChange = (val) => {
    const clean = val.replace(/\D/g, '').slice(0, 6);
    setForm((prev) => ({ ...prev, pincode: clean }));
    if (clean.length === 6) {
      fetchAndApplyPin(clean);
    } else {
      lookupSeqRef.current += 1;
      setLookingUpPin(false);
      setPinStatus(null);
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
      city: combineCityAndDistrict(form.city, form.district),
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

      <button
        type="button"
        onClick={handleUseCurrentGps}
        disabled={detectingGps || lookingUpPin}
        className="btn btn-outline"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.45rem',
          padding: '0.55rem 0.9rem',
          fontSize: '0.82rem',
          width: '100%'
        }}
      >
        <MapPinIcon size={15} />
        <span>{detectingGps ? 'Detecting Current Location...' : 'Use My Current Location (GPS)'}</span>
      </button>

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

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.75rem' }}>
        <div>
          <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.25rem' }}>
            PIN Code * {lookingUpPin ? '(Fetching...)' : ''}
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
            placeholder="Auto-filled from PIN"
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
          />
        </div>
        <div>
          <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.25rem' }}>District</label>
          <input
            type="text"
            className="form-control"
            placeholder="Auto-filled from PIN"
            value={form.district}
            onChange={(e) => setForm({ ...form, district: e.target.value })}
          />
        </div>
        <div>
          <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.25rem' }}>State</label>
          <input
            type="text"
            className="form-control"
            placeholder="Auto-filled from PIN"
            value={form.state}
            onChange={(e) => setForm({ ...form, state: e.target.value })}
          />
        </div>
      </div>

      {pinStatus && (
        <div
          style={{
            padding: '0.45rem 0.75rem',
            borderRadius: '6px',
            fontSize: '0.78rem',
            fontWeight: 600,
            backgroundColor: pinStatus.ok ? 'rgba(22, 163, 74, 0.1)' : 'rgba(220, 38, 38, 0.1)',
            border: `1px solid ${pinStatus.ok ? 'rgba(22, 163, 74, 0.35)' : 'rgba(220, 38, 38, 0.35)'}`,
            color: pinStatus.ok ? '#15803D' : '#DC2626'
          }}
        >
          {pinStatus.ok ? `✓ ${pinStatus.msg}` : pinStatus.msg}
        </div>
      )}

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
