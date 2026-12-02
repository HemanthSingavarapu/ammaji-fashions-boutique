import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

function Login() {
  const [email, setEmail] = useState('admin@blouse.com');
  const [password, setPassword] = useState('admin123');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setLoading(true);

    const cleanEmail = email.trim();
    const cleanPassword = password.trim();

    try {
      const res = await api.post('/auth/login', { email: cleanEmail, password: cleanPassword });
      
      // Ensure user is an admin
      if (res.data.user.role === 'ADMIN') {
        sessionStorage.setItem('adminToken', res.data.token);
        sessionStorage.setItem('adminUser', JSON.stringify(res.data.user));
        try { localStorage.removeItem('adminToken'); localStorage.removeItem('adminUser'); } catch (e) {}
        navigate('/');
      } else {
        setError('Unauthorized access. Admin privileges required.');
      }
    } catch (err) {
      // Auto-recovery: If admin account was not seeded in the database, seed it and retry
      try {
        await api.post('/auth/setup-admin');
        const retryRes = await api.post('/auth/login', { email: cleanEmail, password: cleanPassword });
        if (retryRes.data.user.role === 'ADMIN') {
          sessionStorage.setItem('adminToken', retryRes.data.token);
          sessionStorage.setItem('adminUser', JSON.stringify(retryRes.data.user));
          try { localStorage.removeItem('adminToken'); localStorage.removeItem('adminUser'); } catch (e) {}
          navigate('/');
          return;
        }
      } catch (retryErr) {
        // Show friendly error
      }
      setError('Invalid credentials. Please verify your email and password.');
    } finally {
      setLoading(false);
    }
  };

  const handleFillCredentials = () => {
    setEmail('admin@blouse.com');
    setPassword('admin123');
    setError('');
  };

  const EyeIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
      <circle cx="12" cy="12" r="3"></circle>
    </svg>
  );

  const EyeOffIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
      <line x1="1" y1="1" x2="23" y2="23"></line>
    </svg>
  );

  return (
    <div style={{minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FAF9F6', padding: '1.5rem'}}>
      <div
        className="card"
        style={{
          width: '820px',
          maxWidth: '96%',
          padding: 0,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          border: '1px solid #E5E5E5',
          borderRadius: '0px',
          overflow: 'hidden',
          boxShadow: '0 16px 40px rgba(17, 17, 17, 0.08)'
        }}
      >
        {/* Left Atelier Admin Identity Panel */}
        <div style={{backgroundColor: '#141210', color: '#FFFFFF', padding: '2.75rem 2.25rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between'}}>
          <div>
            <div style={{display: 'inline-flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.25rem'}}>
              <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                <polygon points="14,2 23,6 26,14 23,22 14,26 5,22 2,14 5,6" stroke="#C59B27" strokeWidth="1.4" fill="#141210" />
                <path d="M14 7.5 L9.5 19.5 M14 7.5 L18.5 19.5 M11 15.5 H17" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span style={{fontSize: '0.68rem', letterSpacing: '0.2em', textTransform: 'uppercase', color: '#C59B27', fontWeight: 700}}>
                AMMAJI ATELIER • ADMIN
              </span>
            </div>
            <h2 style={{margin: 0, fontFamily: 'Georgia, serif', fontSize: '2rem', fontWeight: 500, color: '#FFFFFF', lineHeight: 1.15}}>
              Workshop &amp; Catalog Control
            </h2>
            <p style={{color: '#B8B2A9', fontSize: '0.88rem', lineHeight: 1.6, marginTop: '0.85rem'}}>
              Manage hero carousel banners, couture designs, custom measurements, and customer orders from Akkayyapalem Atelier.
            </p>
          </div>
          <div style={{fontSize: '0.75rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: '#8F887E', paddingTop: '1.25rem', borderTop: '1px solid #2A2622'}}>
            Visakhapatnam, AP — 530016
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div style={{padding: '2.75rem 2.25rem', backgroundColor: '#FFFFFF'}}>
          <div style={{marginBottom: '1.5rem'}}>
            <div style={{fontSize: '0.68rem', letterSpacing: '0.16em', textTransform: 'uppercase', color: '#C59B27', fontWeight: 700, marginBottom: '0.25rem'}}>
              STAFF AUTHENTICATION
            </div>
            <h3 style={{margin: 0, fontSize: '1.55rem', fontFamily: 'Georgia, serif', color: '#111111'}}>
              Admin Sign In
            </h3>
          </div>
        
        {error && (
          <div style={{color: '#991B1B', backgroundColor: '#FEE2E2', border: '1px solid #FCA5A5', padding: '0.75rem', borderRadius: '4px', marginBottom: '1.25rem', fontSize: '0.85rem', textAlign: 'center'}}>
            {error}
          </div>
        )}
        
        <form onSubmit={handleLogin}>
          <div style={{marginBottom: '1rem'}}>
            <label htmlFor="admin-login-email" style={{display: 'block', marginBottom: '0.4rem', fontWeight: 500, fontSize: '0.85rem'}}>Admin Email</label>
            <input 
              id="admin-login-email"
              name="email"
              autoComplete="email"
              type="email" 
              required 
              style={{width: '100%', padding: '0.7rem', border: '1px solid var(--border)', borderRadius: '4px', fontSize: '0.9rem'}} 
              value={email} 
              onChange={e=>setEmail(e.target.value)} 
            />
          </div>
          <div style={{marginBottom: '1.5rem'}}>
            <label htmlFor="admin-login-password" style={{display: 'block', marginBottom: '0.4rem', fontWeight: 500, fontSize: '0.85rem'}}>Password</label>
            <div style={{position: 'relative', display: 'flex', alignItems: 'center'}}>
              <input 
                id="admin-login-password"
                name="password"
                autoComplete="current-password"
                type={showPassword ? 'text' : 'password'} 
                required 
                style={{width: '100%', padding: '0.7rem 2.5rem 0.7rem 0.7rem', border: '1px solid var(--border)', borderRadius: '4px', fontSize: '0.9rem'}} 
                value={password} 
                onChange={e=>setPassword(e.target.value)} 
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute',
                  right: '10px',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--text-muted, #6B7280)'
                }}
                title={showPassword ? 'Hide password' : 'Show password'}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOffIcon /> : <EyeIcon />}
              </button>
            </div>
          </div>
          
          <button 
            type="submit" 
            className="btn" 
            style={{width: '100%', padding: '0.88rem', fontSize: '0.82rem', letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: 600, backgroundColor: '#111111', color: '#FFFFFF', border: '1px solid #111111', borderRadius: '0px', cursor: 'pointer'}}
            disabled={loading}
          >
            {loading ? 'Authenticating...' : 'Sign In to Dashboard'}
          </button>
        </form>

        {/* Minimal Credentials Quick-Fill Footer */}
        <div style={{marginTop: '1.35rem', paddingTop: '1rem', borderTop: '1px solid #EFEFEF', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', color: '#666666'}}>
          <span>Default: <strong style={{color: '#111111'}}>admin@blouse.com</strong></span>
          <button 
            type="button" 
            onClick={handleFillCredentials}
            style={{background: 'none', border: 'none', color: '#111111', textDecoration: 'underline', cursor: 'pointer', fontWeight: 600, padding: 0, fontSize: '0.78rem'}}
          >
            Fill Credentials
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}

export default Login;
