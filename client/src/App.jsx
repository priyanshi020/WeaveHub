import { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';

import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { ProtectedRoute, GuestRoute } from './components/layout/ProtectedRoute';
import { AssistantWidget } from './components/ai/AssistantWidget';
import { PageLoader } from './components/ui/Feedback';
import { useAuth } from './context/AuthContext';

/* Route-level code splitting: the landing page ships without the supplier
   console, the charting library or the checkout flow. */
const Landing = lazy(() => import('./pages/Landing'));
const Marketplace = lazy(() => import('./pages/Marketplace'));
const ProductDetail = lazy(() => import('./pages/ProductDetail'));
const Suppliers = lazy(() => import('./pages/Suppliers'));
const SupplierStorefront = lazy(() => import('./pages/SupplierStorefront'));
const Compare = lazy(() => import('./pages/Compare'));

const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Onboarding = lazy(() => import('./pages/Onboarding'));

const Cart = lazy(() => import('./pages/Cart'));
const Checkout = lazy(() => import('./pages/Checkout'));
const OrderConfirmation = lazy(() => import('./pages/OrderConfirmation'));

const BuyerDashboard = lazy(() => import('./pages/buyer/Dashboard'));
const BuyerOrders = lazy(() => import('./pages/buyer/Orders'));
const BuyerOrderDetail = lazy(() => import('./pages/buyer/OrderDetail'));
const BuyerProfile = lazy(() => import('./pages/buyer/Profile'));

const SupplierDashboard = lazy(() => import('./pages/supplier/Dashboard'));
const SupplierProducts = lazy(() => import('./pages/supplier/Products'));
const SupplierProductForm = lazy(() => import('./pages/supplier/ProductForm'));
const SupplierOrders = lazy(() => import('./pages/supplier/Orders'));
const SupplierOrderDetail = lazy(() => import('./pages/supplier/OrderDetail'));
const SupplierProfile = lazy(() => import('./pages/supplier/Profile'));

const NotFound = lazy(() => import('./pages/NotFound'));

/** Restores the top of the page on navigation, which a SPA does not do for free. */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

export default function App() {
  const { isSupplier } = useAuth();
  const { pathname } = useLocation();

  /* The assistant is a buyer-journey feature: it is hidden inside the supplier
     console and on the full-screen auth and onboarding pages. */
  const hideAssistant =
    isSupplier ||
    ['/login', '/register', '/onboarding'].some((p) => pathname.startsWith(p));

  const bareLayout = ['/login', '/register', '/onboarding'].some((p) => pathname.startsWith(p));

  return (
    <div className="flex min-h-screen flex-col">
      <ScrollToTop />

      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-lg focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-sm focus:text-white"
      >
        Skip to content
      </a>

      {!bareLayout && <Navbar />}

      <main id="main" className="flex-1">
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Public marketplace */}
            <Route path="/" element={<Landing />} />
            <Route path="/marketplace" element={<Marketplace />} />
            <Route path="/product/:key" element={<ProductDetail />} />
            <Route path="/suppliers" element={<Suppliers />} />
            <Route path="/suppliers/:key" element={<SupplierStorefront />} />
            <Route path="/compare" element={<Compare />} />

            {/* Guest-only */}
            <Route element={<GuestRoute />}>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
            </Route>

            {/* Signed in, onboarding not yet required */}
            <Route element={<ProtectedRoute requireOnboarding={false} />}>
              <Route path="/onboarding" element={<Onboarding />} />
            </Route>

            {/* Buyer */}
            <Route element={<ProtectedRoute role="buyer" />}>
              <Route path="/cart" element={<Cart />} />
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/order-confirmation" element={<OrderConfirmation />} />
              <Route path="/dashboard" element={<BuyerDashboard />} />
              <Route path="/dashboard/orders" element={<BuyerOrders />} />
              <Route path="/dashboard/orders/:id" element={<BuyerOrderDetail />} />
              <Route path="/dashboard/profile" element={<BuyerProfile />} />
            </Route>

            {/* Supplier */}
            <Route element={<ProtectedRoute role="supplier" />}>
              <Route path="/supplier" element={<SupplierDashboard />} />
              <Route path="/supplier/products" element={<SupplierProducts />} />
              <Route path="/supplier/products/new" element={<SupplierProductForm />} />
              <Route path="/supplier/products/:id/edit" element={<SupplierProductForm />} />
              <Route path="/supplier/orders" element={<SupplierOrders />} />
              <Route path="/supplier/orders/:id" element={<SupplierOrderDetail />} />
              <Route path="/supplier/profile" element={<SupplierProfile />} />
            </Route>

            {/* Legacy/friendly aliases */}
            <Route path="/products" element={<Navigate to="/marketplace" replace />} />
            <Route path="/orders" element={<Navigate to="/dashboard/orders" replace />} />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>

      {!bareLayout && <Footer />}
      {!hideAssistant && <AssistantWidget />}
    </div>
  );
}
