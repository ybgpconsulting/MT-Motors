import { Suspense, lazy, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { SiteLayout } from './components/SiteLayout';
import { LanguageProvider } from './lib/i18n';
import { SiteProvider } from './lib/site-context';
import { Home } from './pages/Home';
import { Cars } from './pages/Cars';
import { CarDetail } from './pages/CarDetail';
import { SoldCars } from './pages/SoldCars';
import { SellCar } from './pages/SellCar';
import { Services } from './pages/Services';
import { Contact } from './pages/Contact';
import { About } from './pages/About';
import { NotFound } from './pages/NotFound';

const AdminApp = lazy(() => import('./pages/admin/AdminApp'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <LanguageProvider>
    <SiteProvider>
      <ScrollToTop />
      <Routes>
        <Route element={<SiteLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/cars" element={<Cars />} />
          <Route path="/cars/:slug" element={<CarDetail />} />
          <Route path="/sold" element={<SoldCars />} />
          <Route path="/sell" element={<SellCar />} />
          <Route path="/services" element={<Services />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route
          path="/admin/*"
          element={
            <Suspense
              fallback={
                <div style={{ display: 'grid', placeItems: 'center', minHeight: '100dvh' }}>
                  <span className="spinner" aria-label="Loading dashboard" />
                </div>
              }
            >
              <AdminApp />
            </Suspense>
          }
        />
      </Routes>
    </SiteProvider>
    </LanguageProvider>
  );
}
