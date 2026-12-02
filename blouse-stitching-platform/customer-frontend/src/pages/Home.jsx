import { useState, useEffect, useContext, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import api from '../services/api';
import { resolveMediaUrl, resolveDesignSwatch } from '../utils/designImages';
import { useStorefrontSync } from '../utils/realtime';
import { 
  PhoneIcon, 
  HeartIcon, 
  ScissorsIcon, 
  TruckIcon,
  ShieldCheckIcon,
  TapeMeasureIcon,
  WhatsAppIcon 
} from '../components/Icons';

function Home() {
  const { user } = useContext(AuthContext);

  // Hero Carousel Slides & Designs fetched strictly from backend
  const [heroSlide, setHeroSlide] = useState(0);
  const [carouselSlides, setCarouselSlides] = useState([]);
  const [carouselLoaded, setCarouselLoaded] = useState(false);

  const [liveDesigns, setLiveDesigns] = useState([]);
  const [designsLoaded, setDesignsLoaded] = useState(false);
  const [wishlist, setWishlist] = useState([]);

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
        setCarouselSlides(Array.isArray(res.data) ? res.data : []);
      })
      .catch(() => {})
      .finally(() => setCarouselLoaded(true));

    api.get('/designs')
      .then(res => {
        setLiveDesigns(Array.isArray(res.data) ? res.data : []);
      })
      .catch(() => {})
      .finally(() => setDesignsLoaded(true));
  }, []);

  // Fetch hero carousel & designs directly from backend
  useEffect(() => {
    fetchStorefrontData();
  }, [fetchStorefrontData]);

  // Real-time SSE updates whenever Admin modifies carousel, designs, or categories
  useStorefrontSync(['carousel', 'designs', 'categories'], fetchStorefrontData);

  // Auto-advance backend carousel slides when multiple slides exist
  useEffect(() => {
    if (carouselSlides.length <= 1) return;
    const timer = setInterval(() => {
      setHeroSlide(prev => (prev + 1) % carouselSlides.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [carouselSlides.length]);

  useEffect(() => {
    if (heroSlide >= carouselSlides.length && carouselSlides.length > 0) {
      setHeroSlide(0);
    }
  }, [carouselSlides.length, heroSlide]);

  useEffect(() => {
    if (user) {
      api.get('/wishlist')
        .then(res => setWishlist((res.data || []).map(d => d.id)))
        .catch(() => {});
    }
  }, [user]);

  const toggleWishlist = (id) => {
    if (!user) return;
    const isLiked = wishlist.includes(id);
    setWishlist(prev => isLiked ? prev.filter(x => x !== id) : [...prev, id]);
    if (isLiked) {
      api.delete(`/wishlist/${id}`).catch(() => {});
    } else {
      api.post(`/wishlist/${id}`).catch(() => {});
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

  const services = [
    {
      num: '01',
      title: 'Bespoke Blouse Stitching',
      desc: 'Precision cutting & tailoring drafted to your exact measurements with pre-washed double cotton lining and 2-inch inner margins.',
      cta: 'Draft in Studio',
      link: '/studio',
      icon: <ScissorsIcon size={22} color="#C59B27" />
    },
    {
      num: '02',
      title: 'Bridal Maggam & Zardosi',
      desc: 'Artisanal hand embroidery featuring antique gold kasab, pearls, kundan motifs, and heirloom bridal sleeve borders.',
      cta: 'View Bridal Work',
      link: '/catalogue?category=Bridal',
      icon: <ShieldCheckIcon size={22} color="#C59B27" />
    },
    {
      num: '03',
      title: 'Sample Blouse Fit Cloning',
      desc: 'Pack your favourite well-fitting blouse with your unstitched fabric—our master cutters replicate its exact fit and return it safely.',
      cta: 'See Sizing Guide',
      link: '/guide',
      icon: <TapeMeasureIcon size={22} color="#C59B27" />
    },
    {
      num: '04',
      title: 'Doorstep Valet & Alterations',
      desc: 'Tamper-proof home fabric collection and doorstep delivery in 4–6 business days, backed by a 7-day complimentary alteration guarantee.',
      cta: 'Track Your Order',
      link: '/track',
      icon: <TruckIcon size={22} color="#C59B27" />
    }
  ];

  const displayProducts = liveDesigns.slice(0, 4).map((d, idx) => {
    const resolvedImg = resolveMediaUrl(d.imageUrl);
    const swatch = resolveDesignSwatch({ ...d, imageUrl: resolvedImg }, idx);
    return {
      ...d,
      imageUrl: resolvedImg,
      mrp: Math.round((d.price || 1500) * 1.2),
      off: '17% OFF',
      badge: idx % 2 === 0 ? 'ATELIER EXCLUSIVE' : 'BEST SELLER',
      badgeBg: idx % 2 === 0 ? '#262626' : '#1B4D3E',
      colorName: swatch.name,
      colorHex: swatch.hex
    };
  });

  const faqs = [
    {
      q: "How does the doorstep fabric pickup work?",
      a: "Select 'Pickup & Drop' at checkout. Our logistics valet collects your unstitched saree fabric (and optional sample blouse) from your doorstep in a sealed pouch and logs receipt directly in your Order Tracking timeline."
    },
    {
      q: "How much fabric do I need to send for stitching?",
      a: "Standard short-sleeve or sleeveless blouses require 0.75–0.85 meters. Elbow-length sleeves or heavy Maggam bridal designs require 1.0–1.25 meters of unstitched silk."
    },
    {
      q: "Can I send a fitting blouse instead of measuring with a tape?",
      a: "Yes. Select 'Send Sample Blouse for Fit' during checkout. Our master cutters clone your sample blouse contours and return the original blouse safely with your order."
    },
    {
      q: "What is your turnaround time & alteration policy?",
      a: "Tailoring takes 4 to 6 business days once fabric reaches our workshop. Every order includes a 7-day complimentary alteration promise with free pickup if any tweak is needed."
    }
  ];

  return (
    <div style={{backgroundColor: '#FFFFFF'}}>
      {/* 1. HERO SECTION (BACKEND-DRIVEN CAMPAIGN CAROUSEL) */}
      <section className="lp-hero">
        {carouselSlides.length > 0 ? (
          <>
            {carouselSlides.map((slide, idx) => (
              <div key={slide.id || idx} className={`lp-hero-slide ${heroSlide === idx ? 'active' : ''}`}>
                <img
                  src={resolveMediaUrl(slide.imageUrl)}
                  alt={slide.title}
                  className="lp-hero-bg-img"
                />
                <div className="lp-hero-scrim-dark" />

                <div className="lp-hero-overlay-box">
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
            ))}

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
                      className={`lp-hero-dash ${heroSlide === idx ? 'active' : ''}`}
                      onClick={() => setHeroSlide(idx)}
                      aria-label={`Slide ${idx + 1}`}
                    />
                  ))}
                  <span style={{color: '#FFFFFF', fontSize: '0.72rem', fontWeight: 600, letterSpacing: '0.08em', marginLeft: '0.35rem', textShadow: '0 1px 4px rgba(0,0,0,0.6)'}}>
                    {heroSlide + 1}/{carouselSlides.length}
                  </span>
                </div>
              </>
            )}
          </>
        ) : (
          <div className="lp-hero-slide active" style={{background: 'linear-gradient(135deg, #111111 0%, #1F1B17 55%, #111111 100%)'}}>
            <div className="lp-hero-overlay-box" style={{justifyContent: 'center', textAlign: 'center'}}>
              <div className="lp-hero-text-inner" style={{maxWidth: '640px', textAlign: 'center', color: '#FFFFFF'}}>
                <div className="lp-hero-eyebrow" style={{color: '#D4AF37'}}>
                  AMMAJI ATELIER • VISAKHAPATNAM
                </div>
                <h1 className="lp-hero-heading" style={{color: '#FFFFFF'}}>
                  {carouselLoaded ? 'BESPOKE BRIDAL & SILK ATELIER' : 'LOADING ATELIER SHOWCASE...'}
                </h1>
                <p className="lp-hero-sub" style={{color: '#D4D4D4'}}>
                  Hand-laid Maggam embroidery, temple silk silhouettes, and precision custom stitching delivered across India.
                </p>
                <div style={{display: 'flex', gap: '0.85rem', justifyContent: 'center', flexWrap: 'wrap'}}>
                  <Link
                    to="/catalogue"
                    className="lp-hero-cta"
                    style={{backgroundColor: '#FFFFFF', color: '#111111'}}
                  >
                    EXPLORE DESIGNS
                  </Link>
                  <Link
                    to="/studio"
                    className="lp-hero-cta"
                    style={{backgroundColor: 'transparent', color: '#FFFFFF', border: '1px solid #C59B27'}}
                  >
                    OPEN CUSTOM STUDIO
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 2. WHAT SERVICES WE ARE PROVIDING */}
      <section style={{padding: '4rem 0', backgroundColor: '#F7F7F7', borderBottom: '1px solid #EAEAEA'}}>
        <div className="container">
          <div style={{textAlign: 'center', marginBottom: '2.5rem'}}>
            <div style={{fontSize: '0.7rem', letterSpacing: '0.18em', textTransform: 'uppercase', color: '#C59B27', fontWeight: 700, marginBottom: '0.4rem'}}>
              WHAT WE PROVIDE
            </div>
            <h2 className="lp-section-title-center" style={{margin: 0}}>
              BESPOKE ATELIER SERVICES
            </h2>
          </div>

          <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1.25rem'}}>
            {services.map((srv) => (
              <div
                key={srv.num}
                style={{
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #E5E5E5',
                  padding: '2rem 1.65rem',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  transition: 'border-color 0.2s ease'
                }}
              >
                <div>
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem'}}>
                    <span style={{fontFamily: 'var(--font-serif)', fontSize: '1.25rem', fontStyle: 'italic', color: '#C59B27', fontWeight: 600}}>
                      {srv.num}
                    </span>
                    {srv.icon}
                  </div>
                  <h3 style={{fontFamily: 'var(--font-serif)', fontSize: '1.35rem', fontWeight: 600, color: '#111111', marginBottom: '0.6rem'}}>
                    {srv.title}
                  </h3>
                  <p style={{fontSize: '0.88rem', color: '#666666', lineHeight: 1.65, margin: '0 0 1.5rem 0'}}>
                    {srv.desc}
                  </p>
                </div>

                <Link
                  to={srv.link}
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    letterSpacing: '0.14em',
                    textTransform: 'uppercase',
                    color: '#111111',
                    borderBottom: '1px solid #111111',
                    paddingBottom: '3px',
                    alignSelf: 'flex-start'
                  }}
                >
                  {srv.cta} →
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ASSURANCE STRIP ABOVE SIGNATURE DESIGNS */}
      <section style={{backgroundColor: '#FFFFFF', padding: '2rem 0', borderBottom: '1px solid #EAEAEA'}}>
        <div className="container" style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '2rem', textAlign: 'center'}}>
          <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.6rem'}}>
            <TruckIcon size={28} color="#C59B27" />
            <span style={{fontSize: '0.72rem', letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: 600, color: '#222222'}}>
              DOORSTEP FABRIC PICKUP
            </span>
          </div>
          <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.6rem'}}>
            <ShieldCheckIcon size={28} color="#C59B27" />
            <span style={{fontSize: '0.72rem', letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: 600, color: '#222222'}}>
              ALTERATIONS WITHIN 7 DAYS
            </span>
          </div>
          <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.6rem'}}>
            <ScissorsIcon size={28} color="#C59B27" />
            <span style={{fontSize: '0.72rem', letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: 600, color: '#222222'}}>
              SAMPLE BLOUSE FIT CLONING
            </span>
          </div>
        </div>
      </section>

      {/* 3. DESIGNS SHOWCASE (EXACT LOUIS PHILIPPE 2:3 SHARP CARDS) */}
      <section style={{padding: '4.25rem 0', backgroundColor: '#FFFFFF', borderBottom: '1px solid #EAEAEA'}}>
        <div className="container">
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem'}}>
            <div>
              <div style={{fontSize: '0.7rem', letterSpacing: '0.18em', textTransform: 'uppercase', color: '#C59B27', fontWeight: 700, marginBottom: '0.25rem'}}>
                CURATED COLLECTION
              </div>
              <h2 style={{fontFamily: 'var(--font-serif)', fontSize: '2.25rem', fontWeight: 500, color: '#111111', margin: 0, textTransform: 'uppercase', letterSpacing: '0.03em'}}>
                Signature Designs
              </h2>
            </div>
            <Link to="/catalogue" style={{fontSize: '0.75rem', letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: 600, color: '#111111', borderBottom: '1px solid #111111', paddingBottom: '2px'}}>
              VIEW ALL DESIGNS →
            </Link>
          </div>

          {!designsLoaded ? (
            <div style={{textAlign: 'center', padding: '3rem 0', color: '#666666', fontSize: '0.85rem', letterSpacing: '0.14em', textTransform: 'uppercase'}}>
              Loading Designs From Atelier...
            </div>
          ) : displayProducts.length === 0 ? (
            <div style={{textAlign: 'center', padding: '3rem 1.5rem', backgroundColor: '#F7F7F7', border: '1px solid #EAEAEA', color: '#555555'}}>
              No designs published yet. Visit our Custom Studio or check back shortly.
            </div>
          ) : (
            <div className="lp-products-grid">
              {displayProducts.map(item => {
                const isWished = wishlist.includes(item.id);
                return (
                  <div key={item.id} className="lp-product-card">
                    <div className="lp-product-img-wrap">
                      <span className="lp-product-tag" style={{backgroundColor: item.badgeBg || '#262626'}}>
                        {item.badge || 'ATELIER EXCLUSIVE'}
                      </span>
                      <button
                        type="button"
                        className="lp-product-wishlist-btn"
                        onClick={(e) => {
                          e.preventDefault();
                          toggleWishlist(item.id);
                        }}
                        title={user ? (isWished ? 'Remove from Wishlist' : 'Save to Wishlist') : 'Sign in to save'}
                        aria-label="Toggle wishlist"
                      >
                        <HeartIcon size={18} fill={isWished ? '#111111' : 'none'} color="#111111" />
                      </button>
                      <Link to={`/design/${item.id}`} style={{display: 'block', width: '100%', height: '100%'}}>
                        {item.imageUrl ? (
                          <img src={item.imageUrl} alt={item.name} />
                        ) : (
                          <div style={{width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#F3F3F3', color: '#888888', fontSize: '0.8rem'}}>
                            No Image
                          </div>
                        )}
                      </Link>
                    </div>

                    <Link to={`/design/${item.id}`} className="lp-product-meta" style={{textDecoration: 'none', color: 'inherit'}}>
                      <div className="lp-product-cat">{item.category?.name || 'COUTURE BLOUSE'}</div>
                      <h3 className="lp-product-title">{item.name}</h3>
                      <div className="lp-product-price-row">
                        <span className="lp-price-mrp">₹ {item.mrp}</span>
                        <span className="lp-price-sale">₹ {item.price}</span>
                        <span className="lp-price-off">{item.off}</span>
                      </div>
                      <div className="lp-swatch-row">
                        <span className="lp-swatch-dot" style={{backgroundColor: item.colorHex}} />
                        <span style={{fontSize: '0.75rem', color: '#666666'}}>{item.colorName}</span>
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 4. FREQUENTLY ASKED QUESTIONS & CONSULTATION */}
      <section style={{padding: '4.25rem 0', backgroundColor: '#FFFFFF'}}>
        <div className="container" style={{maxWidth: '860px'}}>
          <div style={{textAlign: 'center', marginBottom: '2.5rem'}}>
            <div style={{fontSize: '0.7rem', letterSpacing: '0.18em', textTransform: 'uppercase', color: '#C59B27', fontWeight: 700, marginBottom: '0.35rem'}}>
              ATELIER CONCIERGE
            </div>
            <h2 className="lp-section-title-center" style={{margin: 0}}>
              FREQUENTLY ASKED QUESTIONS
            </h2>
          </div>

          <div style={{borderTop: '1px solid #E5E5E5', marginBottom: '2.25rem'}}>
            {faqs.map((faq, index) => {
              const isOpen = openFaq === index;
              return (
                <div 
                  key={index} 
                  style={{borderBottom: '1px solid #E5E5E5', padding: '1.25rem 0', cursor: 'pointer'}}
                  onClick={() => toggleFaq(index)}
                >
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem'}}>
                    <h4 style={{margin: 0, fontFamily: 'var(--font-serif)', fontSize: '1.25rem', color: '#111111', fontWeight: 600}}>
                      {faq.q}
                    </h4>
                    <span style={{fontSize: '1.25rem', color: '#C59B27', fontWeight: 400, flexShrink: 0}}>
                      {isOpen ? '−' : '+'}
                    </span>
                  </div>
                  {isOpen && (
                    <p style={{marginTop: '0.75rem', color: '#666666', fontSize: '0.92rem', lineHeight: 1.7, marginBottom: 0}}>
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
              <PhoneIcon size={15} color="#FFFFFF" />
              <span>Speak With Our Master Tailor</span>
            </button>
            <Link to="/guide" className="btn btn-outline">
              View Full Measure Guide
            </Link>
          </div>
        </div>
      </section>

      {/* VOICE CONSULTATION & DESIGN INQUIRY MODAL */}
      {showConsultModal && (
        <div style={{position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '1rem', overflowY: 'auto'}}>
          <div className="card" style={{width: '560px', maxWidth: '100%', margin: 'auto', padding: '2rem 2.25rem', maxHeight: '90vh', overflowY: 'auto'}}>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem'}}>
              <h3 style={{margin: 0, fontFamily: 'var(--font-serif)', fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: '0.5rem'}}>
                <PhoneIcon size={20} color="#111111" />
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
                  Have questions about custom embroidery, stitching turnaround time, fabric meters, or neck styling? Book a complimentary voice call with our senior master artisan.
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
