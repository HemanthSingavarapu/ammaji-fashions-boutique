import { Link } from 'react-router-dom';
import { HeartIcon, WhatsAppIcon } from './Icons';
import { resolveMediaUrl } from '../utils/designImages';
import { buildDesignWhatsAppUrl } from '../utils/whatsapp';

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

      <div className="lp-product-meta">
        <Link to={`/design/${design.id}`} style={{ textDecoration: 'none', color: 'inherit', display: 'block' }}>
          {design.category?.name && (
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>
              {design.category.name}
            </div>
          )}
          <h3 className="lp-product-title" style={{ fontFamily: 'var(--font-sans)', fontSize: '1rem', fontWeight: 600 }}>
            {design.name}
          </h3>
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginTop: '0.2rem' }}>
          <Link to={`/design/${design.id}`} style={{ textDecoration: 'none', fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)' }}>
            ₹{Number(design.price || 0).toLocaleString('en-IN')}
          </Link>
          <a
            href={buildDesignWhatsAppUrl(design)}
            target="_blank"
            rel="noreferrer"
            title={`Chat on WhatsApp about ${design.name}`}
            aria-label={`Chat on WhatsApp about ${design.name}`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.25rem',
              padding: '0.22rem 0.55rem',
              borderRadius: '999px',
              border: '1px solid #BBF7D0',
              backgroundColor: '#F0FDF4',
              color: '#15803D',
              fontSize: '0.72rem',
              fontWeight: 600,
              textDecoration: 'none'
            }}
          >
            <WhatsAppIcon size={12} color="#15803D" /> Chat
          </a>
        </div>
      </div>
    </div>
  );
}

export default DesignCard;
