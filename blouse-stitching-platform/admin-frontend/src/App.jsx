import { lazy, Suspense, useEffect, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import AdminLayout from './components/AdminLayout';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';

const Orders = lazy(() => import('./pages/Orders'));
const Categories = lazy(() => import('./pages/Categories'));
const Designs = lazy(() => import('./pages/Designs'));
const CustomStudioAdmin = lazy(() => import('./pages/CustomStudioAdmin'));
const Carousel = lazy(() => import('./pages/Carousel'));
const Customers = lazy(() => import('./pages/Customers'));
const Settings = lazy(() => import('./pages/Settings'));

function AdminWakeBanner() {
  const [isWaking, setIsWaking] = useState(false);

  useEffect(() => {
    const onWaking = (e) => setIsWaking(Boolean(e?.detail?.active));
    window.addEventListener('admin-api:waking', onWaking);
    return () => window.removeEventListener('admin-api:waking', onWaking);
  }, []);

  if (!isWaking) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        top: '12px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 4000,
        backgroundColor: '#111827',
        color: '#F9FAFB',
        border: '1px solid rgba(212, 175, 55, 0.55)',
        borderRadius: '999px',
        padding: '0.45rem 1rem',
        fontSize: '0.82rem',
        fontWeight: 600,
        boxShadow: '0 8px 24px rgba(0,0,0,0.28)',
      }}
    >
      Waking up Ammaji Atelier server — loading data shortly...
    </div>
  );
}

function AdminLoader() {
  return (
    <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
      Loading workspace...
    </div>
  );
}

function App() {
  return (
    <>
      <AdminWakeBanner />
      <Suspense fallback={<AdminLoader />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<AdminLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="orders" element={<Orders />} />
            <Route path="categories" element={<Categories />} />
            <Route path="designs" element={<Designs />} />
            <Route path="custom-studio" element={<CustomStudioAdmin />} />
            <Route path="carousel" element={<Carousel />} />
            <Route path="customers" element={<Customers />} />
            <Route path="settings" element={<Settings />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}

export default App;
