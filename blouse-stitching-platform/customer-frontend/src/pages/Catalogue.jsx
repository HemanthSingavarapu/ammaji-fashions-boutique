import { useState, useEffect, useContext, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { SearchIcon } from '../components/Icons';
import api from '../services/api';
import { useStorefrontSync } from '../utils/realtime';
import DesignCard from '../components/DesignCard';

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
          <h2 style={{fontSize: '2rem', fontWeight: 600, margin: '0 0 0.4rem 0'}}>
            Blouse Designs
          </h2>
          <p style={{color: 'var(--text-muted)', fontSize: '0.92rem', maxWidth: '520px', margin: '0 auto'}}>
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
        <div style={{textAlign: 'center', padding: '6rem 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem'}}>
          <div className="spinner" style={{width: '36px', height: '36px', border: '2px solid var(--border-color)', borderTop: '2px solid var(--primary-color)', borderRadius: '50%', animation: 'spin 1s linear infinite'}}></div>
          <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
          <div style={{fontSize: '0.85rem', color: 'var(--text-muted)', letterSpacing: '0.16em', textTransform: 'uppercase'}}>Loading Designs...</div>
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
