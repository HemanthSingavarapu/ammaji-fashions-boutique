import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import SuccessCelebration from '../components/SuccessCelebration';
import AtelierAuthShell, { AuthPasswordInput } from '../components/AtelierAuthShell';
import {
  CheckCircleIcon,
  AlertCircleIcon,
  SparklesIcon,
  ArrowRightIcon
} from '../components/Icons';

const EMAIL_DOMAINS = ['@gmail.com', '@yahoo.com', '@outlook.com'];

const STYLE_INTERESTS = [
  'Bridal & Zardosi',
  'Silk & Festive',
  'Everyday Cotton',
  'Designer Back-Neck',
  'Maggam Work'
];

function getMonogramInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'AF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getPasswordStrength(pw) {
  if (!pw) return { score: 0, label: '', color: 'var(--border-color)' };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 8) score += 1;
  if (/[A-Za-z]/.test(pw) && /\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  if (score <= 1) return { score: 1, label: 'Weak', color: '#EF4444' };
  if (score === 2) return { score: 2, label: 'Fair', color: '#F59E0B' };
  if (score === 3) return { score: 3, label: 'Good', color: '#3B82F6' };
  return { score: 4, label: 'Strong', color: '#16A34A' };
}

function Register() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    mobile: ''
  });

  const [selectedStyles, setSelectedStyles] = useState([]);
  const [formErrors, setFormErrors] = useState({});
  const [globalError, setGlobalError] = useState('');
  const [loading, setLoading] = useState(false);
  const [registrationSuccess, setRegistrationSuccess] = useState(false);

  const validateField = (name, value) => {
    switch (name) {
      case 'name':
        if (!/^[A-Za-z\s]+$/.test(value)) return 'Name can only contain letters and spaces.';
        return value.trim().length < 3 ? 'Name must be at least 3 characters long.' : '';
      case 'email':
        return !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
          ? 'Please enter a valid email address.'
          : '';
      case 'password':
        return value.length < 6 ? 'Password must be at least 6 characters.' : '';
      case 'confirmPassword':
        return value !== formData.password ? 'Passwords do not match.' : '';
      case 'mobile':
        if (!/^[6-9][0-9]{9}$/.test(value)) return 'Enter a valid 10-digit Indian mobile number.';
        return '';
      default:
        return '';
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === 'name' && value && !/^[A-Za-z\s]+$/.test(value)) return;

    if (name === 'mobile') {
      if (value && !/^[0-9]*$/.test(value)) return;
      if (value.length > 10) return;
      if (value.length === 1 && !/^[6-9]$/.test(value)) return;
    }

    setFormData((prev) => ({ ...prev, [name]: value }));

    const error = validateField(name, value);
    setFormErrors((prev) => ({ ...prev, [name]: error }));

    if (name === 'password' && formData.confirmPassword) {
      setFormErrors((prev) => ({
        ...prev,
        confirmPassword: value !== formData.confirmPassword ? 'Passwords do not match.' : ''
      }));
    }
  };

  const handleApplyDomain = (domain) => {
    const raw = formData.email.trim();
    if (!raw) return;
    const localPart = raw.split('@')[0];
    if (!localPart) return;
    const nextEmail = `${localPart}${domain}`;
    setFormData((prev) => ({ ...prev, email: nextEmail }));
    setFormErrors((prev) => ({ ...prev, email: validateField('email', nextEmail) }));
  };

  const toggleStyleInterest = (style) => {
    setSelectedStyles((prev) =>
      prev.includes(style) ? prev.filter((item) => item !== style) : [...prev, style]
    );
  };

  const validateAll = () => {
    const errors = {};
    ['name', 'email', 'mobile', 'password', 'confirmPassword'].forEach((key) => {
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
        mobile: formData.mobile.trim()
      };

      await api.post('/auth/register', payload);

      try {
        if (selectedStyles.length > 0) {
          localStorage.setItem('ammaji_style_prefs', JSON.stringify(selectedStyles));
        }
      } catch {
        // ignore storage unavailability
      }

      setRegistrationSuccess(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const errorMsg =
        err.response?.data?.detail || err.response?.data?.message || err.response?.data || err.message;
      const cleanMsg =
        typeof errorMsg === 'string' ? errorMsg : 'Registration failed. Please verify your details.';
      setGlobalError(cleanMsg);

      const lower = cleanMsg.toLowerCase();
      if (lower.includes('email') && (lower.includes('registered') || lower.includes('exist'))) {
        setFormErrors((prev) => ({
          ...prev,
          email: 'User already registered with this email. Please log in.'
        }));
      }
      if (lower.includes('mobile') && (lower.includes('registered') || lower.includes('exist'))) {
        setFormErrors((prev) => ({
          ...prev,
          mobile: 'User already registered with this mobile number. Please log in.'
        }));
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setLoading(false);
    }
  };

  const initials = getMonogramInitials(formData.name);
  const nameValid = formData.name.trim().length >= 3 && !formErrors.name;
  const emailValid = Boolean(formData.email) && !formErrors.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim());
  const mobileValid = /^[6-9][0-9]{9}$/.test(formData.mobile);
  const passwordStrongEnough = formData.password.length >= 6;
  const hasLetterAndNumber = /[A-Za-z]/.test(formData.password) && /\d/.test(formData.password);
  const hasSymbol = /[^A-Za-z0-9]/.test(formData.password);
  const passwordsMatch = Boolean(formData.confirmPassword) && formData.password === formData.confirmPassword;
  const strength = getPasswordStrength(formData.password);

  const completedSteps = [
    nameValid,
    emailValid,
    mobileValid,
    passwordStrongEnough && passwordsMatch
  ].filter(Boolean).length;
  const completionPct = Math.round((completedSteps / 4) * 100);

  const showEmailSuggestions =
    Boolean(formData.email.trim()) &&
    !emailValid &&
    !formData.email.includes('.');

  if (registrationSuccess) {
    return (
      <div
        className="container section"
        style={{
          minHeight: '78vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2.5rem 1rem'
        }}
      >
        <div
          className="card ammaji-success-enter"
          style={{
            maxWidth: '540px',
            width: '100%',
            padding: '2.75rem 2.25rem',
            textAlign: 'center',
            borderRadius: '16px',
            border: '1px solid var(--border-color)',
            boxShadow: 'var(--shadow-md)'
          }}
        >
          <SuccessCelebration size={84} />

          <h2
            style={{
              fontSize: '1.85rem',
              fontFamily: 'var(--font-serif)',
              color: 'var(--text-main)',
              marginBottom: '0.6rem',
              fontWeight: 700
            }}
          >
            Welcome to Ammaji Atelier!
          </h2>

          <p
            style={{
              fontSize: '0.95rem',
              color: 'var(--text-muted)',
              lineHeight: 1.6,
              marginBottom: '1.5rem'
            }}
          >
            Your bespoke tailoring account for <strong>{formData.name || 'Valued Customer'}</strong> is now active. Sign in to save measurements, customize blouses, and place orders.
          </p>

          {/* Personalized Atelier Member Pass */}
          <div
            style={{
              background: 'linear-gradient(145deg, #171412 0%, #241E17 100%)',
              color: '#F5F2EB',
              border: '1px solid rgba(212, 175, 55, 0.45)',
              borderRadius: '12px',
              padding: '1.25rem',
              marginBottom: '1.75rem',
              textAlign: 'left'
            }}
          >
            <div style={{display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '0.9rem', paddingBottom: '0.85rem', borderBottom: '1px solid rgba(255,255,255,0.12)'}}>
              <div className="auth-monogram-crest" style={{width: '44px', height: '44px', fontSize: '0.9rem'}}>
                {initials}
              </div>
              <div>
                <div style={{fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '0.16em', color: '#E5C158', fontWeight: 700}}>
                  Atelier Member Pass
                </div>
                <div style={{fontSize: '1rem', fontWeight: 600, color: '#FFFFFF'}}>
                  {formData.name.trim()}
                </div>
              </div>
            </div>

            <div style={{display: 'grid', gap: '0.4rem', fontSize: '0.85rem'}}>
              <div style={{display: 'flex', justifyContent: 'space-between', gap: '0.5rem'}}>
                <span style={{color: 'rgba(245,242,235,0.68)'}}>Email</span>
                <strong style={{color: '#FFFFFF', wordBreak: 'break-all'}}>{formData.email.trim().toLowerCase()}</strong>
              </div>
              <div style={{display: 'flex', justifyContent: 'space-between', gap: '0.5rem'}}>
                <span style={{color: 'rgba(245,242,235,0.68)'}}>Mobile</span>
                <strong style={{color: '#FFFFFF'}}>+91 {formData.mobile}</strong>
              </div>
              {selectedStyles.length > 0 && (
                <div style={{marginTop: '0.45rem', display: 'flex', flexWrap: 'wrap', gap: '0.35rem'}}>
                  {selectedStyles.map((st) => (
                    <span
                      key={st}
                      style={{
                        fontSize: '0.72rem',
                        padding: '0.18rem 0.55rem',
                        borderRadius: '999px',
                        backgroundColor: 'rgba(212,175,55,0.16)',
                        border: '1px solid rgba(212,175,55,0.35)',
                        color: '#F5E199'
                      }}
                    >
                      {st}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/login', { state: { prefillEmail: formData.email.trim().toLowerCase() } })}
            className="btn btn-primary"
            style={{
              width: '100%',
              padding: '1rem',
              fontSize: '1rem',
              fontWeight: 600,
              borderRadius: '8px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.55rem',
              cursor: 'pointer'
            }}
          >
            <span>Proceed to Sign In</span>
            <ArrowRightIcon size={17} color="currentColor" />
          </button>
        </div>
      </div>
    );
  }

  const showcaseSlot = (
    <div className="auth-monogram-row">
      <div className="auth-monogram-crest" aria-hidden="true">
        {initials}
      </div>
      <div>
        <div style={{fontSize: '0.67rem', textTransform: 'uppercase', letterSpacing: '0.15em', color: '#E5C158', fontWeight: 700, marginBottom: '0.15rem'}}>
          Live Atelier Monogram
        </div>
        <div style={{fontSize: '0.94rem', fontWeight: 600, color: '#FFFFFF'}}>
          {formData.name.trim() || 'Your Bespoke Profile'}
        </div>
        <div style={{fontSize: '0.76rem', color: 'rgba(245,242,235,0.72)'}}>
          {selectedStyles.length > 0
            ? `${selectedStyles.length} blouse style${selectedStyles.length > 1 ? 's' : ''} selected`
            : 'Quick 30-sec setup • No address needed now'}
        </div>
      </div>
    </div>
  );

  const mobileBadgeSlot = (
    <>
      <div style={{display: 'flex', alignItems: 'center', gap: '0.65rem'}}>
        <div className="auth-monogram-crest" style={{width: '36px', height: '36px', fontSize: '0.8rem'}}>
          {initials}
        </div>
        <div>
          <div style={{fontSize: '0.62rem', letterSpacing: '0.15em', textTransform: 'uppercase', color: '#E5C158', fontWeight: 700}}>
            Atelier Pass
          </div>
          <div style={{fontSize: '0.84rem', fontWeight: 600, color: '#FFFFFF'}}>
            {formData.name.trim() || 'New Member'}
          </div>
        </div>
      </div>
      <span style={{fontSize: '0.72rem', fontWeight: 700, color: '#E5C158'}}>
        {completedSteps}/4 Ready
      </span>
    </>
  );

  return (
    <AtelierAuthShell
      mode="register"
      atelierTitle="Begin Your Bespoke Wardrobe"
      atelierDesc="Create your personal tailoring account in under 30 seconds — add your pickup or delivery address only when you place an order."
      formTitle="Create Account"
      formSubtitle="Quick registration with your name, contact, and password"
      showcaseSlot={showcaseSlot}
      mobileBadgeSlot={mobileBadgeSlot}
    >
      {/* Account Readiness Progress */}
      <div className="auth-progress-wrap">
        <div className="auth-progress-top">
          <span>Profile Readiness</span>
          <span style={{color: completionPct === 100 ? 'var(--success-color)' : 'var(--gold-text)'}}>
            {completedSteps}/4 Complete ({completionPct}%)
          </span>
        </div>
        <div className="auth-progress-track">
          <div className="auth-progress-fill" style={{width: `${completionPct}%`}} />
        </div>
      </div>

      {globalError && (
        <div className="auth-alert-error">
          <div style={{display: 'flex', alignItems: 'center', gap: '0.6rem'}}>
            <AlertCircleIcon size={19} color="#DC2626" style={{flexShrink: 0}} />
            <span>{globalError}</span>
          </div>
          {(globalError.toLowerCase().includes('login') ||
            globalError.toLowerCase().includes('log in') ||
            globalError.toLowerCase().includes('registered') ||
            globalError.toLowerCase().includes('already')) && (
            <button
              type="button"
              onClick={() => navigate('/login', { state: { prefillEmail: formData.email.trim() } })}
              className="btn btn-primary"
              style={{padding: '0.45rem 0.95rem', fontSize: '0.82rem'}}
            >
              Go to Sign In →
            </button>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div style={{display: 'grid', gap: '1.05rem'}}>
          {/* Full Name */}
          <div>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem'}}>
              <label htmlFor="reg-name" className="form-label" style={{marginBottom: 0}}>
                Full Name <span style={{color: 'var(--error-color)'}}>*</span>
              </label>
              {nameValid && (
                <span className="auth-detected-pill">
                  <CheckCircleIcon size={12} color="currentColor" />
                  <span>Monogram: {initials}</span>
                </span>
              )}
            </div>
            <input
              id="reg-name"
              type="text"
              className={`form-control ${formErrors.name ? 'input-error' : ''}`}
              name="name"
              autoComplete="name"
              value={formData.name}
              onChange={handleChange}
              required
              placeholder="Enter your full name"
            />
            {formErrors.name && (
              <div style={{color: 'var(--error-color)', fontSize: '0.82rem', marginTop: '0.25rem'}}>
                {formErrors.name}
              </div>
            )}
          </div>

          {/* Email & Mobile */}
          <div className="responsive-form-grid" style={{marginBottom: 0}}>
            <div>
              <label htmlFor="reg-email" className="form-label">
                Email Address <span style={{color: 'var(--error-color)'}}>*</span>
              </label>
              <input
                id="reg-email"
                type="email"
                inputMode="email"
                className={`form-control ${formErrors.email ? 'input-error' : ''}`}
                name="email"
                autoComplete="email"
                value={formData.email}
                onChange={handleChange}
                required
                placeholder="you@example.com"
              />
              {showEmailSuggestions && (
                <div className="auth-chip-row" aria-label="Quick email domain suggestions">
                  {EMAIL_DOMAINS.map((domain) => (
                    <button
                      key={domain}
                      type="button"
                      className="auth-chip-btn"
                      onClick={() => handleApplyDomain(domain)}
                    >
                      {domain}
                    </button>
                  ))}
                </div>
              )}
              {formErrors.email && (
                <div style={{color: 'var(--error-color)', fontSize: '0.82rem', marginTop: '0.25rem'}}>
                  {formErrors.email}
                </div>
              )}
            </div>

            <div>
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem'}}>
                <label htmlFor="reg-mobile" className="form-label" style={{marginBottom: 0}}>
                  Mobile Number <span style={{color: 'var(--error-color)'}}>*</span>
                </label>
                <span style={{fontSize: '0.73rem', fontWeight: 600, color: mobileValid ? 'var(--success-color)' : 'var(--text-muted)'}}>
                  {formData.mobile.length}/10 {mobileValid ? '✓' : ''}
                </span>
              </div>
              <div style={{display: 'flex', alignItems: 'stretch'}}>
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
                <input
                  id="reg-mobile"
                  type="tel"
                  inputMode="numeric"
                  className={`form-control ${formErrors.mobile ? 'input-error' : ''}`}
                  name="mobile"
                  autoComplete="tel"
                  value={formData.mobile}
                  onChange={handleChange}
                  required
                  placeholder="10-digit mobile"
                  maxLength="10"
                  style={{flex: 1, minWidth: 0}}
                />
              </div>
              {formErrors.mobile && (
                <div style={{color: 'var(--error-color)', fontSize: '0.82rem', marginTop: '0.25rem'}}>
                  {formErrors.mobile}
                </div>
              )}
            </div>
          </div>

          {/* Password & Confirm Password */}
          <div className="responsive-form-grid" style={{marginBottom: 0}}>
            <div>
              <AuthPasswordInput
                id="reg-password"
                name="password"
                label="Password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Min 6 characters"
                autoComplete="new-password"
                error={formErrors.password}
                rightHint={
                  strength.label ? (
                    <span style={{fontSize: '0.74rem', fontWeight: 700, color: strength.color}}>
                      {strength.label}
                    </span>
                  ) : null
                }
              />

              {formData.password && (
                <>
                  <div className="auth-strength-bars" aria-hidden="true">
                    {[1, 2, 3, 4].map((seg) => (
                      <div
                        key={seg}
                        className="auth-strength-seg"
                        style={{
                          backgroundColor: strength.score >= seg ? strength.color : 'var(--border-color)'
                        }}
                      />
                    ))}
                  </div>
                  <div className="auth-checklist">
                    <span className={`auth-check-item ${passwordStrongEnough ? 'met' : ''}`}>
                      {passwordStrongEnough ? '✓' : '○'} 6+ chars
                    </span>
                    <span className={`auth-check-item ${hasLetterAndNumber ? 'met' : ''}`}>
                      {hasLetterAndNumber ? '✓' : '○'} Letter & number
                    </span>
                    <span className={`auth-check-item ${hasSymbol ? 'met' : ''}`}>
                      {hasSymbol ? '✓' : '○'} Symbol
                    </span>
                  </div>
                </>
              )}
            </div>

            <div>
              <AuthPasswordInput
                id="reg-confirm-password"
                name="confirmPassword"
                label="Confirm Password"
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder="Re-enter password"
                autoComplete="new-password"
                error={formErrors.confirmPassword}
              />
              {!formErrors.confirmPassword && passwordsMatch && (
                <div style={{color: 'var(--success-color)', fontSize: '0.78rem', fontWeight: 600, marginTop: '0.3rem'}}>
                  ✓ Passwords match
                </div>
              )}
            </div>
          </div>

          {/* Optional Blouse Style Interest Tags (Zero Address Fields) */}
          <div>
            <div style={{display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em'}}>
              <SparklesIcon size={12} color="var(--gold-text)" />
              <span>Your Blouse Style Interests (Optional)</span>
            </div>
            <div className="auth-chip-row">
              {STYLE_INTERESTS.map((style) => {
                const active = selectedStyles.includes(style);
                return (
                  <button
                    key={style}
                    type="button"
                    className={`auth-chip-btn ${active ? 'active' : ''}`}
                    onClick={() => toggleStyleInterest(style)}
                  >
                    {active ? '✓ ' : '+ '}
                    {style}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{width: '100%', marginTop: '0.35rem', padding: '0.95rem', gap: '0.5rem'}}
            disabled={loading}
          >
            <span>{loading ? 'Creating Account...' : 'Create Bespoke Account'}</span>
            {!loading && <ArrowRightIcon size={16} color="currentColor" />}
          </button>
        </div>
      </form>
    </AtelierAuthShell>
  );
}

export default Register;
