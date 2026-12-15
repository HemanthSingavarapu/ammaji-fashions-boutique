import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';

const NavIcon = ({ name }) => {
  const props = { width: 17, height: 17, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', style: { flexShrink: 0 } };
  switch (name) {
    case 'dashboard':
      return <svg {...props}><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></svg>;
    case 'orders':
      return <svg {...props}><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" /><line x1="3" y1="6" x2="21" y2="6" /><path d="M16 10a4 4 0 0 1-8 0" /></svg>;
    case 'categories':
      return <svg {...props}><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" /></svg>;
    case 'designs':
      return <svg {...props}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>;
    case 'studio':
      return <svg {...props}><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><line x1="20" y1="4" x2="8.12" y2="15.88" /><line x1="14.47" y1="14.48" x2="20" y2="20" /><line x1="8.12" y1="8.12" x2="12" y2="12" /></svg>;
    case 'carousel':
      return <svg {...props}><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg>;
    case 'customers':
      return <svg {...props}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
    case 'settings':
      return <svg {...props}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>;
    default:
      return null;
  }
};

function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  
  const navItems = [
    { path: '/', label: 'Dashboard', icon: 'dashboard' },
    { path: '/orders', label: 'Orders', icon: 'orders' },
    { path: '/categories', label: 'Categories', icon: 'categories' },
    { path: '/designs', label: 'Designs', icon: 'designs' },
    { path: '/custom-studio', label: 'Custom Studio', icon: 'studio' },
    { path: '/carousel', label: 'Hero Carousel', icon: 'carousel' },
    { path: '/customers', label: 'Customers', icon: 'customers' },
    { path: '/settings', label: 'Settings', icon: 'settings' },
  ];

  const handleLogout = () => {
    setShowLogoutConfirm(true);
  };

  const confirmAdminLogout = () => {
    setShowLogoutConfirm(false);
    sessionStorage.removeItem('adminToken');
    sessionStorage.removeItem('adminUser');
    try {
      localStorage.removeItem('adminToken');
      localStorage.removeItem('adminUser');
    } catch (e) {}
    navigate('/login');
  };

  return (
    <div className="admin-layout">
      {mobileSidebarOpen && (
        <div
          className="admin-drawer-backdrop"
          onClick={() => setMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside className={`sidebar ${mobileSidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header" style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem'}}>
          <div style={{display: 'flex', alignItems: 'center', gap: '0.75rem'}}>
            <div style={{width: '36px', height: '36px', borderRadius: '8px', background: 'rgba(197, 155, 39, 0.16)', border: '1px solid rgba(197, 155, 39, 0.5)', color: '#EAB308', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '1.05rem'}}>
              A
            </div>
            <div>
              <div style={{fontWeight: 700, fontSize: '1rem', letterSpacing: '0.02em'}}>Ammaji Fashions</div>
              <div style={{fontSize: '0.72rem', color: '#9CA3AF', fontWeight: 400}}>Admin Workspace</div>
            </div>
          </div>
          <button
            type="button"
            className="admin-drawer-close"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="Close sidebar menu"
          >
            ✕
          </button>
        </div>
        <nav style={{flex: 1}}>
          {navItems.map(item => (
            <Link 
              key={item.path} 
              to={item.path} 
              className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}
              onClick={() => setMobileSidebarOpen(false)}
              style={{gap: '0.75rem', fontSize: '0.9rem'}}
            >
              <NavIcon name={item.icon} />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        <div style={{padding: '1.25rem 1.5rem', borderTop: '1px solid rgba(255,255,255,0.08)'}}>
          <button 
            onClick={handleLogout}
            style={{
              width: '100%', 
              padding: '0.65rem', 
              background: 'rgba(239, 68, 68, 0.12)', 
              color: '#FCA5A5', 
              border: '1px solid rgba(239, 68, 68, 0.25)', 
              borderRadius: '6px', 
              cursor: 'pointer',
              fontWeight: 500,
              fontSize: '0.85rem'
            }}
          >
            Sign Out
          </button>
        </div>
      </aside>
      
      <main className="main-content">
        <header className="topbar" style={{justifyContent: 'space-between'}}>
          <div style={{display: 'flex', alignItems: 'center', gap: '0.65rem'}}>
            <button
              type="button"
              className="admin-menu-btn"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              ☰
            </button>
            <span style={{width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#16A34A', display: 'inline-block'}} />
            <span className="topbar-live-label" style={{fontSize: '0.82rem', fontWeight: 600, color: '#166534'}}>Store Live</span>
          </div>

          <div className="topbar-actions" style={{display: 'flex', alignItems: 'center', gap: '0.85rem'}}>
            <button
              type="button"
              onClick={toggleTheme}
              className="btn btn-outline"
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              style={{display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.82rem', padding: '0.4rem 0.8rem'}}
            >
              {isDark ? (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#EAB308" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                </svg>
              ) : (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                </svg>
              )}
              <span className="topbar-hide-xs">{isDark ? 'Light' : 'Dark'}</span>
            </button>

            <a 
              href={typeof window !== 'undefined' && (window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')) ? 'http://127.0.0.1:5180' : 'https://ammaji-fashions-boutique.vercel.app'} 
              target="_blank" 
              rel="noreferrer" 
              className="btn btn-outline topbar-visit-btn" 
              style={{fontSize: '0.82rem', textDecoration: 'none', padding: '0.4rem 0.85rem'}}
            >
              Visit Storefront ↗
            </a>

            <div style={{display: 'flex', alignItems: 'center', gap: '0.6rem'}}>
              <div style={{width: '32px', height: '32px', borderRadius: '50%', backgroundColor: '#1E293B', border: '1.5px solid #C59B27', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: '0.85rem'}}>
                A
              </div>
              <div className="topbar-admin-meta" style={{lineHeight: '1.2'}}>
                <div style={{fontSize: '0.82rem', fontWeight: 600}}>Admin</div>
                <div style={{fontSize: '0.72rem', color: 'var(--text-muted)'}}>admin@blouse.com</div>
              </div>
            </div>
          </div>
        </header>
        
        <Outlet />
      </main>

      {showLogoutConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-logout-title"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(17, 24, 39, 0.58)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 4500,
            padding: '1rem'
          }}
          onClick={() => setShowLogoutConfirm(false)}
        >
          <div
            className="card"
            style={{
              width: '400px',
              maxWidth: '100%',
              margin: 0,
              padding: '1.85rem',
              textAlign: 'center',
              boxShadow: '0 20px 44px rgba(0, 0, 0, 0.22)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="admin-logout-title" style={{ margin: '0 0 0.55rem 0', fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-main)' }}>
              Are you sure you want to log out?
            </h3>
            <p style={{ margin: '0 0 1.4rem 0', fontSize: '0.9rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
              You will be signed out of the Ammaji Fashions Admin Workspace.
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setShowLogoutConfirm(false)}
                style={{ flex: 1, padding: '0.65rem 1rem' }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={confirmAdminLogout}
                style={{ flex: 1, padding: '0.65rem 1rem', backgroundColor: '#DC2626', borderColor: '#DC2626' }}
              >
                Yes, Log Out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminLayout;
