import { useState, useEffect, useContext, useCallback, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { 
  HeartIcon, 
  SparklesIcon, 
  ScissorsIcon, 
  TruckIcon, 
  TapeMeasureIcon, 
  ClockIcon, 
  CreditCardIcon, 
  WhatsAppIcon, 
  MapPinIcon,
  ArrowLeftIcon 
} from '../components/Icons';
import api from '../services/api';
import { resolveMediaUrl } from '../utils/designImages';
import { useStorefrontSync } from '../utils/realtime';
import { buildDesignWhatsAppUrl } from '../utils/whatsapp';
import { readSavedDeliveryLocation, lookupPincodeDetails } from '../utils/locationLookup';

function DesignDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const { showToast } = useToast();
  const [design, setDesign] = useState(null);
  const [selectedImage, setSelectedImage] = useState('');
  const [preparingOrder, setPreparingOrder] = useState(false);
  
  // Pincode checker state
  const savedLoc = readSavedDeliveryLocation();
  const [pincode, setPincode] = useState(() => savedLoc?.pincode || '');
  const [checkingPincode, setCheckingPincode] = useState(false);
  const [deliveryResult, setDeliveryResult] = useState(() =>
    savedLoc?.msg ? { success: true, message: savedLoc.msg } : null
  );
  const designPinSeqRef = useRef(0);

  // Wishlist state
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [wishlistNotice, setWishlistNotice] = useState('');

  const fetchDesignDetails = useCallback(() => {
    api.get(`/designs/${id}`)
      .then(res => {
        if (res.data && res.data.active === false) {
          setDesign({
            id: id,
            name: 'Design Unavailable',
            price: 0,
            category: 'Atelier',
            description: 'This design is currently unavailable.',
            imageUrl: ''
          });
          setSelectedImage('');
          return;
        }
        const resolvedImg = resolveMediaUrl(res.data.imageUrl);
        const item = {
          ...res.data,
          imageUrl: resolvedImg,
          category: res.data.category?.name || 'Designer'
        };
        setDesign(item);
        setSelectedImage(resolvedImg);
      })
      .catch(() => {
        setDesign({
          id: id,
          name: `Design Unavailable`,
          price: 0,
          category: 'Atelier',
          description: 'Could not load design details from the backend.',
          imageUrl: ''
        });
      });
  }, [id]);

  useEffect(() => {
    fetchDesignDetails();

    if (user) {
      api.get('/wishlist').then(res => {
        if (res.data && res.data.some(d => d.id === Number(id) || d.id === id)) {
          setIsWishlisted(true);
        }
      }).catch(() => {});
    }
  }, [id, user, fetchDesignDetails]);

  useStorefrontSync(['designs', 'categories'], fetchDesignDetails);

  const runDesignPincodeLookup = async (cleanPin) => {
    const seq = ++designPinSeqRef.current;
    setCheckingPincode(true);
    try {
      const res = await lookupPincodeDetails(cleanPin);
      if (seq !== designPinSeqRef.current) return;
      setDeliveryResult({ success: Boolean(res.ok), message: res.msg });
    } finally {
      if (seq === designPinSeqRef.current) {
        setCheckingPincode(false);
      }
    }
  };

  const handleDesignPinChange = (val) => {
    const clean = val.replace(/\D/g, '').slice(0, 6);
    setPincode(clean);
    if (clean.length === 6) {
      runDesignPincodeLookup(clean);
    } else {
      designPinSeqRef.current += 1;
      setCheckingPincode(false);
      setDeliveryResult(null);
    }
  };

  const handleCheckPincode = async (e) => {
    e.preventDefault();
    const clean = pincode.trim();
    if (!/^\d{6}$/.test(clean)) {
      setDeliveryResult({ success: false, message: 'Please enter a valid 6-digit Indian PIN code.' });
      return;
    }
    await runDesignPincodeLookup(clean);
  };

  const handleToggleWishlist = () => {
    if (!user) {
      setWishlistNotice("Please login or create an account to save designs to your wishlist.");
      showToast("Please sign in to save designs to your wishlist.", "warning");
      setTimeout(() => setWishlistNotice(''), 4000);
      return;
    }
    const nextState = !isWishlisted;
    setIsWishlisted(nextState);
    if (nextState) {
      api.post(`/wishlist/${id}`).catch(() => {});
      showToast("Saved to your wishlist!", "success");
    } else {
      api.delete(`/wishlist/${id}`).catch(() => {});
      showToast("Removed from your wishlist.", "info");
    }
  };

  const handleOrderDesign = async () => {
    if (!design || preparingOrder) return;
    setPreparingOrder(true);
    let preloadedMeasurements = null;
    try {
      if (user) {
        const res = await api.get('/users/me/measurements');
        preloadedMeasurements = res.data || null;
      } else {
        await new Promise((r) => setTimeout(r, 280));
      }
    } catch {
      // Proceed even if measurements haven't been saved yet
    }
    navigate(`/checkout/${design.id}`, {
      state: { preloadedDesign: design, preloadedMeasurements }
    });
  };

  if (!design) return (
    <div className="container section" style={{maxWidth: '1100px', margin: '0 auto', padding: '2.5rem 1rem'}}>
      <div className="dd-layout">
        <div className="dd-gallery-card">
          <div className="dd-skeleton-img" style={{backgroundColor: 'var(--bg-surface-elevated)', animation: 'fadeIn 0.4s ease'}} />
        </div>
        <div style={{display: 'grid', gap: '1rem', paddingTop: '1rem'}}>
          <div style={{width: '40%', height: '14px', backgroundColor: 'var(--bg-surface-elevated)'}} />
          <div style={{width: '75%', height: '32px', backgroundColor: 'var(--bg-surface-elevated)'}} />
          <div style={{width: '30%', height: '24px', backgroundColor: 'var(--bg-surface-elevated)'}} />
          <div style={{width: '100%', height: '72px', backgroundColor: 'var(--bg-surface-elevated)', marginTop: '0.5rem'}} />
          <div style={{width: '100%', height: '48px', backgroundColor: 'var(--bg-surface-elevated)', marginTop: '1rem'}} />
        </div>
      </div>
    </div>
  );

  const galleryImages = [design.imageUrl].filter(Boolean);

  return (
    <div className="container section" style={{maxWidth: '1100px', margin: '0 auto', paddingBottom: '4rem'}}>
      
      {/* Clean Back Button & Breadcrumb */}
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.5rem'}}>
        <nav style={{fontSize: '0.85rem', color: 'var(--text-muted)'}}>
          <Link to="/" style={{color: 'var(--text-muted)', textDecoration: 'none'}}>Home</Link>
          <span style={{margin: '0 0.5rem', opacity: 0.5}}>/</span>
          <Link to="/catalogue" style={{color: 'var(--text-muted)', textDecoration: 'none'}}>Catalogue</Link>
          <span style={{margin: '0 0.5rem', opacity: 0.5}}>/</span>
          <span style={{color: 'var(--text-main)', fontWeight: 500}}>{design.name}</span>
        </nav>
        <button
          type="button"
          onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/catalogue'))}
          className="btn btn-outline"
          style={{padding: '0.4rem 0.9rem', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem'}}
        >
          <ArrowLeftIcon size={14} /> Back
        </button>
      </div>

      {wishlistNotice && (
        <div style={{
          backgroundColor: '#FFFBEB',
          border: '1px solid #FDE68A',
          color: '#92400E',
          padding: '0.85rem 1.25rem',
          borderRadius: '8px',
          marginBottom: '2rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '0.9rem'
        }}>
          <span>♡ {wishlistNotice}</span>
          <Link to="/login" style={{color: 'var(--primary-color)', fontWeight: 700, textDecoration: 'underline'}}>
            Login Now →
          </Link>
        </div>
      )}

      <div className="dd-layout">
        
        {/* Left: Gallery Column */}
        <div>
          <div className="dd-gallery-card">
            <img 
              src={selectedImage} 
              alt={design.name} 
              className="dd-main-img"
            />
            
            {/* Wishlist Floating Button */}
            <button 
              onClick={handleToggleWishlist}
              style={{
                position: 'absolute', 
                top: '16px', 
                right: '16px', 
                background: 'rgba(255, 255, 255, 0.95)', 
                backdropFilter: 'blur(4px)',
                border: '1px solid rgba(0,0,0,0.08)', 
                borderRadius: '50%', 
                width: '42px', 
                height: '42px', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                fontSize: '1.25rem', 
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                transition: 'transform 0.15s ease'
              }}
              title={isWishlisted ? "Remove from Wishlist" : "Save to Wishlist"}
            >
              <HeartIcon size={20} fill={isWishlisted ? 'var(--primary-color)' : 'none'} color="var(--primary-color)" />
            </button>
          </div>

          {/* Gallery Thumbnails */}
          {galleryImages.length > 1 && (
            <div style={{display: 'flex', gap: '0.75rem', marginTop: '1rem'}}>
              {galleryImages.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedImage(img)}
                  style={{
                    padding: 0,
                    border: selectedImage === img ? '2px solid var(--primary-color)' : '1px solid var(--border-color)',
                    borderRadius: '2px',
                    overflow: 'hidden',
                    cursor: 'pointer',
                    background: 'none',
                    opacity: selectedImage === img ? 1 : 0.65,
                    transition: 'all 0.2s ease'
                  }}
                >
                  <img 
                    src={img} 
                    alt={`View ${idx + 1}`}
                    style={{width: '72px', height: '72px', objectFit: 'cover', display: 'block'}}
                  />
                </button>
              ))}
            </div>
          )}

          {/* Clean Trust Pillars */}
          <div style={{
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', 
            gap: '0.75rem', 
            marginTop: '1.75rem',
            paddingTop: '1.5rem',
            borderTop: '1px solid var(--border-color)'
          }}>
            <div style={{display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-surface)'}}>
              <SparklesIcon size={20} color="var(--gold-text)" />
              <div style={{fontSize: '0.82rem', lineHeight: 1.3}}>
                <strong style={{display: 'block', color: 'var(--text-main)'}}>Perfect Fit Guarantee</strong>
                <span style={{color: 'var(--text-muted)'}}>Free size adjustments</span>
              </div>
            </div>

            <div style={{display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-surface)'}}>
              <ScissorsIcon size={20} color="var(--gold-text)" />
              <div style={{fontSize: '0.82rem', lineHeight: 1.3}}>
                <strong style={{display: 'block', color: 'var(--text-main)'}}>Pure Cotton Lining</strong>
                <span style={{color: 'var(--text-muted)'}}>Soft cloth inside, stitched free</span>
              </div>
            </div>

            <div style={{display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-surface)'}}>
              <TruckIcon size={20} color="var(--gold-text)" />
              <div style={{fontSize: '0.82rem', lineHeight: 1.3}}>
                <strong style={{display: 'block', color: 'var(--text-main)'}}>Home Cloth Pickup</strong>
                <span style={{color: 'var(--text-muted)'}}>Pickup from your home</span>
              </div>
            </div>

            <div style={{display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-surface)'}}>
              <ScissorsIcon size={20} color="var(--gold-text)" />
              <div style={{fontSize: '0.82rem', lineHeight: 1.3}}>
                <strong style={{display: 'block', color: 'var(--text-main)'}}>Experienced Tailors</strong>
                <span style={{color: 'var(--text-muted)'}}>30+ years stitching experience</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Product Info & Order Action */}
        <div>
          <div style={{
            fontSize: '0.76rem', 
            fontWeight: 700, 
            letterSpacing: '1.5px', 
            textTransform: 'uppercase', 
            color: 'var(--gold-text)',
            marginBottom: '0.5rem'
          }}>
            {design.category} Collection
          </div>

          <h1 style={{
            fontSize: 'clamp(1.65rem, 3vw, 2.2rem)', 
            fontFamily: 'var(--font-serif)', 
            color: 'var(--text-main)', 
            margin: '0 0 1.25rem 0',
            lineHeight: 1.2
          }}>
            {design.name}
          </h1>

          {/* Price Tag */}
          <div style={{
            padding: '1.1rem 1.25rem', 
            backgroundColor: 'var(--cream-surface)',
            border: '1px solid var(--cream-border)',
            borderRadius: '10px',
            marginBottom: '1.5rem'
          }}>
            <div style={{display: 'flex', alignItems: 'baseline', gap: '0.75rem'}}>
              <span style={{fontSize: '2rem', fontWeight: 700, color: 'var(--text-main)'}}>
                ₹{design.price}
              </span>
              <span style={{fontSize: '0.9rem', color: 'var(--text-muted)'}}>
                Complete Tailoring & Lining
              </span>
            </div>
            <p style={{fontSize: '0.82rem', color: 'var(--text-muted)', margin: '0.35rem 0 0 0', fontStyle: 'italic'}}>
              (Excluding courier charges • Courier bill copy will be shared)
            </p>
          </div>

          {/* Description */}
          <p style={{fontSize: '0.95rem', color: 'var(--text-muted)', lineHeight: 1.7, margin: '0 0 1.75rem 0'}}>
            {design.description}
          </p>

          {/* Specification Pills */}
          <div style={{display: 'flex', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '2rem'}}>
            <span style={{fontSize: '0.82rem', padding: '0.4rem 0.8rem', background: 'var(--bg-surface-elevated)', borderRadius: '20px', border: '1px solid var(--border-color)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem'}}>
              <TapeMeasureIcon size={14} color="var(--primary-color)" /> <span>Fabric: <strong>0.80m – 1.00m</strong></span>
            </span>
            <span style={{fontSize: '0.82rem', padding: '0.4rem 0.8rem', background: 'var(--bg-surface-elevated)', borderRadius: '20px', border: '1px solid var(--border-color)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem'}}>
              <ClockIcon size={14} color="var(--primary-color)" /> <span>Completion: <strong>4 – 6 Business Days</strong></span>
            </span>
            <span style={{fontSize: '0.82rem', padding: '0.4rem 0.8rem', background: 'var(--bg-surface-elevated)', borderRadius: '20px', border: '1px solid var(--border-color)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem'}}>
              <CreditCardIcon size={14} color="var(--primary-color)" /> <span>Booking: <strong>20% Advance Available</strong></span>
            </span>
          </div>

          {/* Action CTAs */}
          <div style={{display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '2rem'}}>
            <button
              type="button"
              onClick={handleOrderDesign}
              disabled={preparingOrder}
              className="btn btn-primary"
              style={{
                flex: 1,
                minWidth: '220px',
                padding: '1rem 2rem',
                fontSize: '0.88rem',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.6rem',
                opacity: preparingOrder ? 0.88 : 1
              }}
            >
              {preparingOrder ? (
                <>
                  <span
                    style={{
                      width: '16px',
                      height: '16px',
                      border: '2px solid rgba(255,255,255,0.35)',
                      borderTopColor: '#D4AF37',
                      borderRadius: '50%',
                      display: 'inline-block',
                      animation: 'spinOrderBtn 0.75s linear infinite'
                    }}
                  />
                  <span>Preparing Order Details...</span>
                  <style>{`@keyframes spinOrderBtn { to { transform: rotate(360deg); } }`}</style>
                </>
              ) : (
                'Order This Design'
              )}
            </button>

            <a 
              href={buildDesignWhatsAppUrl(design)}
              target="_blank" 
              rel="noreferrer"
              className="btn btn-outline"
              style={{
                padding: '1rem 1.5rem', 
                display: 'inline-flex', 
                alignItems: 'center', 
                justifyContent: 'center',
                gap: '0.45rem', 
                textDecoration: 'none',
                color: '#15803D',
                backgroundColor: '#F0FDF4',
                borderColor: '#86EFAC',
                fontWeight: 600
              }}
            >
              <WhatsAppIcon size={17} color="#15803D" /> Chat About This Design
            </a>
          </div>

          {/* Compact Pincode Availability Check */}
          <div style={{
            background: 'var(--bg-surface-elevated)', 
            padding: '1rem 1.25rem', 
            borderRadius: '8px', 
            border: '1px solid var(--border-color)'
          }}>
            <div style={{fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem'}}>
              <MapPinIcon size={16} color="var(--primary-color)" />
              <span>Doorstep Pickup & Delivery Availability</span>
            </div>
            <form onSubmit={handleCheckPincode} style={{display: 'flex', gap: '0.5rem'}}>
              <input 
                id="design-pincode"
                name="pincode"
                aria-label="Enter 6-digit PIN code"
                autoComplete="postal-code"
                type="text" 
                placeholder="Enter 6-digit PIN code (e.g. 560001)" 
                value={pincode} 
                maxLength={6}
                onChange={e => handleDesignPinChange(e.target.value)}
                style={{
                  flex: 1, 
                  padding: '0.55rem 0.8rem', 
                  border: '1px solid var(--border-color)', 
                  borderRadius: '4px', 
                  fontSize: '0.85rem',
                  background: 'var(--bg-surface)',
                  color: 'var(--text-main)'
                }}
              />
              <button 
                type="submit" 
                disabled={checkingPincode}
                className="btn btn-outline" 
                style={{padding: '0.55rem 1rem', fontSize: '0.85rem'}}
              >
                {checkingPincode ? 'Checking...' : 'Check'}
              </button>
            </form>
            {deliveryResult && (
              <div style={{
                marginTop: '0.5rem', 
                fontSize: '0.82rem', 
                color: deliveryResult.success ? '#15803D' : '#DC2626', 
                fontWeight: 500
              }}>
                {deliveryResult.message}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default DesignDetails;
