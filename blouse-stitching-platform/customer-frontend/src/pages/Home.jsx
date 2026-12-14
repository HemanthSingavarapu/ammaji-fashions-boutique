import { useState, useEffect, useContext, useCallback, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';
import { resolveMediaUrl } from '../utils/designImages';
import { useStorefrontSync } from '../utils/realtime';
import DesignCard from '../components/DesignCard';
import { 
  PhoneIcon, 
  WhatsAppIcon,
  TruckIcon,
  DressIcon,
  ShieldCheckIcon,
  ClockIcon,
  SparklesIcon,
  RulerIcon,
  PackageIcon
} from '../components/Icons';

const STUDIO_HIGHLIGHTS = [
  {
    title: 'Necklines & Back Cuts',
    desc: 'Sweetheart, boat neck, deep V, keyhole, or temple pot neck with dori tassels.'
  },
  {
    title: 'Sleeves & Borders',
    desc: 'Sleeveless, elbow zari border, puff sleeves, or cap cut matched to your saree.'
  },
  {
    title: 'Maggam & Finish Options',
    desc: 'Pure cotton lining, gold piping, padded support, and neat hand-finished hems.'
  },
  {
    title: 'Your Fit, Your Way',
    desc: 'Save body measurements once or choose home pickup for an existing fitting blouse.'
  }
];

const CACHE_KEYS = {
  carousel: 'ammaji_cache_carousel_v1',
  designs: 'ammaji_cache_designs_v1',
  categories: 'ammaji_cache_categories_v1'
};

const INSTANT_DEFAULT_SLIDES = [
  {
    id: 'instant-1',
    eyebrow: 'AMMAJI ATELIER • VISAKHAPATNAM',
    title: 'Crafted by Hand, Perfected with Love',
    subtitle: 'Bridal Maggam embroidery, pattu silk blouses, and custom tailoring stitched to your exact fit.',
    ctaText: 'EXPLORE DESIGNS',
    ctaLink: '/catalogue',
    imageUrl: '/images/design-bridal-maggam.jpg'
  },
  {
    id: 'instant-2',
    eyebrow: 'BESPOKE SILK & ZARI',
    title: 'Custom Necklines & Perfect Fit',
    subtitle: 'Share your measurements online or send a fitting sample blouse via home pickup.',
    ctaText: 'OPEN CUSTOM STUDIO',
    ctaLink: '/studio',
    imageUrl: '/images/design-temple-silk.jpg'
  },
  {
    id: 'instant-3',
    eyebrow: 'BRIDAL WORKMANSHIP',
    title: 'Intricate Back Neck & Dori Detail',
    subtitle: 'Hand-finished cotton lining, 2-inch margin, and 4–6 business day turnaround.',
    ctaText: 'BROWSE DESIGNS',
    ctaLink: '/catalogue',
    imageUrl: '/images/design-sweetheart-back.jpg'
  },
  {
    id: 'instant-4',
    eyebrow: 'VELVET & FESTIVE WEAR',
    title: 'Tailored For Every Occasion',
    subtitle: 'Track every tailoring stage online from cloth pickup to doorstep delivery.',
    ctaText: 'VIEW COLLECTION',
    ctaLink: '/catalogue',
    imageUrl: '/images/design-velvet-queen.jpg'
  }
];

function readCachedList(key, fallback = []) {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeCachedList(key, value) {
  if (typeof window === 'undefined' || !Array.isArray(value)) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota overflow for large base64 payloads
  }
}

function Home() {
  const { user } = useContext(AuthContext);
  const { showToast } = useToast();
  const navigate = useNavigate();
  const touchStartXRef = useRef(null);

  // Instant-first Hero Carousel Slides, Categories & Designs (hydrated immediately from cache/bundled assets, then refreshed live)
  const [heroSlide, setHeroSlide] = useState(0);
  const [carouselSlides, setCarouselSlides] = useState(() =>
    readCachedList(CACHE_KEYS.carousel, INSTANT_DEFAULT_SLIDES)
  );

  const [liveDesigns, setLiveDesigns] = useState(() =>
    readCachedList(CACHE_KEYS.designs, [])
  );
  const [categories, setCategories] = useState(() =>
    readCachedList(CACHE_KEYS.categories, [])
  );
  const [designsLoaded, setDesignsLoaded] = useState(() =>
    readCachedList(CACHE_KEYS.designs, []).length > 0
  );
  const [wishlist, setWishlist] = useState([]);
  const [activeHomeTab, setActiveHomeTab] = useState('All');
  const [trackInput, setTrackInput] = useState('');
  const [capacityNotice, setCapacityNotice] = useState({ enabled: false, title: '', message: '' });

  // FAQ Accordion State
  const [openFaq, setOpenFaq] = useState(0);

  // Consultation Modal State
  const [showConsultModal, setShowConsultModal] = useState(false);
  const [consultData, setConsultData] = useState({ 
    name: '', 
    phone: '', 
    topic: 'Custom Embroidery & Maggam Work',
    urgency: 'Standard (7-10 Days)',
    date: 'Tomorrow', 
    slot: '11:00 AM - 12:00 PM', 
    notes: '' 
  });
  const [consultBooked, setConsultBooked] = useState(false);
  const [lastWhatsAppUrl, setLastWhatsAppUrl] = useState('');

  const fetchStorefrontData = useCallback(() => {
    api.get('/carousel')
      .then(res => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          setCarouselSlides(res.data);
          writeCachedList(CACHE_KEYS.carousel, res.data);
        }
      })
      .catch(() => {});

    api.get('/categories')
      .then(res => {
        if (Array.isArray(res.data)) {
          setCategories(res.data);
          writeCachedList(CACHE_KEYS.categories, res.data);
        }
      })
      .catch(() => {});

    api.get('/designs')
      .then(res => {
        if (Array.isArray(res.data)) {
          setLiveDesigns(res.data);
          writeCachedList(CACHE_KEYS.designs, res.data);
        }
      })
      .catch(() => {})
      .finally(() => setDesignsLoaded(true));

    api.get('/storefront-config')
      .then(res => {
        if (res.data?.capacityNotice) {
          setCapacityNotice(res.data.capacityNotice);
        }
      })
      .catch(() => {});
  }, []);

  // Fetch hero carousel, categories & designs directly from backend
  useEffect(() => {
    fetchStorefrontData();
  }, [fetchStorefrontData]);

  // Real-time SSE updates whenever Admin modifies carousel, designs, categories, or settings
  useStorefrontSync(['carousel', 'designs', 'categories', 'settings'], fetchStorefrontData);

  // Auto-advance backend carousel slides when multiple slides exist
  useEffect(() => {
    if (carouselSlides.length <= 1) return;
    const timer = setInterval(() => {
      setHeroSlide(prev => (prev + 1) % carouselSlides.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [carouselSlides.length]);

  const activeHeroSlide = carouselSlides.length > 0 ? heroSlide % carouselSlides.length : 0;

  const handleHeroTouchStart = (e) => {
    touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleHeroTouchEnd = (e) => {
    if (touchStartXRef.current == null || carouselSlides.length <= 1) return;
    const endX = e.changedTouches?.[0]?.clientX ?? null;
    if (endX == null) return;
    const diff = touchStartXRef.current - endX;
    if (Math.abs(diff) > 42) {
      setHeroSlide(prev =>
        diff > 0
          ? (prev + 1) % carouselSlides.length
          : (prev - 1 + carouselSlides.length) % carouselSlides.length
      );
    }
    touchStartXRef.current = null;
  };

  useEffect(() => {
    if (user) {
      api.get('/wishlist')
        .then(res => setWishlist((res.data || []).map(d => d.id)))
        .catch(() => {});
    }
  }, [user]);

  const toggleWishlist = (id) => {
    if (!user) {
      showToast('Please sign in to save designs to your wishlist.', 'warning');
      return;
    }
    const isLiked = wishlist.includes(id);
    setWishlist(prev => isLiked ? prev.filter(x => x !== id) : [...prev, id]);
    if (isLiked) {
      api.delete(`/wishlist/${id}`).catch(() => {});
      showToast('Removed from your wishlist.', 'info');
    } else {
      api.post(`/wishlist/${id}`).catch(() => {});
      showToast('Saved to your wishlist!', 'success');
    }
  };

  const toggleFaq = (index) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  const handleBookConsultation = (e) => {
    e.preventDefault();
    const ownerNumber = '918341085629';
    const message = 
`*AMMAJI FASHIONS - VOICE CALL & DESIGN CONSULTATION*
-----------------------------------------
Customer Name: ${consultData.name}
Phone / WhatsApp: ${consultData.phone}

Inquiry Topic: ${consultData.topic}
Expected Stitching Time: ${consultData.urgency}

Preferred Day: ${consultData.date}
Preferred Time Window: ${consultData.slot}

Customer Query / Design Notes:
"${consultData.notes ? consultData.notes.trim() : 'Customer requested a voice call to discuss designs and stitching time.'}"
-----------------------------------------
_Sent via Ammaji Fashions Customer Portal_`;

    const waUrl = `https://wa.me/${ownerNumber}?text=${encodeURIComponent(message)}`;
    setLastWhatsAppUrl(waUrl);
    setConsultBooked(true);
    try {
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      console.error('Could not auto-open WhatsApp:', err);
    }
  };

  const activeCategoryNames = useMemo(() => {
    return categories
      .filter(cat =>
        !designsLoaded ||
        liveDesigns.some(
          d => d.categoryId === cat.id || (d.category?.name || '').toLowerCase() === (cat.name || '').toLowerCase()
        )
      )
      .map(cat => cat.name);
  }, [categories, liveDesigns, designsLoaded]);

  const hasBudgetDesigns = useMemo(
    () => liveDesigns.some(d => Number(d.price || 0) > 0 && Number(d.price || 0) <= 1500),
    [liveDesigns]
  );

  const homeFilterTabs = useMemo(() => {
    const catTabs = activeCategoryNames.slice(0, 4);
    const tabs = ['All', ...catTabs];
    if (hasBudgetDesigns) tabs.push('Under ₹1,500');
    return tabs;
  }, [activeCategoryNames, hasBudgetDesigns]);

  const effectiveTab = homeFilterTabs.includes(activeHomeTab) ? activeHomeTab : 'All';

  const displayProducts = useMemo(() => {
    let list = liveDesigns;
    if (effectiveTab === 'Under ₹1,500') {
      list = liveDesigns.filter(d => Number(d.price || 0) > 0 && Number(d.price || 0) <= 1500);
    } else if (effectiveTab !== 'All') {
      list = liveDesigns.filter(
        d => (d.category?.name || '').toLowerCase() === effectiveTab.toLowerCase()
      );
    }
    return list.slice(0, 5);
  }, [liveDesigns, effectiveTab]);

  const handleQuickTrack = (e) => {
    e.preventDefault();
    const trimmed = trackInput.trim();
    if (!trimmed) return;
    navigate(`/track?orderId=${encodeURIComponent(trimmed)}`);
  };

  const faqs = [
    {
      q: "How does home cloth pickup work?",
      a: "Choose 'Pickup & Drop' during checkout. Our pickup partner collects your saree cloth (and optional sample blouse) from your home safely, and you can track every step on your Order Tracking page."
    },
    {
      q: "How much cloth should I send for stitching?",
      a: "Short sleeves or sleeveless blouses need 0.75 to 0.85 meters. Elbow sleeves or bridal Maggam designs need 1.0 to 1.25 meters of unstitched cloth."
    },
    {
      q: "Can I send a fitting blouse instead of measuring myself?",
      a: "Yes. Select 'Send Sample Blouse for Fit' at checkout. Our tailors match the size from your sample blouse and send the old blouse back safely with your new blouse."
    },
    {
      q: "How many days does stitching take, and what if I want a fitting change?",
      a: "Stitching takes 4 to 6 business days after your cloth reaches our shop. You also get 7 days of free fitting adjustments with free pickup if any change is needed."
    }
  ];

  return (
    <div style={{backgroundColor: 'var(--bg-color)', color: 'var(--text-main)'}}>
      {/* 1. HERO SECTION (BACKEND-DRIVEN CAMPAIGN CAROUSEL WITH SWIPE) */}
      <section
        className="lp-hero"
        onTouchStart={handleHeroTouchStart}
        onTouchEnd={handleHeroTouchEnd}
      >
        {carouselSlides.length > 0 ? (
          <>
            {carouselSlides.map((slide, idx) => {
              const alignLeft = idx === 2 || idx === 3;
              return (
                <div key={slide.id || idx} className={`lp-hero-slide ${activeHeroSlide === idx ? 'active' : ''}`}>
                  <img
                    src={resolveMediaUrl(slide.imageUrl)}
                    alt={slide.title}
                    className="lp-hero-bg-img"
                    loading="eager"
                    fetchPriority={idx === 0 ? 'high' : 'auto'}
                    decoding="async"
                  />
                  <div className={`lp-hero-scrim-dark ${alignLeft ? 'lp-hero-scrim-left' : ''}`} />

                  <div className={`lp-hero-overlay-box ${alignLeft ? 'lp-hero-overlay-left' : ''}`}>
                    <div className="lp-hero-text-inner" style={{color: '#FFFFFF'}}>
                      {slide.eyebrow && (
                        <div className="lp-hero-eyebrow" style={{color: '#D4AF37'}}>
                          {slide.eyebrow}
                        </div>
                      )}
                      <h1 className="lp-hero-heading" style={{color: '#FFFFFF'}}>
                        {slide.title}
                      </h1>
                      {slide.subtitle && (
                        <p className="lp-hero-sub" style={{color: '#EAEAEA'}}>
                          {slide.subtitle}
                        </p>
                      )}
                      {slide.ctaText && (
                        <Link
                          to={slide.ctaLink || '/catalogue'}
                          className="lp-hero-cta"
                          style={{backgroundColor: '#FFFFFF', color: '#111111'}}
                        >
                          {slide.ctaText}
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {carouselSlides.length > 1 && (
              <>
                <button
                  type="button"
                  className="lp-hero-arrow lp-hero-arrow-left"
                  onClick={() => setHeroSlide(prev => (prev - 1 + carouselSlides.length) % carouselSlides.length)}
                  aria-label="Previous campaign slide"
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="lp-hero-arrow lp-hero-arrow-right"
                  onClick={() => setHeroSlide(prev => (prev + 1) % carouselSlides.length)}
                  aria-label="Next campaign slide"
                >
                  ›
                </button>

                <div className="lp-hero-controls-bottom">
                  {carouselSlides.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className={`lp-hero-dash ${activeHeroSlide === idx ? 'active' : ''}`}
                      onClick={() => setHeroSlide(idx)}
                      aria-label={`Slide ${idx + 1}`}
                    />
                  ))}
                  <span style={{color: '#FFFFFF', fontSize: '0.72rem', fontWeight: 600, letterSpacing: '0.08em', marginLeft: '0.35rem', textShadow: '0 1px 4px rgba(0,0,0,0.6)'}}>
                    {activeHeroSlide + 1}/{carouselSlides.length}
                  </span>
                </div>
              </>
            )}
          </>
        ) : (
          <div className="lp-hero-slide active" style={{background: 'linear-gradient(135deg, #161616 0%, #241F1B 60%, #161616 100%)'}}>
            <div className="lp-hero-overlay-box" style={{justifyContent: 'center', textAlign: 'center'}}>
              <div className="lp-hero-text-inner" style={{maxWidth: '640px', textAlign: 'center', color: '#FFFFFF'}}>
                <div style={{fontSize: '0.85rem', color: '#E5C35A', fontWeight: 500, marginBottom: '0.5rem'}}>
                  Ammaji Fashions • Visakhapatnam
                </div>
                <h1 className="lp-hero-heading" style={{color: '#FFFFFF'}}>
                  Custom Bridal &amp; Silk Blouse Stitching
                </h1>
                <p className="lp-hero-sub" style={{color: '#E5E5E5'}}>
                  Maggam embroidery, silk saree blouses, and custom fitting stitched to your size.
                </p>
                <div style={{display: 'flex', gap: '0.85rem', justifyContent: 'center', flexWrap: 'wrap'}}>
                  <Link
                    to="/catalogue"
                    className="lp-hero-cta"
                    style={{backgroundColor: '#FFFFFF', color: '#111111'}}
                  >
                    Browse Designs
                  </Link>
                  <Link
                    to="/studio"
                    className="lp-hero-cta"
                    style={{backgroundColor: 'transparent', color: '#FFFFFF', border: '1px solid #C59B27'}}
                  >
                    Custom Studio
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 2. BOUTIQUE GUARANTEES TRUST STRIP */}
      <section className="hm-trust-strip">
        <div className="container">
          <div className="hm-trust-grid">
            <div className="hm-trust-item">
              <div className="hm-trust-icon">
                <TruckIcon size={18} />
              </div>
              <div>
                <div style={{fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-main)'}}>Doorstep Cloth Pickup</div>
                <div style={{fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.45, marginTop: '0.15rem'}}>
                  Safe pickup &amp; home delivery across Visakhapatnam
                </div>
              </div>
            </div>

            <div className="hm-trust-item">
              <div className="hm-trust-icon">
                <DressIcon size={18} />
              </div>
              <div>
                <div style={{fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-main)'}}>Sample Blouse Fit</div>
                <div style={{fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.45, marginTop: '0.15rem'}}>
                  Send an old fitting blouse instead of measuring yourself
                </div>
              </div>
            </div>

            <div className="hm-trust-item">
              <div className="hm-trust-icon">
                <ShieldCheckIcon size={18} />
              </div>
              <div>
                <div style={{fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-main)'}}>2-Inch Side Margin</div>
                <div style={{fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.45, marginTop: '0.15rem'}}>
                  Pure cotton lining &amp; 7 days of free fitting adjustments
                </div>
              </div>
            </div>

            <div className="hm-trust-item">
              <div className="hm-trust-icon">
                <ClockIcon size={18} />
              </div>
              <div>
                <div style={{fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-main)'}}>4–6 Days Turnaround</div>
                <div style={{fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.45, marginTop: '0.15rem'}}>
                  Live online tracking from cutting to final pressing
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. FEATURED BLOUSE DESIGNS WITH QUICK FILTER TABS (5 CARDS + VIEW ALL) */}
      <section style={{padding: '4rem 0', backgroundColor: 'var(--bg-color)', borderBottom: '1px solid var(--border-color)'}}>
        <div className="container">
          {capacityNotice?.enabled && capacityNotice?.message && (
            <div style={{
              marginBottom: '1.75rem',
              padding: '0.85rem 1.15rem',
              borderRadius: '8px',
              backgroundColor: 'rgba(217, 119, 6, 0.12)',
              border: '1px solid rgba(217, 119, 6, 0.42)',
              color: 'var(--text-main)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              fontSize: '0.88rem'
            }}>
              <ClockIcon size={18} color="#D97706" />
              <div>
                {capacityNotice.title && <strong style={{color: '#D97706', marginRight: '0.5rem'}}>{capacityNotice.title}:</strong>}
                <span>{capacityNotice.message}</span>
              </div>
            </div>
          )}
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1.25rem', marginBottom: '2rem'}}>
            <div>
              <h2 style={{fontSize: '1.75rem', fontWeight: 600, color: 'var(--text-main)', margin: 0}}>
                Blouse Designs
              </h2>
              <p style={{color: 'var(--text-muted)', fontSize: '0.9rem', margin: '0.3rem 0 0 0'}}>
                Pick any design and share your measurements or a sample blouse at checkout.
              </p>
            </div>

            {homeFilterTabs.length > 1 && (
              <div className="hm-filter-pills" role="tablist" aria-label="Filter featured blouse designs">
                {homeFilterTabs.map(tab => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={effectiveTab === tab}
                    className={`hm-filter-pill ${effectiveTab === tab ? 'active' : ''}`}
                    onClick={() => setActiveHomeTab(tab)}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            )}
          </div>

          {!designsLoaded ? (
            <div className="hm-products-five">
              {[0, 1, 2, 3, 4].map((sk) => (
                <div key={sk} className="hm-skeleton-card" aria-hidden="true">
                  <div className="hm-skeleton-img hm-shimmer" />
                  <div className="hm-skeleton-line hm-shimmer" style={{width: '45%', marginTop: '0.65rem'}} />
                  <div className="hm-skeleton-line hm-shimmer" style={{width: '80%', height: '14px'}} />
                  <div className="hm-skeleton-line hm-shimmer" style={{width: '35%'}} />
                </div>
              ))}
            </div>
          ) : displayProducts.length === 0 ? (
            <div style={{textAlign: 'center', padding: '3rem 1.5rem', backgroundColor: 'var(--bg-surface-elevated)', border: '1px solid var(--border-color)', color: 'var(--text-muted)'}}>
              No designs match this filter yet. Try another category or visit Custom Studio.
            </div>
          ) : (
            <div className="hm-products-five">
              {displayProducts.map(item => (
                <DesignCard
                  key={item.id}
                  design={item}
                  isWished={wishlist.includes(item.id)}
                  onToggleWishlist={toggleWishlist}
                  wishlistTitle={user ? (wishlist.includes(item.id) ? 'Remove from Wishlist' : 'Save to Wishlist') : 'Sign in to save'}
                />
              ))}
            </div>
          )}

          <div style={{textAlign: 'center', marginTop: '2.25rem'}}>
            <Link
              to={effectiveTab !== 'All' && effectiveTab !== 'Under ₹1,500' ? `/catalogue?category=${encodeURIComponent(effectiveTab)}` : '/catalogue'}
              className="btn btn-outline"
              style={{padding: '0.75rem 2rem'}}
            >
              View All →
            </Link>
          </div>
        </div>
      </section>

      {/* 5. CUSTOM STUDIO INTERACTIVE SPOTLIGHT */}
      <section className="hm-studio-band">
        <div className="container">
          <div className="hm-studio-grid">
            <div>
              <div style={{display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.76rem', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#D4AF37', marginBottom: '0.75rem'}}>
                <SparklesIcon size={14} color="#D4AF37" /> Custom Studio
              </div>
              <h2 style={{fontSize: 'clamp(1.65rem, 3vw, 2.25rem)', fontWeight: 700, color: '#FFFFFF', lineHeight: 1.2, margin: '0 0 1rem 0'}}>
                Have Your Own Saree? Build Every Cut &amp; Neckline Online
              </h2>
              <p style={{color: '#D4D4D4', fontSize: '0.94rem', lineHeight: 1.7, maxWidth: '500px', marginBottom: '1.75rem'}}>
                Mix front necks, back cuts, sleeve lengths, cotton lining, padding, and Maggam or zari border styling in minutes — then schedule home pickup for your cloth.
              </p>
              <div style={{display: 'flex', gap: '0.85rem', flexWrap: 'wrap'}}>
                <Link
                  to="/studio"
                  className="btn"
                  style={{backgroundColor: '#FFFFFF', color: '#111111', fontWeight: 700, padding: '0.85rem 1.75rem', borderRadius: '0px'}}
                >
                  Open Custom Studio →
                </Link>
                <Link
                  to="/guide"
                  className="btn"
                  style={{backgroundColor: 'transparent', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.35)', padding: '0.85rem 1.4rem', borderRadius: '0px', display: 'inline-flex', alignItems: 'center', gap: '0.45rem'}}
                >
                  <RulerIcon size={15} color="#D4AF37" /> Measurement Guide
                </Link>
              </div>
            </div>

            <div className="hm-studio-cards">
              {STUDIO_HIGHLIGHTS.map((item) => (
                <Link key={item.title} to="/studio" className="hm-studio-tile">
                  <div style={{fontSize: '0.92rem', fontWeight: 700, color: '#F4DE9A', marginBottom: '0.35rem'}}>
                    {item.title}
                  </div>
                  <div style={{fontSize: '0.8rem', color: '#CCCCCC', lineHeight: 1.5}}>
                    {item.desc}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. HOW IT WORKS (SIMPLE 3-STEP STRIP) */}
      <section style={{padding: '3.75rem 0', backgroundColor: 'var(--soft-surface)', borderBottom: '1px solid var(--border-color)'}}>
        <div className="container">
          <h2 style={{fontSize: '1.5rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: '1.75rem', textAlign: 'center'}}>
            How Custom Stitching Works
          </h2>

          <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.5rem'}}>
            <div className="hm-step-card">
              <div style={{fontSize: '0.82rem', fontWeight: 700, color: 'var(--gold-text)', marginBottom: '0.4rem'}}>Step 1</div>
              <h3 style={{fontSize: '1.08rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: '0.4rem'}}>Choose Design or Custom Style</h3>
              <p style={{fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.6, margin: 0}}>
                Pick a bridal Maggam or silk blouse from our catalogue, or set your own neck and sleeve style in Custom Studio.
              </p>
            </div>

            <div className="hm-step-card">
              <div style={{fontSize: '0.82rem', fontWeight: 700, color: 'var(--gold-text)', marginBottom: '0.4rem'}}>Step 2</div>
              <h3 style={{fontSize: '1.08rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: '0.4rem'}}>Share Measurements or Sample Blouse</h3>
              <p style={{fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.6, margin: 0}}>
                Enter your blouse size online or send a fitting sample blouse along with your unstitched cloth via doorstep pickup.
              </p>
            </div>

            <div className="hm-step-card">
              <div style={{fontSize: '0.82rem', fontWeight: 700, color: 'var(--gold-text)', marginBottom: '0.4rem'}}>Step 3</div>
              <h3 style={{fontSize: '1.08rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: '0.4rem'}}>Stitched &amp; Delivered in 4–6 Days</h3>
              <p style={{fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.6, margin: 0}}>
                Track every tailoring step online with cotton lining, 2-inch side margin, and free fitting changes within 7 days.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 7. QUICK ORDER TRACKER */}
      <section style={{padding: '3rem 0', backgroundColor: 'var(--bg-color)', borderBottom: '1px solid var(--border-color)'}}>
        <div className="container">
          <div className="hm-track-bar">
            <div style={{flex: '1 1 260px'}}>
              <div style={{display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.96rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.25rem'}}>
                <PackageIcon size={18} color="var(--gold-text)" /> Already Placed an Order?
              </div>
              <div style={{fontSize: '0.82rem', color: 'var(--text-muted)'}}>
                Enter your Order ID to see live cutting, embroidery, stitching &amp; delivery status. (Akkayyapalem boutique • Mon–Sat, 10:30 AM – 7:30 PM)
              </div>
            </div>

            <form onSubmit={handleQuickTrack} className="hm-track-form">
              <input
                type="text"
                className="form-control"
                placeholder="Order ID (e.g. BL2026...)"
                value={trackInput}
                onChange={e => setTrackInput(e.target.value)}
                aria-label="Enter Order ID to track"
              />
              <button type="submit" className="btn btn-primary" style={{whiteSpace: 'nowrap'}}>
                Track Order →
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* 8. COMMON QUESTIONS */}
      <section style={{padding: '4rem 0', backgroundColor: 'var(--bg-color)'}}>
        <div className="container" style={{maxWidth: '840px'}}>
          <h2 style={{fontSize: '1.65rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: '1.75rem', textAlign: 'center'}}>
            Common Questions
          </h2>

          <div style={{borderTop: '1px solid var(--border-color)', marginBottom: '2rem'}}>
            {faqs.map((faq, index) => {
              const isOpen = openFaq === index;
              return (
                <div 
                  key={index} 
                  style={{borderBottom: '1px solid var(--border-color)', padding: '1.15rem 0', cursor: 'pointer'}}
                  onClick={() => toggleFaq(index)}
                >
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem'}}>
                    <h4 style={{margin: 0, fontSize: '1.05rem', color: 'var(--text-main)', fontWeight: 600}}>
                      {faq.q}
                    </h4>
                    <span style={{fontSize: '1.2rem', color: 'var(--text-muted)', fontWeight: 500, flexShrink: 0}}>
                      {isOpen ? '−' : '+'}
                    </span>
                  </div>
                  {isOpen && (
                    <p style={{marginTop: '0.65rem', color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: 1.65, marginBottom: 0}}>
                      {faq.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div style={{display: 'flex', justifyContent: 'center', gap: '1rem', flexWrap: 'wrap'}}>
            <button
              type="button"
              onClick={() => setShowConsultModal(true)}
              className="btn btn-primary"
              style={{gap: '0.5rem'}}
            >
              <PhoneIcon size={15} color="currentColor" />
              <span>Talk to Our Tailor</span>
            </button>
            <Link to="/guide" className="btn btn-outline">
              Measurement Guide
            </Link>
          </div>
        </div>
      </section>

      {/* VOICE CONSULTATION & DESIGN INQUIRY MODAL */}
      {showConsultModal && (
        <div style={{position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '1rem', overflowY: 'auto'}}>
          <div className="card" style={{width: '560px', maxWidth: '100%', margin: 'auto', padding: '2rem 2.25rem', maxHeight: '90vh', overflowY: 'auto'}}>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem'}}>
              <h3 style={{margin: 0, fontFamily: 'var(--font-serif)', fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-main)'}}>
                <PhoneIcon size={20} color="currentColor" />
                <span>Book Free Voice Call</span>
              </h3>
              <button onClick={() => setShowConsultModal(false)} style={{background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: 'var(--text-muted)'}}>✕</button>
            </div>

            {consultBooked ? (
              <div style={{textAlign: 'center', padding: '1.5rem 0.5rem'}}>
                <div style={{fontSize: '3.5rem', color: '#16A34A', marginBottom: '0.75rem'}}>✓</div>
                <h4 style={{fontSize: '1.3rem', marginBottom: '0.5rem', color: 'var(--text-main)'}}>Voice Call Request Sent to Ammaji Fashions!</h4>
                <p style={{color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: 1.6, marginBottom: '1.5rem'}}>
                  Your questions, design requirements, and preferred voice call slot have been prepared and shared directly with the Ammaji Fashions boutique owner on WhatsApp.
                  Our master tailor will call you on <strong>{consultData.date}</strong> during <strong>{consultData.slot}</strong>.
                </p>
                <div style={{display: 'flex', flexDirection: 'column', gap: '0.75rem'}}>
                  <a 
                    href={lastWhatsAppUrl} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="btn btn-primary"
                    style={{display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', background: '#25D366', borderColor: '#25D366', color: '#FFF', padding: '0.85rem'}}
                  >
                    <WhatsAppIcon size={18} color="#ffffff" />
                    <span>Open WhatsApp Chat with Boutique</span>
                  </a>
                  <button 
                    onClick={() => {
                      setConsultBooked(false);
                      setShowConsultModal(false);
                      setConsultData({ 
                        name: '', 
                        phone: '', 
                        topic: 'Custom Embroidery & Maggam Work',
                        urgency: 'Standard (7-10 Days)',
                        date: 'Tomorrow', 
                        slot: '11:00 AM - 12:00 PM', 
                        notes: '' 
                      });
                    }}
                    className="btn btn-outline"
                    style={{padding: '0.65rem'}}
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleBookConsultation}>
                <p style={{fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.25rem', lineHeight: 1.5}}>
                  Have questions about embroidery work, stitching time, cloth needed, or neck styles? Book a free phone call with our master tailor.
                </p>

                <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem'}}>
                  <div>
                    <label htmlFor="consult-name" style={{display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem'}}>Your Full Name *</label>
                    <input 
                      id="consult-name"
                      name="consultName"
                      autoComplete="name"
                      type="text" 
                      required 
                      placeholder="your name"
                      value={consultData.name} 
                      onChange={e => setConsultData({...consultData, name: e.target.value})}
                      className="form-control"
                    />
                  </div>

                  <div>
                    <label htmlFor="consult-phone" style={{display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem'}}>WhatsApp / Phone *</label>
                    <input 
                      id="consult-phone"
                      name="consultPhone"
                      autoComplete="tel"
                      type="tel" 
                      required 
                      placeholder="9999999999"
                      value={consultData.phone} 
                      onChange={e => setConsultData({...consultData, phone: e.target.value})}
                      className="form-control"
                    />
                  </div>
                </div>

                <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem'}}>
                  <div>
                    <label htmlFor="consult-topic" style={{display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem'}}>Inquiry Topic</label>
                    <select 
                      id="consult-topic"
                      name="consultTopic"
                      value={consultData.topic} 
                      onChange={e => setConsultData({...consultData, topic: e.target.value})}
                      className="form-control"
                    >
                      <option value="Custom Embroidery & Maggam Work">Custom Embroidery & Maggam Work</option>
                      <option value="Stitching Turnaround Time & Urgent Delivery">Stitching Turnaround & Urgent Delivery</option>
                      <option value="Blouse Neck & Sleeve Styling">Blouse Neck & Sleeve Styling</option>
                      <option value="Fabric & Meter Requirements">Fabric & Meter Requirements</option>
                      <option value="Measurements & Perfect Fit Guidance">Measurements & Perfect Fit Guidance</option>
                      <option value="Pricing & Bridal Packages">Pricing & Bridal Packages</option>
                      <option value="General Tailoring Inquiry">General Tailoring Inquiry</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="consult-urgency" style={{display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem'}}>Expected Stitching Time</label>
                    <select 
                      id="consult-urgency"
                      name="consultUrgency"
                      value={consultData.urgency} 
                      onChange={e => setConsultData({...consultData, urgency: e.target.value})}
                      className="form-control"
                    >
                      <option value="Standard (7-10 Days)">Standard (7-10 Days)</option>
                      <option value="Express / Urgent (3-5 Days)">Express / Urgent (3-5 Days)</option>
                      <option value="Super Express (Within 48 Hours)">Super Express (Within 48 Hours)</option>
                      <option value="Upcoming Wedding / Event Date">Upcoming Wedding / Event Date</option>
                      <option value="Flexible / Just Inquiring">Flexible / Just Inquiring</option>
                    </select>
                  </div>
                </div>

                <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem'}}>
                  <div>
                    <label htmlFor="consult-date" style={{display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem'}}>Preferred Call Day</label>
                    <select 
                      id="consult-date"
                      name="consultDate"
                      value={consultData.date} 
                      onChange={e => setConsultData({...consultData, date: e.target.value})}
                      className="form-control"
                    >
                      <option value="Today (Earliest Available)">Today (Earliest Available)</option>
                      <option value="Tomorrow">Tomorrow</option>
                      <option value="Day After Tomorrow">Day After Tomorrow</option>
                      <option value="This Weekend">This Weekend</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="consult-slot" style={{display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem'}}>Preferred Time Window</label>
                    <select 
                      id="consult-slot"
                      name="consultSlot"
                      value={consultData.slot} 
                      onChange={e => setConsultData({...consultData, slot: e.target.value})}
                      className="form-control"
                    >
                      <option value="Morning (10:00 AM - 12:00 PM)">Morning (10:00 AM - 12:00 PM)</option>
                      <option value="Afternoon (02:00 PM - 04:00 PM)">Afternoon (02:00 PM - 04:00 PM)</option>
                      <option value="Evening (06:00 PM - 08:00 PM)">Evening (06:00 PM - 08:00 PM)</option>
                      <option value="Anytime Convenient">Anytime Convenient</option>
                    </select>
                  </div>
                </div>

                <div style={{marginBottom: '1.25rem'}}>
                  <label htmlFor="consult-notes" style={{display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem'}}>
                    Ask Anything! (Designs, Fabric, Urgency, Delivery Date...)
                  </label>
                  <textarea 
                    id="consult-notes"
                    name="consultNotes"
                    rows="3"
                    placeholder="e.g. I need custom zardosi embroidery for my sister's wedding next Friday..."
                    value={consultData.notes} 
                    onChange={e => setConsultData({...consultData, notes: e.target.value})}
                    className="form-control"
                  />
                </div>

                <button 
                  type="submit" 
                  className="btn btn-primary" 
                  style={{width: '100%', padding: '0.95rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem'}}
                >
                  <PhoneIcon size={16} /> Confirm &amp; Share on WhatsApp →
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
export default Home;
