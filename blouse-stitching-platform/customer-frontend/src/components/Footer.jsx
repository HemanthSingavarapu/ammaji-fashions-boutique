import { useState } from 'react';
import { Link } from 'react-router-dom';
import { WhatsAppIcon, PhoneIcon } from './Icons';

function Footer() {
  const [communityInput, setCommunityInput] = useState('');
  const [joinedMsg, setJoinedMsg] = useState('');

  const handleJoinCommunity = (e) => {
    e.preventDefault();
    if (!communityInput.trim()) return;
    setJoinedMsg('Thank you! You will now get updates about new Ammaji Fashions blouse designs.');
    setCommunityInput('');
    setTimeout(() => setJoinedMsg(''), 5000);
  };

  return (
    <footer style={{borderTop: '1px solid #EAEAEA'}}>
      {/* Dark Charcoal Links, Newsletter & Editorial Heritage Story */}
      <div style={{backgroundColor: '#1E1E1E', color: '#E5E5E5', padding: '3.75rem 0 2.5rem'}}>
        <div className="container">
          <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '3rem', paddingBottom: '3rem', borderBottom: '1px solid #333333'}}>
            <div>
              <h4 style={{color: '#FFFFFF', fontFamily: 'var(--font-sans)', fontSize: '0.76rem', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: '1.25rem'}}>
                NEED HELP?
              </h4>
              <ul className="footer-links">
                <li><Link to="/track">Order Status</Link></li>
                <li><Link to="/guide">Measurement Guide</Link></li>
                <li><Link to="/studio">Custom Blouse Studio</Link></li>
                <li><Link to="/catalogue">Design Catalogue</Link></li>
                <li>
                  <a href="https://wa.me/918341085629?text=Hi%20Ammaji%20Fashions,%20I%20need%20help%20with%20my%20order." target="_blank" rel="noopener noreferrer" style={{display: 'inline-flex', alignItems: 'center', gap: '0.4rem'}}>
                    <WhatsAppIcon size={14} /> WhatsApp Support
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h4 style={{color: '#FFFFFF', fontFamily: 'var(--font-sans)', fontSize: '0.76rem', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: '1.25rem'}}>
                ABOUT AMMAJI FASHIONS
              </h4>
              <ul className="footer-links">
                <li><Link to="/catalogue?category=Bridal">Bridal Maggam Designs</Link></li>
                <li><Link to="/catalogue?category=Traditional">Traditional Silk Blouses</Link></li>
                <li><Link to="/profile">My Size &amp; Orders</Link></li>
                <li>
                  <a href="https://wa.me/918341085629?text=Hi%20Ammaji%20Fashions,%20I%20would%20like%20to%20book%20a%20bridal%20consultation." target="_blank" rel="noopener noreferrer" style={{display: 'inline-flex', alignItems: 'center', gap: '0.4rem'}}>
                    <PhoneIcon size={14} /> Talk to Tailor
                  </a>
                </li>
              </ul>
            </div>

            <div style={{gridColumn: 'span 1'}}>
              <h4 style={{color: '#FFFFFF', fontFamily: 'var(--font-sans)', fontSize: '0.76rem', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: '1rem'}}>
                GET NEW DESIGN UPDATES
              </h4>
              <form onSubmit={handleJoinCommunity} style={{display: 'flex', alignItems: 'center', borderBottom: '1px solid #888888', paddingBottom: '6px', marginBottom: '0.85rem'}}>
                <input
                  id="footer-community-email"
                  name="communityEmail"
                  aria-label="Enter your email or mobile number"
                  type="text"
                  placeholder="Enter your e-mail / mobile number"
                  value={communityInput}
                  onChange={e => setCommunityInput(e.target.value)}
                  style={{background: 'transparent', border: 'none', outline: 'none', color: '#FFFFFF', fontSize: '0.86rem', width: '100%'}}
                />
                <button type="submit" aria-label="Subscribe" style={{background: 'none', border: 'none', color: '#FFFFFF', fontSize: '1.1rem', cursor: 'pointer', paddingLeft: '0.5rem'}}>
                  →
                </button>
              </form>
              {joinedMsg ? (
                <p style={{color: '#D4AF37', fontSize: '0.8rem', marginBottom: '1rem'}}>{joinedMsg}</p>
              ) : (
                <p style={{color: '#9E9E9E', fontSize: '0.78rem', lineHeight: 1.5, marginBottom: '1.25rem'}}>
                  Get updates when we add new bridal Maggam and silk blouse designs.
                </p>
              )}
              <div style={{fontSize: '0.72rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: '#CCCCCC', lineHeight: 1.6}}>
                Akkayyapalem, Visakhapatnam, Andhra Pradesh 530016
                <br />
                Mon – Sat, 10:30 AM – 7:30 PM IST
              </div>
            </div>
          </div>

          {/* About Our Stitching Story */}
          <div style={{paddingTop: '2.5rem', color: '#999999', fontSize: '0.82rem', lineHeight: 1.75}}>
            <h5 style={{color: '#E5E5E5', fontFamily: 'var(--font-serif)', fontSize: '1.15rem', marginBottom: '0.5rem', fontWeight: 500}}>
              Ammaji Fashions: Custom Bridal &amp; Silk Blouse Stitching
            </h5>
            <p style={{marginBottom: '1rem'}}>
              Every silk or wedding saree looks best with a well-fitting blouse. Our experienced tailors cut every blouse to your exact size and finish it inside with soft pre-washed cotton lining and 2-inch extra side margin for future changes.
            </p>
            <p style={{margin: 0}}>
              Pick a ready design from our catalogue, design your own neck and sleeves in our Custom Studio, or send an old fitting blouse using our home fabric pickup service anywhere in India.
            </p>
          </div>
        </div>
      </div>

      {/* BAND 4: Bottom Legal Bar */}
      <div style={{backgroundColor: '#141414', borderTop: '1px solid #2A2A2A', padding: '1.15rem 0', fontSize: '0.75rem', color: '#888888'}}>
        <div className="container" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem'}}>
          <div style={{display: 'flex', gap: '0.75rem', alignItems: 'center'}}>
            <Link to="/guide" style={{color: '#9E9E9E'}}>Size Guide</Link>
            <span>|</span>
            <Link to="/track" style={{color: '#9E9E9E'}}>Track Order</Link>
          </div>
          <div>
            &copy; 2026 Ammaji Fashions. All Rights Reserved.
          </div>
        </div>
      </div>
    </footer>
  );
}
export default Footer;
