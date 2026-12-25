import { useEffect, useState } from 'react';
import type { Settings } from '../../../shared/types';
import { api } from '../../lib/api';
import { MediaUpload, PageHeader, ToastHost, useToast } from './admin-ui';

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

      {error ? <div className="alert alert--error">{error}</div> : null}

      <div className="stack" style={{ gap: 16 }}>
        <section className="form-section">
          <header>
            <h2>Business</h2>
            <p>These details appear on the website, in the footer and in structured data.</p>
          </header>
          <div className="form-grid form-grid--2">
            <div className="field">
              <label>Business name</label>
              <input className="input" value={settings.businessName} onChange={(e) => set('businessName', e.target.value)} />
            </div>
            <div className="field">
              <label>Tagline</label>
              <input className="input" value={settings.tagline} onChange={(e) => set('tagline', e.target.value)} />
            </div>
            <div className="field">
              <label>Phone (display)</label>
              <input className="input" value={settings.phone} onChange={(e) => set('phone', e.target.value)} />
              <span className="field__hint">Used for every tel: link across the site.</span>
            </div>
            <div className="field">
              <label>WhatsApp number</label>
              <input className="input" value={settings.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} />
              <span className="field__hint">Digits with country code, e.g. 919045335732.</span>
            </div>
            <div className="field">
              <label>Email (optional)</label>
              <input className="input" value={settings.email} onChange={(e) => set('email', e.target.value)} />
            </div>
            <div className="field">
              <label>Business hours</label>
              <input className="input" value={settings.hours} onChange={(e) => set('hours', e.target.value)} />
            </div>
          </div>
        </section>

        <section className="form-section">
          <header>
            <h2>Address &amp; map</h2>
          </header>
          <div className="form-grid form-grid--2">
            <div className="field">
              <label>Plus code</label>
              <input className="input" value={settings.address.plusCode} onChange={(e) => setNested('address', { plusCode: e.target.value })} />
            </div>
            <div className="field">
              <label>Street / landmark</label>
              <input className="input" value={settings.address.line1} onChange={(e) => setNested('address', { line1: e.target.value })} />
            </div>
            <div className="field">
              <label>Area</label>
              <input className="input" value={settings.address.area} onChange={(e) => setNested('address', { area: e.target.value })} />
            </div>
            <div className="field">
              <label>City</label>
              <input className="input" value={settings.address.city} onChange={(e) => setNested('address', { city: e.target.value })} />
            </div>
            <div className="field">
              <label>State</label>
              <input className="input" value={settings.address.state} onChange={(e) => setNested('address', { state: e.target.value })} />
            </div>
            <div className="field">
              <label>PIN code</label>
              <input className="input" value={settings.address.postalCode} onChange={(e) => setNested('address', { postalCode: e.target.value })} />
            </div>
            <div className="field form-grid__full">
              <label>Map search query</label>
              <input className="input" value={settings.mapsQuery} onChange={(e) => set('mapsQuery', e.target.value)} />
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
              <label>Google Business Profile</label>
              <input className="input" value={settings.googleProfileUrl} onChange={(e) => set('googleProfileUrl', e.target.value)} />
            </div>
            <div className="field">
              <label>Justdial listing</label>
              <input className="input" value={settings.justdialUrl} onChange={(e) => set('justdialUrl', e.target.value)} />
            </div>
            <div className="field">
              <label>Instagram</label>
              <input className="input" value={settings.social.instagram} onChange={(e) => setNested('social', { instagram: e.target.value })} />
            </div>
            <div className="field">
              <label>Facebook</label>
              <input className="input" value={settings.social.facebook} onChange={(e) => setNested('social', { facebook: e.target.value })} />
            </div>
            <div className="field">
              <label>YouTube</label>
              <input className="input" value={settings.social.youtube} onChange={(e) => setNested('social', { youtube: e.target.value })} />
            </div>
          </div>
        </section>

        <section className="form-section">
          <header>
            <h2>Homepage hero</h2>
            <p>The video is optional — the poster image is always shown and is what loads first on mobile.</p>
          </header>
          <div className="form-grid form-grid--2">
            <div className="field">
              <label>Headline</label>
              <input className="input" value={settings.hero.headline} onChange={(e) => setNested('hero', { headline: e.target.value })} />
            </div>
            <div className="field">
              <label>Highlighted line</label>
              <input className="input" value={settings.hero.highlight} onChange={(e) => setNested('hero', { highlight: e.target.value })} />
            </div>
            <div className="field form-grid__full">
              <label>Supporting text</label>
              <textarea
                className="textarea"
                rows={3}
                value={settings.hero.subheadline}
                onChange={(e) => setNested('hero', { subheadline: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Hero video URL (desktop)</label>
              <input
                className="input"
                value={settings.hero.videoUrl}
                onChange={(e) => setNested('hero', { videoUrl: e.target.value })}
                placeholder="https://…/hero.mp4"
              />
              <span className="field__hint">H.264 MP4, 6–12 seconds, under ~4 MB, no audio.</span>
            </div>
            <div className="field">
              <label>Hero video URL (mobile)</label>
              <input
                className="input"
                value={settings.hero.videoUrlMobile}
                onChange={(e) => setNested('hero', { videoUrlMobile: e.target.value })}
                placeholder="https://…/hero-mobile.mp4"
              />
            </div>
            <MediaUpload
              label="Poster image"
              value={settings.hero.posterUrl}
              onChange={(url) => setNested('hero', { posterUrl: url })}
              hint="Shown immediately, and used when video cannot play."
            />
            <MediaUpload
              label="Mobile poster image (optional)"
              value={settings.hero.posterMobileUrl}
              onChange={(url) => setNested('hero', { posterMobileUrl: url })}
            />
            <label className="switch form-grid__full">
              <input
                type="checkbox"
                checked={settings.hero.enabled}
                onChange={(e) => setNested('hero', { enabled: e.target.checked })}
              />
              <span className="switch__track" />
              <span>Show the cinematic hero</span>
            </label>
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
              <label>Text</label>
              <input
                className="input"
                value={settings.announcement.text}
                onChange={(e) => setNested('announcement', { text: e.target.value })}
                maxLength={160}
              />
            </div>
            <div className="field">
              <label>Link (optional)</label>
              <input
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
            <h2>Homepage banners</h2>
          </header>
          <div className="form-grid form-grid--2">
            <div className="field">
              <label>Sell banner heading</label>
              <input
                className="input"
                value={settings.sellBanner.heading}
                onChange={(e) => setNested('sellBanner', { heading: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Sell banner text</label>
              <input
                className="input"
                value={settings.sellBanner.body}
                onChange={(e) => setNested('sellBanner', { body: e.target.value })}
              />
            </div>
            <MediaUpload
              label="Sell banner image"
              value={settings.sellBanner.imageUrl}
              onChange={(url) => setNested('sellBanner', { imageUrl: url })}
            />
            <div className="field">
              <label>Service banner heading</label>
              <input
                className="input"
                value={settings.serviceBanner.heading}
                onChange={(e) => setNested('serviceBanner', { heading: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Service banner text</label>
              <input
                className="input"
                value={settings.serviceBanner.body}
                onChange={(e) => setNested('serviceBanner', { body: e.target.value })}
              />
            </div>
            <MediaUpload
              label="Service banner image"
              value={settings.serviceBanner.imageUrl}
              onChange={(url) => setNested('serviceBanner', { imageUrl: url })}
            />
          </div>
        </section>

        <section className="form-section">
          <header>
            <h2>Search &amp; sharing</h2>
            <p>Used for the homepage title, meta description and Open Graph image.</p>
          </header>
          <div className="form-grid form-grid--2">
            <div className="field form-grid__full">
              <label>Default page title</label>
              <input className="input" value={settings.seo.defaultTitle} onChange={(e) => setNested('seo', { defaultTitle: e.target.value })} maxLength={70} />
            </div>
            <div className="field form-grid__full">
              <label>Default meta description</label>
              <textarea
                className="textarea"
                rows={3}
                value={settings.seo.defaultDescription}
                onChange={(e) => setNested('seo', { defaultDescription: e.target.value })}
                maxLength={200}
              />
            </div>
            <div className="field">
              <label>Title suffix</label>
              <input className="input" value={settings.seo.titleSuffix} onChange={(e) => setNested('seo', { titleSuffix: e.target.value })} maxLength={60} />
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
              <label>Google reviews URL</label>
              <input className="input" value={settings.reviews.googleUrl} onChange={(e) => setNested('reviews', { googleUrl: e.target.value })} />
            </div>
            <div className="field">
              <label>Highlight colour</label>
              <div className="row" style={{ gap: 10 }}>
                <input
                  type="color"
                  value={settings.branding.accent}
                  onChange={(e) => setNested('branding', { accent: e.target.value })}
                  style={{ width: 48, height: 44, background: 'none', border: '1px solid var(--line)', borderRadius: 10 }}
                  aria-label="Highlight colour"
                />
                <input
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

      <ToastHost toast={toast} />
    </>
  );
}
