import React from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import ProductListPage from './pages/ProductListPage';
import ProductDetailPage from './pages/ProductDetailPage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import OrderDetailPage from './pages/OrderDetailPage';
import PayOrderPage from './pages/PayOrderPage';
import MyOrdersPage from './pages/MyOrdersPage';
import { CartProvider } from './context/CartContext';
import { Toaster } from 'react-hot-toast';

// GA4 Page View Tracker
function GA4Tracker() {
  const location = useLocation();

  React.useEffect(() => {
    if (typeof window.gtag !== 'function') return;

    // Order pages carry a private ticket (and maybe a phone number). Never send them to GA.
    const isOrderPage = location.pathname.startsWith('/orders/');
    const safePath = isOrderPage
      ? location.pathname.replace(/^\/orders\/[^/]+/, '/orders/:token')
      : location.pathname + location.search;

    window.gtag('event', 'page_view', {
      page_path: safePath,
      page_location: window.location.origin + safePath,
    });
  }, [location]);

  return null;
}

export default function App() {
  return (
    <CartProvider>
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <GA4Tracker />

        <main className="flex-1">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/products" element={<ProductListPage />} />
            <Route path="/products/:id" element={<ProductDetailPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/orders/:id" element={<OrderDetailPage />} />
            <Route path="/orders/:id/pay" element={<PayOrderPage />} />
            <Route path="/my-orders" element={<MyOrdersPage />} />
          </Routes>
        </main>

        <Footer />

        {/* Toast Notifications */}
        <Toaster 
          position="top-center" 
          richColors 
          toastOptions={{
            success: {
              style: {
                background: '#A656A6',
                color: '#ffffff',
              },
              duration: 3000,
            },
            error: {
              style: {
                background: '#ef4444',
                color: '#ffffff',
              },
            },
          }}
        />
      </div>
    </CartProvider>
  );
}