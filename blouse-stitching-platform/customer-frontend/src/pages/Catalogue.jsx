import { useState, useEffect, useContext, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { SearchIcon } from '../components/Icons';
import api from '../services/api';
import { useStorefrontSync } from '../utils/realtime';
import DesignCard from '../components/DesignCard';

function getCachedDesigns() {
  try {
    const raw = window.localStorage.getItem('ammaji_cache_designs_v1');
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function Catalogue() {
  const location = useLocation();
  const [designs, setDesigns] = useState(() => getCachedDesigns());
  const [loading, setLoading] = useState(() => getCachedDesigns().length === 0);
  const [wishlist, setWishlist] = useState([]);
  const [wishlistNotice, setWishlistNotice] = useState('');
  const { user } = useContext(AuthContext);
  const { showToast } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const [sortOrder, setSortOrder] = useState('newest');
  const [selectedCategory, setSelectedCategory] = useState('All');

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const catParam = params.get('category');
    const qParam = params.get('q');
    if (catParam) setSelectedCategory(catParam);
    else setSelectedCategory('All');
    if (qParam !== null) setSearchTerm(qParam);
  }, [location.search]);

  useEffect(() => {
    if (user) {
      api.get('/wishlist').then(res => {
        setWishlist(res.data.map(d => d.id));
      }).catch(err => console.error(err));
    }
  }, [user]);

  const toggleWishlist = (id) => {
    if (!user) {
      setWishlistNotice("Please login or create an account to save designs to your wishlist.");
      showToast("Please sign in to save designs to your wishlist.", "warning");
      setTimeout(() => setWishlistNotice(''), 4000);
      return;
    }
    const isLiked = wishlist.includes(id);
    setWishlist(prev => isLiked ? prev.filter(item => item !== id) : [...prev, id]);
    
    if (isLiked) {
      api.delete(`/wishlist/${id}`).catch(err => console.error(err));
      showToast("Removed from your wishlist.", "info");
    } else {
      api.post(`/wishlist/${id}`).catch(err => console.error(err));
      showToast("Saved to your wishlist!", "success");
    }
  };

  const fetchDesigns = useCallback((showLoader = false) => {
    if (showLoader && designs.length === 0) setLoading(true);
    api.get('/designs')
      .then(res => {
        const list = res.data || [];
        setDesigns(list);
        try {
          window.localStorage.setItem('ammaji_cache_designs_v1', JSON.stringify(list));
        } catch {
          // ignore storage quota errors
        }
        setLoading(false);
      })
      .catch(err => {
        console.error("Error fetching designs", err);
        setLoading(false);
      });
  }, [designs.length]);

  useEffect(() => {
    fetchDesigns(true);
  }, [fetchDesigns]);

  useStorefrontSync(['designs', 'categories'], () => fetchDesigns(false));

  let filteredDesigns = designs.filter(design => 
    (selectedCategory === 'All' || (design.category?.name || '').toLowerCase() === selectedCategory.toLowerCase()) &&
    (design.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    (design.category?.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (design.description || '').toLowerCase().includes(searchTerm.toLowerCase()))
  );

  if (sortOrder === 'low') {
    filteredDesigns.sort((a, b) => a.price - b.price);
  } else if (sortOrder === 'high') {
    filteredDesigns.sort((a, b) => b.price - a.price);
  }

  const categories = ['All', ...Array.from(new Set(designs.map(d => d.category?.name).filter(Boolean)))];

  return (
    <div className="section container" style={{paddingTop: '3rem'}}>
      <div style={{marginBottom: '2.25rem'}}>
        <div style={{textAlign: 'center', marginBottom: '2.25rem'}}>
          <div style={{fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--gold-text)', marginBottom: '0.4rem'}}>
            AMMAJI ATELIER • COLLECTION
          </div>
          <div style={{display: 'inline-flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap', justifyContent: 'center'}}>
            <h2 style={{fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', fontWeight: 600, margin: 0, color: 'var(--text-main)'}}>
              Blouse Designs
            </h2>
            {!loading && (
              <span style={{fontSize: '0.76rem', fontWeight: 700, padding: '0.22rem 0.65rem', borderRadius: '999px', backgroundColor: 'var(--cream-surface)', border: '1px solid var(--cream-border)', color: 'var(--gold-text)'}}>
                {filteredDesigns.length} {filteredDesigns.length === 1 ? 'Style' : 'Styles'}
              </span>
            )}
          </div>
          <p style={{color: 'var(--text-muted)', fontSize: '0.92rem', maxWidth: '520px', margin: '0.5rem auto 0'}}>
            Pick any design you like, then choose your neck, sleeves, and measurements at checkout.
          </p>
        </div>
        
        {wishlistNotice && (
          <div style={{
            backgroundColor: '#FFFBEB',
            border: '1px solid #FDE68A',
            color: '#92400E',
            padding: '0.85rem 1.25rem',
            borderRadius: '2px',
            marginBottom: '1.5rem',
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
        
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1.25rem', borderTop: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)', padding: '1rem 0'}}>
          <div className="categories-filter" style={{maxWidth: '100%', flex: '1 1 350px', minWidth: '0', overflowX: 'auto', WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none'}}>
            {categories.map(cat => (
              <button 
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                style={{
                  padding: '0.45rem 1rem', 
                  borderRadius: '999px', 
                  border: '1px solid',
                  borderColor: selectedCategory === cat ? 'var(--btn-bg)' : 'var(--border-color)',
                  backgroundColor: selectedCategory === cat ? 'var(--btn-bg)' : 'var(--bg-surface)',
                  color: selectedCategory === cat ? 'var(--btn-text)' : 'var(--text-muted)',
                  fontWeight: selectedCategory === cat ? '600' : '500',
                  fontSize: '0.75rem',
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
              >
                {cat}
              </button>
            ))}
          </div>

          <div style={{display: 'flex', gap: '0.65rem', alignItems: 'center', flexWrap: 'nowrap', flex: '1 1 280px'}}>
            <select 
              id="catalogue-sort"
              name="sortOrder"
              aria-label="Sort designs"
              className="form-control" 
              value={sortOrder} 
              onChange={(e) => setSortOrder(e.target.value)}
              style={{padding: '0.65rem 1rem', borderRadius: '2px', backgroundColor: 'var(--bg-surface)', width: 'auto', fontSize: '0.88rem'}}
            >
              <option value="newest">Newest</option>
              <option value="low">Price: Low to High</option>
              <option value="high">Price: High to Low</option>
            </select>
            
            <div style={{position: 'relative', flex: 1, minWidth: '150px'}}>
              <span style={{position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', opacity: 0.55, display: 'flex', alignItems: 'center'}}>
                <SearchIcon size={15} />
              </span>
              <input 
                id="catalogue-search"
                name="search"
                aria-label="Search blouse designs"
                type="text" 
                className="form-control search-input" 
                placeholder="Search blouse designs..." 
                value={searchTerm} 
                onChange={(e) => setSearchTerm(e.target.value)} 
                style={{padding: '0.65rem 1rem 0.65rem 2.3rem', borderRadius: '2px', backgroundColor: 'var(--bg-surface)', width: '100%', fontSize: '0.88rem'}}
              />
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="lp-products-grid">
          {[0, 1, 2, 3, 4, 5].map((sk) => (
            <div key={sk} className="hm-skeleton-card" aria-hidden="true">
              <div className="hm-skeleton-img hm-shimmer" />
              <div className="hm-skeleton-line hm-shimmer" style={{width: '45%', marginTop: '0.65rem'}} />
              <div className="hm-skeleton-line hm-shimmer" style={{width: '80%', height: '14px'}} />
              <div className="hm-skeleton-line hm-shimmer" style={{width: '35%'}} />
            </div>
          ))}
        </div>
      ) : filteredDesigns.length === 0 ? (
        <div style={{textAlign: 'center', padding: '5rem 2rem', backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)', marginTop: '2rem'}}>
          <div style={{display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '56px', height: '56px', border: '1px solid var(--border-color)', color: 'var(--text-muted)', marginBottom: '1.25rem'}}>
            <SearchIcon size={26} />
          </div>
          <h3 style={{fontSize: '1.75rem', marginBottom: '0.5rem', fontFamily: 'var(--font-serif)'}}>No Matching Designs</h3>
          <p style={{fontSize: '0.96rem', color: 'var(--text-muted)', maxWidth: '400px', margin: '0 auto'}}>Try adjusting your category filter or clearing your search query.</p>
          <button onClick={() => {setSearchTerm(''); setSelectedCategory('All');}} className="btn btn-primary" style={{marginTop: '1.75rem'}}>Clear All Filters</button>
        </div>
      ) : (
        <div className="lp-products-grid">
          {filteredDesigns.map((design) => (
            <DesignCard
              key={design.id}
              design={design}
              isWished={wishlist.includes(design.id)}
              onToggleWishlist={toggleWishlist}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default Catalogue;
