import { Link } from 'react-router-dom';
import { addressLine } from '../../shared/defaults';
import { mapsDirectionsUrl, telHref } from '../../shared/site';
import { useLang } from '../lib/i18n';
import { useSite } from '../lib/site-context';
import { ArrowUpRight, Clock, MapPin, Phone } from './icons';
import { BrandLogo } from './BrandLogo';

const SOCIAL_LABELS: Record<string, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  youtube: 'YouTube',
};

export function Footer() {
  const { settings, services } = useSite();
  const { t, pick } = useLang();
  const year = new Date().getFullYear();
  const socials = Object.entries(settings.social).filter(([, url]) => Boolean(url));

  return (
    <footer className="site-footer">
      <div className="shell">
        <div className="footer-grid">
          <div className="footer-col">
            <span className="brand">
              <BrandLogo />
            </span>
            <p style={{ maxWidth: '34ch' }}>{t('footer.blurb')}</p>
            <div className="footer-social">
              <a className="icon-btn" href={settings.googleProfileUrl} target="_blank" rel="noopener noreferrer" aria-label="Google Business Profile">
                <ArrowUpRight size={16} />
              </a>
              {socials.map(([key, url]) => (
                <a key={key} className="icon-btn" href={url} target="_blank" rel="noopener noreferrer" aria-label={SOCIAL_LABELS[key] ?? key}>
                  <ArrowUpRight size={16} />
                </a>
              ))}
            </div>
          </div>

          <div className="footer-col">
            <h4>{t('footer.explore')}</h4>
            <Link to="/about">{t('footer.about')}</Link>
            <Link to="/cars">{t('footer.usedCars')}</Link>
            <Link to="/sold">{t('footer.soldCars')}</Link>
            <Link to="/sell">{t('footer.sellYours')}</Link>
            <Link to="/services">{t('footer.serviceRepair')}</Link>
            <Link to="/contact">{t('footer.contactDir')}</Link>
          </div>

          <div className="footer-col">
            <h4>{t('footer.workshop')}</h4>
            {(services.length > 0 ? services : []).map((service) => (
              <Link key={service.id} to="/services">
                {service.title}
              </Link>
            ))}
            {services.length === 0 ? (
              <>
                <Link to="/services">{t('footer.servicing')}</Link>
                <Link to="/services">{t('footer.repairs')}</Link>
                <Link to="/services">{t('footer.maintenance')}</Link>
                <Link to="/services">{t('footer.breakdown')}</Link>
              </>
            ) : null}
          </div>

          <div className="footer-col">
            <h4>{t('footer.visit')}</h4>
            <p style={{ display: 'flex', gap: 8 }}>
              <MapPin size={16} style={{ flex: 'none', marginTop: 3, color: 'var(--accent)' }} />
              <span>{addressLine(settings)}</span>
            </p>
            <a href={telHref(settings.phone)} style={{ display: 'flex', gap: 8 }}>
              <Phone size={16} style={{ flex: 'none', marginTop: 3, color: 'var(--accent)' }} />
              <span>{settings.phone}</span>
            </a>
            <p style={{ display: 'flex', gap: 8 }}>
              <Clock size={16} style={{ flex: 'none', marginTop: 3, color: 'var(--accent)' }} />
              <span>{pick(settings.hours, pick('Open 24 hours', '24 घंटे खुला'))}</span>
            </p>
            <a href={mapsDirectionsUrl(settings.mapsQuery)} target="_blank" rel="noopener noreferrer">
              {t('common.directions')} →
            </a>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            © {year} {settings.businessName}. {t('footer.rights')}
          </span>
          <span>
            {settings.address.city}, {settings.address.state}
          </span>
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
