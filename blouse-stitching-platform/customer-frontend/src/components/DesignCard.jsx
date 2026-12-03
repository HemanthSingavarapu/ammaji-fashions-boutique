import { Link } from 'react-router-dom';
import { HeartIcon } from './Icons';
import { resolveMediaUrl } from '../utils/designImages';

function DesignCard({ design, isWished = false, onToggleWishlist, wishlistTitle }) {
  const imageSrc = resolveMediaUrl(design.imageUrl);

  return (
    <div className="lp-product-card">
      <div className="lp-product-img-wrap">
        {onToggleWishlist && (
          <button
            type="button"
            className="lp-product-wishlist-btn"
            onClick={(e) => {
              e.preventDefault();
              onToggleWishlist(design.id);
            }}
            title={wishlistTitle || (isWished ? 'Remove from Wishlist' : 'Save to Wishlist')}
            aria-label={isWished ? 'Remove from Wishlist' : 'Save to Wishlist'}
          >
            <HeartIcon size={18} fill={isWished ? '#111111' : 'none'} color="#111111" />
          </button>
        )}
        <Link to={`/design/${design.id}`} style={{ display: 'block', width: '100%', height: '100%' }}>
          {imageSrc ? (
            <img src={imageSrc} alt={design.name} />
          ) : (
            <div
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#F3F4F6',
                color: '#888888',
                fontSize: '0.85rem'
              }}
            >
              No Image
            </div>
          )}
        </Link>
      </div>

      <Link to={`/design/${design.id}`} className="lp-product-meta" style={{ textDecoration: 'none', color: 'inherit' }}>
        {design.category?.name && (
          <div style={{ fontSize: '0.75rem', color: '#6B7280', marginBottom: '0.2rem' }}>
            {design.category.name}
          </div>
        )}
        <h3 className="lp-product-title" style={{ fontFamily: 'var(--font-sans)', fontSize: '1rem', fontWeight: 600 }}>
          {design.name}
        </h3>
        <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#111111' }}>
          ₹{Number(design.price || 0).toLocaleString('en-IN')}
        </div>
      </Link>
    </div>
  );
}

export default DesignCard;
