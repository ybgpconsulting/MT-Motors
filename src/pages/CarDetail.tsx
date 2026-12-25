import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Car } from '../../shared/types';
import { carName, formatKm, formatPrice } from '../../shared/site';
import { carMeta } from '../../shared/meta';
import { Reveal } from '../components/Reveal';
import { EmptyState } from '../components/ui';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Close,
  MapPin,
  Phone,
  Shield,
  WhatsApp,
} from '../components/icons';
import { api } from '../lib/api';
import { initialData, isInitialDataFresh } from '../lib/initial-data';
import { useDialog } from '../lib/useDialog';
import { useContact } from '../lib/contact';
import type { TKey } from '../lib/i18n';
import { useLang } from '../lib/i18n';
import { useSite } from '../lib/site-context';
import { usePageMeta } from '../lib/usePageMeta';

const STATUS_KEY: Record<Car['status'], TKey> = {
  available: 'status.available',
  reserved: 'status.reserved',
  sold: 'status.sold',
  inactive: 'status.inactive',
};

export function CarDetail() {
  const { slug } = useParams<{ slug: string }>();
  const { settings } = useSite();
  const contact = useContact();
  const { t, pick, wa } = useLang();
  const embedded = initialData.car?.slug === slug ? (initialData.car ?? null) : null;
  const [car, setCar] = useState<Car | null>(embedded);
  const [loading, setLoading] = useState(!embedded);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [index, setIndex] = useState(0);
  const [lightbox, setLightbox] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    setCar(embedded);
    setLoading(!embedded);
    setNotFound(false);
    setLoadError(false);
    setIndex(0);
    if (embedded && isInitialDataFresh()) return;
    api
      .car(slug)
      .then((payload) => {
        if (!cancelled) setCar(payload.car);
      })
      .catch((error: Error & { status?: number }) => {
        if (!cancelled) {
          if (error.status === 404) {
            setCar(null);
            setNotFound(true);
          } else if (!embedded) setLoadError(true);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, reloadKey]);

  const meta = car ? carMeta(car, settings, window.location.origin) : null;

  usePageMeta({
    title: meta?.title ?? `Car listing | ${settings.businessName}`,
    description: meta?.description ?? settings.seo.defaultDescription,
    canonical: meta?.canonical,
    noindex: notFound || meta?.noindex,
    ogImage: meta?.ogImage,
    ogImageAlt: meta?.ogImageAlt,
  });

  const images = car?.images ?? [];
  const lightboxRef = useDialog<HTMLDivElement>(lightbox, () => setLightbox(false));

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') setIndex((current) => (current + 1) % Math.max(images.length, 1));
      if (event.key === 'ArrowLeft')
        setIndex((current) => (current - 1 + Math.max(images.length, 1)) % Math.max(images.length, 1));
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [lightbox, images.length]);

  if (loading) {
    return (
      <section className="section">
        <div className="shell">
          <div className="skeleton" style={{ height: 380, marginBottom: 18 }} />
          <div className="skeleton skeleton--line" style={{ width: '40%', marginBottom: 12 }} />
          <div className="skeleton skeleton--line" style={{ width: '65%' }} />
        </div>
      </section>
    );
  }

  if (notFound || !car) {
    if (loadError) {
      return (
        <section className="section">
          <div className="shell">
            <EmptyState
              title={t('cd.loadError')}
              actions={
                <>
                  <button type="button" className="btn btn--primary" onClick={() => setReloadKey((key) => key + 1)}>
                    {t('common.retry')}
                  </button>
                  <Link className="btn btn--ghost" to="/cars">
                    {t('cd.browse')}
                  </Link>
                </>
              }
            />
          </div>
        </section>
      );
    }
    return (
      <section className="section">
        <div className="shell">
          <EmptyState
            title={t('cd.missingTitle')}
            actions={
              <>
                <Link className="btn btn--primary" to="/cars">
                  {t('cd.browse')}
                </Link>
                <a className="btn btn--ghost" href={contact.tel} onClick={contact.callAction().onClick}>
                  <Phone size={16} /> {settings.phone}
                </a>
              </>
            }
          >
            {t('cd.missingText')}
          </EmptyState>
        </div>
      </section>
    );
  }

  const name = carName(car);
  const url = `${window.location.origin}/cars/${car.slug}`;
  const whatsapp = contact.waAction(wa.carEnquiry(name, url), car.slug);
  const call = contact.callAction(car.slug);

  const specs: { label: TKey; value: string }[] = [
    car.registrationYear ? { label: 'cd.regYear', value: String(car.registrationYear) } : null,
    car.manufacturingYear && car.manufacturingYear !== car.registrationYear
      ? { label: 'cd.manufactured', value: String(car.manufacturingYear) }
      : null,
    car.fuelType ? { label: 'cd.fuel', value: car.fuelType } : null,
    car.transmission ? { label: 'cd.transmission', value: car.transmission } : null,
    car.kilometers !== null ? { label: 'cd.km', value: formatKm(car.kilometers) } : null,
    car.ownership ? { label: 'cd.ownership', value: car.ownership } : null,
    car.bodyType ? { label: 'cd.body', value: car.bodyType } : null,
    car.color ? { label: 'cd.color', value: car.color } : null,
    car.registrationState ? { label: 'cd.state', value: car.registrationState } : null,
    car.engineDetails ? { label: 'cd.engine', value: car.engineDetails } : null,
    car.condition ? { label: 'cd.condition', value: car.condition } : null,
    car.location ? { label: 'cd.location', value: car.location } : null,
  ].filter((item): item is { label: TKey; value: string } => item !== null);

  const current = images[index] ?? images[0];

  return (
    <>
      <section className="section section--tight">
        <div className="shell">
          <div className="car-detail">
            <div className="car-detail__main">
              <div className="gallery">
                <button
                  type="button"
                  className="gallery__main"
                  onClick={() => setLightbox(true)}
                  disabled={images.length === 0}
                  aria-label={images.length ? t('cd.gallery') : t('cd.noPhotos')}
                >
                  {current ? (
                    <img
                      src={current.url}
                      alt={current.alt || `${name} — photo ${index + 1}`}
                      width={current.width ?? 1200}
                      height={current.height ?? 750}
                      fetchPriority="high"
                    />
                  ) : (
                    <div className="car-card__placeholder">{t('card.photosSoon')}</div>
                  )}
                </button>
                {images.length > 1 ? (
                  <div className="gallery__thumbs" role="group" aria-label={t('common.photos')}>
                    {images.map((image, i) => (
                      <button
                        key={image.id}
                        type="button"
                        aria-pressed={i === index}
                        className={`gallery__thumb ${i === index ? 'is-active' : ''}`.trim()}
                        onClick={() => setIndex(i)}
                      >
                        <img src={image.url} alt={image.alt || `${name} thumbnail ${i + 1}`} loading="lazy" />
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>

            <aside className="car-summary">
              <div className="stack" style={{ gap: 10 }}>
                <span className={`badge badge--${car.status}`}>{t(STATUS_KEY[car.status])}</span>
                <h1 style={{ fontSize: 'clamp(1.7rem, 3vw, 2.2rem)', letterSpacing: '-0.03em' }}>{name}</h1>
              </div>

              <div className="price-block">
                <span className="price-block__value">{formatPrice(car.price)}</span>
                <span className="price-block__note">
                  {car.price === null
                    ? t('cd.priceOnRequest')
                    : car.priceNegotiable
                      ? t('cd.negotiable')
                      : t('cd.asking')}
                </span>
              </div>

              {car.status === 'sold' ? <div className="alert alert--info">{t('cd.soldNote')}</div> : null}
              {car.status === 'reserved' ? <div className="alert alert--info">{t('cd.reservedNote')}</div> : null}

              <div className="car-actions">
                <a className="btn btn--whatsapp btn--lg" href={whatsapp.href} target="_blank" rel="noopener noreferrer" onClick={whatsapp.onClick}>
                  <WhatsApp size={19} /> {t('cd.enquiry')}
                </a>
                <a className="btn btn--primary btn--lg" href={call.href} onClick={call.onClick}>
                  <Phone size={18} /> {t('common.call')}
                </a>
              </div>

              <div className="assurance">
                <span className="assurance__item">
                  <Shield size={15} />
                  <span>{t('cd.assurance1')}</span>
                </span>
                <span className="assurance__item">
                  <Check size={15} />
                  <span>{t('cd.assurance2')}</span>
                </span>
                <span className="assurance__item">
                  <MapPin size={15} />
                  <span>
                    {settings.address.plusCode}, {settings.address.line1}, {settings.address.area}
                  </span>
                </span>
              </div>
            </aside>

            <div className="car-detail__content">
              <div className="detail-section">
                <h2>{t('cd.overview')}</h2>
                <dl className="spec-grid">
                  {specs.map((spec) => (
                    <div className="spec" key={spec.label}>
                      <dt>{t(spec.label)}</dt>
                      <dd>{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              {car.description ? (
                <Reveal>
                  <div className="detail-section">
                    <h2>{t('cd.description')}</h2>
                    <p>{car.description}</p>
                  </div>
                </Reveal>
              ) : null}

              {car.features.length > 0 ? (
                <Reveal>
                  <div className="detail-section">
                    <h2>{t('cd.features')}</h2>
                    <ul className="feature-list">
                      {car.features.map((feature) => (
                        <li key={feature}>{feature}</li>
                      ))}
                    </ul>
                  </div>
                </Reveal>
              ) : null}

              <Reveal>
                <div className="detail-section">
                  <h2>{t('cd.interested')}</h2>
                  <p>
                    {pick(
                      `Message MT Motors on WhatsApp or call ${settings.phone}. Mention the ${name} and we will share the latest price and availability.`,
                      `व्हाट्सएप पर मैसेज करें या ${settings.phone} पर कॉल करें। “${name}” बोलें, हम ताज़ा कीमत और उपलब्धता बताएँगे।`,
                    )}
                  </p>
                  <div className="row">
                    <a className="btn btn--whatsapp" href={whatsapp.href} target="_blank" rel="noopener noreferrer" onClick={whatsapp.onClick}>
                      <WhatsApp size={17} /> {t('cd.enquiry')}
                    </a>
                    <Link className="btn btn--ghost" to="/cars">
                      {t('cd.otherCars')}
                    </Link>
                  </div>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {lightbox && current ? (
        <div className="lightbox" ref={lightboxRef} role="dialog" aria-modal="true" aria-label={`${name} — ${t('common.photos')}`}>
          <div className="lightbox__bar">
            <span>
              {name} · {index + 1} / {images.length}
            </span>
            <button type="button" className="icon-btn" onClick={() => setLightbox(false)} aria-label={t('common.close')}>
              <Close size={18} />
            </button>
          </div>
          <div className="lightbox__stage">
            <img src={current.url} alt={current.alt || `${name} — photo ${index + 1}`} />
          </div>
          {images.length > 1 ? <div className="lightbox__nav">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setIndex((i) => (i - 1 + images.length) % images.length)}
              aria-label={t('home.galleryPrevious')}
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setIndex((i) => (i + 1) % images.length)}
              aria-label={t('home.galleryNext')}
            >
              <ChevronRight size={20} />
            </button>
          </div> : null}
        </div>
      ) : null}
    </>
  );
}
