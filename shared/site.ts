/**
 * Verified business information and the single source of truth for enquiry
 * links. Anything the business has not confirmed is deliberately absent.
 */

const GOOGLE_PLACE_ID = 'ChIJ6XJYJktSDDkRhvblWkotup0';

export const BUSINESS = {
  name: 'MT Motors',
  category: 'Used Car Sales, Car Purchase, Auto Repair & Service Centre',
  phoneDisplay: '+91 90453 35732',
  phoneRaw: '+919045335732',
  whatsapp: '919045335732',
  address: {
    plusCode: 'W7X6+G95',
    line1: 'Meerut Road, Opposite Sarvodaya Hospital',
    area: 'Tatiri',
    city: 'Baghpat',
    state: 'Uttar Pradesh',
    postalCode: '250601',
    country: 'India',
  },
  hours: 'Open 24 hours',
  googleProfileUrl: `https://www.google.com/maps/search/?api=1&query=MT%20Motors&query_place_id=${GOOGLE_PLACE_ID}`,
  justdialUrl:
    'https://www.justdial.com/Baghpat/MT-Motors-Tatiri/9999PX121-X121-231013205856-A9A3_BZDET',
  reviewsCount: 44,
  mapsQuery: 'MT Motors, Meerut Road, Opposite Sarvodaya Hospital, Tatiri, Baghpat, Uttar Pradesh 250601',
} as const;

export function fullAddressLine(): string {
  const a = BUSINESS.address;
  return `${a.plusCode}, ${a.line1}, ${a.area}, ${a.city}, ${a.state} – ${a.postalCode}, ${a.country}`;
}

export function mapsEmbedUrl(query: string): string {
  return `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`;
}

export function mapsDirectionsUrl(query: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`;
}

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

export function telHref(phone: string): string {
  const trimmed = phone.replace(/[^\d+]/g, '');
  return `tel:${trimmed}`;
}

/** Builds a wa.me link with a correctly URL-encoded, prefilled message. */
export function waHref(number: string, message: string): string {
  const digits = digitsOnly(number);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

const WA_INTRO = 'Namaste MT Motors, maine aapki website visit ki hai.';

export const WA_MESSAGES = {
  carEnquiry: (carName: string, url: string) =>
    `${WA_INTRO} Mujhe ${carName} mein interest hai. Please iska latest price aur details share karein.\nWebsite link: ${url}`,
  sellCar: `${WA_INTRO} Main apni car sell karna chahta/chahti hoon. Please next steps batayein.`,
  sellCarLong: `${WA_INTRO} Main apni car sell karna chahta/chahti hoon. Please selling process ke baare mein guide karein.`,
  repair: `${WA_INTRO} Mujhe car servicing ya repair ke baare mein help chahiye. Please guide karein.`,
  breakdown: `${WA_INTRO} Meri car breakdown ho gayi hai. Please mujhe call karein.`,
  general: `${WA_INTRO} Mujhe cars aur services ke baare mein jankari chahiye.`,
  finance: `${WA_INTRO} Mujhe website par listed ek car ke finance options ke baare mein jankari chahiye.`,
} as const;

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

export function formatPrice(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'Price on request';
  return `₹${inr.format(value)}`;
}

/** Compact Indian price label used on cards: ₹7.25 Lakh / ₹1.15 Crore. */
export function formatPriceShort(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'Price on request';
  if (value >= 10000000) {
    const crore = value / 10000000;
    return `₹${crore.toFixed(crore >= 10 ? 1 : 2).replace(/\.00$/, '')} Crore`;
  }
  if (value >= 100000) {
    const lakh = value / 100000;
    return `₹${lakh.toFixed(lakh >= 10 ? 1 : 2).replace(/\.00$/, '')} Lakh`;
  }
  return formatPrice(value);
}

export function formatKm(value: number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return `${inr.format(value)} km`;
}

export function formatNumber(value: number): string {
  return inr.format(value);
}

export function carName(car: { make: string; model: string; variant?: string | null }): string {
  return [car.make, car.model, car.variant].filter(Boolean).join(' ');
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}
