import { useState, useEffect, useContext, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { SearchIcon, HeartIcon } from '../components/Icons';
import api from '../services/api';
import { resolveMediaUrl, resolveDesignSwatch } from '../utils/designImages';
import { useStorefrontSync } from '../utils/realtime';

function Catalogue() {
  const location = useLocation();
  const [designs, setDesigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [wishlist, setWishlist] = useState([]);
  const [wishlistNotice, setWishlistNotice] = useState('');
  const { user } = useContext(AuthContext);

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
      setTimeout(() => setWishlistNotice(''), 4000);
      return;
    }
    const isLiked = wishlist.includes(id);
    setWishlist(prev => isLiked ? prev.filter(item => item !== id) : [...prev, id]);
    
    if (isLiked) {
      api.delete(`/wishlist/${id}`).catch(err => console.error(err));
    } else {
      api.post(`/wishlist/${id}`).catch(err => console.error(err));
    }
  };

  const fetchDesigns = useCallback((showLoader = false) => {
    if (showLoader) setLoading(true);
    api.get('/designs')
      .then(res => {
        setDesigns(res.data || []);
        setLoading(false);
      })
      .catch(err => {
        console.error("Error fetching designs", err);
        setLoading(false);
      });
  }, []);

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
        <div style={{textAlign: 'center', marginBottom: '2rem'}}>
          <div style={{fontSize: '0.72rem', letterSpacing: '0.18em', textTransform: 'uppercase', color: '#C59B27', fontWeight: 700, marginBottom: '0.35rem'}}>
            AMMAJI ATELIER COLLECTION
          </div>
          <h2 style={{fontFamily: 'var(--font-serif)', fontSize: '2.5rem', fontWeight: 500, letterSpacing: '0.04em', textTransform: 'uppercase', margin: '0 0 0.5rem 0'}}>
            Bespoke Blouse Archive
          </h2>
          <p style={{color: 'var(--text-muted)', fontSize: '0.92rem', maxWidth: '540px', margin: '0 auto'}}>
            Select any design to order as styled or customize measurements, sleeve length, and inner lining.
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
                  borderRadius: '2px', 
                  border: '1px solid',
                  borderColor: selectedCategory === cat ? 'var(--primary-color)' : 'transparent',
                  backgroundColor: selectedCategory === cat ? 'var(--primary-color)' : 'transparent',
                  color: selectedCategory === cat ? '#FFFDF9' : 'var(--text-muted)',
                  fontWeight: selectedCategory === cat ? '600' : '500',
                  fontSize: '0.75rem',
                  letterSpacing: '0.12em',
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
                placeholder="Search silhouettes..." 
                value={searchTerm} 
                onChange={(e) => setSearchTerm(e.target.value)} 
                style={{padding: '0.65rem 1rem 0.65rem 2.3rem', borderRadius: '2px', backgroundColor: 'var(--bg-surface)', width: '100%', fontSize: '0.88rem'}}
              />
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div style={{textAlign: 'center', padding: '6rem 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem'}}>
          <div className="spinner" style={{width: '36px', height: '36px', border: '2px solid var(--border-color)', borderTop: '2px solid var(--primary-color)', borderRadius: '50%', animation: 'spin 1s linear infinite'}}></div>
          <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
          <div style={{fontSize: '0.85rem', color: 'var(--text-muted)', letterSpacing: '0.16em', textTransform: 'uppercase'}}>Loading Atelier Archive...</div>
        </div>
      ) : filteredDesigns.length === 0 ? (
        <div style={{textAlign: 'center', padding: '5rem 2rem', backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)', marginTop: '2rem'}}>
          <div style={{display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '56px', height: '56px', border: '1px solid var(--border-color)', color: 'var(--text-muted)', marginBottom: '1.25rem'}}>
            <SearchIcon size={26} />
          </div>
          <h3 style={{fontSize: '1.75rem', marginBottom: '0.5rem', fontFamily: 'var(--font-serif)'}}>No Matching Silhouettes</h3>
          <p style={{fontSize: '0.96rem', color: 'var(--text-muted)', maxWidth: '400px', margin: '0 auto'}}>Try adjusting your category filter or clearing your search query.</p>
          <button onClick={() => {setSearchTerm(''); setSelectedCategory('All');}} className="btn btn-primary" style={{marginTop: '1.75rem'}}>Clear All Filters</button>
        </div>
      ) : (
        <div className="lp-products-grid">
          {filteredDesigns.map((design, idx) => {
            const mrp = Math.round((design.price || 1500) * 1.2);
            const isWished = wishlist.includes(design.id);
            const resolvedImg = resolveMediaUrl(design.imageUrl);
            const swatch = resolveDesignSwatch(
              { ...design, imageUrl: resolvedImg },
              idx
            );

            return (
              <div key={design.id} className="lp-product-card">
                <div className="lp-product-img-wrap">
                  <span className="lp-product-tag" style={{backgroundColor: design.featured ? '#1B4D3E' : '#262626'}}>
                    {design.featured ? 'BEST SELLER' : 'ATELIER EXCLUSIVE'}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      toggleWishlist(design.id);
                    }}
                    className="lp-product-wishlist-btn"
                    title={isWished ? "Remove from Wishlist" : "Add to Wishlist"}
                    aria-label={isWished ? "Remove from Wishlist" : "Add to Wishlist"}
                  >
                    <HeartIcon size={18} fill={isWished ? '#111111' : 'none'} color="#111111" />
                  </button>
                  <Link to={`/design/${design.id}`} style={{display: 'block', width: '100%', height: '100%'}}>
                    <img
                      src={resolvedImg}
                      alt={design.name}
                    />
                  </Link>
                </div>

                <Link to={`/design/${design.id}`} className="lp-product-meta" style={{textDecoration: 'none', color: 'inherit'}}>
                  <div className="lp-product-cat">
                    {design.category?.name || 'COUTURE BLOUSE'}
                  </div>
                  <h3 className="lp-product-title">
                    {design.name}
                  </h3>
                  <div className="lp-product-price-row">
                    <span className="lp-price-mrp">₹ {mrp}</span>
                    <span className="lp-price-sale">₹ {design.price}</span>
                    <span className="lp-price-off">17% OFF</span>
                  </div>
                  <div className="lp-swatch-row">
                    <span className="lp-swatch-dot" style={{backgroundColor: swatch.hex}} />
                    <span style={{fontSize: '0.75rem', color: '#666666'}}>{swatch.name}</span>
                  </div>
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default Catalogue;
