import type { Car, Settings } from './types';
import { carName, formatPrice } from './site';

export interface PageMeta {
  title: string;
  description: string;
  canonical: string;
  ogImage: string;
  ogImageAlt?: string;
  noindex?: boolean;
}

function detailLine(car: Car): string {
  const bits = [
    car.registrationYear ? `${car.registrationYear}` : null,
    car.fuelType,
    car.transmission,
    car.kilometers !== null ? `${car.kilometers.toLocaleString('en-IN')} km` : null,
  ].filter(Boolean);
  return bits.join(' · ');
}

/**
 * Applies the admin-configured title suffix (Settings → Search & sharing).
 * Titles that already contain the suffix are left untouched, so a custom car
 * title or the homepage title never ends up repeating the brand.
 */
export function applyTitleSuffix(title: string, settings: Settings): string {
  const suffix = (settings.seo.titleSuffix || settings.businessName || '').trim();
  const base = title.trim();
  if (!suffix) return base;
  if (!base) return suffix;
  if (base.toLowerCase().includes(suffix.toLowerCase())) return base;
  return `${base} | ${suffix}`;
}

export function carMeta(car: Car, settings: Settings, siteUrl: string): PageMeta {
  const name = carName(car);
  const year = car.registrationYear ?? car.manufacturingYear;
  const price = car.price !== null ? formatPrice(car.price) : 'Price on request';
  const statusLabel =
    car.status === 'available' ? price : car.status === 'reserved' ? 'Reserved' : 'Sold';
  const statusDescription =
    car.status === 'available'
      ? 'is available at'
      : car.status === 'reserved'
        ? 'is reserved at'
        : 'was previously sold by';
  const title = applyTitleSuffix(
    car.seoTitle || `${year ? `${year} ` : ''}${name} — ${statusLabel}`,
    settings,
  );
  const details = detailLine(car);
  const description =
    car.seoDescription ||
    [
      `${name} ${statusDescription} ${settings.businessName}, ${settings.address.area}, ${settings.address.city}.`,
      details ? `${details}.` : '',
      `${price}. Call ${settings.phone} to enquire.`,
    ]
      .filter(Boolean)
      .join(' ');
  return {
    title,
    description: description.slice(0, 300),
    canonical: `${siteUrl}/cars/${car.slug}`,
    ogImage: car.images[0]?.url ?? settings.seo.ogImage,
    ogImageAlt: car.images[0]
      ? car.images[0].alt || `${name} at ${settings.businessName}`
      : undefined,
    noindex: car.status === 'inactive' || (car.status === 'sold' && !car.showInSoldGallery),
  };
}

export function pageMeta(pathname: string, settings: Settings, siteUrl: string): PageMeta {
  const base = settings.seo.ogImage;
  const map: Record<string, PageMeta> = {
    '/': {
      title: settings.seo.defaultTitle,
      description: settings.seo.defaultDescription,
      canonical: `${siteUrl}/`,
      ogImage: base,
    },
    '/about': {
      title: 'About MT Motors — Used Cars & Car Service in Tatiri, Baghpat',
      description: `About MT Motors, a used-car dealership and car service and repair centre on Meerut Road in Tatiri, ${settings.address.city}, ${settings.address.state}.`,
      canonical: `${siteUrl}/about`,
      ogImage: base,
    },
    '/cars': {
      title: 'Used Cars for Sale in Baghpat — Second Hand Cars',
      description:
        `Browse pre-owned cars available at ${settings.businessName}, ${settings.address.area}, ${settings.address.city}. Filter by brand, budget, year, fuel type and transmission, then enquire on WhatsApp or call ${settings.phone}.`,
      canonical: `${siteUrl}/cars`,
      ogImage: base,
    },
    '/sold': {
      title: 'Sold Cars — Recent Deliveries in Baghpat',
      description:
        `A selection of cars bought through ${settings.businessName} in ${settings.address.area}, ${settings.address.city}. Speak to us about sourcing a similar vehicle.`,
      canonical: `${siteUrl}/sold`,
      ogImage: base,
    },
    '/sell': {
      title: 'Sell Your Car in Baghpat — Car Purchase',
      description:
        `Thinking of selling your car in ${settings.address.city} or ${settings.address.area}? Talk to ${settings.businessName} about your vehicle, the paperwork and next steps. Call ${settings.phone} or message on WhatsApp.`,
      canonical: `${siteUrl}/sell`,
      ogImage: '/img/category-sell.jpg',
    },
    '/services': {
      title: 'Car Service & Repair in Tatiri, Baghpat',
      description:
        `Car servicing, general repairs, maintenance and breakdown assistance at ${settings.businessName}, ${settings.address.line1}, ${settings.address.area}, ${settings.address.city}. ${settings.hours}. Call ${settings.phone}.`,
      canonical: `${siteUrl}/services`,
      ogImage: '/img/category-service.jpg',
    },
    '/contact': {
      title: 'Contact & Directions — Tatiri, Baghpat',
      description: `${settings.businessName}, ${settings.address.line1}, ${settings.address.area}, ${settings.address.city}, ${settings.address.state} ${settings.address.postalCode}. Call ${settings.phone} — ${settings.hours}.`,
      canonical: `${siteUrl}/contact`,
      ogImage: base,
    },
    '/terms': {
      title: 'Terms of Use — MT Motors',
      description: `Terms for using the ${settings.businessName} website and its public vehicle listings.`,
      canonical: `${siteUrl}/terms`,
      ogImage: base,
    },
  };

  const found = map[pathname];
  if (found) return { ...found, title: applyTitleSuffix(found.title, settings) };

  return {
    title: applyTitleSuffix('Page not found', settings),
    description: 'The page you are looking for could not be found.',
    canonical: `${siteUrl}${pathname}`,
    ogImage: base,
    noindex: true,
  };
}
