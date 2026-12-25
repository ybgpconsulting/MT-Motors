import { useEffect, useState } from 'react';
import type { Settings } from '../../../shared/types';
import { api } from '../../lib/api';
import type { ApiError } from '../../lib/api';
import { MediaUpload, PageHeader, ToastHost, useToast } from './admin-ui';

function PasswordSection({ notify }: { notify: (message: string, tone?: 'success' | 'error') => void }) {
  const blank = { currentPassword: '', password: '', confirmPassword: '' };
  const [state, setState] = useState(blank);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setFields({});
    try {
      await api.admin.changePassword(state);
      setState(blank);
      notify('Password changed. Other devices have been signed out.');
    } catch (err) {
      const typed = err as ApiError;
      setFields(typed.fields ?? {});
      notify(typed.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const inputs = [
    { key: 'currentPassword', label: 'Current password', autoComplete: 'current-password' },
    { key: 'password', label: 'New password (at least 10 characters)', autoComplete: 'new-password' },
    { key: 'confirmPassword', label: 'Confirm new password', autoComplete: 'new-password' },
  ] as const;

  return (
    <form className="form-section" style={{ marginTop: 16 }} onSubmit={submit}>
      <header>
        <h2>Password</h2>
        <p>Changing it signs out every other device.</p>
      </header>
      <div className="form-grid form-grid--2">
        {inputs.map(({ key, label, autoComplete }) => (
          <div className="field" key={key}>
            <label htmlFor={`pw-${key}`}>{label}</label>
            <input
              id={`pw-${key}`}
              className="input"
              type="password"
              autoComplete={autoComplete}
              value={state[key]}
              onChange={(event) => setState({ ...state, [key]: event.target.value })}
              required
              aria-invalid={Boolean(fields[key])}
            />
            {fields[key] ? <span className="field__error">{fields[key]}</span> : null}
          </div>
        ))}
      </div>
      <div className="row">
        <button type="submit" className="btn btn--primary btn--sm" disabled={busy}>
          {busy ? 'Saving…' : 'Change password'}
        </button>
      </div>
    </form>
  );
}

export function SettingsAdmin() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadKey, setLoadKey] = useState(0);
  const { toast, showToast } = useToast();

  useEffect(() => {
    let cancelled = false;
    setError(null);
    api.admin
      .settings()
      .then((payload) => {
        if (!cancelled) setSettings(payload.settings);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [loadKey]);

  if (!settings) {
    return error ? (
      <div className="stack">
        <div className="alert alert--error" role="alert">{error}</div>
        <button type="button" className="btn btn--primary btn--sm" onClick={() => setLoadKey((key) => key + 1)}>
          Try again
        </button>
      </div>
    ) : (
      <p className="admin-empty">Loading settings…</p>
    );
  }

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setSettings((current) => (current ? { ...current, [key]: value } : current));

  const setNested = <K extends keyof Settings>(key: K, patch: Partial<Settings[K]>) =>
    setSettings((current) =>
      current ? { ...current, [key]: { ...(current[key] as object), ...patch } } : current,
    );

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await api.admin.saveSettings(settings);
      setSettings(result.settings);
      showToast('Settings saved');
    } catch (err) {
      setError((err as Error).message);
      showToast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Settings"
        subtitle="Business details, homepage content, branding and search metadata."
        actions={
          <button type="button" className="btn btn--primary btn--sm" onClick={() => void save()} disabled={busy}>
            {busy ? 'Saving…' : 'Save settings'}
          </button>
        }
      />

      {error ? <div className="alert alert--error" role="alert">{error}</div> : null}

      <div className="stack" style={{ gap: 16 }}>
        <section className="form-section">
          <header>
            <h2>Business</h2>
            <p>These details appear on the website, in the footer and in structured data.</p>
          </header>
          <div className="form-grid form-grid--2">
            <div className="field">
              <label htmlFor="set-business-name">Business name</label>
              <input id="set-business-name" className="input" value={settings.businessName} onChange={(e) => set('businessName', e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="set-tagline">Tagline</label>
              <input id="set-tagline" className="input" value={settings.tagline} onChange={(e) => set('tagline', e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="set-phone-display">Phone (display)</label>
              <input id="set-phone-display" className="input" value={settings.phone} onChange={(e) => set('phone', e.target.value)} />
              <span className="field__hint">Used for every tel: link across the site.</span>
            </div>
            <div className="field">
              <label htmlFor="set-whatsapp-number">WhatsApp number</label>
              <input id="set-whatsapp-number" className="input" value={settings.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} />
              <span className="field__hint">Digits with country code, e.g. 919045335732.</span>
            </div>
            <div className="field">
              <label htmlFor="set-email-optional">Email (optional, shown on the Contact page)</label>
              <input id="set-email-optional" className="input" value={settings.email} onChange={(e) => set('email', e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="set-business-hours">Business hours</label>
              <input id="set-business-hours" className="input" value={settings.hours} onChange={(e) => set('hours', e.target.value)} />
            </div>
          </div>
        </section>

        <section className="form-section">
          <header>
            <h2>Address &amp; map</h2>
          </header>
          <div className="form-grid form-grid--2">
            <div className="field">
              <label htmlFor="set-plus-code">Plus code</label>
              <input id="set-plus-code" className="input" value={settings.address.plusCode} onChange={(e) => setNested('address', { plusCode: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="set-street-landmark">Street / landmark</label>
              <input id="set-street-landmark" className="input" value={settings.address.line1} onChange={(e) => setNested('address', { line1: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="set-area">Area</label>
              <input id="set-area" className="input" value={settings.address.area} onChange={(e) => setNested('address', { area: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="set-city">City</label>
              <input id="set-city" className="input" value={settings.address.city} onChange={(e) => setNested('address', { city: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="set-state">State</label>
              <input id="set-state" className="input" value={settings.address.state} onChange={(e) => setNested('address', { state: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="set-pin-code">PIN code</label>
              <input id="set-pin-code" className="input" value={settings.address.postalCode} onChange={(e) => setNested('address', { postalCode: e.target.value })} />
            </div>
            <div className="field form-grid__full">
              <label htmlFor="set-map-search-query">Map search query</label>
              <input id="set-map-search-query" className="input" value={settings.mapsQuery} onChange={(e) => set('mapsQuery', e.target.value)} />
              <span className="field__hint">Used for the embedded map and the “Get directions” link.</span>
            </div>
          </div>
        </section>

        <section className="form-section">
          <header>
            <h2>Links</h2>
          </header>
          <div className="form-grid form-grid--2">
            <div className="field">
              <label htmlFor="set-google-business-profile">Google Business Profile</label>
              <input id="set-google-business-profile" className="input" value={settings.googleProfileUrl} onChange={(e) => set('googleProfileUrl', e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="set-justdial-listing">Justdial listing</label>
              <input id="set-justdial-listing" className="input" value={settings.justdialUrl} onChange={(e) => set('justdialUrl', e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="set-instagram">Instagram</label>
              <input id="set-instagram" className="input" value={settings.social.instagram} onChange={(e) => setNested('social', { instagram: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="set-facebook">Facebook</label>
              <input id="set-facebook" className="input" value={settings.social.facebook} onChange={(e) => setNested('social', { facebook: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="set-youtube">YouTube</label>
              <input id="set-youtube" className="input" value={settings.social.youtube} onChange={(e) => setNested('social', { youtube: e.target.value })} />
            </div>
          </div>
        </section>

        <section className="form-section">
          <header>
            <h2>Homepage heading</h2>
            <p>Read by search engines and screen readers; the homepage itself opens with the car photos.</p>
          </header>
          <div className="form-grid form-grid--2">
            <div className="field">
              <label htmlFor="set-headline">Headline</label>
              <input id="set-headline" className="input" value={settings.hero.headline} onChange={(e) => setNested('hero', { headline: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="set-highlighted-line">Highlighted line</label>
              <input id="set-highlighted-line" className="input" value={settings.hero.highlight} onChange={(e) => setNested('hero', { highlight: e.target.value })} />
            </div>
          </div>
        </section>

        <section className="form-section">
          <header>
            <h2>Announcement</h2>
            <p>A slim strip above the navigation. Leave disabled when there is nothing to announce.</p>
          </header>
          <label className="switch">
            <input
              type="checkbox"
              checked={settings.announcement.enabled}
              onChange={(e) => setNested('announcement', { enabled: e.target.checked })}
            />
            <span className="switch__track" />
            <span>Show announcement</span>
          </label>
          <div className="form-grid form-grid--2">
            <div className="field">
              <label htmlFor="set-text">Text</label>
              <input id="set-text"
                className="input"
                value={settings.announcement.text}
                onChange={(e) => setNested('announcement', { text: e.target.value })}
                maxLength={160}
              />
            </div>
            <div className="field">
              <label htmlFor="set-link-optional">Link (optional)</label>
              <input id="set-link-optional"
                className="input"
                value={settings.announcement.href}
                onChange={(e) => setNested('announcement', { href: e.target.value })}
                placeholder="/cars"
              />
            </div>
          </div>
        </section>

        <section className="form-section">
          <header>
            <h2>Search &amp; sharing</h2>
            <p>Used for the homepage title, meta description and Open Graph image.</p>
          </header>
          <div className="form-grid form-grid--2">
            <div className="field form-grid__full">
              <label htmlFor="set-default-page-title">Default page title</label>
              <input id="set-default-page-title" className="input" value={settings.seo.defaultTitle} onChange={(e) => setNested('seo', { defaultTitle: e.target.value })} maxLength={70} />
            </div>
            <div className="field form-grid__full">
              <label htmlFor="set-default-meta-description">Default meta description</label>
              <textarea id="set-default-meta-description"
                className="textarea"
                rows={3}
                value={settings.seo.defaultDescription}
                onChange={(e) => setNested('seo', { defaultDescription: e.target.value })}
                maxLength={200}
              />
            </div>
            <div className="field">
              <label htmlFor="set-title-suffix">Title suffix</label>
              <input id="set-title-suffix" className="input" value={settings.seo.titleSuffix} onChange={(e) => setNested('seo', { titleSuffix: e.target.value })} maxLength={60} />
              <span className="field__hint">
                Appended to page titles that do not already contain it, e.g. “Used Cars for Sale in Baghpat — Second
                Hand Cars | {settings.seo.titleSuffix || settings.businessName}”. Leave empty to use the business name.
              </span>
            </div>
            <MediaUpload
              label="Social share image"
              value={settings.seo.ogImage}
              onChange={(url) => setNested('seo', { ogImage: url })}
              hint="1200×630 works best for WhatsApp and social previews."
            />
          </div>
        </section>

        <section className="form-section">
          <header>
            <h2>Google profile &amp; branding</h2>
          </header>
          <div className="form-grid form-grid--2">
            <div className="field">
              <label htmlFor="set-google-reviews-url">Google reviews URL</label>
              <input id="set-google-reviews-url" className="input" value={settings.reviews.googleUrl} onChange={(e) => setNested('reviews', { googleUrl: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="set-accent">Highlight colour</label>
              <div className="row" style={{ gap: 10 }}>
                <input
                  type="color"
                  value={settings.branding.accent}
                  onChange={(e) => setNested('branding', { accent: e.target.value })}
                  style={{ width: 48, height: 44, background: 'none', border: '1px solid var(--line)', borderRadius: 10 }}
                  aria-label="Highlight colour"
                />
                <input
                  id="set-accent"
                  className="input"
                  value={settings.branding.accent}
                  onChange={(e) => setNested('branding', { accent: e.target.value })}
                  style={{ maxWidth: 140 }}
                />
              </div>
            </div>
          </div>
        </section>

        <div className="form-footer">
          <span className="form-footer__meta">Changes are live for all visitors as soon as you save.</span>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => void save()} disabled={busy}>
            {busy ? 'Saving…' : 'Save settings'}
          </button>
        </div>
      </div>

      <PasswordSection notify={showToast} />

      <ToastHost toast={toast} />
    </>
  );
}
