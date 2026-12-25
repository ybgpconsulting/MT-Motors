import { useState } from 'react';
import { api } from '../../lib/api';
import { BrandLogo } from '../../components/BrandLogo';

export function AdminLogin({
  setupRequired,
  onAuthenticated,
}: {
  setupRequired: boolean;
  onAuthenticated: () => void;
}) {
  const [resetting, setResetting] = useState(false);
  /** Setup and reset both take the server's setup secret and a new password. */
  const withSecret = setupRequired || resetting;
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
      } else if (resetting) {
        await api.admin.resetPassword({ email, password, confirmPassword }, setupSecret);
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
        <img src="/img/hero-poster.jpg" alt="" />
      </div>
      <div className="login-card">
        <span className="brand">
          <BrandLogo />
        </span>

        <div>
          <h1>{setupRequired ? 'Create the administrator account' : resetting ? 'Reset the password' : 'Sign in'}</h1>
          <p>
            {setupRequired
              ? 'Enter the setup secret (ADMIN_SETUP_SECRET in the hosting settings), then create the administrator account. You will be asked to choose a new password after signing in.'
              : resetting
                ? 'Enter the setup secret (ADMIN_SETUP_SECRET in the hosting settings) and set a temporary password. You will change it after signing in.'
                : 'Manage the car inventory, services and site settings.'}
          </p>
        </div>

        {error ? (
          <div className="alert alert--error" role="alert">
            {error}
          </div>
        ) : null}

        <form onSubmit={submit}>
          {withSecret ? (
            <div className="field">
              <label htmlFor="admin-setup-secret">Setup secret</label>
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
              autoComplete={withSecret ? 'new-password' : 'current-password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={withSecret ? 10 : undefined}
              aria-invalid={Boolean(fields.password)}
            />
            {withSecret ? (
              <span className="field__hint">At least 10 characters. Use a passphrase you do not use elsewhere.</span>
            ) : null}
            {fields.password ? <span className="field__error">{fields.password}</span> : null}
          </div>

          {withSecret ? (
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
            {busy ? 'Please wait…' : setupRequired ? 'Create account' : resetting ? 'Set new password' : 'Sign in'}
          </button>
        </form>

        <div className="login-foot">
          {setupRequired ? (
            <span>First-time setup</span>
          ) : (
            <button
              type="button"
              className="btn btn--quiet btn--sm"
              onClick={() => {
                setResetting(!resetting);
                setPassword('');
                setError(null);
                setFields({});
              }}
            >
              {resetting ? 'Back to sign in' : 'Forgot password?'}
            </button>
          )}
          <a href="/">← Back to website</a>
        </div>
      </div>
    </div>
  );
}
