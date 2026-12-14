import { useState, useContext, useEffect } from 'react';
import { AuthContext } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import api, { prewarmBackend } from '../services/api';

function Login() {
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  
  const [formErrors, setFormErrors] = useState({});
  const [globalError, setGlobalError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    prewarmBackend();
    sessionStorage.removeItem('logout_reason');
  }, []);

  const validateField = (name, value) => {
    switch (name) {
      case 'email':
        const clean = value.trim();
        if (!clean) return "Email or mobile number is required.";
        if (/^\d+$/.test(clean)) {
          return clean.length === 10 ? "" : "Mobile number must be exactly 10 digits.";
        }
        return !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) ? "Please enter a valid email address." : "";
      case 'password':
        return !value ? "Password is required." : "";
      default:
        return "";
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    
    // Live validation while typing
    const error = validateField(name, value);
    setFormErrors(prev => ({ ...prev, [name]: error }));
  };

  const validateAll = () => {
    const errors = {};
    Object.keys(formData).forEach(key => {
      const err = validateField(key, formData[key]);
      if (err) errors[key] = err;
    });
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setGlobalError('');
    
    if (!validateAll()) return;

    setLoading(true);

    try {
      const res = await api.post('/auth/login', {
        email: formData.email.trim(),
        password: formData.password
      });
      
      const { token, user } = res.data;
      login(token, user);
      navigate('/profile');
    } catch (err) {
      const respData = err.response?.data;
      const errorMsg = respData?.message || respData?.detail || (typeof respData === 'string' ? respData : null);
      if (typeof errorMsg === 'string' && errorMsg.trim().length > 0) {
        setGlobalError(errorMsg.trim());
      } else if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
        setGlobalError('Connection timed out while reaching the server. Please try again.');
      } else {
        setGlobalError('Invalid user or user details not found. Please register.');
      }
    } finally {
      setLoading(false);
    }
  };

  const ErrorMsg = ({ msg }) => {
    if (!msg) return null;
    return <div style={{color: 'var(--error-color)', fontSize: '0.85rem', marginTop: '0.25rem'}}>{msg}</div>;
  };

  const EyeIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
      <circle cx="12" cy="13" r="3"></circle>
    </svg>
  );

  const EyeOffIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
      <line x1="1" y1="1" x2="23" y2="23"></line>
    </svg>
  );

  return (
    <div style={{backgroundColor: 'var(--bg-color)', minHeight: '78vh', padding: '3.5rem 1rem', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
      <div
        style={{
          width: '100%',
          maxWidth: '440px',
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-color)',
          padding: '2.75rem 2.25rem',
          boxShadow: 'var(--shadow-sm)'
        }}
      >
        <div style={{textAlign: 'center', marginBottom: '2rem'}}>
          <svg width="30" height="30" viewBox="0 0 28 28" fill="none" aria-hidden="true" style={{marginBottom: '0.65rem', color: 'var(--primary-color)'}}>
            <polygon points="14,2 23,6 26,14 23,22 14,26 5,22 2,14 5,6" stroke="currentColor" strokeWidth="1.4" fill="var(--bg-surface)" />
            <polygon points="14,4.5 21,7.5 23.5,14 21,20.5 14,23.5 7,20.5 4.5,14 7,7.5" stroke="#C59B27" strokeWidth="0.9" fill="none" />
            <path d="M14 7.5 L9.5 19.5 M14 7.5 L18.5 19.5 M11 15.5 H17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div style={{fontSize: '0.66rem', letterSpacing: '0.2em', textTransform: 'uppercase', color: 'var(--gold-text)', fontWeight: 700, marginBottom: '0.3rem'}}>
            AMMAJI FASHIONS
          </div>
          <h2 style={{fontFamily: 'var(--font-serif)', fontSize: '2rem', fontWeight: 600, color: 'var(--text-main)', margin: 0}}>
            Sign In
          </h2>
          <p style={{fontSize: '0.86rem', color: 'var(--text-muted)', margin: '0.35rem 0 0 0'}}>
            See your orders, saved sizes, and wishlist
          </p>
        </div>

        {globalError && (
          <div style={{
            backgroundColor: '#FEF2F2',
            border: '1.5px solid #EF4444',
            borderRadius: '8px',
            padding: '1rem 1.25rem',
            marginBottom: '1.5rem',
            color: '#991B1B',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem',
            fontSize: '0.9rem',
            lineHeight: 1.4
          }}>
            <div style={{display: 'flex', alignItems: 'center', gap: '0.6rem'}}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#DC2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink: 0}}>
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
              </svg>
              <span>{globalError}</span>
            </div>
            {globalError.toLowerCase().includes('register') && (
              <Link 
                to="/register" 
                style={{
                  color: '#DC2626', 
                  fontWeight: 700, 
                  textDecoration: 'underline',
                  fontSize: '0.88rem',
                  marginLeft: 'auto'
                }}
              >
                Register Now →
              </Link>
            )}
          </div>
        )}
        
        <form onSubmit={(e) => handleSubmit(e, false)}>
          <div className="form-group" style={{marginBottom: '1.5rem'}}>
            <label htmlFor="login-email" className="form-label">Email Address or Mobile Number</label>
            <input 
              id="login-email"
              type="text" 
              className={`form-control ${formErrors.email ? 'input-error' : ''}`} 
              name="email" 
              autoComplete="username"
              placeholder="you@example.com or 10-digit mobile"
              value={formData.email} 
              onChange={handleChange} 
              required 
            />
            <ErrorMsg msg={formErrors.email} />
          </div>
          
          <div className="form-group" style={{marginBottom: '1.5rem'}}>
            <label htmlFor="login-password" className="form-label">Password</label>
            <div style={{position: 'relative', display: 'flex', alignItems: 'center'}}>
              <input 
                id="login-password"
                type={showPassword ? 'text' : 'password'} 
                className={`form-control ${formErrors.password ? 'input-error' : ''}`} 
                name="password" 
                autoComplete="current-password"
                placeholder="Enter password"
                value={formData.password} 
                onChange={handleChange} 
                required 
                style={{paddingRight: '2.75rem'}}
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
            <ErrorMsg msg={formErrors.password} />
          </div>

          <div style={{display: 'flex', justifyContent: 'flex-end', marginTop: '-0.75rem', marginBottom: '1.25rem'}}>
            <Link to="/forgot-password" style={{color: 'var(--primary-color)', fontSize: '0.85rem', textDecoration: 'none'}}>
              Forgot password?
            </Link>
          </div>
          
          <button type="submit" className="btn btn-primary" style={{width: '100%', marginTop: '0.5rem', padding: '0.95rem'}} disabled={loading}>
            {loading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>
        
        <div style={{textAlign: 'center', marginTop: '1.5rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.86rem'}}>
          New to Ammaji Fashions?{' '}
          <Link to="/register" style={{color: 'var(--primary-color)', fontWeight: 600, textDecoration: 'underline'}}>
            Create an Account
          </Link>
        </div>
      </div>
    </div>
  );
}
export default Login;
