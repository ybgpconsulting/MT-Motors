import { useState } from 'react';
import { api } from '../../lib/api';
import { DEFAULT_SETTINGS } from '../../../shared/defaults';
import { BrandLogo } from '../../components/BrandLogo';

export function AdminLogin({
  setupRequired,
  onAuthenticated,
}: {
  setupRequired: boolean;
  onAuthenticated: () => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [setupSecret, setSetupSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setFields({});
    try {
      if (setupRequired) {
        await api.admin.setup({ email, password, confirmPassword }, setupSecret);
      } else {
        await api.admin.login({ email, password });
      }
      onAuthenticated();
    } catch (err) {
      const typed = err as Error & { fields?: Record<string, string> };
      setError(typed.message);
      setFields(typed.fields ?? {});
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-shell">
      <div className="login-shell__bg" aria-hidden>
        <img src={DEFAULT_SETTINGS.hero.posterUrl} alt="" />
      </div>
      <div className="login-card">
        <span className="brand">
          <BrandLogo />
        </span>

        <div>
          <h1>{setupRequired ? 'Create the administrator account' : 'Sign in'}</h1>
          <p>
            {setupRequired
              ? 'Enter the one-time setup secret provided by the site operator, then create the administrator account. The password is hashed before it is stored.'
              : 'Manage the car inventory, services and site settings.'}
          </p>
        </div>

        {error ? (
          <div className="alert alert--error" role="alert">
            {error}
          </div>
        ) : null}

        <form onSubmit={submit}>
          {setupRequired ? (
            <div className="field">
              <label htmlFor="admin-setup-secret">One-time setup secret</label>
              <input
                id="admin-setup-secret"
                className="input"
                type="password"
                autoComplete="off"
                value={setupSecret}
                onChange={(event) => setSetupSecret(event.target.value)}
                required
                aria-invalid={Boolean(fields.setupSecret)}
              />
              {fields.setupSecret ? <span className="field__error">{fields.setupSecret}</span> : null}
            </div>
          ) : null}

          <div className="field">
            <label htmlFor="admin-email">Email</label>
            <input
              id="admin-email"
              className="input"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              aria-invalid={Boolean(fields.email)}
            />
            {fields.email ? <span className="field__error">{fields.email}</span> : null}
          </div>

          <div className="field">
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              className="input"
              type="password"
              autoComplete={setupRequired ? 'new-password' : 'current-password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={setupRequired ? 10 : undefined}
              aria-invalid={Boolean(fields.password)}
            />
            {setupRequired ? (
              <span className="field__hint">At least 10 characters. Use a passphrase you do not use elsewhere.</span>
            ) : null}
            {fields.password ? <span className="field__error">{fields.password}</span> : null}
          </div>

          {setupRequired ? (
            <div className="field">
              <label htmlFor="admin-confirm">Confirm password</label>
              <input
                id="admin-confirm"
                className="input"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
                aria-invalid={Boolean(fields.confirmPassword)}
              />
              {fields.confirmPassword ? (
                <span className="field__error">{fields.confirmPassword}</span>
              ) : null}
            </div>
          ) : null}

          <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
            {busy ? <span className="spinner" /> : null}
            {busy ? 'Please wait…' : setupRequired ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <div className="login-foot">
          <span>{setupRequired ? 'First-time setup' : 'Secure session · HttpOnly cookie'}</span>
          <a href="/">← Back to website</a>
        </div>
      </div>
    </div>
  );
}
