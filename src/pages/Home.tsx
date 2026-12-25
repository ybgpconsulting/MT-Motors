import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { formatNumber, mapsDirectionsUrl, mapsEmbedUrl } from '../../shared/site';
import { addressLine } from '../../shared/defaults';
import type { GoogleReviewsResponse } from '../../shared/types';
import { CarCard } from '../components/CarCard';
import { HomePhotoCarousel } from '../components/HomePhotoCarousel';
import { Reveal } from '../components/Reveal';
import { CardSkeletons, EmptyState } from '../components/ui';
import {
  ArrowRight,
  Clock,
  MapPin,
  Phone,
  Search,
  Star,
  StarRating,
  WhatsApp,
} from '../components/icons';
import { BUDGETS, budgetSearch } from '../lib/budgets';
import { useContact } from '../lib/contact';
import { useLang } from '../lib/i18n';
import { api } from '../lib/api';
import { useSite } from '../lib/site-context';
import { usePageMeta } from '../lib/usePageMeta';

export function Home() {
  const { settings, featured, inventory, loading, error: siteError } = useSite();
  const { t, pick, wa } = useLang();
  const contact = useContact();
  const navigate = useNavigate();
  const [googleReviews, setGoogleReviews] = useState<GoogleReviewsResponse | null>(null);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewsError, setReviewsError] = useState(false);
  const reviewsSection = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = reviewsSection.current;
    if (!section) return;

    let cancelled = false;
    let observer: IntersectionObserver | null = null;
    const loadReviews = () => {
      observer?.disconnect();
      api
        .googleReviews()
        .then((response) => {
          if (!cancelled) setGoogleReviews(response);
        })
        .catch(() => {
          if (!cancelled) setReviewsError(true);
        })
        .finally(() => {
          if (!cancelled) setReviewsLoading(false);
        });
    };

    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting) loadReviews();
        },
        { rootMargin: '240px' },
      );
      observer.observe(section);
    } else {
      loadReviews();
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, []);

  usePageMeta({
    title: settings.seo.defaultTitle,
    description: settings.seo.defaultDescription,
    canonical: `${window.location.origin}/`,
    ogImage: settings.seo.ogImage,
  });

  const waGeneral = contact.waAction(wa.general);
  const call = contact.callAction();
  const reviewCount = googleReviews?.totalReviews ?? 0;
  const reviewRating = googleReviews?.rating ?? null;
  const reviewCards = googleReviews?.reviews ?? [];
  const googleMapsUrl = googleReviews?.googleMapsUri ?? settings.reviews.googleUrl;

  return (
    <>
      <section className="home-hero">
        <div className="shell home-hero__grid">
          <div className="home-hero__copy">
            <h1>
              {pick(settings.hero.headline, t('home.headline'))}{' '}
              <span>{pick(settings.hero.highlight, t('home.highlight'))}</span>
            </h1>
            <form
              className="search-bar"
              role="search"
              action="/cars"
              method="get"
              toolname="search_cars"
              tooldescription="Search MT Motors' public vehicle inventory by keyword."
              onSubmit={(event) => {
                event.preventDefault();
                const query = String(new FormData(event.currentTarget).get('q') ?? '').trim();
                navigate(query ? `/cars?q=${encodeURIComponent(query)}` : '/cars');
              }}
            >
              <Search size={20} />
              <input type="search" name="q" placeholder={t('cars.search')} aria-label={t('cars.search')} enterKeyHint="search" />
              <button type="submit" className="btn btn--primary btn--sm">
                {t('home.search')}
              </button>
            </form>
            <nav className="chip-rail" aria-label={t('cars.budget')}>
              {BUDGETS.filter((budget) => budget.min || budget.max).map((budget) => (
                <Link className="chip" key={budget.key} to={`/cars${budgetSearch(budget)}`}>
                  {t(budget.label)}
                </Link>
              ))}
            </nav>
          </div>
          <section className="home-hero__photos" aria-label={t('home.galleryLabel')}>
            <HomePhotoCarousel />
          </section>
        </div>
      </section>

      <section className="section" id="featured" aria-labelledby="featured-title">
        <div className="shell">
          <div className="section-head">
            <h2 className="h2" id="featured-title">
              {t('home.featuredTitle')}
            </h2>
            <Link className="link-arrow" to="/cars">
              {t('home.viewAllCars')} <ArrowRight size={16} />
            </Link>
          </div>

          {siteError && !loading ? (
            <EmptyState
              title={t('common.siteDataError')}
              actions={
                <a className="btn btn--primary" href={call.href} onClick={call.onClick}>
                  {t('common.call')}
                </a>
              }
            >
              {t('cars.loadError', { phone: settings.phone })}
            </EmptyState>
          ) : loading && featured.length === 0 ? (
            <CardSkeletons count={3} />
          ) : featured.length > 0 ? (
            <ul className="car-rail">
              {featured.map((car) => (
                <li key={car.id}>
                  <CarCard car={car} />
                </li>
              ))}
            </ul>
          ) : (
            <Reveal>
              <EmptyState
                title={inventory.total > 0 ? t('home.emptyFeatured') : t('home.emptyStock')}
                actions={
                  <>
                    {inventory.total > 0 ? (
                      <Link className="btn btn--primary" to="/cars">
                        {t('home.browseAll')}
                      </Link>
                    ) : null}
                    <a className="btn btn--whatsapp" href={waGeneral.href} target="_blank" rel="noopener noreferrer" onClick={waGeneral.onClick}>
                      <WhatsApp size={17} /> {t('home.askAvailable')}
                    </a>
                  </>
                }
              >
                {t('home.emptyText')}
              </EmptyState>
            </Reveal>
          )}
          {featured.length > 0 ? (
            <a className="ask-bar" href={waGeneral.href} target="_blank" rel="noopener noreferrer" onClick={waGeneral.onClick}>
              <WhatsApp size={18} /> {t('home.askBar')}
            </a>
          ) : null}
        </div>
      </section>

      <section className="section" aria-label={t('home.moreLabel')}>
        <div className="shell">
          <div className="promo-grid">
            <Link className="promo" to="/sell">
              <img src="/img/category-sell.jpg" alt="" loading="lazy" decoding="async" width={1184} height={880} />
              <span className="promo__text">
                <strong>{t('footer.sellYours')}</strong>
                <span>{t('ct.sellText')}</span>
              </span>
              <span className="promo__go">
                <ArrowRight size={18} />
              </span>
            </Link>
            <Link className="promo" to="/services">
              <img src="/img/category-service.jpg" alt="" loading="lazy" decoding="async" width={1184} height={880} />
              <span className="promo__text">
                <strong>{t('footer.serviceRepair')}</strong>
                <span>{t('ct.serviceText')}</span>
              </span>
              <span className="promo__go">
                <ArrowRight size={18} />
              </span>
            </Link>
          </div>
        </div>
      </section>

      <section
        className="section"
        aria-labelledby="reviews-title"
        ref={reviewsSection}
      >
        <div className="shell">
          <Reveal>
            <div className="review-head">
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div className="stack" style={{ gap: 8 }}>
                  <h2 className="h2" id="reviews-title">
                    {reviewCount > 0
                      ? t('home.reviewsTitle', { count: formatNumber(reviewCount) })
                      : t('home.reviewsFallback')}
                  </h2>
                  {reviewCount > 0 ? (
                    <p className="lede" style={{ fontSize: '0.95rem' }}>
                      {reviewRating !== null ? (
                        <span className="review-summary">
                          <span className="review-summary__rating">
                            <Star size={16} /> {reviewRating.toFixed(1)}
                          </span>
                          <span>{t('home.reviewsText')}</span>
                        </span>
                      ) : (
                        t('home.reviewsText')
                      )}
                    </p>
                  ) : null}
                </div>
                {reviewCards.length ? (
                  <a
                    className="btn btn--ghost"
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t('home.viewReviews')} <ArrowRight size={16} />
                  </a>
                ) : null}
              </div>
              <a
                className="google-maps-attribution"
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                translate="no"
              >
                Google Maps
              </a>
            </div>
          </Reveal>
          <div>
            {reviewCards.length > 0 ? (
              <div className="review-grid">
                {reviewCards.map((review) => (
                  <article className="review-card" key={review.id}>
                    <div className="review-card__meta">
                      <StarRating value={review.rating} />
                      {review.relativeTime ? <span>{review.relativeTime}</span> : null}
                    </div>
                    {review.text ? <p>{review.text}</p> : null}
                    <div className="review-card__author">
                      {review.authorUrl ? (
                        <a href={review.authorUrl} target="_blank" rel="noopener noreferrer">
                          {review.author}
                        </a>
                      ) : (
                        <span>{review.author}</span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="review-map-fallback" role="status">
                <p>
                  {reviewsLoading
                    ? t('home.reviewsLoading')
                    : reviewsError
                      ? t('home.reviewsError')
                      : t('home.reviewsEmpty')}
                </p>
                <a
                  className="btn btn--primary"
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t('home.viewReviews')} <ArrowRight size={16} />
                </a>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="location-title">
        <div className="shell">
          <Reveal>
            <div className="section-head">
              <h2 className="h2" id="location-title">
                {t('home.findEyebrow')}
              </h2>
              <a className="link-arrow" href={mapsDirectionsUrl(settings.mapsQuery)} target="_blank" rel="noopener noreferrer">
                {t('common.directions')} <ArrowRight size={16} />
              </a>
            </div>
          </Reveal>
          <Reveal delay={60}>
            <div className="contact-grid">
              <div className="contact-card">
                <div className="contact-list">
                  <div className="contact-list__item">
                    <MapPin size={18} />
                    <div>
                      <div className="contact-list__label">{t('common.address')}</div>
                      <div className="contact-list__value">{addressLine(settings)}</div>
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
                </div>
                <div className="row">
                  <a className="btn btn--primary" href={call.href} onClick={call.onClick}>
                    <Phone size={17} /> {t('common.call')}
                  </a>
                  <a className="btn btn--whatsapp" href={waGeneral.href} target="_blank" rel="noopener noreferrer" onClick={waGeneral.onClick}>
                    <WhatsApp size={17} /> {t('common.whatsapp')}
                  </a>
                </div>
              </div>
              <div className="map-frame">
                <iframe
                  src={mapsEmbedUrl(settings.mapsQuery)}
                  title={`Map showing ${settings.businessName} in ${settings.address.city}`}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
                <div className="map-overlay">
                  <span className="tiny">{settings.businessName}</span>
                  <a className="link-arrow" href={mapsDirectionsUrl(settings.mapsQuery)} target="_blank" rel="noopener noreferrer">
                    {t('common.directions')}
                  </a>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
