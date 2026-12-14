import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../services/api';

function Register() {
  const navigate = useNavigate();
  
  const [formData, setFormData] = useState({
    name: '', email: '', password: '', confirmPassword: '', mobile: '', houseNo: '', address: '', city: '', state: '', pincode: ''
  });
  
  const [formErrors, setFormErrors] = useState({});
  const [globalError, setGlobalError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [registrationSuccess, setRegistrationSuccess] = useState(false);
  const [regStep, setRegStep] = useState(1);

  const validateField = (name, value) => {
    switch (name) {
      case 'name':
        if (!/^[A-Za-z\s]+$/.test(value)) return "Name can only contain letters and spaces.";
        return value.length < 3 ? "Name must be at least 3 characters long." : "";
      case 'email':
        return !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? "Please enter a valid email address." : "";
      case 'password':
        return value.length < 6 ? "Password must be at least 6 characters." : "";
      case 'confirmPassword':
        return value !== formData.password ? "Passwords do not match." : "";
      case 'mobile':
        if (!/^[6-9][0-9]{9}$/.test(value)) return "Number should be in 10 digits.";
        return "";
      case 'houseNo':
        return !value.trim() ? "House number, flat, or building is required." : "";
      case 'address':
        return value.trim().length < 5 ? "Please enter locality, street, and landmark." : "";
      case 'city':
        return !value ? "City is required." : "";
      case 'pincode':
        return !/^[0-9]{6}$/.test(value) ? "Pincode must be exactly 6 digits." : "";
      default:
        return "";
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    
    // Block special characters and numbers in name
    if (name === 'name' && value && !/^[A-Za-z\s]+$/.test(value)) return;
    
    // Block extra numbers and non-digits in mobile, and enforce start digit
    if (name === 'mobile') {
      if (value && !/^[0-9]*$/.test(value)) return; // Only numbers
      if (value.length > 10) return; // Max 10 digits
      if (value.length === 1 && !/^[6-9]$/.test(value)) return; // First digit must be 6,7,8,9
    }
    
    setFormData(prev => ({ ...prev, [name]: value }));
    
    // Live validation while typing
    const error = validateField(name, value);
    setFormErrors(prev => ({ ...prev, [name]: error }));

    // Special check: if changing password, re-validate confirmPassword if it has a value
    if (name === 'password' && formData.confirmPassword) {
      setFormErrors(prev => ({ 
        ...prev, 
        confirmPassword: value !== formData.confirmPassword ? "Passwords do not match." : "" 
      }));
    }
  };

  const validateStep1 = () => {
    const errors = {};
    ['name', 'email', 'mobile', 'password', 'confirmPassword'].forEach(key => {
      const err = validateField(key, formData[key]);
      if (err) errors[key] = err;
    });
    setFormErrors(prev => ({ ...prev, ...errors }));
    return Object.keys(errors).length === 0;
  };

  const handleNextStep = () => {
    setGlobalError('');
    if (validateStep1()) {
      setRegStep(2);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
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
    e.preventDefault();
    setGlobalError('');
    
    if (!validateAll()) return;

    setLoading(true);
    try {
      const payload = {
        name: formData.name.trim(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
        mobile: formData.mobile.trim(),
        address: `${formData.houseNo.trim()}, ${formData.address.trim()}`,
        city: formData.city.trim(),
        state: formData.state.trim(),
        pincode: formData.pincode.trim()
      };
      
      // Make API call directly
      await api.post('/auth/register', payload);
      
      setRegistrationSuccess(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const errorMsg = err.response?.data?.detail || err.response?.data?.message || err.response?.data || err.message;
      const cleanMsg = typeof errorMsg === 'string' ? errorMsg : 'Registration failed. Please verify your details.';
      setGlobalError(cleanMsg);

      const lower = cleanMsg.toLowerCase();
      if (lower.includes('email') && (lower.includes('registered') || lower.includes('exist'))) {
        setFormErrors(prev => ({ ...prev, email: 'User already registered with this email. Please log in.' }));
        setRegStep(1);
      }
      if (lower.includes('mobile') && (lower.includes('registered') || lower.includes('exist'))) {
        setFormErrors(prev => ({ ...prev, mobile: 'User already registered with this mobile number. Please log in.' }));
        setRegStep(1);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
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
      <circle cx="12" cy="12" r="3"></circle>
    </svg>
  );

  const EyeOffIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
      <line x1="1" y1="1" x2="23" y2="23"></line>
    </svg>
  );

  if (registrationSuccess) {
    return (
      <div 
        className="container section" 
        style={{
          minHeight: '75vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2.5rem 1rem'
        }}
      >
        <div 
          className="card" 
          style={{
            maxWidth: '540px',
            width: '100%',
            padding: '3rem 2.5rem',
            textAlign: 'center',
            borderRadius: '16px',
            border: '1px solid var(--border-color)',
            boxShadow: '0 12px 30px rgba(0, 0, 0, 0.08)'
          }}
        >
          {/* Green Checkmark Badge */}
          <div 
            style={{
              width: '84px',
              height: '84px',
              margin: '0 auto 1.5rem',
              borderRadius: '50%',
              backgroundColor: '#ECFDF5',
              border: '2px solid #10B981',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#059669',
              boxShadow: '0 6px 16px rgba(16, 185, 129, 0.25)'
            }}
          >
            <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
              <polyline points="22 4 12 14.01 9 11.01"></polyline>
            </svg>
          </div>

          <h2 
            style={{
              fontSize: '1.9rem',
              fontFamily: 'var(--font-serif)',
              color: 'var(--text-main)',
              marginBottom: '0.75rem',
              fontWeight: 700
            }}
          >
            Registration Successful!
          </h2>

          <p 
            style={{
              fontSize: '0.98rem',
              color: 'var(--text-muted)',
              lineHeight: 1.6,
              marginBottom: '1.75rem'
            }}
          >
            Welcome to <strong>Ammaji Fashions</strong>, <strong>{formData.name || 'Valued Customer'}</strong>! Your account has been registered successfully. You can now log in with your credentials to explore custom styles, design blouses, and place orders.
          </p>

          {/* Account Summary Box */}
          <div 
            style={{
              backgroundColor: 'var(--bg-surface-elevated, #F8FAFC)',
              border: '1px solid var(--border-color, #E2E8F0)',
              borderRadius: '10px',
              padding: '1.1rem 1.25rem',
              marginBottom: '2rem',
              textAlign: 'left',
              fontSize: '0.9rem'
            }}
          >
            <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem'}}>
              <span style={{color: 'var(--text-muted)'}}>Registered Email:</span>
              <strong style={{color: 'var(--text-main)'}}>{formData.email}</strong>
            </div>
            {formData.mobile && (
              <div style={{display: 'flex', justifyContent: 'space-between'}}>
                <span style={{color: 'var(--text-muted)'}}>Mobile Number:</span>
                <strong style={{color: 'var(--text-main)'}}>{formData.mobile}</strong>
              </div>
            )}
          </div>

          {/* Login Button */}
          <button 
            type="button" 
            onClick={() => navigate('/login')} 
            className="btn btn-primary"
            style={{
              width: '100%',
              padding: '1rem',
              fontSize: '1.05rem',
              fontWeight: 600,
              borderRadius: '8px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.6rem',
              cursor: 'pointer'
            }}
          >
            <span>Proceed to Login</span>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="5" y1="12" x2="19" y2="12"></line>
              <polyline points="12 5 19 12 12 19"></polyline>
            </svg>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{backgroundColor: 'var(--bg-color)', minHeight: '78vh', padding: '3.25rem 1rem', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
      <div style={{width: '100%', maxWidth: '520px', backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)', padding: '2.5rem 2.25rem', boxShadow: 'var(--shadow-sm)'}}>
        <div style={{textAlign: 'center', marginBottom: '1.75rem'}}>
          <div style={{fontSize: '0.66rem', letterSpacing: '0.2em', textTransform: 'uppercase', color: '#C59B27', fontWeight: 700, marginBottom: '0.3rem'}}>
            AMMAJI FASHIONS
          </div>
          <h2 style={{fontFamily: 'var(--font-serif)', fontSize: '2rem', fontWeight: 600, color: 'var(--text-main)', margin: 0}}>
            Create Account
          </h2>
          <p style={{color: 'var(--text-muted)', fontSize: '0.85rem', margin: '0.35rem 0 0 0'}}>
            Step {regStep} of 2 — {regStep === 1 ? 'Name, Email & Mobile' : 'Home Pickup & Delivery Address'}
          </p>
        </div>

        {/* Minimal 2-Step Indicator Tabs */}
        <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', borderBottom: '1px solid var(--border-color)', marginBottom: '1.75rem'}}>
          <button
            type="button"
            onClick={() => setRegStep(1)}
            style={{
              padding: '0.65rem 0.5rem',
              border: 'none',
              borderBottom: regStep === 1 ? '2px solid var(--primary-color)' : '2px solid transparent',
              background: 'transparent',
              color: regStep === 1 ? 'var(--primary-color)' : 'var(--text-muted)',
              fontSize: '0.76rem',
              fontWeight: regStep === 1 ? 700 : 500,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              cursor: 'pointer'
            }}
          >
            1. Account
          </button>
          <button
            type="button"
            onClick={() => validateStep1() && setRegStep(2)}
            style={{
              padding: '0.65rem 0.5rem',
              border: 'none',
              borderBottom: regStep === 2 ? '2px solid var(--primary-color)' : '2px solid transparent',
              background: 'transparent',
              color: regStep === 2 ? 'var(--primary-color)' : 'var(--text-muted)',
              fontSize: '0.76rem',
              fontWeight: regStep === 2 ? 700 : 500,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              cursor: 'pointer'
            }}
          >
            2. Address &amp; Pincode
          </button>
        </div>
        {globalError && (
          <div style={{
            backgroundColor: '#FEF2F2',
            border: '1.5px solid #F87171',
            borderRadius: '10px',
            padding: '1.25rem 1.5rem',
            marginBottom: '1.75rem',
            boxShadow: '0 4px 14px rgba(220, 38, 38, 0.08)'
          }}>
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem'}}>
              <div style={{display: 'flex', alignItems: 'center', gap: '0.75rem'}}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  backgroundColor: '#FEE2E2',
                  color: '#DC2626',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 'bold',
                  fontSize: '1.1rem',
                  flexShrink: 0
                }}>
                  !
                </div>
                <div>
                  <h4 style={{margin: '0 0 0.2rem 0', color: '#991B1B', fontSize: '1.02rem', fontWeight: 700}}>
                    Account Notice
                  </h4>
                  <p style={{margin: 0, color: '#B91C1C', fontSize: '0.92rem', fontWeight: 500}}>
                    {globalError}
                  </p>
                </div>
              </div>

              {(globalError.toLowerCase().includes('login') || globalError.toLowerCase().includes('log in') || globalError.toLowerCase().includes('registered') || globalError.toLowerCase().includes('already')) && (
                <Link 
                  to="/login" 
                  className="btn btn-primary"
                  style={{
                    padding: '0.65rem 1.4rem',
                    fontSize: '0.92rem',
                    fontWeight: 700,
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    borderRadius: '6px',
                    boxShadow: '0 2px 6px rgba(155, 35, 53, 0.25)',
                    whiteSpace: 'nowrap'
                  }}
                >
                  Go to Login →
                </Link>
              )}
            </div>
          </div>
        )}
        
        <form onSubmit={handleSubmit}>
          {regStep === 1 ? (
            <div style={{display: 'grid', gap: '1.1rem'}}>
              <div>
                <label htmlFor="reg-name" className="form-label">Full Name <span style={{color: 'red'}}>*</span></label>
                <input id="reg-name" type="text" className={`form-control ${formErrors.name ? 'input-error' : ''}`} name="name" autoComplete="name" value={formData.name} onChange={handleChange} required placeholder="Full Name" />
                <ErrorMsg msg={formErrors.name} />
              </div>

              <div className="responsive-form-grid" style={{marginBottom: 0}}>
                <div>
                  <label htmlFor="reg-email" className="form-label">Email Address <span style={{color: 'red'}}>*</span></label>
                  <input id="reg-email" type="email" className={`form-control ${formErrors.email ? 'input-error' : ''}`} name="email" autoComplete="email" value={formData.email} onChange={handleChange} required placeholder="you@example.com" />
                  <ErrorMsg msg={formErrors.email} />
                </div>

                <div>
                  <label htmlFor="reg-mobile" className="form-label">Mobile Number <span style={{color: 'red'}}>*</span></label>
                  <input id="reg-mobile" type="tel" className={`form-control ${formErrors.mobile ? 'input-error' : ''}`} name="mobile" autoComplete="tel" value={formData.mobile} onChange={handleChange} required placeholder="10-digit mobile" maxLength="10" />
                  <ErrorMsg msg={formErrors.mobile} />
                </div>
              </div>

              <div className="responsive-form-grid" style={{marginBottom: 0}}>
                <div>
                  <label htmlFor="reg-password" className="form-label">Password <span style={{color: 'red'}}>*</span></label>
                  <div style={{position: 'relative', display: 'flex', alignItems: 'center'}}>
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      className={`form-control ${formErrors.password ? 'input-error' : ''}`}
                      name="password"
                      autoComplete="new-password"
                      value={formData.password}
                      onChange={handleChange}
                      required
                      placeholder="Min 6 characters"
                      style={{paddingRight: '2.75rem'}}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      style={{position: 'absolute', right: '10px', background: 'none', border: 'none', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center', color: '#6B7280'}}
                      title={showPassword ? 'Hide password' : 'Show password'}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                    </button>
                  </div>
                  <ErrorMsg msg={formErrors.password} />
                </div>

                <div>
                  <label htmlFor="reg-confirm-password" className="form-label">Confirm Password <span style={{color: 'red'}}>*</span></label>
                  <div style={{position: 'relative', display: 'flex', alignItems: 'center'}}>
                    <input
                      id="reg-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      className={`form-control ${formErrors.confirmPassword ? 'input-error' : ''}`}
                      name="confirmPassword"
                      autoComplete="new-password"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      required
                      placeholder="Re-enter password"
                      style={{paddingRight: '2.75rem'}}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      style={{position: 'absolute', right: '10px', background: 'none', border: 'none', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center', color: '#6B7280'}}
                      title={showConfirmPassword ? 'Hide password' : 'Show password'}
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    >
                      {showConfirmPassword ? <EyeOffIcon /> : <EyeIcon />}
                    </button>
                  </div>
                  <ErrorMsg msg={formErrors.confirmPassword} />
                </div>
              </div>

              <button type="button" onClick={handleNextStep} className="btn btn-primary" style={{width: '100%', marginTop: '0.5rem', padding: '0.95rem'}}>
                Continue to Delivery Address →
              </button>
            </div>
          ) : (
            <div style={{display: 'grid', gap: '1.1rem'}}>
              <div>
                <label htmlFor="reg-house-no" className="form-label">HOUSE NUMBER, FLAT, BUILDING <span style={{color: 'red'}}>*</span></label>
                <input
                  id="reg-house-no"
                  type="text"
                  className={`form-control ${formErrors.houseNo ? 'input-error' : ''}`}
                  name="houseNo"
                  autoComplete="address-line1"
                  value={formData.houseNo}
                  onChange={handleChange}
                  required
                  placeholder="e.g. Flat 204, Sri Sai Residency, D.No 45-12-8"
                />
                <ErrorMsg msg={formErrors.houseNo} />
              </div>

              <div>
                <label htmlFor="reg-address" className="form-label">ADDRESS (LOCALITY, STREET, LANDMARK) <span style={{color: 'red'}}>*</span></label>
                <textarea
                  id="reg-address"
                  className={`form-control ${formErrors.address ? 'input-error' : ''}`}
                  name="address"
                  autoComplete="address-line2"
                  rows="2"
                  value={formData.address}
                  onChange={handleChange}
                  required
                  placeholder="e.g. Main Road, Akkayyapalem, Near Highway Junction"
                ></textarea>
                <ErrorMsg msg={formErrors.address} />
              </div>

              <div className="responsive-form-grid" style={{marginBottom: 0}}>
                <div>
                  <label htmlFor="reg-pincode" className="form-label">PINCODE <span style={{color: 'red'}}>*</span></label>
                  <input id="reg-pincode" type="text" className={`form-control ${formErrors.pincode ? 'input-error' : ''}`} name="pincode" autoComplete="postal-code" value={formData.pincode} onChange={handleChange} required maxLength="6" placeholder="530016" />
                  <ErrorMsg msg={formErrors.pincode} />
                </div>

                <div>
                  <label htmlFor="reg-city" className="form-label">City <span style={{color: 'red'}}>*</span></label>
                  <input id="reg-city" type="text" className={`form-control ${formErrors.city ? 'input-error' : ''}`} name="city" autoComplete="address-level2" value={formData.city} onChange={handleChange} required placeholder="Visakhapatnam" />
                  <ErrorMsg msg={formErrors.city} />
                </div>
              </div>

              <div>
                <label htmlFor="reg-state" className="form-label">State</label>
                <input id="reg-state" type="text" className="form-control" name="state" autoComplete="address-level1" value={formData.state} onChange={handleChange} placeholder="Andhra Pradesh" />
              </div>

              <div style={{display: 'flex', gap: '0.75rem', marginTop: '0.5rem'}}>
                <button type="button" onClick={() => setRegStep(1)} className="btn btn-outline" style={{padding: '0.95rem 1.25rem'}}>
                  ← Back
                </button>
                <button type="submit" className="btn btn-primary" style={{flex: 1, padding: '0.95rem'}} disabled={loading}>
                  {loading ? 'Creating Account...' : 'Create Account'}
                </button>
              </div>
            </div>
          )}
        </form>
        
        <div style={{textAlign: 'center', marginTop: '1.5rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.88rem'}}>
          Already registered with Ammaji Fashions?{' '}
          <Link to="/login" style={{color: 'var(--primary-color)', fontWeight: 600, textDecoration: 'underline'}}>
            Sign In here
          </Link>
        </div>
      </div>
    </div>
  );
}
export default Register;
