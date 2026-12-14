import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useContext, useState, useEffect, useRef } from 'react';
import { AuthContext } from '../context/AuthContext';
import { usePaymentGuard } from '../context/PaymentGuardContext';
import { useTheme } from '../context/ThemeContext';
import { UserIcon, HeartIcon, SearchIcon, MapPinIcon, PhoneIcon, AlertCircleIcon, SunIcon, MoonIcon } from './Icons';
import {
  readSavedDeliveryLocation,
  lookupPincodeDetails,
  detectCurrentLocation
} from '../utils/locationLookup';
import {
  readSavedAddressesCache,
  writeSavedAddressesCache,
  readSelectedAddressId,
  clearSelectedAddressId,
  pickActiveAddress,
  selectDeliveryAddress,
  formatAddressLines
} from '../utils/addressBook';
import { combineCityAndDistrict } from '../utils/locationLookup';
import api from '../services/api';
import AddressForm from './AddressForm';
import './Navbar.css';

const SEARCH_PLACEHOLDERS = [
  'Search Bridal Maggam',
  'Search Kanjeevaram Silk',
  'Search Temple Sleeves',
  'Search Deep Back Dori',
  'Search Velvet Blouses'
];

function Navbar() {
  const { user, logout } = useContext(AuthContext);
  const { confirmBeforeLeaving } = usePaymentGuard();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showWishlistAuthModal, setShowWishlistAuthModal] = useState(false);
  const [showLogoutConfirmModal, setShowLogoutConfirmModal] = useState(false);
  const [showPincodeModal, setShowPincodeModal] = useState(false);
  const savedLocInit = readSavedDeliveryLocation();
  const [navPincode, setNavPincode] = useState(() => savedLocInit?.pincode || '');
  const [pincodeResult, setPincodeResult] = useState(() => (savedLocInit?.msg ? { ok: true, msg: savedLocInit.msg } : null));
  const [deliveryCity, setDeliveryCity] = useState(() => savedLocInit?.label || 'Add delivery location');
  const [checkingPincode, setCheckingPincode] = useState(false);
  const [detectingLocation, setDetectingLocation] = useState(false);
  const navPinSeqRef = useRef(0);
  const [savedAddresses, setSavedAddresses] = useState(() => readSavedAddressesCache(user?.id));
  const [selectedAddressId, setSelectedAddressId] = useState(() => readSelectedAddressId(user?.id));
  const [showAddAddressInNav, setShowAddAddressInNav] = useState(false);
  const [navAddressInitialValues, setNavAddressInitialValues] = useState(null);
  const [savingNavAddress, setSavingNavAddress] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [placeholderIdx, setPlaceholderIdx] = useState(0);

  useEffect(() => {
    const onLocationUpdated = (e) => {
      const loc = e?.detail;
      if (!loc) {
        setDeliveryCity('Add delivery location');
        setNavPincode('');
        setPincodeResult(null);
        setSelectedAddressId(null);
        return;
      }
      if (loc.label) setDeliveryCity(loc.label);
      if (loc.pincode) setNavPincode(loc.pincode);
      if (loc.msg) setPincodeResult({ ok: Boolean(loc.ok), msg: loc.msg, source: loc.source, gpsData: loc });
      if (loc.addressId) setSelectedAddressId(loc.addressId);
    };
    const onAddressesUpdated = (e) => {
      if (user?.id && Array.isArray(e?.detail?.list)) {
        setSavedAddresses(e.detail.list);
      }
    };
    const onAddressSelected = (e) => {
      if (e?.detail?.address?.id) {
        setSelectedAddressId(e.detail.address.id);
      } else if (e?.detail && e.detail.address === null) {
        setSelectedAddressId(null);
      }
    };
    window.addEventListener('ammaji:location-updated', onLocationUpdated);
    window.addEventListener('ammaji:addresses-updated', onAddressesUpdated);
    window.addEventListener('ammaji:selected-address-changed', onAddressSelected);
    return () => {
      window.removeEventListener('ammaji:location-updated', onLocationUpdated);
      window.removeEventListener('ammaji:addresses-updated', onAddressesUpdated);
      window.removeEventListener('ammaji:selected-address-changed', onAddressSelected);
    };
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) {
      setSavedAddresses([]);
      setSelectedAddressId(null);
      return;
    }
    const cachedList = readSavedAddressesCache(user.id);
    if (cachedList.length > 0) {
      setSavedAddresses(cachedList);
      const active = pickActiveAddress(cachedList, user.id);
      if (active && !readSavedDeliveryLocation()?.pincode) {
        selectDeliveryAddress(user.id, active);
        setSelectedAddressId(active.id);
      }
    }
    api.get('/users/me/addresses')
      .then((res) => {
        if (Array.isArray(res.data)) {
          setSavedAddresses(res.data);
          writeSavedAddressesCache(user.id, res.data);
          const active = pickActiveAddress(res.data, user.id);
          if (active) {
            setSelectedAddressId((prev) => prev || active.id);
            if (!readSavedDeliveryLocation()?.label) {
              selectDeliveryAddress(user.id, active);
            }
          }
        }
      })
      .catch(() => {});
  }, [user?.id]);

  useEffect(() => {
    const saved = readSavedDeliveryLocation();
    if (!saved && user?.pincode && /^\d{6}$/.test(String(user.pincode).trim())) {
      const pin = String(user.pincode).trim();
      setNavPincode(pin);
      lookupPincodeDetails(pin).then((res) => {
        if (res.ok && res.label) {
          setDeliveryCity(res.label);
          setPincodeResult({ ok: true, msg: res.msg });
        }
      });
    }
  }, [user?.pincode]);

  useEffect(() => {
    const timer = setInterval(() => {
      setPlaceholderIdx(prev => (prev + 1) % SEARCH_PLACEHOLDERS.length);
    }, 3200);
    return () => clearInterval(timer);
  }, []);

  const handleLogout = () => {
    confirmBeforeLeaving(() => {
      setShowLogoutConfirmModal(true);
    });
  };

  const confirmLogout = () => {
    setShowLogoutConfirmModal(false);
    setIsMobileMenuOpen(false);
    logout();
    navigate('/');
  };

  const handleOpenPincodeModal = () => {
    confirmBeforeLeaving(() => {
      setShowAddAddressInNav(false);
      setShowPincodeModal(true);
      if (user?.id) {
        api.get('/users/me/addresses')
          .then((res) => {
            if (Array.isArray(res.data)) {
              setSavedAddresses(res.data);
              writeSavedAddressesCache(user.id, res.data);
            }
          })
          .catch(() => {});
      }
    });
  };

  const handleSelectNavAddress = (addr) => {
    selectDeliveryAddress(user?.id, addr);
    setSelectedAddressId(addr.id);
    setShowPincodeModal(false);
  };

  const handleSaveNavNewAddress = async (formPayload) => {
    setSavingNavAddress(true);
    try {
      const res = await api.post('/users/me/addresses', formPayload);
      const listRes = await api.get('/users/me/addresses');
      if (Array.isArray(listRes.data)) {
        setSavedAddresses(listRes.data);
        writeSavedAddressesCache(user?.id, listRes.data);
      }
      if (res.data) {
        selectDeliveryAddress(user?.id, res.data);
        setSelectedAddressId(res.data.id);
      }
      setShowAddAddressInNav(false);
      setShowPincodeModal(false);
    } catch (err) {
      setPincodeResult({ ok: false, msg: err.response?.data?.detail || 'Failed to save address.' });
    } finally {
      setSavingNavAddress(false);
    }
  };

  const closeMobileMenu = () => setIsMobileMenuOpen(false);

  const handleWishlistClick = (e) => {
    if (!user) {
      e.preventDefault();
      confirmBeforeLeaving(() => {
        setShowWishlistAuthModal(true);
        closeMobileMenu();
      });
    } else {
      closeMobileMenu();
    }
  };

  const handleNavSearch = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    confirmBeforeLeaving(() => {
      closeMobileMenu();
      if (q) {
        navigate(`/catalogue?q=${encodeURIComponent(q)}`);
      } else {
        navigate('/catalogue');
      }
    });
  };

  const runNavPincodeLookup = async (pinToCheck) => {
    const seq = ++navPinSeqRef.current;
    setCheckingPincode(true);
    try {
      const res = await lookupPincodeDetails(pinToCheck);
      if (seq !== navPinSeqRef.current) return;
      if (res.ok) {
        setDeliveryCity(res.label);
        setPincodeResult({
          ok: true,
          msg: res.msg,
          city: res.city || res.area || res.district || '',
          district: res.district || '',
          state: res.state || ''
        });
      } else {
        setPincodeResult({ ok: false, msg: res.msg });
      }
    } finally {
      if (seq === navPinSeqRef.current) {
        setCheckingPincode(false);
      }
    }
  };

  const handleCheckNavPincode = async (e) => {
    e.preventDefault();
    await runNavPincodeLookup(navPincode);
  };

  const handleNavPincodeChange = (val) => {
    const clean = val.replace(/\D/g, '').slice(0, 6);
    setNavPincode(clean);
    if (clean.length === 6) {
      runNavPincodeLookup(clean);
    } else {
      navPinSeqRef.current += 1;
      setCheckingPincode(false);
      setPincodeResult(null);
    }
  };

  const handleDetectCurrentLocation = async () => {
    setDetectingLocation(true);
    setPincodeResult(null);
    try {
      const res = await detectCurrentLocation();
      if (user?.id) {
        clearSelectedAddressId(user.id);
        setSelectedAddressId(null);
      }
      if (res.pincode) setNavPincode(res.pincode);
      if (res.label) setDeliveryCity(res.label);
      setPincodeResult({
        ok: true,
        source: 'gps',
        msg: res.msg,
        gpsData: res
      });
    } catch (err) {
      setPincodeResult({
        ok: false,
        msg: err.message || 'Unable to detect your location. Please enter your 6-digit PIN code manually.'
      });
    } finally {
      setDetectingLocation(false);
    }
  };

  return (
    <>
      <div className="lp-sticky-header">
        {/* TIER 2: Dark Charcoal Utility & Account Bar */}
        <div className="lp-tier-2">
        <div className="lp-tier-2-inner">
          <div className="lp-tier-2-left">
            <span className="lp-brands-tag">
              Ammaji Fashions <span style={{color: '#C59B27'}}>•</span> Visakhapatnam
            </span>
            <button
              type="button"
              onClick={handleOpenPincodeModal}
              className="lp-delivery-loc"
            >
              <span>Delivering to</span>
              <strong>{deliveryCity}</strong>
            </button>
          </div>

          <div className="lp-tier-2-right">
            <Link to="/track" className="lp-util-item">
              <MapPinIcon size={13} />
              <span>Track Order</span>
            </Link>
            <span className="lp-util-divider" />
            <a
              href="https://wa.me/918341085629?text=Hi%20Ammaji%20Fashions,%20I%20would%20like%20assistance%20with%20custom%20blouse%20stitching."
              target="_blank"
              rel="noopener noreferrer"
              className="lp-util-item"
            >
              <PhoneIcon size={13} />
              <span>Contact Us</span>
            </a>
            <span className="lp-util-divider" />
            {user ? (
              <>
                <Link to="/orders" className="lp-util-item">
                  <span>My Orders</span>
                </Link>
                <span className="lp-util-divider" />
                <Link to="/profile" className="lp-util-item">
                  <UserIcon size={13} />
                  <span>{user.name ? user.name.split(' ')[0] : 'Profile'}</span>
                </Link>
                <span className="lp-util-divider" />
                <button type="button" onClick={handleLogout} className="lp-util-item">
                  <span>Logout</span>
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="lp-util-item">
                  <UserIcon size={13} />
                  <span>Log In</span>
                </Link>
                <span className="lp-util-divider" />
                <Link to="/register" className="lp-util-item" style={{color: '#D4AF37'}}>
                  <span>Register</span>
                </Link>
              </>
            )}
            <span className="lp-util-divider" />
            <button
              type="button"
              onClick={toggleTheme}
              className="lp-util-item lp-theme-toggle"
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {isDark ? <SunIcon size={13} color="#D4AF37" /> : <MoonIcon size={13} />}
              <span>{isDark ? 'Light' : 'Dark'}</span>
            </button>
            <span className="lp-util-divider" />
            <Link to="/wishlist" onClick={handleWishlistClick} className="lp-util-item" aria-label="Wishlist">
              <HeartIcon size={15} />
            </Link>
          </div>
        </div>
      </div>

      {/* TIER 3: Crisp White Sticky Main Navigation */}
      <header className="navbar">
        <div className="navbar-container">
          <div className="navbar-left-cluster">
            {/* Heritage Atelier Monogram Crest + Wordmark */}
            <Link to="/" className="navbar-brand-name" onClick={closeMobileMenu}>
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                {/* Architectural Heritage Octagon Frame */}
                <polygon points="14,2 23,6 26,14 23,22 14,26 5,22 2,14 5,6" stroke="#111111" strokeWidth="1.4" fill="#FFFFFF" />
                <polygon points="14,4.5 21,7.5 23.5,14 21,20.5 14,23.5 7,20.5 4.5,14 7,7.5" stroke="#C59B27" strokeWidth="0.9" fill="none" />
                {/* Refined Monogram 'A' + Lotus Petal Motif */}
                <path d="M14 7.5 L9.5 19.5 M14 7.5 L18.5 19.5 M11 15.5 H17" stroke="#111111" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="14" cy="6" r="1" fill="#C59B27" />
              </svg>
              <span className="brand-main-wordmark">Ammaji Fashions</span>
            </Link>

            {/* Primary Nav Links */}
            <nav className={`nav-center-menu ${isMobileMenuOpen ? 'active' : ''}`}>
              <ul className="nav-menu">
                <li>
                  <NavLink to="/" end className="nav-link" onClick={closeMobileMenu}>
                    Home
                  </NavLink>
                </li>
                <li>
                  <NavLink to="/catalogue" className="nav-link" onClick={closeMobileMenu}>
                    Designs
                  </NavLink>
                </li>
                <li>
                  <NavLink to="/studio" className="nav-link" onClick={closeMobileMenu}>
                    Custom Studio
                  </NavLink>
                </li>
                <li>
                  <NavLink to="/guide" className="nav-link" onClick={closeMobileMenu}>
                    Measure Guide
                  </NavLink>
                </li>
                <li>
                  <NavLink to="/track" className="nav-link" onClick={closeMobileMenu}>
                    Track Order
                  </NavLink>
                </li>
              </ul>

              {/* Mobile Drawer Footer */}
              <div className="mobile-drawer-footer">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="btn btn-outline"
                  style={{width: '100%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem'}}
                >
                  {isDark ? <SunIcon size={16} color="#D4AF37" /> : <MoonIcon size={16} />}
                  <span>{isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
                </button>
                {user && (
                  <Link
                    to="/orders"
                    className="btn btn-outline"
                    style={{width: '100%'}}
                    onClick={closeMobileMenu}
                  >
                    My Orders
                  </Link>
                )}
                <Link
                  to="/wishlist"
                  className="btn btn-outline"
                  style={{width: '100%'}}
                  onClick={handleWishlistClick}
                >
                  My Wishlist
                </Link>
                {user ? (
                  <div style={{display: 'flex', gap: '0.5rem', width: '100%'}}>
                    <Link to="/profile" className="btn btn-primary" onClick={closeMobileMenu} style={{flex: 1}}>
                      {user.name ? user.name.split(' ')[0] : 'Profile'}
                    </Link>
                    <button onClick={handleLogout} className="btn btn-outline" style={{flex: 1}}>
                      Logout
                    </button>
                  </div>
                ) : (
                  <div style={{display: 'flex', gap: '0.75rem', width: '100%'}}>
                    <Link to="/login" className="btn btn-outline" onClick={closeMobileMenu} style={{flex: 1}}>
                      Log In
                    </Link>
                    <Link to="/register" className="btn btn-primary" onClick={closeMobileMenu} style={{flex: 1}}>
                      Register
                    </Link>
                  </div>
                )}
              </div>
            </nav>
          </div>

          {/* Right Utilities: Bottom-Border Search + Valet Pill + Crest Stamp */}
          <div className="nav-right-cluster">
            <form onSubmit={handleNavSearch} className="lp-search-form">
              <SearchIcon size={15} color="currentColor" />
              <input
                id="nav-search-input"
                name="q"
                aria-label="Search blouse styles"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={SEARCH_PLACEHOLDERS[placeholderIdx]}
                className="lp-search-input"
              />
            </form>

            <button
              type="button"
              onClick={handleOpenPincodeModal}
              className="lp-express-pill"
            >
              <MapPinIcon size={13} color="#FFFFFF" />
              Check Pickup
            </button>
          </div>

          {/* Mobile Controls (Theme Toggle + Menu Button) */}
          <div className="mobile-header-actions">
            <button
              type="button"
              className="mobile-theme-btn"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {isDark ? <SunIcon size={18} color="#D4AF37" /> : <MoonIcon size={18} />}
            </button>
            <button
              type="button"
              className="mobile-menu-icon"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? <span>✕</span> : <span>☰</span>}
            </button>
          </div>
        </div>
      </header>
      </div>

      {/* PINCODE VALET CHECKER MODAL */}
      {showPincodeModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 3000,
            padding: '1rem'
          }}
          onClick={() => setShowPincodeModal(false)}
        >
          <div
            style={{
              width: '440px',
              maxWidth: '100%',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-main)',
              padding: '2rem',
              border: '1px solid var(--border-color)',
              boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
              position: 'relative'
            }}
            onClick={e => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowPincodeModal(false)}
              style={{position: 'absolute', top: '14px', right: '16px', background: 'none', border: 'none', fontSize: '1.15rem', cursor: 'pointer', color: 'var(--text-muted)'}}
              aria-label="Close pincode modal"
            >
              ✕
            </button>
            <div style={{fontSize: '0.7rem', letterSpacing: '0.16em', textTransform: 'uppercase', color: '#C59B27', fontWeight: 700, marginBottom: '0.35rem'}}>
              DELIVERY LOCATION
            </div>
            <h3 style={{fontFamily: 'var(--font-serif)', fontSize: '1.5rem', marginBottom: '0.45rem', color: 'var(--text-main)'}}>
              Choose Your Location
            </h3>
            <p style={{fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '1rem'}}>
              {user ? 'Select a saved address, use GPS, or enter a 6-digit PIN.' : 'Use GPS or enter your 6-digit PIN code.'}
            </p>

            {showAddAddressInNav && user ? (
              <div style={{ maxHeight: '62vh', overflowY: 'auto', paddingRight: '0.2rem' }}>
                <AddressForm
                  initialValues={
                    navAddressInitialValues || {
                      name: user?.name || '',
                      mobile: user?.mobile || '',
                      pincode: navPincode || '',
                      isDefault: savedAddresses.length === 0
                    }
                  }
                  submitLabel="Save & Deliver Here"
                  saving={savingNavAddress}
                  onSubmit={handleSaveNavNewAddress}
                  onCancel={() => {
                    setShowAddAddressInNav(false);
                    setNavAddressInitialValues(null);
                  }}
                />
              </div>
            ) : (
              <>
                {user && (
                  <div style={{ marginBottom: '1rem' }}>
                    {savedAddresses.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', maxHeight: '210px', overflowY: 'auto', marginBottom: '0.65rem' }}>
                        {savedAddresses.map((addr) => {
                          const isSelected = Number(selectedAddressId) === Number(addr.id);
                          return (
                            <button
                              key={addr.id}
                              type="button"
                              onClick={() => handleSelectNavAddress(addr)}
                              style={{
                                textAlign: 'left',
                                width: '100%',
                                padding: '0.7rem 0.85rem',
                                borderRadius: '6px',
                                border: isSelected ? '1.5px solid var(--gold-text)' : '1px solid var(--border-color)',
                                backgroundColor: isSelected ? 'var(--cream-surface)' : 'var(--bg-surface-elevated)',
                                color: 'var(--text-main)',
                                cursor: 'pointer'
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.2rem' }}>
                                <strong style={{ fontSize: '0.86rem' }}>{addr.name}</strong>
                                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                                  {addr.mobile}
                                </span>
                              </div>
                              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                                {formatAddressLines(addr)}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setNavAddressInitialValues(null);
                        setShowAddAddressInNav(true);
                      }}
                      className="btn btn-outline"
                      style={{ width: '100%', padding: '0.5rem 0.85rem', fontSize: '0.8rem', marginBottom: '0.65rem' }}
                    >
                      + Add New Address
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleDetectCurrentLocation}
                  disabled={detectingLocation || checkingPincode}
                  className="btn btn-outline"
                  style={{
                    width: '100%',
                    marginBottom: '0.85rem',
                    padding: '0.6rem 1rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.45rem',
                    fontSize: '0.84rem'
                  }}
                >
                  <MapPinIcon size={15} />
                  <span>{detectingLocation ? 'Detecting GPS location...' : 'Use My Current Location (GPS)'}</span>
                </button>
                <form onSubmit={handleCheckNavPincode} style={{display: 'flex', gap: '0.5rem'}}>
                  <input
                    id="nav-pincode-input"
                    name="pincode"
                    aria-label="Enter 6-digit PIN code"
                    type="text"
                    className="form-control"
                    placeholder="e.g. 530016"
                    maxLength={6}
                    value={navPincode}
                    onChange={e => handleNavPincodeChange(e.target.value)}
                  />
                  <button
                    type="submit"
                    disabled={checkingPincode || detectingLocation}
                    className="btn btn-primary"
                    style={{whiteSpace: 'nowrap', padding: '0 1.4rem'}}
                  >
                    {checkingPincode ? 'Checking...' : 'Check'}
                  </button>
                </form>
                {pincodeResult && (
                  <div style={{
                    marginTop: '1rem',
                    padding: '0.85rem',
                    backgroundColor: pincodeResult.ok ? '#F0FDF4' : '#FEF2F2',
                    border: `1px solid ${pincodeResult.ok ? '#BBF7D0' : '#FECACA'}`,
                    color: pincodeResult.ok ? '#166534' : '#991B1B',
                    fontSize: '0.85rem',
                    borderRadius: '6px'
                  }}>
                    <div>{pincodeResult.msg}</div>
                    {pincodeResult.ok && pincodeResult.source === 'gps' && user && (
                      <button
                        type="button"
                        onClick={() => {
                          const g = pincodeResult.gpsData || {};
                          setNavAddressInitialValues({
                            name: user?.name || '',
                            mobile: user?.mobile || '',
                            houseNo: g.houseNo || '',
                            street: g.street || g.area || '',
                            city: combineCityAndDistrict(g.city || g.area || g.district, g.district),
                            district: g.district || '',
                            state: g.state || '',
                            pincode: g.pincode || '',
                            isDefault: savedAddresses.length === 0
                          });
                          setShowAddAddressInNav(true);
                        }}
                        className="btn btn-outline"
                        style={{
                          marginTop: '0.6rem',
                          width: '100%',
                          padding: '0.45rem 0.75rem',
                          fontSize: '0.78rem',
                          borderColor: '#166534',
                          color: '#166534',
                          backgroundColor: '#FFFFFF'
                        }}
                      >
                        + Add House / Door No &amp; Save This Address
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* WISHLIST AUTHENTICATION PROMPT MODAL */}
      {showWishlistAuthModal && (
        <div 
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 3000,
            padding: '1rem',
            backdropFilter: 'blur(5px)'
          }}
          onClick={() => setShowWishlistAuthModal(false)}
        >
          <div 
            className="card" 
            style={{
              width: '460px',
              maxWidth: '100%',
              margin: 'auto',
              padding: '2.5rem 2rem',
              textAlign: 'center',
              borderRadius: '16px',
              boxShadow: '0 20px 40px rgba(0,0,0,0.25)',
              position: 'relative',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-main)'
            }}
            onClick={e => e.stopPropagation()}
          >
            <button 
              onClick={() => setShowWishlistAuthModal(false)} 
              style={{
                position: 'absolute',
                top: '16px',
                right: '18px',
                background: 'none',
                border: 'none',
                fontSize: '1.25rem',
                cursor: 'pointer',
                color: 'var(--text-muted)'
              }}
              aria-label="Close"
            >
              ✕
            </button>

            <div style={{
              width: '70px',
              height: '70px',
              borderRadius: '50%',
              backgroundColor: '#FFE4E6',
              color: '#E11D48',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '2.4rem',
              margin: '0 auto 1.25rem auto'
            }}>
              ♡
            </div>

            <h3 style={{fontFamily: 'var(--font-serif)', fontSize: '1.65rem', marginBottom: '0.65rem', color: 'var(--text-main)'}}>
              Sign In to View Wishlist
            </h3>

            <p style={{color: 'var(--text-muted)', fontSize: '0.95rem', lineHeight: 1.6, marginBottom: '2rem'}}>
              You haven't logged in or registered yet! Please login or create a free account to access your saved blouse designs and personal wishlist.
            </p>

            <div style={{display: 'flex', flexDirection: 'column', gap: '0.75rem'}}>
              <Link 
                to="/login" 
                className="btn btn-primary" 
                style={{
                  padding: '0.85rem',
                  fontSize: '1rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                  borderRadius: '10px'
                }}
                onClick={() => setShowWishlistAuthModal(false)}
              >
                Login to Check Wishlist →
              </Link>

              <Link 
                to="/register" 
                className="btn btn-outline" 
                style={{
                  padding: '0.85rem',
                  fontSize: '0.95rem',
                  textDecoration: 'none',
                  borderRadius: '10px'
                }}
                onClick={() => setShowWishlistAuthModal(false)}
              >
                Create a Free Account
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* CENTERED LOGOUT CONFIRMATION MODAL */}
      {showLogoutConfirmModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="navbar-logout-title"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(17, 24, 39, 0.6)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 4500,
            padding: '1rem'
          }}
          onClick={() => setShowLogoutConfirmModal(false)}
        >
          <div
            style={{
              width: '410px',
              maxWidth: '100%',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-main)',
              padding: '2rem',
              border: '1px solid var(--border-color)',
              boxShadow: '0 24px 48px rgba(0, 0, 0, 0.28)',
              textAlign: 'center',
              position: 'relative'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                width: '54px',
                height: '54px',
                borderRadius: '50%',
                backgroundColor: '#FEE2E2',
                color: '#DC2626',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '1rem'
              }}
            >
              <AlertCircleIcon size={26} color="#DC2626" />
            </div>

            <h3
              id="navbar-logout-title"
              style={{
                fontSize: '1.25rem',
                fontWeight: 700,
                color: 'var(--text-main)',
                margin: '0 0 0.55rem 0'
              }}
            >
              Are you sure you want to log out?
            </h3>

            <p
              style={{
                fontSize: '0.92rem',
                color: 'var(--text-muted)',
                lineHeight: 1.5,
                margin: '0 0 1.5rem 0'
              }}
            >
              You will need to log in again to view your saved measurements, orders, and wishlist.
            </p>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setShowLogoutConfirmModal(false)}
                className="btn btn-outline"
                style={{ flex: '1 1 140px', padding: '0.7rem 1rem' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmLogout}
                className="btn btn-primary"
                style={{
                  flex: '1 1 140px',
                  padding: '0.7rem 1rem',
                  backgroundColor: '#DC2626',
                  borderColor: '#DC2626'
                }}
              >
                Yes, Log Out
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default Navbar;
