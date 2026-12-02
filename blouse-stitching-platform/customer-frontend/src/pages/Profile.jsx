import { useContext, useEffect, useState, useCallback } from 'react';
import { AuthContext } from '../context/AuthContext';
import { Navigate, Link, useNavigate } from 'react-router-dom';
import { 
  ShoppingBagIcon, 
  MapPinIcon, 
  ReceiptIcon, 
  DownloadIcon, 
  WhatsAppIcon, 
  RefreshIcon, 
  AlertCircleIcon, 
  InfoIcon 
} from '../components/Icons';
import api from '../services/api';
import { useStorefrontSync } from '../utils/realtime';
import { formatISTDateTime } from '../utils/dateTime';
import { getReorderTarget } from '../utils/orderActions';

function Profile() {
  const { user, login, refreshUser } = useContext(AuthContext);
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');
  const [confirmCancelOrder, setConfirmCancelOrder] = useState(null);
  const [cancellationNotice, setCancellationNotice] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const [measurements, setMeasurements] = useState({
    bust: '', waist: '', shoulder: '', blouseLength: '', sleeveLength: '', armhole: '', frontNeck: '', backNeck: '', otherMeasurements: ''
  });
  const [measSaved, setMeasSaved] = useState(false);
  const [showProfileDetails, setShowProfileDetails] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: '',
    email: '',
    address: '',
    city: '',
    state: '',
    pincode: ''
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState('');
  const [profileError, setProfileError] = useState('');
  const [showMeasurements, setShowMeasurements] = useState(false);

  const startEditingProfile = () => {
    setProfileForm({
      name: user?.name || '',
      email: user?.email || '',
      address: user?.address || '',
      city: user?.city || '',
      state: user?.state || '',
      pincode: user?.pincode || ''
    });
    setProfileError('');
    setProfileSavedMsg('');
    setShowProfileDetails(true);
    setIsEditingProfile(true);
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
        city: profileForm.city.trim(),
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
      stroke="#111111"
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
    if (userId) {
      api.get('/orders/my-orders').then(res => setOrders(res.data)).catch(err => console.error(err));
      api.get('/users/me/measurements').then(res => {
        if (res.data) setMeasurements(prev => ({ ...prev, ...res.data }));
      }).catch(() => {});
    }
  }, [userId]);

  useEffect(() => {
    if (userId) {
      refreshUser?.();
      fetchOrders();
    }
  }, [userId, fetchOrders]);

  useStorefrontSync(['orders', 'users'], () => {
    refreshUser?.();
    fetchOrders();
  });

  const saveMeasurements = (e) => {
    e.preventDefault();
    api.post('/users/me/measurements', measurements)
       .then(res => {
         setMeasurements(res.data);
         setMeasSaved(true);
         setTimeout(() => setMeasSaved(false), 3000);
       })
       .catch(err => console.error(err));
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

  if (!user) return <Navigate to="/login" />;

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
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1.5rem', borderBottom: '1px solid #EAEAEA', paddingBottom: '1.5rem'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: '1.15rem'}}>
          <div style={{width: '62px', height: '62px', borderRadius: '50%', backgroundColor: '#111111', border: '1.5px solid #C59B27', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.65rem', fontWeight: 600, fontFamily: 'var(--font-serif)', flexShrink: 0}}>
            {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
          </div>
          <div>
            <span style={{fontSize: '0.68rem', letterSpacing: '0.18em', textTransform: 'uppercase', color: '#C59B27', fontWeight: 700, display: 'block', marginBottom: '0.2rem'}}>
              MY ACCOUNT
            </span>
            <h2 style={{margin: 0, fontFamily: 'var(--font-serif)', fontSize: '2rem', color: '#111111', lineHeight: 1.15}}>
              Namaste, {user.name || 'Guest'}!
            </h2>
            <p style={{margin: '0.25rem 0 0 0', color: '#666666', fontSize: '0.9rem'}}>
              {user.email}{user.mobile ? ` • ${user.mobile}` : ''}
            </p>
          </div>
        </div>

        <div style={{display: 'flex', gap: '0.85rem', flexWrap: 'wrap'}}>
          <div style={{background: '#FAF9F6', padding: '0.7rem 1.2rem', border: '1px solid #EAEAEA', textAlign: 'center', minWidth: '96px'}}>
            <span style={{fontSize: '0.66rem', color: '#777777', textTransform: 'uppercase', letterSpacing: '0.08em'}}>Orders</span>
            <strong style={{display: 'block', fontSize: '1.25rem', color: '#111111', marginTop: '0.1rem'}}>{orders.length}</strong>
          </div>
          <div style={{background: '#FAF9F6', padding: '0.7rem 1.2rem', border: '1px solid #EAEAEA', textAlign: 'center', minWidth: '96px'}}>
            <span style={{fontSize: '0.66rem', color: '#777777', textTransform: 'uppercase', letterSpacing: '0.08em'}}>Active</span>
            <strong style={{display: 'block', fontSize: '1.25rem', color: '#1E40AF', marginTop: '0.1rem'}}>{activeOrdersCount}</strong>
          </div>
          <div style={{background: '#FAF9F6', padding: '0.7rem 1.2rem', border: '1px solid #EAEAEA', textAlign: 'center', minWidth: '116px'}}>
            <span style={{fontSize: '0.66rem', color: '#777777', textTransform: 'uppercase', letterSpacing: '0.08em'}}>Total Spend</span>
            <strong style={{display: 'block', fontSize: '1.25rem', color: '#166534', marginTop: '0.1rem'}}>₹{totalSpent.toLocaleString('en-IN')}</strong>
          </div>
        </div>
      </div>
      
      {error && <div style={{backgroundColor: 'var(--error-color)', color: 'white', padding: '1rem', borderRadius: 'var(--radius-md)', marginBottom: '2rem'}}>{error}</div>}

      <div style={{display: 'flex', gap: '2rem', flexWrap: 'wrap', alignItems: 'flex-start'}}>
        {/* Left Column: Account Summary & Hidden-by-Default Measurements */}
        <div style={{flex: '1 1 320px', maxWidth: '400px', width: '100%'}}>
          {/* Collapsible Profile Details Card (Hidden by Default) */}
          <div className="card" style={{padding: '1.25rem 1.75rem', marginBottom: '1.25rem', border: '1px solid #EAEAEA', backgroundColor: '#FFFFFF'}}>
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
                color: '#111111'
              }}
            >
              <div>
                <h3 style={{fontFamily: 'var(--font-serif)', margin: 0, fontSize: '1.2rem', color: '#111111'}}>
                  Profile Details
                </h3>
                <span style={{fontSize: '0.78rem', color: '#666666'}}>
                  {user.name || user.email} {user.pincode ? `• PIN ${user.pincode}` : '(Click to view)'}
                </span>
              </div>
              <ChevronIcon open={showProfileDetails} />
            </button>

            {showProfileDetails && (
              <div style={{marginTop: '1.15rem', paddingTop: '0.85rem', borderTop: '1px solid #F1F1F1'}}>
                {profileSavedMsg && (
                  <div style={{backgroundColor: '#F0FDF4', border: '1px solid #BBF7D0', color: '#166534', padding: '0.6rem 0.85rem', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.9rem'}}>
                    {profileSavedMsg}
                  </div>
                )}

                {!isEditingProfile ? (
                  <div style={{display: 'flex', flexDirection: 'column', fontSize: '0.9rem'}}>
                    <div style={{padding: '0.65rem 0', borderBottom: '1px solid #F5F5F5'}}>
                      <span style={{display: 'block', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#888888', marginBottom: '0.15rem'}}>Full Name</span>
                      <strong style={{color: '#111111'}}>{user.name || 'Not set'}</strong>
                    </div>
                    <div style={{padding: '0.65rem 0', borderBottom: '1px solid #F5F5F5'}}>
                      <span style={{display: 'block', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#888888', marginBottom: '0.15rem'}}>Email Address</span>
                      <strong style={{color: '#111111', wordBreak: 'break-word'}}>{user.email}</strong>
                    </div>
                    <div style={{padding: '0.65rem 0', borderBottom: '1px solid #F5F5F5'}}>
                      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                        <span style={{fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#888888'}}>Mobile Number</span>
                        <span style={{fontSize: '0.66rem', color: '#888888'}}>Cannot be changed</span>
                      </div>
                      <strong style={{color: '#111111', display: 'block', marginTop: '0.15rem'}}>{user.mobile || 'Not set'}</strong>
                    </div>
                    <div style={{padding: '0.65rem 0 1rem 0'}}>
                      <span style={{display: 'block', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#888888', marginBottom: '0.15rem'}}>Delivery Address</span>
                      <span style={{color: '#333333', lineHeight: 1.5, display: 'block'}}>
                        {user.address
                          ? [user.address, user.city, user.state, user.pincode ? `PIN ${user.pincode}` : '']
                              .filter(Boolean)
                              .join(', ')
                          : 'No address set'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={startEditingProfile}
                      className="btn btn-outline"
                      style={{width: '100%', padding: '0.6rem 1rem', fontSize: '0.82rem'}}
                    >
                      Edit Email &amp; Address
                    </button>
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
                      <label htmlFor="edit-profile-mobile" style={{fontSize: '0.76rem', fontWeight: 600, display: 'block', marginBottom: '0.25rem', color: '#666666'}}>
                        Mobile Number (Locked)
                      </label>
                      <input
                        id="edit-profile-mobile"
                        type="text"
                        className="form-control"
                        value={user.mobile || 'Not set'}
                        readOnly
                        disabled
                        style={{backgroundColor: '#F3F4F6', color: '#6B7280', cursor: 'not-allowed'}}
                      />
                      <span style={{fontSize: '0.72rem', color: '#888888', display: 'block', marginTop: '0.2rem'}}>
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

                    <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.7rem'}}>
                      <div>
                        <label htmlFor="edit-profile-city" style={{fontSize: '0.76rem', fontWeight: 600, display: 'block', marginBottom: '0.25rem'}}>
                          City
                        </label>
                        <input
                          id="edit-profile-city"
                          type="text"
                          className="form-control"
                          value={profileForm.city}
                          onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                          placeholder="Visakhapatnam"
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
                          placeholder="Andhra Pradesh"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="edit-profile-pincode" style={{fontSize: '0.76rem', fontWeight: 600, display: 'block', marginBottom: '0.25rem'}}>
                        PIN Code (6 digits)
                      </label>
                      <input
                        id="edit-profile-pincode"
                        type="text"
                        maxLength={6}
                        className="form-control"
                        value={profileForm.pincode}
                        onChange={(e) => setProfileForm({ ...profileForm, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                        placeholder="530016"
                      />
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

          {/* Collapsible Saved Measurements Card (Hidden by Default) */}
          <div className="card" style={{padding: '1.25rem 1.75rem', border: '1px solid #EAEAEA', backgroundColor: '#FFFFFF'}}>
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
                color: '#111111'
              }}
            >
              <div>
                <h3 style={{fontFamily: 'var(--font-serif)', margin: 0, fontSize: '1.2rem', color: '#111111'}}>
                  Saved Measurements
                </h3>
                <span style={{fontSize: '0.78rem', color: '#666666'}}>
                  {measurements.bust || measurements.waist
                    ? `Bust ${measurements.bust || '—'}" • Waist ${measurements.waist || '—'}" (Click to edit)`
                    : 'View or update your blouse fit (Inches)'}
                </span>
              </div>
              <ChevronIcon open={showMeasurements} />
            </button>

            {showMeasurements && (
              <div style={{marginTop: '1.25rem', paddingTop: '1.15rem', borderTop: '1px solid #F1F1F1'}}>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem'}}>
                  <span style={{fontSize: '0.78rem', color: '#666666'}}>All sizes in inches</span>
                  <Link to="/guide" style={{fontSize: '0.82rem', color: '#8B6B11', fontWeight: 600, textDecoration: 'underline'}}>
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

                  <div style={{gridColumn: '1 / span 2'}}>
                    <label htmlFor="profile-otherMeasurements" style={{fontSize:'0.78rem', fontWeight: 600}}>Special Fit Notes</label>
                    <textarea id="profile-otherMeasurements" name="otherMeasurements" className="form-control" rows="2" placeholder="e.g. Broad shoulders, prefer 2-inch inner margin..." value={measurements.otherMeasurements || ''} onChange={e=>setMeasurements({...measurements, otherMeasurements: e.target.value})}></textarea>
                  </div>

                  <div style={{gridColumn: '1 / span 2'}}>
                    <button type="submit" className="btn btn-primary" style={{width: '100%', padding: '0.7rem'}}>
                      Save Measurements
                    </button>
                    {measSaved && <span style={{color:'var(--success-color)', fontSize:'0.85rem', display:'block', marginTop:'0.5rem', textAlign:'center', fontWeight: 600}}>✓ Measurements saved successfully!</span>}
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
        
        {/* Right Column: Order History */}
        <div style={{flex: '2 1 420px', width: '100%'}}>
          <div className="card" style={{padding: '1.75rem 2rem', border: '1px solid #EAEAEA', backgroundColor: '#FFFFFF'}}>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F1F1', paddingBottom: '0.85rem', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '0.75rem'}}>
              <h3 style={{fontFamily: 'var(--font-serif)', margin: 0, fontSize: '1.35rem', color: '#111111'}}>
                My Stitching Orders
              </h3>
              <Link to="/orders" className="btn btn-outline" style={{padding: '0.45rem 0.95rem', fontSize: '0.8rem', textDecoration: 'none'}}>
                Open Full Order History →
              </Link>
            </div>
            
            {orders.length === 0 ? (
              <div style={{textAlign: 'center', padding: '3rem 1rem'}}>
                <div style={{display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '64px', height: '64px', borderRadius: '50%', background: '#FAF6ED', color: '#C59B27', marginBottom: '1rem'}}>
                  <ShoppingBagIcon size={30} />
                </div>
                <h4 style={{fontFamily: 'var(--font-serif)', fontSize: '1.35rem', marginBottom: '0.45rem', color: '#111111'}}>No orders placed yet</h4>
                <p style={{color: '#666666', marginBottom: '1.5rem', fontSize: '0.92rem'}}>Choose a design from our collection or build a custom blouse in our studio.</p>
                <div style={{display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap'}}>
                  <Link to="/catalogue" className="btn btn-primary" style={{textDecoration: 'none'}}>Browse Catalogue</Link>
                  <Link to="/studio" className="btn btn-outline" style={{textDecoration: 'none'}}>Custom Studio</Link>
                </div>
              </div>
            ) : (
              <div style={{display: 'flex', flexDirection: 'column', gap: '1.25rem'}}>
                {orders.map(order => {
                  const canCancel = order.orderStatus === 'ORDER_PLACED' || order.orderStatus === 'PAYMENT_CONFIRMED';
                  const isCancelled = order.orderStatus === 'CANCELLED';
                  const hasSuccessfulPayment = order.paymentStatus === 'SUCCESS';
                  const paidAmt = order.paidAmount != null 
                    ? order.paidAmount 
                    : (order.paymentType === 'ADVANCE_20' ? Math.round(order.amount * 0.20) : order.amount);
                  
                  return (
                    <div key={order.id} style={{padding: '1.35rem 1.5rem', backgroundColor: '#FAFAFA', border: '1px solid #EAEAEA'}}>
                      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem'}}>
                        <div>
                          <div style={{display: 'flex', alignItems: 'center', gap: '0.75rem'}}>
                            <h4 style={{margin: 0, fontFamily: 'var(--font-sans)', fontSize: '1.2rem'}}>{order.orderNumber}</h4>
                            <span style={{
                              fontSize: '0.75rem', fontWeight: 600, padding: '0.2rem 0.6rem', borderRadius: '12px',
                              backgroundColor: isCancelled ? '#FEE2E2' : (order.orderStatus.includes('DELIVERED') ? '#DCFCE7' : '#DBEAFE'),
                              color: isCancelled ? '#991B1B' : (order.orderStatus.includes('DELIVERED') ? '#166534' : '#1E40AF')
                            }}>
                              {getStatusDisplay(order.orderStatus)}
                            </span>
                          </div>
                          <p style={{color: 'var(--text-main)', fontSize: '0.95rem', margin: '0.35rem 0', fontWeight: 500}}>
                            {order.design?.name || order.customDesignName || 'Custom Blouse'}
                          </p>
                          <div style={{fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.25rem'}}>
                            Ordered: {formatISTDateTime(order.createdAt)}
                          </div>
                          <div style={{color: 'var(--text-muted)', fontSize: '0.85rem', lineHeight: '1.4'}}>
                            <div>
                              Stitching Total: <strong>₹{order.amount}</strong> • Payment: <strong style={{color: order.paymentStatus === 'SUCCESS' ? '#16A34A' : order.paymentStatus === 'UNDER_REVIEW' ? '#D97706' : 'inherit'}}>{order.paymentStatus === 'SUCCESS' ? 'PAID' : (isCancelled ? 'CANCELLED' : order.paymentStatus)}</strong>
                            </div>
                            <div style={{marginTop: '0.2rem'}}>
                              Plan: <strong>{order.paymentType === 'ADVANCE_20' ? '20% Advance Booking' : 'Full Payment (100%)'}</strong> • Paid: <strong>₹{paidAmt}</strong>
                              {order.transactionNumber && (
                                <span> • Txn ID: <code style={{color: 'var(--primary-color)', fontWeight: 600}}>{order.transactionNumber}</code></span>
                              )}
                            </div>
                            {(order.measurementType === 'SAMPLE_BLOUSE' || order.specialInstructions?.includes('SAMPLE BLOUSE')) && (
                              <div style={{marginTop: '0.25rem', color: '#B45309', fontWeight: 600, fontSize: '0.8rem'}}>
                                📦 Fit: Sample Blouse Provided by Customer
                              </div>
                            )}
                          </div>
                        </div>
                        
                        <div style={{display: 'flex', gap: '0.5rem', flexWrap: 'wrap'}}>
                          <Link 
                            to="/track" 
                            className="btn btn-primary" 
                            style={{padding: '0.45rem 0.9rem', fontSize: '0.85rem', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.35rem'}} 
                            state={{orderNumber: order.orderNumber}}
                          >
                            Track <MapPinIcon size={13} />
                          </Link>

                          <button
                            type="button"
                            onClick={() => {
                              const { path, state } = getReorderTarget(order);
                              navigate(path, { state });
                            }}
                            className="btn btn-outline"
                            style={{padding: '0.45rem 0.9rem', fontSize: '0.85rem', borderColor: '#C59B27', color: '#8B6B11', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.35rem'}}
                          >
                            <RefreshIcon size={13} /> Reorder
                          </button>

                          {(order.paymentStatus === 'SUCCESS' || order.paymentStatus === 'UNDER_REVIEW') && (
                            <>
                              <Link 
                                to="/success" 
                                className="btn btn-outline" 
                                style={{padding: '0.45rem 0.9rem', fontSize: '0.85rem', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.35rem'}} 
                                state={{orderNumber: order.orderNumber}}
                              >
                                Invoice <ReceiptIcon size={13} />
                              </Link>
                              <a 
                                href={`${api.defaults.baseURL || '/api'}/orders/${order.id}/invoice`} 
                                target="_blank" 
                                rel="noreferrer"
                                className="btn btn-outline" 
                                style={{padding: '0.45rem 0.9rem', fontSize: '0.85rem', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.35rem'}}
                                title="Download PDF Invoice"
                              >
                                <DownloadIcon size={13} /> PDF
                              </a>
                            </>
                          )}

                          <a 
                            href={`https://wa.me/918341085629?text=Hello%20Ammaji%20Fashions,%20I%20need%20help%20with%20my%20stitching%20order%20#${order.orderNumber}`} 
                            target="_blank" 
                            rel="noreferrer"
                            className="btn btn-outline" 
                            style={{padding: '0.45rem 0.9rem', fontSize: '0.85rem', textDecoration: 'none', color: '#16A34A', borderColor: '#16A34A', display: 'inline-flex', alignItems: 'center', gap: '0.35rem'}}
                          >
                            <WhatsAppIcon size={14} /> WhatsApp Stylist
                          </a>

                          {canCancel && (
                            <button 
                              onClick={() => setConfirmCancelOrder(order)} 
                              className="btn btn-outline" 
                              style={{padding: '0.45rem 0.9rem', fontSize: '0.85rem', color: 'var(--error-color)', borderColor: 'var(--error-color)'}}
                            >
                              Cancel Order
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Cancelled Order Section */}
                      {isCancelled && (
                        hasSuccessfulPayment ? (
                          /* Refund in Progress Box (Displayed ONLY when payment was done and successful!) */
                          <div style={{
                            marginTop: '1.25rem',
                            padding: '1.25rem',
                            backgroundColor: '#FFFBEB',
                            border: '1px solid #FDE68A',
                            borderRadius: '8px'
                          }}>
                            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem'}}>
                              <div style={{display: 'flex', alignItems: 'center', gap: '0.5rem'}}>
                                <RefreshIcon size={18} color="#92400E" />
                                <strong style={{color: '#92400E', fontSize: '0.95rem'}}>
                                  Refund Status: {order.refundStatus === 'REFUND_COMPLETED' ? 'Refund Completed' : 'Refund Processing'}
                                </strong>
                              </div>
                              <span style={{fontSize: '0.8rem', background: '#FEF3C7', color: '#B45309', padding: '0.2rem 0.6rem', borderRadius: '12px', fontWeight: 600}}>
                                Expected within 2 days
                              </span>
                            </div>

                            <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', fontSize: '0.85rem', color: '#78350F', marginBottom: '1rem'}}>
                              <div>
                                <span style={{color: '#92400E', fontWeight: 600}}>Refund Amount:</span> ₹{paidAmt}
                              </div>
                              <div>
                                <span style={{color: '#92400E', fontWeight: 600}}>Payment Option:</span> {order.paymentType === 'ADVANCE_20' ? '20% Advance Booking' : '100% Full Payment'}
                              </div>
                              <div>
                                <span style={{color: '#92400E', fontWeight: 600}}>Transaction Ref:</span> {order.transactionNumber || 'TXN-RECORD'}
                              </div>
                              <div>
                                <span style={{color: '#92400E', fontWeight: 600}}>Credited To:</span> Original payment source
                              </div>
                            </div>

                            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', paddingTop: '0.75rem', borderTop: '1px dashed #FCD34D'}}>
                              <span style={{fontSize: '0.82rem', color: '#92400E'}}>
                                Have questions regarding your refund?
                              </span>
                              <a 
                                href={`https://wa.me/918341085629?text=Hello%20Ammaji%20Fashions,%20I%20would%20like%20to%20check%20the%20refund%20status%20for%20cancelled%20order%20%23${order.orderNumber}%20(Txn%20Ref:%20${order.transactionNumber || 'N/A'},%20Refund%20Amount:%20%E2%82%B9${paidAmt}).`}
                                target="_blank"
                                rel="noreferrer"
                                style={{color: '#15803D', fontWeight: 600, fontSize: '0.85rem', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.35rem'}}
                              >
                                <WhatsAppIcon size={14} /> Check Refund Status on WhatsApp →
                              </a>
                            </div>
                          </div>
                        ) : (
                          /* Unpaid / Payment Cancelled Box (NO Refund amount or Txn ref, just clear note) */
                          <div style={{
                            marginTop: '1.25rem',
                            padding: '1rem 1.25rem',
                            backgroundColor: '#F9FAFB',
                            border: '1px solid #E5E7EB',
                            borderRadius: '8px'
                          }}>
                            <div style={{display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem'}}>
                              <AlertCircleIcon size={16} color="#6B7280" />
                              <strong style={{color: '#4B5563', fontSize: '0.9rem'}}>Payment Cancelled</strong>
                            </div>
                            <p style={{color: '#6B7280', fontSize: '0.88rem', margin: 0, lineHeight: 1.5, display: 'flex', alignItems: 'center', gap: '0.35rem'}}>
                              <InfoIcon size={14} color="#6B7280" /> <span><strong>Note:</strong> Payment was cancelled. If any amount was deducted, it will return in 3 days.</span>
                            </p>
                          </div>
                        )
                      )}
                    </div>
                  );
                })}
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
            <div style={{display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '64px', height: '64px', borderRadius: '50%', background: cancellationNotice.hasRefund ? '#FEF3C7' : '#F3F4F6', color: cancellationNotice.hasRefund ? '#D97706' : '#6B7280', marginBottom: '1.25rem'}}>
              {cancellationNotice.hasRefund ? <RefreshIcon size={36} color="#D97706" /> : <AlertCircleIcon size={36} color="#6B7280" />}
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
                  backgroundColor: '#F9FAFB',
                  border: '1px solid #E5E7EB',
                  padding: '1.25rem',
                  borderRadius: '8px',
                  marginBottom: '1.75rem',
                  textAlign: 'left'
                }}>
                  <p style={{color: '#4B5563', fontSize: '0.95rem', lineHeight: '1.6', margin: 0}}>
                    Order #{cancellationNotice.orderNumber} has been cancelled.
                    <br /><br />
                    <span style={{display: 'inline-flex', alignItems: 'center', gap: '0.35rem'}}><InfoIcon size={14} color="#6B7280" /> <strong>Note:</strong></span> Payment was not completed. If any amount was deducted, it will return in 3 days.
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
