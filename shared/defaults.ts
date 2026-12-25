import { BUSINESS } from './site';
import type { Settings } from './types';

const LEGACY_GOOGLE_PROFILE_URL = 'https://www.google.com/search?q=m+t+motors+tatiri';

/**
 * Default site settings. These mirror the verified Google Business Profile
 * information; every field is editable from the admin dashboard.
 */
export const DEFAULT_SETTINGS: Settings = {
  businessName: BUSINESS.name,
  tagline: 'Pre-owned cars, service & repair — Tatiri, Baghpat',
  phone: BUSINESS.phoneDisplay,
  whatsapp: BUSINESS.whatsapp,
  email: '',
  hours: BUSINESS.hours,
  address: {
    plusCode: BUSINESS.address.plusCode,
    line1: BUSINESS.address.line1,
    area: BUSINESS.address.area,
    city: BUSINESS.address.city,
    state: BUSINESS.address.state,
    postalCode: BUSINESS.address.postalCode,
    country: BUSINESS.address.country,
  },
  mapsQuery: BUSINESS.mapsQuery,
  googleProfileUrl: BUSINESS.googleProfileUrl,
  justdialUrl: BUSINESS.justdialUrl,
  social: {
    instagram: '',
    facebook: '',
    youtube: '',
  },
  hero: {
    enabled: true,
    headline: 'Find Your Next Car.',
    highlight: 'With Confidence.',
    subheadline:
      'Browse pre-owned cars at MT Motors, compare the key details and speak directly with our team.',
    videoUrl: '',
    videoUrlMobile: '',
    posterUrl: '/img/hero-poster.jpg',
    posterMobileUrl: '',
  },
  announcement: {
    enabled: false,
    text: '',
    href: '',
  },
  sellBanner: {
    heading: 'Thinking of Selling Your Car?',
    body: 'Connect with MT Motors to discuss your vehicle and explore your selling options.',
    imageUrl: '/img/category-sell.jpg',
  },
  serviceBanner: {
    heading: 'Service, repair and breakdown assistance.',
    body: 'Keep your car running the way it should with practical, hands-on mechanical support from MT Motors.',
    imageUrl: '/img/category-service.jpg',
  },
  seo: {
    titleSuffix: 'MT Motors',
    defaultTitle: 'Used Cars for Sale in Baghpat | MT Motors',
    defaultDescription:
      'Browse pre-owned cars for sale at MT Motors in Tatiri, Baghpat. Compare prices and vehicle details, then call or message our team directly.',
    ogImage: '/img/mt-motors-og.png',
  },
  reviews: {
    googleCount: BUSINESS.reviewsCount,
    googleUrl: BUSINESS.googleProfileUrl,
  },
  branding: {
    accent: '#c8a46a',
  },
};

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

function merge<T>(base: T, patch: unknown): T {
  if (!isObject(patch) || !isObject(base)) {
    return (patch === undefined || patch === null ? base : (patch as T)) ?? base;
  }
  const out: Json = { ...(base as unknown as Json) };
  for (const [key, value] of Object.entries(patch)) {
    if (!(key in out)) continue;
    const current = out[key];
    if (isObject(current) && isObject(value)) {
      out[key] = merge(current, value);
    } else if (typeof current === typeof value) {
      out[key] = value;
    }
  }
  return out as unknown as T;
}

/** Deep-merges a stored settings blob over the defaults, keeping types sound. */
export function resolveSettings(stored: unknown): Settings {
  const settings = merge(DEFAULT_SETTINGS, stored);
  if (settings.googleProfileUrl === LEGACY_GOOGLE_PROFILE_URL) {
    settings.googleProfileUrl = DEFAULT_SETTINGS.googleProfileUrl;
  }
  if (settings.reviews.googleUrl === LEGACY_GOOGLE_PROFILE_URL) {
    settings.reviews.googleUrl = DEFAULT_SETTINGS.reviews.googleUrl;
  }
  return settings;
}

export function addressLine(settings: Settings): string {
  const a = settings.address;
  return `${a.plusCode}, ${a.line1}, ${a.area}, ${a.city}, ${a.state} – ${a.postalCode}, ${a.country}`;
}
