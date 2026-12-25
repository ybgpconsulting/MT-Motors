import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import type { AdminIdentity } from '../../../shared/types';
import {
  Car,
  Grid,
  Image,
  LogOut,
  Settings,
  Star,
  Wrench,
} from '../../components/icons';
import { api } from '../../lib/api';
import { BrandLogo } from '../../components/BrandLogo';

const NAV = [
  { to: '/admin/overview', label: 'Overview', icon: Grid },
  { to: '/admin/cars', label: 'Cars', icon: Car },
  { to: '/admin/services', label: 'Services', icon: Wrench },
  { to: '/admin/reviews', label: 'Reviews', icon: Star },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

export function AdminLayout({
  admin,
  onSignedOut,
}: {
  admin: AdminIdentity;
  onSignedOut: () => void;
}) {
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const signOut = async () => {
    setSigningOut(true);
    setSignOutError(null);
    try {
      await api.admin.logout();
      onSignedOut();
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : 'Unable to sign out.');
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <span className="brand">
          <BrandLogo />
        </span>

        <nav className="admin-nav" aria-label="Dashboard">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `admin-nav__link ${isActive ? 'is-active' : ''}`.trim()}
              >
                <Icon size={17} />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="admin-sidebar__foot">
          <a href="/" className="admin-nav__link" target="_blank" rel="noopener noreferrer">
            <Image size={16} /> View live site
          </a>
          <span style={{ padding: '4px 12px' }}>{admin.email}</span>
          <button type="button" className="admin-nav__link" onClick={signOut} disabled={signingOut} style={{ textAlign: 'left' }}>
            <LogOut size={16} /> {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <div className="admin-mobile-bar">
          <span className="brand">
            <BrandLogo />
          </span>
          <button type="button" className="icon-btn" onClick={signOut} disabled={signingOut} aria-label="Sign out">
            <LogOut size={16} />
          </button>
        </div>

        <div className="admin-body">
          {signOutError ? <div className="alert alert--error" role="alert">{signOutError}</div> : null}
          <Outlet />
        </div>
      </div>
      <nav className="tab-bar admin-tab-bar" aria-label="Dashboard sections">
        {NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `tab-bar__item ${isActive ? 'is-active' : ''}`.trim()}
            >
              <span className="tab-bar__icon">
                <Icon size={21} />
              </span>
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
