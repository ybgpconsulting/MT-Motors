import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import type { AdminIdentity } from '../../../shared/types';
import { api } from '../../lib/api';
import '../../styles/admin.css';
import { AdminLayout } from './AdminLayout';
import { AdminLogin } from './AdminLogin';
import { FirstLoginPasswordChange } from './FirstLoginPasswordChange';
import { Overview } from './Overview';
import { CarsList } from './CarsList';
import { CarForm } from './CarForm';
import { ServicesAdmin } from './ServicesAdmin';
import { ReviewsAdmin } from './ReviewsAdmin';
import { SettingsAdmin } from './SettingsAdmin';

interface AuthState {
  status: 'loading' | 'anonymous' | 'authenticated';
  admin: AdminIdentity | null;
  setupRequired: boolean;
  error: string | null;
}

export default function AdminApp() {
  const [auth, setAuth] = useState<AuthState>({
    status: 'loading',
    admin: null,
    setupRequired: false,
    error: null,
  });

  const bootstrap = useCallback(async () => {
    setAuth((current) => ({ ...current, status: 'loading', error: null }));
    try {
      const session = await api.admin.session();
      setAuth({
        status: session.authenticated && session.admin ? 'authenticated' : 'anonymous',
        admin: session.admin,
        setupRequired: session.setupRequired,
        error: null,
      });
    } catch (error) {
      setAuth({
        status: 'anonymous',
        admin: null,
        setupRequired: false,
        error: error instanceof Error ? error.message : 'Unable to check administrator session.',
      });
    }
  }, []);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  if (auth.status === 'loading') {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: '100dvh' }}>
        <span className="spinner" aria-label="Checking session" />
      </div>
    );
  }

  if (auth.error) {
    return (
      <div className="login-shell">
        <div className="login-card">
          <h1>Administrator sign-in is unavailable</h1>
          <div className="alert alert--error" role="alert">
            {auth.error}
          </div>
          <button type="button" className="btn btn--primary btn--block" onClick={() => void bootstrap()}>
            Try again
          </button>
          <a href="/">← Back to website</a>
        </div>
      </div>
    );
  }

  if (auth.status === 'anonymous' || !auth.admin) {
    return <AdminLogin setupRequired={auth.setupRequired} onAuthenticated={() => void bootstrap()} />;
  }

  if (auth.admin.mustChangePassword) {
    return <FirstLoginPasswordChange email={auth.admin.email} onComplete={() => void bootstrap()} />;
  }

  return (
    <Routes>
      <Route
        element={
          <AdminLayout
            admin={auth.admin}
            onSignedOut={() => setAuth({ status: 'anonymous', admin: null, setupRequired: false, error: null })}
          />
        }
      >
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<Overview />} />
        <Route path="cars" element={<CarsList />} />
        <Route path="cars/new" element={<CarForm />} />
        <Route path="cars/:id" element={<CarForm />} />
        <Route path="services" element={<ServicesAdmin />} />
        <Route path="reviews" element={<ReviewsAdmin />} />
        <Route path="settings" element={<SettingsAdmin />} />
        <Route path="*" element={<Navigate to="overview" replace />} />
      </Route>
    </Routes>
  );
}
