import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import ScrollToTop from './components/ScrollToTop';
import AtelierChatbot from './components/AtelierChatbot';
import ServerWakeBanner from './components/ServerWakeBanner';
import { AuthProvider } from './context/AuthContext';
import { PaymentGuardProvider } from './context/PaymentGuardContext';
import { ToastProvider } from './context/ToastContext';

const Catalogue = lazy(() => import('./pages/Catalogue'));
const DesignDetails = lazy(() => import('./pages/DesignDetails'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Profile = lazy(() => import('./pages/Profile'));
const Checkout = lazy(() => import('./pages/Checkout'));
const TrackOrder = lazy(() => import('./pages/TrackOrder'));
const MeasurementsGuide = lazy(() => import('./pages/MeasurementsGuide'));
const Wishlist = lazy(() => import('./pages/Wishlist'));
const Success = lazy(() => import('./pages/Success'));
const MyOrders = lazy(() => import('./pages/MyOrders'));
const CustomStudio = lazy(() => import('./pages/CustomStudio'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));

function PageLoader() {
  return (
    <div className="page-loader" role="status" aria-label="Loading page">
      <div className="page-loader-spinner" />
      <span>Loading...</span>
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <PaymentGuardProvider>
          <div className="app-container">
            <ScrollToTop />
            <Navbar />
            <ServerWakeBanner />
            <main className="main-content">
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/catalogue" element={<Catalogue />} />
                  <Route path="/studio" element={<CustomStudio />} />
                  <Route path="/design/:id" element={<DesignDetails />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/register" element={<Register />} />
                  <Route path="/forgot-password" element={<ForgotPassword />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/checkout" element={<Checkout />} />
                  <Route path="/checkout/:id" element={<Checkout />} />
                  <Route path="/success" element={<Success />} />
                  <Route path="/orders" element={<MyOrders />} />
                  <Route path="/track" element={<TrackOrder />} />
                  <Route path="/guide" element={<MeasurementsGuide />} />
                  <Route path="/wishlist" element={<Wishlist />} />
                </Routes>
              </Suspense>
            </main>
            <AtelierChatbot />
            <Footer />
          </div>
        </PaymentGuardProvider>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
