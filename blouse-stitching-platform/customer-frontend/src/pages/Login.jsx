import { useState, useContext, useEffect } from 'react';
import { AuthContext } from '../context/AuthContext';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import api, { prewarmBackend } from '../services/api';
import AtelierAuthShell, { AuthPasswordInput } from '../components/AtelierAuthShell';
import {
  CheckCircleIcon,
  AlertCircleIcon,
  ArrowRightIcon
} from '../components/Icons';

const REMEMBER_KEY = 'ammaji_remembered_id';

function Login() {
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();

  const prefillEmail = location.state?.prefillEmail || '';
  const redirectFromState = location.state?.from?.pathname || '';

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

  const [formErrors, setFormErrors] = useState({});
  const [globalError, setGlobalError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    prewarmBackend();
    sessionStorage.removeItem('logout_reason');
  }, []);

  const cleanId = formData.email.trim();
  const isPureDigits = /^\d+$/.test(cleanId);
  const isMobileDetected = isPureDigits && cleanId.length > 0;
  const isValidMobile = /^[6-9]\d{9}$/.test(cleanId);
  const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanId);

  const validateField = (name, value) => {
    switch (name) {
      case 'email': {
        const clean = value.trim();
        if (!clean) return 'Email or mobile number is required.';
        if (/^\d+$/.test(clean)) {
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

  const handleChange = (e) => {
    const { name, value } = e.target;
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
      navigate(redirectFromState || '/profile');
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

  return (
    <AtelierAuthShell
      mode="login"
      atelierTitle="Welcome Back to Your Tailoring Suite"
      atelierDesc="Access your saved blouse measurements, track active stitching orders, and customize new designs effortlessly."
      formTitle="Sign In"
      formSubtitle="Use your email address or 10-digit mobile number"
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
          {/* Email or Mobile Field */}
          <div>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.45rem'}}>
              <label htmlFor="login-email" className="form-label" style={{marginBottom: 0}}>
                Email Address or Mobile Number
              </label>

              {(isValidMobile || isValidEmail) && !formErrors.email && (
                <span className="auth-detected-pill">
                  <CheckCircleIcon size={12} color="currentColor" />
                  <span>{isValidMobile ? '+91 Mobile' : 'Valid Email'}</span>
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
                type="text"
                className={`form-control ${formErrors.email ? 'input-error' : ''}`}
                name="email"
                autoComplete="username"
                placeholder="you@example.com or 10-digit mobile"
                value={formData.email}
                onChange={handleChange}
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

          <button
            type="submit"
            className="btn btn-primary"
            style={{width: '100%', marginTop: '0.35rem', padding: '0.95rem', gap: '0.5rem'}}
            disabled={loading}
          >
            <span>{loading ? 'Signing In...' : 'Sign In'}</span>
            {!loading && <ArrowRightIcon size={16} color="currentColor" />}
          </button>
        </div>
      </form>
    </AtelierAuthShell>
  );
}

export default Login;
