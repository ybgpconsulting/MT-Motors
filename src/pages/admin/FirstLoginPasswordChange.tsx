import { useState } from 'react';
import { api } from '../../lib/api';
import { BrandLogo } from '../../components/BrandLogo';
import type { ApiError } from '../../lib/api';

const passwordFields = [
  {
    id: 'current-password',
    name: 'currentPassword',
    label: 'Temporary password',
    autoComplete: 'current-password',
  },
  { id: 'new-password', name: 'password', label: 'New password', autoComplete: 'new-password' },
  {
    id: 'confirm-password',
    name: 'confirmPassword',
    label: 'Confirm new password',
    autoComplete: 'new-password',
  },
] as const;

export function FirstLoginPasswordChange({
  email,
  onComplete,
}: {
  email: string;
  onComplete: () => void;
}) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setFields({});
    try {
      await api.admin.changePassword({ currentPassword, password, confirmPassword });
      onComplete();
    } catch (err) {
      const typed = err as ApiError;
      setError(typed.message);
      setFields(typed.fields ?? {});
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-shell">
      <div className="login-card">
        <span className="brand">
          <BrandLogo />
        </span>
        <div>
          <h1>Change your temporary password</h1>
          <p>Choose a new password for {email} before continuing to the dashboard.</p>
        </div>

        {error ? (
          <div className="alert alert--error" role="alert">
            {error}
          </div>
        ) : null}

        <form onSubmit={submit}>
          {passwordFields.map((field) => (
            <div className="field" key={field.id}>
              <label htmlFor={field.id}>{field.label}</label>
              <input
                id={field.id}
                className="input"
                type="password"
                autoComplete={field.autoComplete}
                value={
                  field.name === 'currentPassword'
                    ? currentPassword
                    : field.name === 'password'
                      ? password
                      : confirmPassword
                }
                onChange={(event) => {
                  const value = event.target.value;
                  if (field.name === 'currentPassword') setCurrentPassword(value);
                  else if (field.name === 'password') setPassword(value);
                  else setConfirmPassword(value);
                }}
                required
                minLength={field.name === 'currentPassword' ? undefined : 10}
                aria-invalid={Boolean(fields[field.name])}
              />
              {fields[field.name] ? <span className="field__error">{fields[field.name]}</span> : null}
            </div>
          ))}

          <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
            {busy ? 'Please wait…' : 'Set new password'}
          </button>
        </form>
      </div>
    </div>
  );
}
