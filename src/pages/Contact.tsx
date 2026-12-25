import { Link } from 'react-router-dom';
import { pageMeta } from '../../shared/meta';
import { mapsDirectionsUrl, mapsEmbedUrl } from '../../shared/site';
import { addressLine } from '../../shared/defaults';
import { Clock, MapPin, Phone, WhatsApp } from '../components/icons';
import { useContact } from '../lib/contact';
import { useLang } from '../lib/i18n';
import { useSite } from '../lib/site-context';
import { usePageMeta } from '../lib/usePageMeta';

export function Contact() {
  const { settings } = useSite();
  const contact = useContact();
  const { t, pick, wa } = useLang();
  const whatsapp = contact.waAction(wa.general);
  const call = contact.callAction();

  usePageMeta(pageMeta('/contact', settings, window.location.origin));

  return (
    <>
      <section className="page-head">
        <div className="shell">
          <h1>{t('ct.h1')}</h1>
          <p>{t('ct.lede')}</p>
          <div className="contact-hero-actions">
            <a className="btn btn--primary btn--lg" href={call.href} onClick={call.onClick}>
              <Phone size={18} /> {settings.phone}
            </a>
            <a className="btn btn--whatsapp btn--lg" href={whatsapp.href} target="_blank" rel="noopener noreferrer" onClick={whatsapp.onClick}>
              <WhatsApp size={18} /> {t('common.whatsapp')}
            </a>
            <span className="hours-pill">
              <Clock size={14} /> {pick(settings.hours, '24 घंटे खुला')}
            </span>
          </div>
        </div>
      </section>

      <section className="section section--tight">
        <div className="shell">
          <div className="contact-grid">
            <div className="contact-card">
              <div className="contact-list">
                <div className="contact-list__item">
                  <MapPin size={18} />
                  <div>
                    <div className="contact-list__label">{t('common.address')}</div>
                    <div className="contact-list__value">
                      <strong style={{ color: 'var(--text)' }}>{settings.businessName}</strong>
                      <br />
                      {addressLine(settings)}
                    </div>
                  </div>
                </div>
                <div className="contact-list__item">
                  <Phone size={18} />
                  <div>
                    <div className="contact-list__label">{t('common.phone')}</div>
                    <div className="contact-list__value">
                      <a href={call.href} onClick={call.onClick}>
                        {settings.phone}
                      </a>
                    </div>
                  </div>
                </div>
                <div className="contact-list__item">
                  <Clock size={18} />
                  <div>
                    <div className="contact-list__label">{t('common.hours')}</div>
                    <div className="contact-list__value">{pick(settings.hours, '24 घंटे खुला')}</div>
                  </div>
                </div>
                <div className="contact-list__item">
                  <WhatsApp size={18} />
                  <div>
                    <div className="contact-list__label">{t('ct.whatsappLabel')}</div>
                    <div className="contact-list__value">
                      <a href={whatsapp.href} target="_blank" rel="noopener noreferrer" onClick={whatsapp.onClick}>
                        {t('ct.messageUs')}
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              {settings.email ? (
                <p>
                  <span className="contact-list__label">{t('common.email')}</span>{' '}
                  <a href={`mailto:${settings.email}`}>{settings.email}</a>
                </p>
              ) : null}

              <div className="row">
                <a className="btn btn--ghost" href={mapsDirectionsUrl(settings.mapsQuery)} target="_blank" rel="noopener noreferrer">
                  {t('common.directions')}
                </a>
                <a className="btn btn--ghost" href={settings.googleProfileUrl} target="_blank" rel="noopener noreferrer">
                  {t('ct.google')}
                </a>
              </div>

              <p className="tiny muted">{t('ct.note')}</p>
            </div>

            <div className="map-frame">
              <iframe
                src={mapsEmbedUrl(settings.mapsQuery)}
                title={`Map showing ${settings.businessName} in ${settings.address.city}`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
              <div className="map-overlay">
                <span className="tiny">
                  {settings.address.plusCode} · {settings.address.area}
                </span>
                <a className="link-arrow" href={mapsDirectionsUrl(settings.mapsQuery)} target="_blank" rel="noopener noreferrer">
                  {t('common.directions')}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section section--tight">
        <div className="shell">
          <div className="value-grid">
            <div className="value-item">
              <h3>{t('ct.buyTitle')}</h3>
              <p>{t('ct.buyText')}</p>
              <Link className="link-arrow" to="/cars">
                {t('ct.buyLink')}
              </Link>
            </div>
            <div className="value-item">
              <h3>{t('ct.sellTitle')}</h3>
              <p>{t('ct.sellText')}</p>
              <Link className="link-arrow" to="/sell">
                {t('ct.sellLink')}
              </Link>
            </div>
            <div className="value-item">
              <h3>{t('ct.serviceTitle')}</h3>
              <p>{t('ct.serviceText')}</p>
              <Link className="link-arrow" to="/services">
                {t('ct.serviceLink')}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
