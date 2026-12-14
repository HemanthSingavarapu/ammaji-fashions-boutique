import { Link } from 'react-router-dom';
import { WhatsAppIcon, PhoneIcon } from './Icons';

function Footer() {
  return (
    <footer style={{ borderTop: '1px solid var(--border-color)', backgroundColor: '#16161A', color: '#E5E5E5' }}>
      <div style={{ padding: '3.25rem 0 2.25rem' }}>
        <div className="container">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '2.5rem' }}>
            <div>
              <div style={{ fontSize: '0.68rem', letterSpacing: '0.18em', textTransform: 'uppercase', color: '#D4AF37', fontWeight: 700, marginBottom: '0.35rem' }}>
                AMMAJI ATELIER
              </div>
              <h4 style={{ color: '#FFFFFF', fontSize: '1.05rem', fontWeight: 700, marginBottom: '0.75rem' }}>
                Ammaji Fashions
              </h4>
              <p style={{ color: '#B3B3B3', fontSize: '0.86rem', lineHeight: 1.6, marginBottom: '1rem' }}>
                Custom bridal Maggam work and silk blouse stitching with home cloth pickup and delivery.
              </p>
              <div style={{ fontSize: '0.82rem', color: '#D4D4D4', lineHeight: 1.6, marginBottom: '1rem' }}>
                Akkayyapalem, Visakhapatnam, AP 530016
                <br />
                Mon – Sat, 10:30 AM – 7:30 PM
              </div>
              <Link
                to="/studio"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  color: '#D4AF37',
                  border: '1px solid rgba(212, 175, 55, 0.45)',
                  padding: '0.45rem 0.9rem',
                  borderRadius: '999px',
                  textDecoration: 'none'
                }}
              >
                Open Custom Studio →
              </Link>
            </div>

            <div>
              <h4 style={{ color: '#FFFFFF', fontSize: '0.88rem', fontWeight: 600, marginBottom: '1rem' }}>
                Stitching &amp; Designs
              </h4>
              <ul className="footer-links">
                <li><Link to="/catalogue">All Designs</Link></li>
                <li><Link to="/catalogue?category=Bridal">Bridal Maggam Blouses</Link></li>
                <li><Link to="/catalogue?category=Traditional">Silk Blouses</Link></li>
                <li><Link to="/studio">Custom Studio</Link></li>
                <li><Link to="/guide">Measurement Guide</Link></li>
              </ul>
            </div>

            <div>
              <h4 style={{ color: '#FFFFFF', fontSize: '0.88rem', fontWeight: 600, marginBottom: '1rem' }}>
                Orders &amp; Support
              </h4>
              <ul className="footer-links">
                <li><Link to="/orders">My Orders</Link></li>
                <li><Link to="/track">Track Order</Link></li>
                <li><Link to="/profile">My Profile</Link></li>
                <li>
                  <a
                    href="https://wa.me/918341085629?text=Hi%20Ammaji%20Fashions,%20I%20need%20help%20with%20my%20order."
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                  >
                    <WhatsAppIcon size={14} /> WhatsApp Us
                  </a>
                </li>
                <li>
                  <a
                    href="tel:+918341085629"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                  >
                    <PhoneIcon size={14} /> +91 83410 85629
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      <div style={{ backgroundColor: '#141414', borderTop: '1px solid #2A2A2A', padding: '1rem 0', fontSize: '0.78rem', color: '#888888' }}>
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <span>&copy; 2026 Ammaji Fashions, Visakhapatnam</span>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <Link to="/guide" style={{ color: '#9E9E9E' }}>Measurement Guide</Link>
            <Link to="/track" style={{ color: '#9E9E9E' }}>Track Order</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
