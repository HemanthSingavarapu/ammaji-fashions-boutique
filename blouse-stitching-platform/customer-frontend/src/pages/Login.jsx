import { useState, useContext, useEffect } from 'react';
import { AuthContext } from '../context/AuthContext';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import api, { prewarmBackend } from '../services/api';
import AtelierAuthShell, { AuthPasswordInput } from '../components/AtelierAuthShell';
import {
  CheckCircleIcon,
  AlertCircleIcon,
  SparklesIcon,
  ArrowRightIcon
} from '../components/Icons';

const REMEMBER_KEY = 'ammaji_remembered_id';

const DESTINATION_OPTIONS = [
  { label: 'My Profile', path: '/profile' },
  { label: 'Custom Studio', path: '/studio' },
  { label: 'My Orders', path: '/orders' },
  { label: 'Wishlist', path: '/wishlist' }
];

function Login() {
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();

  const prefillEmail = location.state?.prefillEmail || '';
  const redirectFromState = location.state?.from?.pathname || '';

  const [loginMode, setLoginMode] = useState('auto'); // 'auto' | 'email' | 'mobile'
  const [formData, setFormData] = useState(() => {
    let remembered = '';
    try {
      remembered = localStorage.getItem(REMEMBER_KEY) || '';
    } catch {
      remembered = '';
    }
    return {
      email: prefillEmail || remembered,
      password: ''
    };
  });
  const [rememberIdentifier, setRememberIdentifier] = useState(() => {
    try {
      return Boolean(localStorage.getItem(REMEMBER_KEY)) || Boolean(prefillEmail);
    } catch {
      return true;
    }
  });
  const [destination, setDestination] = useState(redirectFromState || '/profile');

  const [formErrors, setFormErrors] = useState({});
  const [globalError, setGlobalError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    prewarmBackend();
    sessionStorage.removeItem('logout_reason');
  }, []);

  const cleanId = formData.email.trim();
  const isPureDigits = /^\d+$/.test(cleanId);
  const isMobileDetected = loginMode === 'mobile' || (loginMode === 'auto' && isPureDigits && cleanId.length > 0);
  const isValidMobile = /^[6-9]\d{9}$/.test(cleanId);
  const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanId);

  const validateField = (name, value, modeOverride = loginMode) => {
    switch (name) {
      case 'email': {
        const clean = value.trim();
        if (!clean) {
          return modeOverride === 'mobile'
            ? '10-digit mobile number is required.'
            : modeOverride === 'email'
            ? 'Email address is required.'
            : 'Email or mobile number is required.';
        }
        if (modeOverride === 'mobile' || (/^\d+$/.test(clean) && modeOverride === 'auto')) {
          if (!/^\d+$/.test(clean)) return 'Mobile number can only contain digits.';
          return clean.length === 10 ? '' : 'Mobile number must be exactly 10 digits.';
        }
        return !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)
          ? 'Please enter a valid email address.'
          : '';
      }
      case 'password':
        return !value ? 'Password is required.' : '';
      default:
        return '';
    }
  };

  const handleModeSwitch = (nextMode) => {
    setLoginMode(nextMode);
    if (nextMode === 'mobile' && formData.email && !/^\d*$/.test(formData.email.trim())) {
      setFormData((prev) => ({ ...prev, email: '' }));
      setFormErrors((prev) => ({ ...prev, email: '' }));
      return;
    }
    if (formData.email) {
      setFormErrors((prev) => ({
        ...prev,
        email: validateField('email', formData.email, nextMode)
      }));
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'email' && loginMode === 'mobile') {
      if (value && !/^\d*$/.test(value)) return;
      if (value.length > 10) return;
    }

    setFormData((prev) => ({ ...prev, [name]: value }));
    const error = validateField(name, value);
    setFormErrors((prev) => ({ ...prev, [name]: error }));
  };

  const handleClearIdentifier = () => {
    setFormData((prev) => ({ ...prev, email: '' }));
    setFormErrors((prev) => ({ ...prev, email: '' }));
    try {
      localStorage.removeItem(REMEMBER_KEY);
    } catch {
      // ignore storage unavailability
    }
  };

  const validateAll = () => {
    const errors = {};
    Object.keys(formData).forEach((key) => {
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
      const identifier = formData.email.trim();
      const res = await api.post('/auth/login', {
        email: identifier,
        password: formData.password
      });

      try {
        if (rememberIdentifier) {
          localStorage.setItem(REMEMBER_KEY, identifier);
        } else {
          localStorage.removeItem(REMEMBER_KEY);
        }
      } catch {
        // ignore storage unavailability
      }

      const { token, user } = res.data;
      login(token, user);
      navigate(destination || '/profile');
    } catch (err) {
      const respData = err.response?.data;
      const errorMsg =
        respData?.message ||
        respData?.detail ||
        (typeof respData === 'string' ? respData : null);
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

  const showcaseSlot = (
    <div>
      <div style={{display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#E5C158', fontSize: '0.76rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '0.45rem'}}>
        <SparklesIcon size={14} color="#E5C158" />
        <span>Instant Atelier Access</span>
      </div>
      <div style={{fontSize: '0.84rem', color: 'rgba(245,242,235,0.88)', lineHeight: 1.5}}>
        Sign in with either your <strong>registered email</strong> or <strong>10-digit mobile number</strong> and jump directly to your destination.
      </div>
    </div>
  );

  const mobileBadgeSlot = (
    <>
      <div>
        <div style={{fontSize: '0.64rem', letterSpacing: '0.16em', textTransform: 'uppercase', color: '#E5C158', fontWeight: 700}}>
          Ammaji Fashions
        </div>
        <div style={{fontSize: '0.86rem', fontWeight: 600, color: '#FFFFFF'}}>
          Bespoke Tailoring Suite
        </div>
      </div>
      <span style={{fontSize: '0.72rem', padding: '0.25rem 0.6rem', borderRadius: '999px', border: '1px solid rgba(212,175,55,0.45)', color: '#E5C158', fontWeight: 600}}>
        Email or +91
      </span>
    </>
  );

  return (
    <AtelierAuthShell
      mode="login"
      atelierTitle="Welcome Back to Your Tailoring Suite"
      atelierDesc="Access your saved blouse measurements, track active stitching orders, and customize new designs effortlessly."
      formTitle="Sign In"
      formSubtitle="Use your email address or 10-digit mobile number"
      showcaseSlot={showcaseSlot}
      mobileBadgeSlot={mobileBadgeSlot}
    >
      {prefillEmail && !globalError && (
        <div className="auth-alert-info">
          <CheckCircleIcon size={17} color="#15803D" style={{flexShrink: 0}} />
          <span>Your account is ready! Enter your password below to sign in.</span>
        </div>
      )}

      {globalError && (
        <div className="auth-alert-error">
          <div style={{display: 'flex', alignItems: 'center', gap: '0.6rem'}}>
            <AlertCircleIcon size={19} color="#DC2626" style={{flexShrink: 0}} />
            <span>{globalError}</span>
          </div>
          {globalError.toLowerCase().includes('register') && (
            <Link
              to="/register"
              style={{
                color: '#DC2626',
                fontWeight: 700,
                textDecoration: 'underline',
                fontSize: '0.86rem',
                marginLeft: 'auto'
              }}
            >
              Register Now →
            </Link>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div style={{display: 'grid', gap: '1.15rem'}}>
          {/* Identifier Field with Auto/Email/Mobile Mode Chips */}
          <div>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.45rem'}}>
              <label htmlFor="login-email" className="form-label" style={{marginBottom: 0}}>
                {loginMode === 'mobile'
                  ? 'Mobile Number'
                  : loginMode === 'email'
                  ? 'Email Address'
                  : 'Email or Mobile Number'}
              </label>

              {(isValidMobile || isValidEmail) && !formErrors.email && (
                <span className="auth-detected-pill">
                  <CheckCircleIcon size={12} color="currentColor" />
                  <span>{isValidMobile ? '+91 Mobile Detected' : 'Valid Email'}</span>
                </span>
              )}
            </div>

            <div style={{display: 'flex', alignItems: 'stretch', position: 'relative'}}>
              {isMobileDetected && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '0 0.7rem',
                    border: '1px solid var(--border-color)',
                    borderRight: 'none',
                    backgroundColor: 'var(--bg-surface-elevated)',
                    color: 'var(--text-muted)',
                    fontSize: '0.86rem',
                    fontWeight: 600
                  }}
                >
                  +91
                </span>
              )}
              <input
                id="login-email"
                type={loginMode === 'mobile' ? 'tel' : 'text'}
                inputMode={loginMode === 'mobile' ? 'numeric' : loginMode === 'email' ? 'email' : 'text'}
                className={`form-control ${formErrors.email ? 'input-error' : ''}`}
                name="email"
                autoComplete="username"
                placeholder={
                  loginMode === 'mobile'
                    ? '10-digit mobile number'
                    : loginMode === 'email'
                    ? 'you@example.com'
                    : 'you@example.com or 10-digit mobile'
                }
                value={formData.email}
                onChange={handleChange}
                maxLength={loginMode === 'mobile' ? 10 : undefined}
                required
                style={{flex: 1, minWidth: 0, paddingRight: formData.email ? '3.5rem' : undefined}}
              />
              {formData.email && (
                <button
                  type="button"
                  onClick={handleClearIdentifier}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    padding: '0.2rem 0.35rem'
                  }}
                >
                  Clear
                </button>
              )}
            </div>

            <div className="auth-chip-row" aria-label="Sign in method">
              {[
                { id: 'auto', label: 'Auto Detect' },
                { id: 'email', label: 'Email' },
                { id: 'mobile', label: 'Mobile (+91)' }
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`auth-chip-btn ${loginMode === m.id ? 'active' : ''}`}
                  onClick={() => handleModeSwitch(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {formErrors.email && (
              <div style={{color: 'var(--error-color)', fontSize: '0.82rem', marginTop: '0.28rem'}}>
                {formErrors.email}
              </div>
            )}
          </div>

          {/* Password Field with Caps Lock & Visibility Toggle */}
          <AuthPasswordInput
            id="login-password"
            name="password"
            label="Password"
            value={formData.password}
            onChange={handleChange}
            placeholder="Enter password"
            autoComplete="current-password"
            error={formErrors.password}
            rightHint={
              <Link
                to="/forgot-password"
                style={{color: 'var(--gold-text)', fontSize: '0.8rem', fontWeight: 600, textDecoration: 'underline'}}
              >
                Forgot password?
              </Link>
            }
          />

          {/* Remember Identifier Checkbox */}
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.83rem',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              userSelect: 'none'
            }}
          >
            <input
              type="checkbox"
              checked={rememberIdentifier}
              onChange={(e) => setRememberIdentifier(e.target.checked)}
              style={{width: '15px', height: '15px', accentColor: 'var(--secondary-color)', cursor: 'pointer'}}
            />
            <span>Remember my email / mobile on this device</span>
          </label>

          {/* Post-Login Quick Destination Selector */}
          {!redirectFromState && (
            <div>
              <div style={{fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em'}}>
                After sign in, open
              </div>
              <div className="auth-chip-row">
                {DESTINATION_OPTIONS.map((opt) => (
                  <button
                    key={opt.path}
                    type="button"
                    className={`auth-chip-btn ${destination === opt.path ? 'active' : ''}`}
                    onClick={() => setDestination(opt.path)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            style={{width: '100%', marginTop: '0.35rem', padding: '0.95rem', gap: '0.5rem'}}
            disabled={loading}
          >
            <span>{loading ? 'Signing In...' : 'Sign In to Atelier'}</span>
            {!loading && <ArrowRightIcon size={16} color="currentColor" />}
          </button>
        </div>
      </form>
    </AtelierAuthShell>
  );
}

export default Login;
