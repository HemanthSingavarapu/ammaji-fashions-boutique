import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  TapeMeasureIcon,
  ScissorsIcon,
  TruckIcon,
  ShieldCheckIcon,
  AlertCircleIcon,
  WhatsAppIcon
} from './Icons';
import '../pages/AuthPages.css';

export function AuthPasswordInput({
  id,
  name,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  error,
  required = true,
  rightHint = null
}) {
  const [visible, setVisible] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);

  const handleKeyCheck = (e) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };

  return (
    <div>
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem'}}>
        <label htmlFor={id} className="form-label" style={{marginBottom: 0}}>
          {label} {required && <span style={{color: 'var(--error-color)'}}>*</span>}
        </label>
        {rightHint}
      </div>
      <div style={{position: 'relative', display: 'flex', alignItems: 'center'}}>
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          className={`form-control ${error ? 'input-error' : ''}`}
          name={name}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          onKeyUp={handleKeyCheck}
          onKeyDown={handleKeyCheck}
          onBlur={() => setCapsLockOn(false)}
          required={required}
          style={{paddingRight: '2.75rem'}}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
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
            color: 'var(--text-muted)',
            WebkitTapHighlightColor: 'transparent'
          }}
          title={visible ? 'Hide password' : 'Show password'}
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? (
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
              <line x1="1" y1="1" x2="23" y2="23" />
            </svg>
          ) : (
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="13" r="3" />
            </svg>
          )}
        </button>
      </div>
      {capsLockOn && (
        <div className="auth-capslock-badge" role="status">
          <AlertCircleIcon size={13} color="currentColor" />
          <span>Caps Lock is ON</span>
        </div>
      )}
      {error && (
        <div style={{color: 'var(--error-color)', fontSize: '0.82rem', marginTop: '0.28rem'}}>{error}</div>
      )}
    </div>
  );
}

const ATELIER_PERKS = [
  {
    icon: TapeMeasureIcon,
    text: 'Save 14+ custom blouse measurements once — reuse on any future order.'
  },
  {
    icon: ScissorsIcon,
    text: 'Track live tailoring stages from fabric cutting to final finishing.'
  },
  {
    icon: TruckIcon,
    text: 'Doorstep cloth pickup, home delivery, and 1-click free alterations.'
  },
  {
    icon: ShieldCheckIcon,
    text: 'Secure order history, digital receipts, and saved studio designs.'
  }
];

export default function AtelierAuthShell({
  mode = 'login',
  atelierTitle,
  atelierDesc,
  formTitle,
  formSubtitle,
  showcaseSlot = null,
  mobileBadgeSlot = null,
  children
}) {
  return (
    <div className="auth-page-wrap">
      <div className="auth-split-shell">
        {/* Desktop Editorial Atelier Showcase */}
        <aside className="auth-atelier-panel">
          <div>
            <div className="auth-atelier-kicker">
              <svg width="20" height="20" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                <polygon points="14,2 23,6 26,14 23,22 14,26 5,22 2,14 5,6" stroke="#E5C158" strokeWidth="1.5" fill="rgba(255,255,255,0.04)" />
                <path d="M14 7.5 L9.5 19.5 M14 7.5 L18.5 19.5 M11 15.5 H17" stroke="#F5F2EB" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>Ammaji Fashions • Bespoke Atelier</span>
            </div>

            <h1 className="auth-atelier-title">{atelierTitle}</h1>
            <p className="auth-atelier-desc">{atelierDesc}</p>
          </div>

          {showcaseSlot && <div className="auth-showcase-card">{showcaseSlot}</div>}

          <ul className="auth-perks-list">
            {ATELIER_PERKS.map((perk, idx) => {
              const IconComp = perk.icon;
              return (
                <li key={idx} className="auth-perk-item">
                  <span className="auth-perk-icon">
                    <IconComp size={15} color="currentColor" />
                  </span>
                  <span>{perk.text}</span>
                </li>
              );
            })}
          </ul>

          <div className="auth-atelier-stats">
            <div>
              <div className="auth-stat-val">14+</div>
              <div className="auth-stat-lbl">Fit points saved</div>
            </div>
            <div>
              <div className="auth-stat-val">7 Days</div>
              <div className="auth-stat-lbl">Free alteration</div>
            </div>
            <div>
              <div className="auth-stat-val">100%</div>
              <div className="auth-stat-lbl">Custom tailored</div>
            </div>
          </div>
        </aside>

        {/* Form Panel */}
        <section className="auth-form-panel">
          {mobileBadgeSlot && <div className="auth-mobile-badge">{mobileBadgeSlot}</div>}

          <div className="auth-mode-tabs" role="tablist" aria-label="Account mode">
            <Link
              to="/login"
              role="tab"
              aria-selected={mode === 'login'}
              className={`auth-mode-tab ${mode === 'login' ? 'active' : ''}`}
            >
              Sign In
            </Link>
            <Link
              to="/register"
              role="tab"
              aria-selected={mode === 'register'}
              className={`auth-mode-tab ${mode === 'register' ? 'active' : ''}`}
            >
              Create Account
            </Link>
          </div>

          <div className="auth-form-header">
            <h2 className="auth-form-title">{formTitle}</h2>
            <p className="auth-form-subtitle">{formSubtitle}</p>
          </div>

          {children}

          <div className="auth-footer-bar">
            {mode === 'login' ? (
              <div>
                New to Ammaji Fashions?{' '}
                <Link to="/register" style={{color: 'var(--primary-color)', fontWeight: 600, textDecoration: 'underline'}}>
                  Create an Account
                </Link>
              </div>
            ) : (
              <div>
                Already registered with Ammaji Fashions?{' '}
                <Link to="/login" style={{color: 'var(--primary-color)', fontWeight: 600, textDecoration: 'underline'}}>
                  Sign In here
                </Link>
              </div>
            )}

            <a
              href="https://wa.me/918341085629?text=Hi%20Ammaji%20Fashions!%20I%20need%20help%20with%20my%20account."
              target="_blank"
              rel="noreferrer"
              className="auth-support-link"
            >
              <WhatsAppIcon size={14} color="#16A34A" />
              <span>Need help? Chat with our Atelier on WhatsApp</span>
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
