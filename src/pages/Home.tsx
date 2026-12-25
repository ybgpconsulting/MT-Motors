import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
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
  Star,
  StarRating,
  WhatsApp,
} from '../components/icons';
import { useContact } from '../lib/contact';
import { useLang } from '../lib/i18n';
import { api } from '../lib/api';
import { useSite } from '../lib/site-context';
import { usePageMeta } from '../lib/usePageMeta';

const GOOGLE_REVIEW_SNAPSHOT_CHECKED_ON = '9 Dec 2026';

const GOOGLE_REVIEW_SNAPSHOT: GoogleReviewsResponse = {
  rating: 5,
  totalReviews: 44,
  googleMapsUri: null,
  reviews: [
    {
      id: 'google-review-snapshot-ankit-sharma',
      author: 'Ankit sharma',
      authorUrl: null,
      rating: 5,
      text: 'Helped a driver after a flat tyre on the Delhi–Dehradun expressway.',
      relativeTime: null,
      publishedAt: null,
    },
    {
      id: 'google-review-snapshot-rajiv-kumar',
      author: 'rajiv kumar',
      authorUrl: null,
      rating: 5,
      text: 'Provided roadside service in about 20 minutes after a highway breakdown.',
      relativeTime: null,
      publishedAt: null,
    },
  ],
};

export function Home() {
  const { settings, featured, inventory, loading, error: siteError } = useSite();
  const { t, pick, wa } = useLang();
  const contact = useContact();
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
  const reviewCount = googleReviews ? googleReviews.totalReviews : GOOGLE_REVIEW_SNAPSHOT.totalReviews;
  const reviewRating = googleReviews ? googleReviews.rating : GOOGLE_REVIEW_SNAPSHOT.rating;
  const reviewCards = googleReviews ? googleReviews.reviews : GOOGLE_REVIEW_SNAPSHOT.reviews;
  const googleMapsUrl = googleReviews?.googleMapsUri ?? settings.reviews.googleUrl;
  const reviewsDescription = googleReviews
    ? t('home.reviewsText')
    : reviewsError
      ? t('home.reviewsError', { date: GOOGLE_REVIEW_SNAPSHOT_CHECKED_ON })
      : t('home.reviewsSnapshotText', { date: GOOGLE_REVIEW_SNAPSHOT_CHECKED_ON });

  return (
    <>
      <section
        className="home-photo-hero"
        aria-label={t('home.galleryLabel')}
      >
        <h1 className="sr-only">
          {pick(settings.hero.headline, t('home.headline'))}{' '}
          {pick(settings.hero.highlight, t('home.highlight'))}
        </h1>
        <HomePhotoCarousel />
      </section>

      <section className="section section--tight" id="featured" aria-labelledby="featured-title">
        <div className="shell">
          <Reveal>
            <div className="section-head">
              <div className="section-head__text">
                <span className="eyebrow">{t('home.featuredEyebrow')}</span>
                <h2 className="h2" id="featured-title">
                  {t('home.featuredTitle')}
                </h2>
                <p className="lede">{t('home.featuredText')}</p>
              </div>
              <Link className="link-arrow" to="/cars">
                {t('home.viewAllCars')} <ArrowRight size={16} />
              </Link>
            </div>
          </Reveal>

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
            <div className="car-grid car-grid--3">
              {featured.map((car, index) => (
                <Reveal key={car.id} delay={index * 70}>
                  <CarCard car={car} priority={index === 0} />
                </Reveal>
              ))}
            </div>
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

      <section
        className="section section--tight"
        aria-labelledby="reviews-title"
        ref={reviewsSection}
      >
        <div className="shell">
          <Reveal>
            <div className="review-head">
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div className="stack" style={{ gap: 8 }}>
                  <span className="eyebrow">{t('home.reviewsEyebrow')}</span>
                  <h2 className="h2" id="reviews-title" style={{ fontSize: 'clamp(1.5rem, 2.6vw, 2.1rem)' }}>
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
                          <span>{reviewsDescription}</span>
                        </span>
                      ) : (
                        reviewsDescription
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

      <section className="section section--tight" aria-labelledby="location-title">
        <div className="shell">
          <Reveal>
            <div className="section-head">
              <div className="section-head__text">
                <span className="eyebrow">{t('home.findEyebrow')}</span>
                <h2 className="h2" id="location-title">
                  {pick('Meerut Road, Tatiri — opposite Sarvodaya Hospital.', t('home.findTitle'))}
                </h2>
              </div>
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
