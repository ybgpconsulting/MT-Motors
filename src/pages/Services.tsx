import { pageMeta } from '../../shared/meta';
import { Reveal } from '../components/Reveal';
import { EmptyState } from '../components/ui';
import { Check, Clock, Phone, WhatsApp } from '../components/icons';
import { useContact } from '../lib/contact';
import { useLang } from '../lib/i18n';
import { useSite } from '../lib/site-context';
import { usePageMeta } from '../lib/usePageMeta';

export function Services() {
  const { settings, services, error } = useSite();
  const contact = useContact();
  const { t, pick, wa } = useLang();
  const waRepair = contact.waAction(wa.repair());
  const waBreakdown = contact.waAction(wa.breakdown);
  const call = contact.callAction();

  usePageMeta(pageMeta('/services', settings, window.location.origin));

  return (
    <>
      <section className="page-head">
        <div className="shell">
          <h1>{t('svc.h1')}</h1>
          <p>{t('svc.lede')}</p>
          <div className="contact-hero-actions">
            <a className="btn btn--primary btn--lg" href={call.href} onClick={call.onClick}>
              <Phone size={18} /> {t('common.call')}
            </a>
            <a className="btn btn--whatsapp btn--lg" href={waRepair.href} target="_blank" rel="noopener noreferrer" onClick={waRepair.onClick}>
              <WhatsApp size={18} /> {t('svc.enquiry')}
            </a>
            <span className="hours-pill">
              <Clock size={14} /> {pick(settings.hours, '24 घंटे खुला')}
            </span>
          </div>
        </div>
      </section>

      <section className="section section--tight">
        <div className="shell">
          {error ? (
            <EmptyState
              title={t('common.siteDataError')}
              actions={
                <a className="btn btn--primary" href={call.href} onClick={call.onClick}>
                  <Phone size={17} /> {settings.phone}
                </a>
              }
            />
          ) : services.length === 0 ? (
            <EmptyState
              title={t('svc.emptyTitle')}
              actions={
                <a className="btn btn--primary" href={call.href} onClick={call.onClick}>
                  <Phone size={17} /> {settings.phone}
                </a>
              }
            >
              {t('svc.emptyText')}
            </EmptyState>
          ) : (
            services.map((service) => (
              <Reveal key={service.id}>
                <article className="service-block">
                  <div className="service-block__media">
                    {service.imageUrl ? (
                      <img
                        src={service.imageUrl}
                        alt={service.title}
                        loading="lazy"
                        decoding="async"
                        width={1184}
                        height={880}
                      />
                    ) : null}
                  </div>
                  <div className="service-block__body">
                    <span className="eyebrow">{t('svc.workshop')}</span>
                    <h2>{service.title}</h2>
                    <p>{service.description || service.summary}</p>
                    <div className="service-block__actions">
                      <a className="btn btn--ghost" href={call.href} onClick={call.onClick}>
                        <Phone size={16} /> {t('common.call')}
                      </a>
                      <a
                        className="btn btn--whatsapp"
                        href={contact.waAction(wa.repair(service.title)).href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={contact.waAction(wa.repair(service.title)).onClick}
                      >
                        <WhatsApp size={16} /> {t('svc.enquiry')}
                      </a>
                    </div>
                  </div>
                </article>
              </Reveal>
            ))
          )}
        </div>
      </section>

      <section className="shell">
        <div className="breakdown-banner">
          <img src="/img/breakdown.jpg" alt="" loading="lazy" decoding="async" width={1184} height={880} />
          <span className="eyebrow">{t('svc.breakdownEyebrow')}</span>
          <h2>{t('svc.breakdownTitle')}</h2>
          <p>{t('svc.breakdownText')}</p>
          <div className="breakdown-call">
            <a className="btn btn--primary btn--lg" href={call.href} onClick={call.onClick}>
              <Phone size={18} /> {t('svc.callHelp')}
            </a>
            <span className="breakdown-call__number">{settings.phone}</span>
          </div>
          <div className="row">
            <a className="btn btn--whatsapp" href={waBreakdown.href} target="_blank" rel="noopener noreferrer" onClick={waBreakdown.onClick}>
              <WhatsApp size={17} /> {t('svc.waBreakdown')}
            </a>
          </div>
          <span className="tiny muted" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Check size={14} /> {t('svc.open24')}
          </span>
        </div>
      </section>
    </>
  );
}
