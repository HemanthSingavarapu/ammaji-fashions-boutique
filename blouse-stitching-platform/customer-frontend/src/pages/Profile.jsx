import { useContext, useEffect, useState, useCallback, useRef } from 'react';
import { AuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Navigate, Link } from 'react-router-dom';
import { 
  ShoppingBagIcon, 
  WhatsAppIcon, 
  RefreshIcon, 
  AlertCircleIcon, 
  InfoIcon 
} from '../components/Icons';
import MinimalOrderCard from '../components/MinimalOrderCard';
import AddressForm from '../components/AddressForm';
import api, { getStoredToken } from '../services/api';
import { useStorefrontSync } from '../utils/realtime';
import {
  hasMeasurementValues,
  normalizeMeasurements,
  readSavedMeasurementsCache,
  writeSavedMeasurementsCache
} from '../utils/measurementCache';
import {
  readSavedAddressesCache,
  writeSavedAddressesCache,
  selectDeliveryAddress,
  syncAddressesAfterDelete,
  formatAddressLines
} from '../utils/addressBook';
import {
  combineCityAndDistrict,
  lookupPincodeDetails,
  splitCityAndDistrict
} from '../utils/locationLookup';

function Profile() {
  const { user, login, refreshUser } = useContext(AuthContext);
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');
  const [confirmCancelOrder, setConfirmCancelOrder] = useState(null);
  const [cancellationNotice, setCancellationNotice] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const [measurements, setMeasurements] = useState(() => {
    const cached = readSavedMeasurementsCache(user?.id);
    return normalizeMeasurements(cached);
  });
  const [measSaved, setMeasSaved] = useState(false);
  const [measSaving, setMeasSaving] = useState(false);
  const [isEditingMeasurements, setIsEditingMeasurements] = useState(false);
  const [showProfileDetails, setShowProfileDetails] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: '',
    email: '',
    address: '',
    city: '',
    district: '',
    state: '',
    pincode: ''
  });
  const [lookingUpProfilePin, setLookingUpProfilePin] = useState(false);
  const [profilePinStatus, setProfilePinStatus] = useState(null);
  const profilePinSeqRef = useRef(0);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState('');
  const [profileError, setProfileError] = useState('');
  const [showMeasurements, setShowMeasurements] = useState(false);
  const [addresses, setAddresses] = useState(() => readSavedAddressesCache(user?.id));
  const [showAddresses, setShowAddresses] = useState(false);
  const [showOrdersSection, setShowOrdersSection] = useState(false);
  const [addressFormMode, setAddressFormMode] = useState(null); // null | 'add' | addressObject
  const [addressSaving, setAddressSaving] = useState(false);
  const [confirmDeleteAddressId, setConfirmDeleteAddressId] = useState(null);
  const [deletingAddressId, setDeletingAddressId] = useState(null);
  const [removingDefaultAddress, setRemovingDefaultAddress] = useState(false);

  const fetchProfilePincode = async (cleanPin) => {
    const seq = ++profilePinSeqRef.current;
    setLookingUpProfilePin(true);
    setProfilePinStatus(null);
    try {
      const res = await lookupPincodeDetails(cleanPin, { persistNavbar: false });
      if (seq !== profilePinSeqRef.current) return;
      if (res.ok) {
        setProfileForm((prev) => ({
          ...prev,
          city: res.city || res.area || res.district || '',
          district: res.district || '',
          state: res.state || ''
        }));
        setProfilePinStatus({ ok: true, msg: res.msg });
      } else {
        setProfileForm((prev) => ({
          ...prev,
          city: '',
          district: '',
          state: ''
        }));
        setProfilePinStatus({ ok: false, msg: res.msg });
      }
    } finally {
      if (seq === profilePinSeqRef.current) {
        setLookingUpProfilePin(false);
      }
    }
  };

  const handleProfilePinChange = (val) => {
    const clean = val.replace(/\D/g, '').slice(0, 6);
    setProfileForm((prev) => ({ ...prev, pincode: clean }));
    if (clean.length === 6) {
      fetchProfilePincode(clean);
    } else {
      profilePinSeqRef.current += 1;
      setLookingUpProfilePin(false);
      setProfilePinStatus(null);
    }
  };

  const startEditingProfile = () => {
    const parsed = splitCityAndDistrict(user?.city);
    const initPin = String(user?.pincode || '').replace(/\D/g, '').slice(0, 6);
    setProfileForm({
      name: user?.name || '',
      email: user?.email || '',
      address: user?.address || '',
      city: parsed.city,
      district: parsed.district,
      state: user?.state || '',
      pincode: initPin
    });
    setProfilePinStatus(null);
    setProfileError('');
    setProfileSavedMsg('');
    setShowProfileDetails(true);
    setIsEditingProfile(true);
    if (initPin.length === 6 && (!parsed.city || !parsed.district || !user?.state)) {
      fetchProfilePincode(initPin);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileError('');
    setProfileSavedMsg('');

    const cleanName = profileForm.name.trim();
    const cleanEmail = profileForm.email.trim().toLowerCase();
    const cleanPin = profileForm.pincode.trim();

    if (!cleanName) {
      setProfileError('Full name is required.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setProfileError('Please enter a valid email address.');
      return;
    }
    if (cleanPin && !/^\d{6}$/.test(cleanPin)) {
      setProfileError('PIN code must be exactly 6 digits.');
      return;
    }

    setProfileSaving(true);
    try {
      const res = await api.put('/auth/me', {
        name: cleanName,
        email: cleanEmail,
        address: profileForm.address.trim(),
        city: combineCityAndDistrict(profileForm.city, profileForm.district),
        state: profileForm.state.trim(),
        pincode: cleanPin
      });
      if (res.data?.token && res.data?.user) {
        login(res.data.token, res.data.user);
      } else {
        await refreshUser?.();
      }
      setIsEditingProfile(false);
      setProfileSavedMsg('✓ Profile details updated successfully!');
      showToast('Profile details updated!', 'success');
      setTimeout(() => setProfileSavedMsg(''), 4000);
    } catch (err) {
      const detail = err.response?.data?.detail;
      setProfileError(typeof detail === 'string' ? detail : 'Failed to update profile details.');
    } finally {
      setProfileSaving(false);
    }
  };

  const ChevronIcon = ({ open }) => (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{
        flexShrink: 0,
        transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
        transition: 'transform 0.2s ease'
      }}
      aria-hidden="true"
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );

  const userId = user?.id;
  const fetchOrders = useCallback(() => {
    if (userId && getStoredToken()) {
      api.get('/orders/my-orders').then(res => setOrders(res.data)).catch(err => console.error(err));
      api.get('/users/me/measurements').then(res => {
        if (res.data && hasMeasurementValues(res.data)) {
          const normalized = normalizeMeasurements(res.data);
          setMeasurements(normalized);
          writeSavedMeasurementsCache(userId, normalized);
        }
      }).catch(() => {});
      api.get('/users/me/addresses').then(res => {
        if (Array.isArray(res.data)) {
          setAddresses(res.data);
          writeSavedAddressesCache(userId, res.data);
        }
      }).catch(() => {});
    }
  }, [userId]);

  useEffect(() => {
    if (userId && getStoredToken()) {
      refreshUser?.();
      fetchOrders();
    }
  }, [userId, fetchOrders]);

  useStorefrontSync(['orders', 'users'], () => {
    if (userId && getStoredToken()) {
      refreshUser?.();
      fetchOrders();
    }
  });

  const handleSaveAddress = async (formPayload) => {
    setAddressSaving(true);
    try {
      if (addressFormMode && typeof addressFormMode === 'object' && addressFormMode.id) {
        await api.put(`/users/me/addresses/${addressFormMode.id}`, formPayload);
        showToast('Delivery address updated!', 'success');
      } else {
        const res = await api.post('/users/me/addresses', formPayload);
        if (res.data && (formPayload.isDefault || addresses.length === 0)) {
          selectDeliveryAddress(userId, res.data);
        }
        showToast('New delivery address added!', 'success');
      }
      const listRes = await api.get('/users/me/addresses');
      if (Array.isArray(listRes.data)) {
        setAddresses(listRes.data);
        writeSavedAddressesCache(userId, listRes.data);
      }
      setAddressFormMode(null);
      await refreshUser?.();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to save address.', 'warning');
    } finally {
      setAddressSaving(false);
    }
  };

  const handleSetDefaultAddress = async (addr) => {
    try {
      await api.put(`/users/me/addresses/${addr.id}/default`);
      const listRes = await api.get('/users/me/addresses');
      if (Array.isArray(listRes.data)) {
        setAddresses(listRes.data);
        writeSavedAddressesCache(userId, listRes.data);
      }
      selectDeliveryAddress(userId, { ...addr, isDefault: true });
      showToast(`Delivering to ${addr.name}`, 'success');
      await refreshUser?.();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Could not update default address.', 'warning');
    }
  };

  const clearLegacyProfileAddress = async () => {
    try {
      const authRes = await api.put('/auth/me', {
        address: '',
        city: '',
        state: '',
        pincode: ''
      });
      if (authRes.data?.token && authRes.data?.user) {
        login(authRes.data.token, authRes.data.user);
      } else {
        await refreshUser?.();
      }
    } catch {
      await refreshUser?.();
    }
  };

  const handleDeleteAddress = async (addr) => {
    setDeletingAddressId(addr.id);
    try {
      await api.delete(`/users/me/addresses/${addr.id}`);
      const listRes = await api.get('/users/me/addresses');
      const nextList = Array.isArray(listRes.data)
        ? listRes.data.filter((item) => Number(item.id) !== Number(addr.id))
        : addresses.filter((item) => Number(item.id) !== Number(addr.id));
      setAddresses(nextList);
      writeSavedAddressesCache(userId, nextList);
      syncAddressesAfterDelete(userId, addr.id, nextList);
      setConfirmDeleteAddressId(null);
      if (nextList.length === 0) {
        await clearLegacyProfileAddress();
      } else {
        await refreshUser?.();
      }
      showToast('Address removed.', 'success');
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to delete address.', 'warning');
    } finally {
      setDeletingAddressId(null);
    }
  };

  const handleRemoveProfileDefaultAddress = async () => {
    setRemovingDefaultAddress(true);
    try {
      const defaultSaved = addresses.find((a) => a.isDefault) || (addresses.length === 1 ? addresses[0] : null);
      if (defaultSaved) {
        await api.delete(`/users/me/addresses/${defaultSaved.id}`);
        const listRes = await api.get('/users/me/addresses');
        const nextList = Array.isArray(listRes.data)
          ? listRes.data.filter((item) => Number(item.id) !== Number(defaultSaved.id))
          : addresses.filter((item) => Number(item.id) !== Number(defaultSaved.id));
        setAddresses(nextList);
        writeSavedAddressesCache(userId, nextList);
        syncAddressesAfterDelete(userId, defaultSaved.id, nextList);
        if (nextList.length === 0) {
          await clearLegacyProfileAddress();
        } else {
          await refreshUser?.();
        }
      } else {
        await clearLegacyProfileAddress();
      }
      setProfileSavedMsg('Default address removed.');
      showToast('Default address removed.', 'success');
      setTimeout(() => setProfileSavedMsg(''), 3500);
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to remove default address.', 'warning');
    } finally {
      setRemovingDefaultAddress(false);
    }
  };

  const hasSavedMeasurements = hasMeasurementValues(measurements);

  const saveMeasurements = (e) => {
    e.preventDefault();
    setMeasSaving(true);
    const payload = {
      bust: measurements.bust === '' ? null : Number(measurements.bust),
      waist: measurements.waist === '' ? null : Number(measurements.waist),
      shoulder: measurements.shoulder === '' ? null : Number(measurements.shoulder),
      blouseLength: measurements.blouseLength === '' ? null : Number(measurements.blouseLength),
      sleeveLength: measurements.sleeveLength === '' ? null : Number(measurements.sleeveLength),
      armhole: measurements.armhole === '' ? null : Number(measurements.armhole),
      frontNeck: measurements.frontNeck === '' ? null : Number(measurements.frontNeck),
      backNeck: measurements.backNeck === '' ? null : Number(measurements.backNeck),
      otherMeasurements: measurements.otherMeasurements?.trim() || null
    };
    api.post('/users/me/measurements', payload)
       .then(res => {
         const savedObj = res.data && hasMeasurementValues(res.data) ? normalizeMeasurements(res.data) : normalizeMeasurements(payload);
         setMeasurements(savedObj);
         writeSavedMeasurementsCache(userId, savedObj);
         setMeasSaved(true);
         setIsEditingMeasurements(false);
         showToast('Measurements saved for future orders!', 'success');
         setTimeout(() => setMeasSaved(false), 3500);
       })
       .catch(err => {
         console.error(err);
         showToast('Could not save measurements. Please try again.', 'warning');
       })
       .finally(() => setMeasSaving(false));
  };

  const handleConfirmCancel = async () => {
    if (!confirmCancelOrder) return;
    setCancelling(true);
    try {
      const res = await api.post(`/orders/${confirmCancelOrder.id}/cancel`);
      fetchOrders();
      const updatedOrder = res.data;
      const hadPayment = updatedOrder.paymentStatus === 'SUCCESS';
      
      const paidAmt = updatedOrder.paidAmount != null 
        ? updatedOrder.paidAmount 
        : (updatedOrder.paymentType === 'ADVANCE_20' ? Math.round(updatedOrder.amount * 0.20) : updatedOrder.amount);
      
      const cancelledData = {
        orderNumber: updatedOrder.orderNumber,
        transactionNumber: updatedOrder.transactionNumber,
        paidAmount: hadPayment ? paidAmt : 0,
        hasRefund: hadPayment
      };
      setConfirmCancelOrder(null);
      setCancellationNotice(cancelledData);
    } catch (err) {
      setError(err.response?.data || "Failed to cancel order.");
      setConfirmCancelOrder(null);
    }
    setCancelling(false);
  };

  if (!user || !getStoredToken()) return <Navigate to="/login" />;

  const getStatusDisplay = (statusEnum) => {
    if (!statusEnum) return '';
    return statusEnum.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  const totalSpent = orders
    .filter(o => o.paymentStatus === 'SUCCESS')
    .reduce((sum, o) => sum + (o.amount || 0), 0);

  const activeOrdersCount = orders.filter(o => !['DELIVERED', 'CANCELLED'].includes(o.orderStatus)).length;

  return (
    <div className="container section" style={{maxWidth: '1160px'}}>
      {/* Top Banner */}
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '1.5rem'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: '1.15rem'}}>
          <div style={{width: '62px', height: '62px', borderRadius: '50%', backgroundColor: '#111111', border: '1.5px solid #C59B27', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.65rem', fontWeight: 600, fontFamily: 'var(--font-serif)', flexShrink: 0}}>
            {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
          </div>
          <div>
            <span style={{fontSize: '0.68rem', letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--gold-text)', fontWeight: 700, display: 'block', marginBottom: '0.2rem'}}>
              MY ACCOUNT
            </span>
            <h2 style={{margin: 0, fontFamily: 'var(--font-serif)', fontSize: '2rem', color: 'var(--text-main)', lineHeight: 1.15}}>
              Namaste, {user.name || 'Guest'}!
            </h2>
            <p style={{margin: '0.25rem 0 0 0', color: 'var(--text-muted)', fontSize: '0.9rem'}}>
              {user.email}{user.mobile ? ` • ${user.mobile}` : ''}
            </p>
          </div>
        </div>

        <div style={{display: 'flex', gap: '0.85rem', flexWrap: 'wrap'}}>
          <div style={{background: 'var(--bg-surface-elevated)', padding: '0.7rem 1.2rem', border: '1px solid var(--border-color)', textAlign: 'center', minWidth: '96px'}}>
            <span style={{fontSize: '0.66rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em'}}>Orders</span>
            <strong style={{display: 'block', fontSize: '1.25rem', color: 'var(--text-main)', marginTop: '0.1rem'}}>{orders.length}</strong>
          </div>
          <div style={{background: 'var(--bg-surface-elevated)', padding: '0.7rem 1.2rem', border: '1px solid var(--border-color)', textAlign: 'center', minWidth: '96px'}}>
            <span style={{fontSize: '0.66rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em'}}>Active</span>
            <strong style={{display: 'block', fontSize: '1.25rem', color: 'var(--gold-text)', marginTop: '0.1rem'}}>{activeOrdersCount}</strong>
          </div>
          <div style={{background: 'var(--bg-surface-elevated)', padding: '0.7rem 1.2rem', border: '1px solid var(--border-color)', textAlign: 'center', minWidth: '116px'}}>
            <span style={{fontSize: '0.66rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em'}}>Total Spend</span>
            <strong style={{display: 'block', fontSize: '1.25rem', color: 'var(--success-color)', marginTop: '0.1rem'}}>₹{totalSpent.toLocaleString('en-IN')}</strong>
          </div>
        </div>
      </div>
      
      {error && <div style={{backgroundColor: 'var(--error-color)', color: 'white', padding: '1rem', borderRadius: 'var(--radius-md)', marginBottom: '2rem'}}>{error}</div>}

      <div style={{display: 'flex', gap: '2rem', flexWrap: 'wrap', alignItems: 'flex-start'}}>
        {/* Left Column: Account Summary & Hidden-by-Default Measurements */}
        <div style={{flex: '1 1 320px', maxWidth: '400px', width: '100%'}}>
          {/* Collapsible Profile Details Card (Hidden by Default) */}
          <div className="card" style={{padding: '1.25rem 1.75rem', marginBottom: '1.25rem', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-surface)'}}>
            <button
              type="button"
              onClick={() => setShowProfileDetails(prev => !prev)}
              aria-expanded={showProfileDetails}
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem',
                background: 'none',
                border: 'none',
                padding: '0.25rem 0',
                cursor: 'pointer',
                textAlign: 'left',
                color: 'var(--text-main)'
              }}
            >
              <div>
                <h3 style={{fontFamily: 'var(--font-serif)', margin: 0, fontSize: '1.2rem', color: 'var(--text-main)'}}>
                  Profile Details
                </h3>
                <span style={{fontSize: '0.78rem', color: 'var(--text-muted)'}}>
                  {user.name || user.email} {user.pincode ? `• PIN ${user.pincode}` : '(Click to view)'}
                </span>
              </div>
              <ChevronIcon open={showProfileDetails} />
            </button>

            {showProfileDetails && (
              <div style={{marginTop: '1.15rem', paddingTop: '0.85rem', borderTop: '1px solid var(--border-color)'}}>
                {profileSavedMsg && (
                  <div style={{backgroundColor: '#F0FDF4', border: '1px solid #BBF7D0', color: '#166534', padding: '0.6rem 0.85rem', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.9rem'}}>
                    {profileSavedMsg}
                  </div>
                )}

                {!isEditingProfile ? (
                  <div style={{display: 'flex', flexDirection: 'column', fontSize: '0.9rem'}}>
                    <div style={{padding: '0.65rem 0', borderBottom: '1px solid var(--border-color)'}}>
                      <span style={{display: 'block', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: '0.15rem'}}>Full Name</span>
                      <strong style={{color: 'var(--text-main)'}}>{user.name || 'Not set'}</strong>
                    </div>
                    <div style={{padding: '0.65rem 0', borderBottom: '1px solid var(--border-color)'}}>
                      <span style={{display: 'block', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: '0.15rem'}}>Email Address</span>
                      <strong style={{color: 'var(--text-main)', wordBreak: 'break-word'}}>{user.email}</strong>
                    </div>
                    <div style={{padding: '0.65rem 0', borderBottom: '1px solid var(--border-color)'}}>
                      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                        <span style={{fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)'}}>Mobile Number</span>
                        <span style={{fontSize: '0.66rem', color: 'var(--text-muted)'}}>Cannot be changed</span>
                      </div>
                      <strong style={{color: 'var(--text-main)', display: 'block', marginTop: '0.15rem'}}>{user.mobile || 'Not set'}</strong>
                    </div>
                    <div style={{padding: '0.65rem 0 1rem 0'}}>
                      <span style={{display: 'block', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: '0.15rem'}}>Delivery Address</span>
                      <span style={{color: 'var(--text-main)', lineHeight: 1.5, display: 'block'}}>
                        {user.address || user.city || user.state || user.pincode
                          ? [user.address, user.city, user.state, user.pincode ? `PIN ${user.pincode}` : '']
                              .filter(Boolean)
                              .join(', ')
                          : 'No address set'}
                      </span>
                    </div>
                    <div style={{display: 'flex', gap: '0.6rem', flexWrap: 'wrap'}}>
                      <button
                        type="button"
                        onClick={startEditingProfile}
                        className="btn btn-outline"
                        style={{flex: 1, padding: '0.6rem 1rem', fontSize: '0.82rem'}}
                      >
                        Edit Email &amp; Address
                      </button>
                      {(user.address || user.city || user.state || user.pincode) && (
                        <button
                          type="button"
                          onClick={handleRemoveProfileDefaultAddress}
                          disabled={removingDefaultAddress}
                          className="btn btn-outline"
                          style={{
                            padding: '0.6rem 0.9rem',
                            fontSize: '0.8rem',
                            color: 'var(--error-color)',
                            borderColor: 'var(--error-color)'
                          }}
                        >
                          {removingDefaultAddress ? 'Removing...' : 'Delete Address'}
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSaveProfile} style={{display: 'flex', flexDirection: 'column', gap: '0.85rem'}}>
                    {profileError && (
                      <div style={{backgroundColor: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', padding: '0.6rem 0.85rem', fontSize: '0.82rem'}}>
                        {profileError}
                      </div>
                    )}

                    <div>
                      <label htmlFor="edit-profile-name" style={{fontSize: '0.76rem', fontWeight: 600, display: 'block', marginBottom: '0.25rem'}}>
                        Full Name *
                      </label>
                      <input
                        id="edit-profile-name"
                        type="text"
                        className="form-control"
                        value={profileForm.name}
                        onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                        required
                      />
                    </div>

                    <div>
                      <label htmlFor="edit-profile-email" style={{fontSize: '0.76rem', fontWeight: 600, display: 'block', marginBottom: '0.25rem'}}>
                        Email Address *
                      </label>
                      <input
                        id="edit-profile-email"
                        type="email"
                        className="form-control"
                        value={profileForm.email}
                        onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                        required
                      />
                    </div>

                    <div>
                      <label htmlFor="edit-profile-mobile" style={{fontSize: '0.76rem', fontWeight: 600, display: 'block', marginBottom: '0.25rem', color: 'var(--text-muted)'}}>
                        Mobile Number (Locked)
                      </label>
                      <input
                        id="edit-profile-mobile"
                        type="text"
                        className="form-control"
                        value={user.mobile || 'Not set'}
                        readOnly
                        disabled
                        style={{backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--text-muted)', cursor: 'not-allowed'}}
                      />
                      <span style={{fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.2rem'}}>
                        Registered phone number cannot be changed.
                      </span>
                    </div>

                    <div>
                      <label htmlFor="edit-profile-address" style={{fontSize: '0.76rem', fontWeight: 600, display: 'block', marginBottom: '0.25rem'}}>
                        Street / House / Flat Address
                      </label>
                      <textarea
                        id="edit-profile-address"
                        className="form-control"
                        rows="2"
                        value={profileForm.address}
                        onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                        placeholder="House no, street, locality..."
                      />
                    </div>

                    <div>
                      <label htmlFor="edit-profile-pincode" style={{fontSize: '0.76rem', fontWeight: 600, display: 'block', marginBottom: '0.25rem'}}>
                        PIN Code (6 digits) {lookingUpProfilePin ? '(Fetching...)' : ''}
                      </label>
                      <input
                        id="edit-profile-pincode"
                        type="text"
                        maxLength={6}
                        className="form-control"
                        value={profileForm.pincode}
                        onChange={(e) => handleProfilePinChange(e.target.value)}
                        placeholder="530016"
                      />
                      {profilePinStatus && (
                        <div
                          style={{
                            marginTop: '0.4rem',
                            padding: '0.4rem 0.65rem',
                            borderRadius: '6px',
                            fontSize: '0.76rem',
                            fontWeight: 600,
                            backgroundColor: profilePinStatus.ok ? 'rgba(22, 163, 74, 0.1)' : 'rgba(220, 38, 38, 0.1)',
                            border: `1px solid ${profilePinStatus.ok ? 'rgba(22, 163, 74, 0.35)' : 'rgba(220, 38, 38, 0.35)'}`,
                            color: profilePinStatus.ok ? '#15803D' : '#DC2626'
                          }}
                        >
                          {profilePinStatus.ok ? `✓ ${profilePinStatus.msg}` : profilePinStatus.msg}
                        </div>
                      )}
                    </div>

                    <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.7rem'}}>
                      <div>
                        <label htmlFor="edit-profile-city" style={{fontSize: '0.76rem', fontWeight: 600, display: 'block', marginBottom: '0.25rem'}}>
                          City / Town
                        </label>
                        <input
                          id="edit-profile-city"
                          type="text"
                          className="form-control"
                          value={profileForm.city}
                          onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                          placeholder="Auto-filled from PIN"
                        />
                      </div>
                      <div>
                        <label htmlFor="edit-profile-district" style={{fontSize: '0.76rem', fontWeight: 600, display: 'block', marginBottom: '0.25rem'}}>
                          District
                        </label>
                        <input
                          id="edit-profile-district"
                          type="text"
                          className="form-control"
                          value={profileForm.district}
                          onChange={(e) => setProfileForm({ ...profileForm, district: e.target.value })}
                          placeholder="Auto-filled from PIN"
                        />
                      </div>
                      <div>
                        <label htmlFor="edit-profile-state" style={{fontSize: '0.76rem', fontWeight: 600, display: 'block', marginBottom: '0.25rem'}}>
                          State
                        </label>
                        <input
                          id="edit-profile-state"
                          type="text"
                          className="form-control"
                          value={profileForm.state}
                          onChange={(e) => setProfileForm({ ...profileForm, state: e.target.value })}
                          placeholder="Auto-filled from PIN"
                        />
                      </div>
                    </div>

                    <div style={{display: 'flex', gap: '0.65rem', marginTop: '0.25rem'}}>
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={profileSaving}
                        style={{flex: 1, padding: '0.65rem'}}
                      >
                        {profileSaving ? 'Saving...' : 'Save Details'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsEditingProfile(false);
                          setProfileError('');
                        }}
                        className="btn btn-outline"
                        disabled={profileSaving}
                        style={{padding: '0.65rem 1rem'}}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Saved Delivery Addresses Card */}
          <div className="card" style={{padding: '1.25rem 1.75rem', marginBottom: '1.25rem', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-surface)'}}>
            <button
              type="button"
              onClick={() => setShowAddresses(prev => !prev)}
              aria-expanded={showAddresses}
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem',
                background: 'none',
                border: 'none',
                padding: '0.25rem 0',
                cursor: 'pointer',
                textAlign: 'left',
                color: 'var(--text-main)'
              }}
            >
              <div>
                <h3 style={{fontFamily: 'var(--font-serif)', margin: 0, fontSize: '1.2rem', color: 'var(--text-main)'}}>
                  Saved Addresses ({addresses.length})
                </h3>
                <span style={{fontSize: '0.78rem', color: 'var(--text-muted)'}}>
                  Manage multiple recipient names, phone numbers &amp; locations
                </span>
              </div>
              <ChevronIcon open={showAddresses} />
            </button>

            {showAddresses && (
              <div style={{marginTop: '1.15rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)'}}>
                {addressFormMode ? (
                  <AddressForm
                    initialValues={
                      typeof addressFormMode === 'object'
                        ? addressFormMode
                        : { name: user?.name || '', mobile: user?.mobile || '', isDefault: addresses.length === 0 }
                    }
                    submitLabel={typeof addressFormMode === 'object' ? 'Update Address' : 'Save New Address'}
                    saving={addressSaving}
                    onSubmit={handleSaveAddress}
                    onCancel={() => setAddressFormMode(null)}
                  />
                ) : (
                  <div>
                    {addresses.length === 0 ? (
                      <p style={{fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: '0.9rem'}}>
                        No saved addresses yet. Add one with a recipient name and phone number for faster checkout.
                      </p>
                    ) : (
                      <div style={{display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '0.95rem'}}>
                        {addresses.map((addr) => (
                          <div
                            key={addr.id}
                            style={{
                              border: addr.isDefault ? '1.5px solid var(--gold-text)' : '1px solid var(--border-color)',
                              backgroundColor: addr.isDefault ? 'var(--cream-surface)' : 'var(--bg-surface-elevated)',
                              borderRadius: '8px',
                              padding: '0.85rem 0.95rem'
                            }}
                          >
                            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.35rem'}}>
                              <div style={{display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap'}}>
                                <strong style={{fontSize: '0.92rem', color: 'var(--text-main)'}}>{addr.name}</strong>
                                {addr.isDefault && (
                                  <span style={{fontSize: '0.68rem', fontWeight: 700, padding: '0.12rem 0.5rem', borderRadius: '999px', backgroundColor: '#DCFCE7', color: '#166534'}}>
                                    Default
                                  </span>
                                )}
                              </div>
                              <span style={{fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)'}}>
                                {addr.mobile}
                              </span>
                            </div>

                            <div style={{fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.45, marginBottom: '0.65rem'}}>
                              {formatAddressLines(addr)}
                            </div>

                            <div style={{display: 'flex', gap: '0.5rem', flexWrap: 'wrap'}}>
                              {!addr.isDefault && (
                                <button
                                  type="button"
                                  onClick={() => handleSetDefaultAddress(addr)}
                                  className="btn btn-outline"
                                  style={{padding: '0.28rem 0.65rem', fontSize: '0.74rem'}}
                                >
                                  Set Default
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setAddressFormMode(addr)}
                                className="btn btn-outline"
                                style={{padding: '0.28rem 0.65rem', fontSize: '0.74rem'}}
                              >
                                Edit
                              </button>
                              {confirmDeleteAddressId === addr.id ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={deletingAddressId === addr.id}
                                    onClick={() => handleDeleteAddress(addr)}
                                    className="btn btn-primary"
                                    style={{padding: '0.28rem 0.7rem', fontSize: '0.74rem', backgroundColor: '#DC2626', borderColor: '#DC2626', color: '#fff'}}
                                  >
                                    {deletingAddressId === addr.id ? 'Deleting...' : 'Confirm Delete'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={deletingAddressId === addr.id}
                                    onClick={() => setConfirmDeleteAddressId(null)}
                                    className="btn btn-outline"
                                    style={{padding: '0.28rem 0.65rem', fontSize: '0.74rem'}}
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteAddressId(addr.id)}
                                  className="btn btn-outline"
                                  style={{padding: '0.28rem 0.65rem', fontSize: '0.74rem', color: 'var(--error-color)', borderColor: 'var(--error-color)'}}
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setAddressFormMode('add')}
                      className="btn btn-primary"
                      style={{width: '100%', padding: '0.62rem 1rem', fontSize: '0.84rem'}}
                    >
                      + Add New Address
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Saved Measurements Card */}
          <div className="card" style={{padding: '1.25rem 1.75rem', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-surface)'}}>
            <button
              type="button"
              onClick={() => setShowMeasurements(prev => !prev)}
              aria-expanded={showMeasurements}
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem',
                background: 'none',
                border: 'none',
                padding: '0.25rem 0',
                cursor: 'pointer',
                textAlign: 'left',
                color: 'var(--text-main)'
              }}
            >
              <div>
                <h3 style={{fontFamily: 'var(--font-serif)', margin: 0, fontSize: '1.2rem', color: 'var(--text-main)'}}>
                  Saved Measurements
                </h3>
                <span style={{fontSize: '0.78rem', color: 'var(--text-muted)'}}>
                  {hasSavedMeasurements
                    ? `Bust ${measurements.bust || '—'}" • Waist ${measurements.waist || '—'}" • Saved for checkout`
                    : 'Add your blouse fit (Inches)'}
                </span>
              </div>
              <ChevronIcon open={showMeasurements} />
            </button>

            {showMeasurements && (
              <div style={{marginTop: '1.15rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)'}}>
                {measSaved && (
                  <div style={{backgroundColor: '#DCFCE7', border: '1px solid #BBF7D0', color: '#166534', padding: '0.55rem 0.85rem', borderRadius: '6px', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.9rem'}}>
                    ✓ Measurements saved and ready for checkout!
                  </div>
                )}

                {hasSavedMeasurements && !isEditingMeasurements ? (
                  <div>
                    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem'}}>
                      <span style={{fontSize: '0.78rem', color: 'var(--text-muted)'}}>All sizes in inches</span>
                      <Link to="/guide" style={{fontSize: '0.8rem', color: 'var(--gold-text)', fontWeight: 600, textDecoration: 'underline'}}>
                        Measure Guide →
                      </Link>
                    </div>

                    <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.55rem', marginBottom: '0.9rem'}}>
                      {[
                        ['Bust', measurements.bust],
                        ['Waist', measurements.waist],
                        ['Shoulder', measurements.shoulder],
                        ['Blouse Len', measurements.blouseLength],
                        ['Sleeve Len', measurements.sleeveLength],
                        ['Armhole', measurements.armhole],
                        ['Front Neck', measurements.frontNeck],
                        ['Back Neck', measurements.backNeck]
                      ]
                        .filter(([, val]) => val !== null && val !== undefined && String(val).trim() !== '')
                        .map(([label, val]) => (
                          <div
                            key={label}
                            style={{
                              backgroundColor: 'var(--bg-surface-elevated)',
                              border: '1px solid var(--border-color)',
                              borderRadius: '6px',
                              padding: '0.45rem 0.7rem',
                              fontSize: '0.84rem',
                              color: 'var(--text-main)'
                            }}
                          >
                            <span style={{color: 'var(--text-muted)', fontSize: '0.74rem', display: 'block'}}>{label}</span>
                            <strong>{val}&quot;</strong>
                          </div>
                        ))}
                    </div>

                    {measurements.otherMeasurements && (
                      <div style={{backgroundColor: 'var(--bg-surface-elevated)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.55rem 0.75rem', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.9rem'}}>
                        <strong style={{color: 'var(--text-main)'}}>Fit Notes:</strong> {measurements.otherMeasurements}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setIsEditingMeasurements(true)}
                      className="btn btn-outline"
                      style={{width: '100%', padding: '0.6rem 1rem', fontSize: '0.84rem'}}
                    >
                      ✏️ Modify Measurements
                    </button>
                  </div>
                ) : (
                  <div>
                    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem'}}>
                      <span style={{fontSize: '0.78rem', color: 'var(--text-muted)'}}>All sizes in inches</span>
                      <Link to="/guide" style={{fontSize: '0.82rem', color: 'var(--gold-text)', fontWeight: 600, textDecoration: 'underline'}}>
                        Measure Guide →
                      </Link>
                    </div>

                    <form onSubmit={saveMeasurements} style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem'}}>
                      <div><label htmlFor="profile-bust" style={{fontSize:'0.78rem', fontWeight: 600}}>Bust</label><input id="profile-bust" name="bust" type="number" step="0.5" className="form-control" value={measurements.bust || ''} onChange={e=>setMeasurements({...measurements, bust: e.target.value})} placeholder="34" /></div>
                      <div><label htmlFor="profile-waist" style={{fontSize:'0.78rem', fontWeight: 600}}>Waist</label><input id="profile-waist" name="waist" type="number" step="0.5" className="form-control" value={measurements.waist || ''} onChange={e=>setMeasurements({...measurements, waist: e.target.value})} placeholder="28" /></div>
                      <div><label htmlFor="profile-shoulder" style={{fontSize:'0.78rem', fontWeight: 600}}>Shoulder</label><input id="profile-shoulder" name="shoulder" type="number" step="0.5" className="form-control" value={measurements.shoulder || ''} onChange={e=>setMeasurements({...measurements, shoulder: e.target.value})} placeholder="14.5" /></div>
                      <div><label htmlFor="profile-blouseLength" style={{fontSize:'0.78rem', fontWeight: 600}}>Blouse Len</label><input id="profile-blouseLength" name="blouseLength" type="number" step="0.5" className="form-control" value={measurements.blouseLength || ''} onChange={e=>setMeasurements({...measurements, blouseLength: e.target.value})} placeholder="14" /></div>
                      <div><label htmlFor="profile-sleeveLength" style={{fontSize:'0.78rem', fontWeight: 600}}>Sleeve Len</label><input id="profile-sleeveLength" name="sleeveLength" type="number" step="0.5" className="form-control" value={measurements.sleeveLength || ''} onChange={e=>setMeasurements({...measurements, sleeveLength: e.target.value})} placeholder="10.5" /></div>
                      <div><label htmlFor="profile-armhole" style={{fontSize:'0.78rem', fontWeight: 600}}>Armhole</label><input id="profile-armhole" name="armhole" type="number" step="0.5" className="form-control" value={measurements.armhole || ''} onChange={e=>setMeasurements({...measurements, armhole: e.target.value})} placeholder="16" /></div>
                      <div><label htmlFor="profile-frontNeck" style={{fontSize:'0.78rem', fontWeight: 600}}>Front Neck</label><input id="profile-frontNeck" name="frontNeck" type="number" step="0.5" className="form-control" value={measurements.frontNeck || ''} onChange={e=>setMeasurements({...measurements, frontNeck: e.target.value})} placeholder="6.5" /></div>
                      <div><label htmlFor="profile-backNeck" style={{fontSize:'0.78rem', fontWeight: 600}}>Back Neck</label><input id="profile-backNeck" name="backNeck" type="number" step="0.5" className="form-control" value={measurements.backNeck || ''} onChange={e=>setMeasurements({...measurements, backNeck: e.target.value})} placeholder="9.5" /></div>

                      <div style={{gridColumn: '1 / span 2'}}>
                        <label htmlFor="profile-otherMeasurements" style={{fontSize:'0.78rem', fontWeight: 600}}>Special Fit Notes</label>
                        <textarea id="profile-otherMeasurements" name="otherMeasurements" className="form-control" rows="2" placeholder="e.g. Broad shoulders, prefer 2-inch inner margin..." value={measurements.otherMeasurements || ''} onChange={e=>setMeasurements({...measurements, otherMeasurements: e.target.value})}></textarea>
                      </div>

                      <div style={{gridColumn: '1 / span 2', display: 'flex', gap: '0.6rem'}}>
                        <button type="submit" disabled={measSaving} className="btn btn-primary" style={{flex: 1, padding: '0.7rem'}}>
                          {measSaving ? 'Saving...' : 'Save Measurements'}
                        </button>
                        {hasSavedMeasurements && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsEditingMeasurements(false);
                              fetchOrders();
                            }}
                            className="btn btn-outline"
                            style={{padding: '0.7rem 1rem'}}
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </form>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        
        {/* Right Column: Order History */}
        <div style={{flex: '2 1 420px', width: '100%'}}>
          <div className="card" style={{padding: '1.25rem 1.75rem', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-surface)'}}>
            <button
              type="button"
              onClick={() => setShowOrdersSection(prev => !prev)}
              aria-expanded={showOrdersSection}
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem',
                background: 'none',
                border: 'none',
                padding: '0.25rem 0',
                cursor: 'pointer',
                textAlign: 'left',
                color: 'var(--text-main)'
              }}
            >
              <div>
                <h3 style={{fontFamily: 'var(--font-serif)', margin: 0, fontSize: '1.25rem', color: 'var(--text-main)'}}>
                  My Stitching Orders ({orders.length})
                </h3>
                <span style={{fontSize: '0.78rem', color: 'var(--text-muted)'}}>
                  {orders.length > 0 ? `${activeOrdersCount} active • Click to view details` : 'No orders placed yet'}
                </span>
              </div>
              <ChevronIcon open={showOrdersSection} />
            </button>

            {showOrdersSection && (
              <div style={{marginTop: '1.15rem', paddingTop: '1.15rem', borderTop: '1px solid var(--border-color)'}}>
                <div style={{display: 'flex', justifyContent: 'flex-end', marginBottom: '1.15rem'}}>
                  <Link to="/orders" className="btn btn-outline" style={{padding: '0.45rem 0.95rem', fontSize: '0.8rem', textDecoration: 'none'}}>
                    Open Full Order History →
                  </Link>
                </div>

                {orders.length === 0 ? (
                  <div style={{textAlign: 'center', padding: '2.5rem 1rem'}}>
                    <div style={{display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '64px', height: '64px', borderRadius: '50%', background: 'var(--cream-surface)', color: 'var(--gold-text)', border: '1px solid var(--cream-border)', marginBottom: '1rem'}}>
                      <ShoppingBagIcon size={30} />
                    </div>
                    <h4 style={{fontFamily: 'var(--font-serif)', fontSize: '1.35rem', marginBottom: '0.45rem', color: 'var(--text-main)'}}>No orders placed yet</h4>
                    <p style={{color: 'var(--text-muted)', marginBottom: '1.5rem', fontSize: '0.92rem'}}>Choose a design from our collection or build a custom blouse in our studio.</p>
                    <div style={{display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap'}}>
                      <Link to="/catalogue" className="btn btn-primary" style={{textDecoration: 'none'}}>Browse Catalogue</Link>
                      <Link to="/studio" className="btn btn-outline" style={{textDecoration: 'none'}}>Custom Studio</Link>
                    </div>
                  </div>
                ) : (
                  <div style={{display: 'flex', flexDirection: 'column', gap: '1rem'}}>
                    {orders.map(order => (
                      <MinimalOrderCard
                        key={order.id}
                        order={order}
                        compact
                        onCancelClick={setConfirmCancelOrder}
                        onError={setError}
                        onRefresh={fetchOrders}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmCancelOrder && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.6)',
          backdropFilter: 'blur(3px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 3500,
          padding: '1rem'
        }}>
          <div className="card" style={{
            maxWidth: '480px',
            width: '100%',
            padding: '2rem',
            textAlign: 'center',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)'
          }}>
            <div style={{fontSize: '2.5rem', marginBottom: '1rem'}}>⚠️</div>
            <h3 style={{fontSize: '1.4rem', marginBottom: '0.75rem', fontFamily: 'var(--font-serif)'}}>
              Cancel Order #{confirmCancelOrder.orderNumber}?
            </h3>
            <p style={{color: 'var(--text-muted)', fontSize: '0.95rem', lineHeight: '1.5', marginBottom: '1.5rem'}}>
              Are you sure you wish to cancel this bespoke stitching order?
              {confirmCancelOrder.paymentStatus === 'SUCCESS' && (
                <span> Any paid amount will be automatically credited to your original payment source within 2 business days.</span>
              )}
            </p>
            <div style={{display: 'flex', gap: '1rem', justifyContent: 'center'}}>
              <button 
                onClick={handleConfirmCancel} 
                className="btn btn-primary" 
                style={{backgroundColor: 'var(--error-color)', padding: '0.75rem 1.5rem'}}
                disabled={cancelling}
              >
                {cancelling ? 'Cancelling...' : 'Yes, Cancel Order'}
              </button>
              <button 
                onClick={() => setConfirmCancelOrder(null)} 
                className="btn btn-outline" 
                style={{padding: '0.75rem 1.5rem'}}
                disabled={cancelling}
              >
                Keep Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancellation & Refund Prompt Modal */}
      {cancellationNotice && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.6)',
          backdropFilter: 'blur(3px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 3600,
          padding: '1rem'
        }}>
          <div className="card" style={{
            maxWidth: '520px',
            width: '100%',
            padding: '2.5rem',
            textAlign: 'center',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.25)',
            border: cancellationNotice.hasRefund ? '2px solid #FCD34D' : '2px solid var(--border-color)'
          }}>
            <div style={{display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '64px', height: '64px', borderRadius: '50%', background: cancellationNotice.hasRefund ? '#FEF3C7' : 'var(--bg-surface-elevated)', color: cancellationNotice.hasRefund ? '#D97706' : 'var(--text-muted)', marginBottom: '1.25rem'}}>
              {cancellationNotice.hasRefund ? <RefreshIcon size={36} color="#D97706" /> : <AlertCircleIcon size={36} color="var(--text-muted)" />}
            </div>
            <h3 style={{fontSize: '1.5rem', marginBottom: '1rem', fontFamily: 'var(--font-serif)', color: 'var(--text-main)'}}>
              Order Cancelled
            </h3>
            
            {cancellationNotice.hasRefund ? (
              <>
                <div style={{
                  backgroundColor: '#FFFBEB',
                  border: '1px solid #FDE68A',
                  padding: '1.25rem',
                  borderRadius: '8px',
                  marginBottom: '1.75rem',
                  textAlign: 'left'
                }}>
                  <p style={{color: '#92400E', fontSize: '1rem', lineHeight: '1.6', margin: 0, fontWeight: 500}}>
                    We observe that you have cancelled the order and the amount you have paid (<strong>₹{cancellationNotice.paidAmount}</strong>) will be refunded within 2 days. For any queries, reach us here:
                  </p>
                </div>

                <div style={{display: 'flex', flexDirection: 'column', gap: '0.85rem'}}>
                  <a 
                    href={`https://wa.me/918341085629?text=Hello%20Ammaji%20Fashions,%20I%20have%20cancelled%20order%20%23${cancellationNotice.orderNumber}%20(Txn%20Ref:%20${cancellationNotice.transactionNumber || 'N/A'}).%20Please%20update%20me%20on%20the%20status%20of%20the%20refund%20of%20%E2%82%B9${cancellationNotice.paidAmount}.`}
                    target="_blank" 
                    rel="noreferrer"
                    className="btn btn-primary"
                    style={{
                      backgroundColor: '#25D366',
                      borderColor: '#25D366',
                      color: '#fff',
                      padding: '0.85rem 1.5rem',
                      fontSize: '1rem',
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      textDecoration: 'none'
                    }}
                  >
                    <WhatsAppIcon size={18} color="#ffffff" /> Check Refund Status on WhatsApp
                  </a>

                  <button 
                    onClick={() => setCancellationNotice(null)} 
                    className="btn btn-outline" 
                    style={{padding: '0.75rem 1.5rem', fontSize: '0.95rem'}}
                  >
                    Acknowledge & Close
                  </button>
                </div>
              </>
            ) : (
              <>
                <div style={{
                  backgroundColor: 'var(--bg-surface-elevated)',
                  border: '1px solid var(--border-color)',
                  padding: '1.25rem',
                  borderRadius: '8px',
                  marginBottom: '1.75rem',
                  textAlign: 'left'
                }}>
                  <p style={{color: 'var(--text-main)', fontSize: '0.95rem', lineHeight: '1.6', margin: 0}}>
                    Order #{cancellationNotice.orderNumber} has been cancelled.
                    <br /><br />
                    <span style={{display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-muted)'}}><InfoIcon size={14} color="var(--text-muted)" /> <strong>Note:</strong></span> Payment was not completed. If any amount was deducted, it will return in 3 days.
                  </p>
                </div>

                <button 
                  onClick={() => setCancellationNotice(null)} 
                  className="btn btn-primary" 
                  style={{padding: '0.75rem 1.5rem', fontSize: '0.95rem', width: '100%'}}
                >
                  Close
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default Profile;
