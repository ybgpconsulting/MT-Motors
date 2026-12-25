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
  mapsQuery: 'MT Motors, Meerut Road, Opposite Sarvodaya Hospital, Tatiri, Baghpat, Uttar Pradesh 250601',
} as const;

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

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

export function formatPrice(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'Price on request';
  return `₹${inr.format(value)}`;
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

const STATE_BY_RTO: Record<string, string> = {
  AP: 'Andhra Pradesh', AR: 'Arunachal Pradesh', AS: 'Assam', BR: 'Bihar', CG: 'Chhattisgarh', CH: 'Chandigarh',
  DD: 'Dadra & Nagar Haveli and Daman & Diu', DL: 'Delhi', GA: 'Goa', GJ: 'Gujarat', HP: 'Himachal Pradesh',
  HR: 'Haryana', JH: 'Jharkhand', JK: 'Jammu & Kashmir', KA: 'Karnataka', KL: 'Kerala', LA: 'Ladakh',
  MH: 'Maharashtra', ML: 'Meghalaya', MN: 'Manipur', MP: 'Madhya Pradesh', MZ: 'Mizoram', NL: 'Nagaland',
  OD: 'Odisha', OR: 'Odisha', PB: 'Punjab', PY: 'Puducherry', RJ: 'Rajasthan', SK: 'Sikkim', TN: 'Tamil Nadu',
  TR: 'Tripura', TS: 'Telangana', TG: 'Telangana', UK: 'Uttarakhand', UA: 'Uttarakhand', UP: 'Uttar Pradesh',
  WB: 'West Bengal',
};

/** Turns a number-plate code typed as the state (DL9C, UP-17) into the state's name. */
export function normaliseState(value: string): string {
  const code = /^([a-z]{2})(?:[\s-]*\d{1,2}[a-z]{0,3})?$/i.exec(value.trim())?.[1].toUpperCase();
  return (code && STATE_BY_RTO[code]) || value.trim();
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
