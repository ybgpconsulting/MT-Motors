import { Link, useLocation } from 'react-router-dom';
import { addressLine } from '../../shared/defaults';
import { mapsDirectionsUrl } from '../../shared/site';
import { useContact } from '../lib/contact';
import { useLang, type TKey } from '../lib/i18n';
import { useSite } from '../lib/site-context';
import { ArrowUpRight, Clock, MapPin, Phone, WhatsApp } from './icons';
import { BrandLogo } from './BrandLogo';

const SOCIAL_LABELS: Record<string, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  youtube: 'YouTube',
};

const PAGES: { label: TKey; href: string }[] = [
  { label: 'footer.usedCars', href: '/cars' },
  { label: 'footer.sellYours', href: '/sell' },
  { label: 'footer.soldCars', href: '/sold' },
  { label: 'footer.about', href: '/about' },
  { label: 'footer.contactDir', href: '/contact' },
  { label: 'footer.terms', href: '/terms' },
];

const DEFAULT_SERVICES: TKey[] = ['footer.servicing', 'footer.repairs', 'footer.maintenance', 'footer.breakdown'];

/** These pages already end with the address and the call buttons. */
const PAGES_WITH_CONTACT = ['/', '/contact'];

export function Footer() {
  const { pathname } = useLocation();
  const { settings, services } = useSite();
  const { t, pick, wa } = useLang();
  const contact = useContact();
  const call = contact.callAction();
  const whatsapp = contact.waAction(wa.general);
  const year = new Date().getFullYear();
  const profiles = [
    { label: 'Google', url: settings.googleProfileUrl },
    ...Object.entries(settings.social).map(([key, url]) => ({ label: SOCIAL_LABELS[key] ?? key, url })),
  ].filter((profile) => Boolean(profile.url));
  const workshop = services.length
    ? services.map((service) => ({ key: String(service.id), label: service.title }))
    : DEFAULT_SERVICES.map((key) => ({ key, label: t(key) }));

  return (
    <footer className="site-footer">
      <div className="shell">
        {PAGES_WITH_CONTACT.includes(pathname) ? null : (
          <section className="footer-visit" aria-labelledby="footer-visit-title">
            <div className="footer-visit__text">
              <span className="hours-pill">
                <Clock size={14} /> {pick(settings.hours, '24 घंटे खुला')}
              </span>
              <h2 id="footer-visit-title">{t('footer.visit')}</h2>
              <p>
                <MapPin size={18} />
                <span>{addressLine(settings)}</span>
              </p>
            </div>
            <div className="footer-visit__actions">
              <a className="btn btn--primary btn--lg" href={call.href} onClick={call.onClick}>
                <Phone size={18} /> {settings.phone}
              </a>
              <a className="btn btn--whatsapp btn--lg" href={whatsapp.href} target="_blank" rel="noopener noreferrer" onClick={whatsapp.onClick}>
                <WhatsApp size={18} /> {t('common.whatsapp')}
              </a>
              <a className="btn btn--ghost btn--lg" href={mapsDirectionsUrl(settings.mapsQuery)} target="_blank" rel="noopener noreferrer">
                <MapPin size={18} /> {t('common.directions')}
              </a>
            </div>
          </section>
        )}

        <div className="footer-grid">
          <div className="footer-brand">
            <Link className="brand" to="/" aria-label={settings.businessName}>
              <BrandLogo />
            </Link>
            <p>{t('footer.blurb')}</p>
            <ul className="footer-profiles">
              {profiles.map((profile) => (
                <li key={profile.label}>
                  <a href={profile.url} target="_blank" rel="noopener noreferrer">
                    {profile.label} <ArrowUpRight size={14} />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <nav className="footer-col" aria-labelledby="footer-explore">
            <h3 id="footer-explore">{t('footer.explore')}</h3>
            <ul>
              {PAGES.map((page) => (
                <li key={page.href}>
                  <Link to={page.href}>{t(page.label)}</Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav className="footer-col" aria-labelledby="footer-workshop">
            <h3 id="footer-workshop">{t('footer.workshop')}</h3>
            <ul>
              {workshop.map((item) => (
                <li key={item.key}>
                  <Link to="/services">{item.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="footer-bottom">
          <p>
            © {year} {settings.businessName}. {t('footer.rights')}
          </p>
          <a className="footer-cta" href="https://ybgp.in" target="_blank" rel="noopener noreferrer">
            <span className="footer-cta__copy">
              <strong>Looking to grow your business?</strong>
              <span>Designed and developed by YBGP</span>
            </span>
            <span className="footer-cta__mark" aria-hidden="true">
              <img src="/brand/ybgp-logo.png" alt="" />
            </span>
          </a>
        </div>
      </div>
    </footer>
  );
}
