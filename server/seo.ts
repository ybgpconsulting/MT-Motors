import type { Car, Service, Settings } from '../shared/types';
import { BUSINESS, carName, formatPrice, mapsDirectionsUrl, telHref } from '../shared/site';
import { addressLine } from '../shared/defaults';
import { TERMS_SECTIONS } from '../shared/terms';
import { escapeHtml } from './validate';

function absolute(siteUrl: string, value: string): string {
  if (!value) return `${siteUrl}/img/hero-poster.jpg`;
  if (value.startsWith('http://') || value.startsWith('https://')) return value;
  return `${siteUrl}${value.startsWith('/') ? '' : '/'}${value}`;
}

/** LocalBusiness structured data — only confirmed business facts. */
export function dealerSchema(settings: Settings, siteUrl: string): Record<string, unknown> {
  const openAllDay = /^(open )?24 (hours|hrs)$/i.test(settings.hours.trim()) || /24\s*घंटे/.test(settings.hours);
  const openingHoursSpecification = [
    {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      opens: '00:00',
      closes: '23:59',
    },
  ];
  return {
    '@context': 'https://schema.org',
    '@type': ['AutoDealer', 'AutoRepair', 'LocalBusiness', 'Organization'],
    '@id': `${siteUrl}/#business`,
    name: settings.businessName,
    url: `${siteUrl}/`,
    telephone: settings.phone,
    ...(settings.email ? { email: settings.email } : {}),
    image: absolute(siteUrl, settings.seo.ogImage),
    description: settings.seo.defaultDescription,
    address: {
      '@type': 'PostalAddress',
      streetAddress: `${settings.address.plusCode}, ${settings.address.line1}, ${settings.address.area}`,
      addressLocality: settings.address.city,
      addressRegion: settings.address.state,
      postalCode: settings.address.postalCode,
      addressCountry: 'IN',
    },
    areaServed: [
      { '@type': 'City', name: 'Baghpat' },
      { '@type': 'Place', name: 'Tatiri' },
    ],
    ...(openAllDay ? { openingHoursSpecification } : {}),
    sameAs: [settings.googleProfileUrl, settings.justdialUrl, settings.social.instagram, settings.social.facebook, settings.social.youtube]
      .filter((url): url is string => Boolean(url)),
    makesOffer: [
      { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Used car sales', areaServed: 'Baghpat' } },
      { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Car purchase / sell your car' } },
      { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Car servicing and repair' } },
      { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Breakdown assistance' } },
    ],
  };
}

export function websiteSchema(settings: Settings, siteUrl: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${siteUrl}/#website`,
    url: `${siteUrl}/`,
    name: settings.businessName,
    inLanguage: 'en-IN',
    publisher: { '@id': `${siteUrl}/#business` },
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${siteUrl}/cars?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function aboutPageSchema(settings: Settings, siteUrl: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    '@id': `${siteUrl}/about#webpage`,
    url: `${siteUrl}/about`,
    name: `About ${settings.businessName}`,
    about: { '@id': `${siteUrl}/#business` },
    mainEntity: { '@id': `${siteUrl}/#business` },
  };
}

/** Product/Car markup for a listing, including only populated fields. */
export function carSchema(car: Car, settings: Settings, siteUrl: string): Record<string, unknown> {
  const url = `${siteUrl}/cars/${car.slug}`;
  const year = car.registrationYear ?? car.manufacturingYear;
  const statusDescription =
    car.status === 'available'
      ? 'is available at'
      : car.status === 'reserved'
        ? 'is reserved at'
        : 'was previously sold by';
  const node: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': ['Product', 'Car'],
    '@id': `${url}#vehicle`,
    name: carName(car),
    url,
    brand: { '@type': 'Brand', name: car.make },
    model: car.model,
    description:
      car.description?.slice(0, 500) ||
      `${carName(car)} ${statusDescription} ${settings.businessName}, ${settings.address.city}.`,
    itemCondition: 'https://schema.org/UsedCondition',
    seller: { '@id': `${siteUrl}/#business` },
  };
  if (year) node.vehicleModelDate = String(year);
  if (car.fuelType) node.fuelType = car.fuelType;
  if (car.transmission) node.vehicleTransmission = car.transmission;
  if (car.bodyType) node.bodyType = car.bodyType;
  if (car.color) node.color = car.color;
  if (car.engineDetails) node.vehicleEngine = { '@type': 'EngineSpecification', name: car.engineDetails };
  if (car.kilometers !== null) {
    node.mileageFromOdometer = {
      '@type': 'QuantitativeValue',
      value: car.kilometers,
      unitCode: 'KMT',
    };
  }
  const previousOwners: Record<string, number> = {
    'First owner': 0,
    'Second owner': 1,
    'Third owner': 2,
  };
  if (car.ownership && previousOwners[car.ownership] !== undefined) {
    node.numberOfPreviousOwners = previousOwners[car.ownership];
  }
  if (car.images.length > 0) node.image = car.images.map((img) => absolute(siteUrl, img.url));
  if (car.price !== null && car.status === 'available') {
    node.offers = {
      '@type': 'Offer',
      url,
      price: car.price,
      priceCurrency: 'INR',
      availability: 'https://schema.org/InStock',
      seller: { '@id': `${siteUrl}/#business` },
    };
  }
  return node;
}

export function breadcrumbSchema(
  items: { name: string; path: string }[],
  siteUrl: string,
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: `${siteUrl}${item.path}`,
    })),
  };
}

export function servicesSchema(services: Service[], settings: Settings, siteUrl: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `Car services at ${settings.businessName}`,
    itemListElement: services.map((service, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': 'Service',
        name: service.title,
        description: service.summary,
        serviceType: service.title,
        provider: { '@id': `${siteUrl}/#business` },
      },
    })),
  };
}

export interface HeadOptions {
  title: string;
  description: string;
  canonical: string;
  ogImage: string;
  ogImageAlt?: string;
  noindex?: boolean;
  settings: Settings;
  siteUrl: string;
  nonce: string;
  jsonLd: Record<string, unknown>[];
  path: string;
}

export function renderHead(options: HeadOptions): string {
  const image = absolute(options.siteUrl, options.ogImage);
  const tags: string[] = [
    `<title>${escapeHtml(options.title)}</title>`,
    `<meta name="description" content="${escapeHtml(options.description)}" />`,
    `<link rel="canonical" href="${escapeHtml(options.canonical)}" />`,
    `<meta name="robots" content="${options.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large'}" />`,
    `<meta property="og:type" content="${/^\/cars\/[a-z0-9][a-z0-9-]{0,90}$/.test(options.path) ? 'product' : 'website'}" />`,
    `<meta property="og:site_name" content="${escapeHtml(options.settings.businessName)}" />`,
    `<meta property="og:locale" content="en_IN" />`,
    `<meta property="og:title" content="${escapeHtml(options.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(options.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(options.canonical)}" />`,
    `<meta property="og:image" content="${escapeHtml(image)}" />`,
    `<meta property="og:image:alt" content="${escapeHtml(options.ogImageAlt || `${options.settings.businessName} — ${options.settings.tagline}`)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(options.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(options.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(image)}" />`,
    `<meta name="geo.region" content="IN-UP" />`,
    `<meta name="geo.placename" content="${escapeHtml(settings_CityPlace(options.settings))}" />`,
  ];

  if (options.path === '/') {
    tags.push('<link rel="preload" as="image" href="/img/home-cars/tour-h3.jpg" fetchpriority="high" />');
  }

  for (const node of options.jsonLd) {
    const json = JSON.stringify(node).replace(/</g, '\\u003c');
    tags.push(`<script type="application/ld+json" nonce="${options.nonce}">${json}</script>`);
  }

  return tags.join('\n    ');
}

function settings_CityPlace(settings: Settings): string {
  return `${settings.address.city}, ${settings.address.state}`;
}

/** Crawlable, no-JS fallback content for a car detail page. */
export function renderCarFallback(car: Car, settings: Settings, siteUrl: string): string {
  const facts = [
    `Status: ${car.status === 'available' ? 'Available' : car.status === 'reserved' ? 'Reserved' : 'Sold'}`,
    car.registrationYear ? `Registration year: ${car.registrationYear}` : '',
    car.manufacturingYear && car.manufacturingYear !== car.registrationYear
      ? `Manufacturing year: ${car.manufacturingYear}`
      : '',
    car.fuelType ? `Fuel: ${car.fuelType}` : '',
    car.transmission ? `Transmission: ${car.transmission}` : '',
    car.kilometers !== null ? `Driven: ${car.kilometers.toLocaleString('en-IN')} km` : '',
    car.ownership ? `Ownership: ${car.ownership}` : '',
    car.bodyType ? `Body type: ${car.bodyType}` : '',
    car.color ? `Color: ${car.color}` : '',
    car.condition ? `Condition: ${car.condition}` : '',
    car.location ? `Location: ${car.location}` : '',
    `Price: ${formatPrice(car.price)}`,
  ].filter(Boolean);

  const image = car.images[0];
  return `<main id="main"><h1>${escapeHtml(carName(car))}</h1>
<p>${escapeHtml(carMetaDescription(car, settings))}</p>
${image ? `<img src="${escapeHtml(absolute(siteUrl, image.url))}" alt="${escapeHtml(image.alt || `${carName(car)} at ${settings.businessName}`)}" width="${image.width ?? 1200}" height="${image.height ?? 900}" loading="lazy" />` : ''}
<ul>${facts.map((f) => `<li>${escapeHtml(f)}</li>`).join('')}</ul>
${car.description ? `<p>${escapeHtml(car.description.slice(0, 1200))}</p>` : ''}
<p>${escapeHtml(addressLine(settings))}</p>
<p>Call ${escapeHtml(settings.phone)}. <a href="${siteUrl}/cars">Browse all used cars</a>.</p>
</main>`;
}

function renderCarListFallback(
  cars: Car[],
  settings: Settings,
  siteUrl: string,
  sold = false,
): string {
  const title = sold
    ? 'Previously sold cars in Baghpat'
    : `Used cars for sale in ${settings.address.city} — ${settings.businessName}`;
  const description = sold
    ? `A selection of vehicles previously sold through ${settings.businessName} in ${settings.address.area}, ${settings.address.city}. Contact us to ask about current stock.`
    : `Browse second hand cars in ${settings.address.city} listed by ${settings.businessName}. Vehicle information and availability can change; contact us to confirm current details.`;
  const listings = cars.length
    ? cars
        .map((car) => {
          const facts = [
            car.status === 'sold' ? 'Sold' : car.status === 'reserved' ? 'Reserved' : 'Available',
            car.registrationYear ?? car.manufacturingYear,
            car.fuelType,
            car.transmission,
            car.kilometers !== null ? `${car.kilometers.toLocaleString('en-IN')} km` : '',
            formatPrice(car.price),
          ]
            .filter(Boolean)
            .map((fact) => `<li>${escapeHtml(String(fact))}</li>`)
            .join('');
          const image = car.images[0];
          return `<article>
<h2><a href="${escapeHtml(`${siteUrl}/cars/${car.slug}`)}">${escapeHtml(carName(car))}</a></h2>
${image ? `<img src="${escapeHtml(absolute(siteUrl, image.url))}" alt="${escapeHtml(image.alt || `${carName(car)} at ${settings.businessName}`)}" width="${image.width ?? 1200}" height="${image.height ?? 900}" loading="lazy" />` : ''}
<ul>${facts}</ul>
<a href="${escapeHtml(`${siteUrl}/cars/${car.slug}`)}">View ${escapeHtml(carName(car))}</a>
</article>`;
        })
        .join('\n')
    : '<p>Call MT Motors to ask about current vehicle listings.</p>';

  return `<main id="main">
<h1>${escapeHtml(title)}</h1>
<p>${escapeHtml(description)}</p>
${listings}
<p>${escapeHtml(addressLine(settings))}. Call <a href="${escapeHtml(telHref(settings.phone))}">${escapeHtml(settings.phone)}</a>.</p>
<p><a href="${siteUrl}/contact">Contact and directions</a></p>
</main>`;
}

export function renderCarsFallback(cars: Car[], settings: Settings, siteUrl: string): string {
  return renderCarListFallback(cars, settings, siteUrl);
}

export function renderSoldCarsFallback(cars: Car[], settings: Settings, siteUrl: string): string {
  return renderCarListFallback(cars, settings, siteUrl, true);
}

export function renderSellFallback(settings: Settings, siteUrl: string): string {
  return `<main id="main">
<h1>Sell your car in ${escapeHtml(settings.address.city)}</h1>
<p>Thinking of selling your car in ${escapeHtml(settings.address.city)} or ${escapeHtml(settings.address.area)}? Contact ${escapeHtml(settings.businessName)} to discuss your vehicle, paperwork and next steps.</p>
<p>Call <a href="${escapeHtml(telHref(settings.phone))}">${escapeHtml(settings.phone)}</a> or visit us at ${escapeHtml(addressLine(settings))}.</p>
<p><a href="${siteUrl}/contact">Contact and directions</a></p>
</main>`;
}

export function renderServicesFallback(
  services: Service[],
  settings: Settings,
  siteUrl: string,
): string {
  const entries = services.length
    ? services
        .map(
          (service) => `<article>
<h2>${escapeHtml(service.title)}</h2>
<p>${escapeHtml(service.description || service.summary)}</p>
</article>`,
        )
        .join('\n')
    : '<p>Call the workshop to ask about car servicing and repair.</p>';
  return `<main id="main">
<h1>Car service and repair in Tatiri, Baghpat</h1>
<p>Car servicing, repairs, maintenance and breakdown assistance from ${escapeHtml(settings.businessName)} on ${escapeHtml(settings.address.line1)}, ${escapeHtml(settings.address.area)}, ${escapeHtml(settings.address.city)}.</p>
${entries}
<p>${escapeHtml(settings.hours)}. Call <a href="${escapeHtml(telHref(settings.phone))}">${escapeHtml(settings.phone)}</a>.</p>
<p><a href="${siteUrl}/contact">Contact and directions</a></p>
</main>`;
}

export function renderContactFallback(settings: Settings, siteUrl: string): string {
  const directions = mapsDirectionsUrl(settings.mapsQuery);
  return `<main id="main">
<h1>Contact ${escapeHtml(settings.businessName)} in Tatiri, Baghpat</h1>
<p>Address: ${escapeHtml(addressLine(settings))}</p>
<p>Phone: <a href="${escapeHtml(telHref(settings.phone))}">${escapeHtml(settings.phone)}</a></p>
<p>Hours: ${escapeHtml(settings.hours)}</p>
<p><a href="${escapeHtml(directions)}">Get directions to MT Motors</a></p>
<p><a href="${siteUrl}/cars">Browse used cars</a> · <a href="${siteUrl}/sell">Sell your car</a> · <a href="${siteUrl}/services">Car service and repair</a></p>
</main>`;
}

function carMetaDescription(car: Car, settings: Settings): string {
  const status =
    car.status === 'available'
      ? 'listed for sale by'
      : car.status === 'reserved'
        ? 'reserved with'
        : 'previously sold by';
  return `${carName(car)} ${status} ${settings.businessName}, ${settings.address.city}, ${settings.address.state}.`;
}

export function sitemapXml(
  entries: { path: string; lastmod?: string }[],
  siteUrl: string,
): string {
  const urls = entries
    .map(
      (entry) => `  <url>
    <loc>${escapeHtml(siteUrl + entry.path)}</loc>${entry.lastmod ? `\n    <lastmod>${escapeHtml(entry.lastmod)}</lastmod>` : ''}
  </url>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;
}

export function robotsTxt(siteUrl: string): string {
  return `User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/
Allow: /api/public/

Sitemap: ${siteUrl}/sitemap.xml

# ${BUSINESS.name}, ${BUSINESS.address.city}, ${BUSINESS.address.state}
Content-Signal: search=yes, ai-train=no
`;
}

export function llmsTxt(settings: Settings, siteUrl: string): string {
  const clean = (value: string) => value.replace(/[\r\n<>]/g, ' ').trim();
  return `# ${clean(settings.businessName)}

> ${clean(settings.tagline)}

## Public pages
- [Home](${siteUrl}/): Overview of MT Motors and its used-car business.
- [About MT Motors](${siteUrl}/about): Business, location and services information.
- [Used cars for sale](${siteUrl}/cars): Browse vehicles currently listed for sale.
- [Sell your car](${siteUrl}/sell): Information for people interested in selling a car.
- [Car service and repair](${siteUrl}/services): Workshop services and repair information.
- [Contact and directions](${siteUrl}/contact): Contact details and location.
- [Terms of Use](${siteUrl}/terms): Website and vehicle-listing terms.
- [Sold cars](${siteUrl}/sold): Previously sold vehicles.
- [XML sitemap](${siteUrl}/sitemap.xml): Public pages and vehicle listings for search engines.

## Business details
- Address: ${clean(addressLine(settings))}
- Phone: ${clean(settings.phone)}
- Website: ${siteUrl}/
- Inventory and prices may change; confirm availability directly with MT Motors.
`;
}

export function homeMarkdown(settings: Settings, siteUrl: string): string {
  const clean = (value: string) => value.replace(/[\r\n<>]/g, ' ').trim();
  return `# ${clean(settings.businessName)} — used cars in ${clean(settings.address.city)}

${clean(settings.seo.defaultDescription)}

## Browse and contact
- [About MT Motors](${siteUrl}/about)
- [Browse used cars](${siteUrl}/cars)
- [Sell your car](${siteUrl}/sell)
- [Car service and repair](${siteUrl}/services)
- [Contact and directions](${siteUrl}/contact)
- [Terms of Use](${siteUrl}/terms)

## Business details
- Address: ${clean(addressLine(settings))}
- Phone: ${clean(settings.phone)}
- Hours: ${clean(settings.hours)}

Vehicle availability and prices can change. Contact MT Motors to confirm current details.
`;
}

export function homeFallback(settings: Settings, siteUrl: string): string {
  const description =
    'Browse pre-owned cars listed by MT Motors. Compare vehicle details and contact the local team directly to ask about availability, price, paperwork and viewing a car. Inventory changes over time, so contact the dealership to confirm current stock before travelling.';
  return `<main id="main" aria-labelledby="home-title">
<h1 id="home-title">Used cars for sale in ${escapeHtml(settings.address.city)} — ${escapeHtml(settings.businessName)}</h1>
<p>${escapeHtml(description)}</p>
<h2>Browse cars and get in touch</h2>
<p><a href="${escapeHtml(siteUrl)}/cars">View used cars for sale</a> and compare the vehicle information published by MT Motors. You can also <a href="${escapeHtml(siteUrl)}/sell">ask about selling your car</a>, learn about <a href="${escapeHtml(siteUrl)}/services">car servicing and repair</a>, or <a href="${escapeHtml(siteUrl)}/about">learn about MT Motors</a>.</p>
<h2>Visit MT Motors in ${escapeHtml(settings.address.city)}</h2>
<p>${escapeHtml(addressLine(settings))}. Call <a href="${escapeHtml(telHref(settings.phone))}">${escapeHtml(settings.phone)}</a> to confirm availability, ask questions or get directions before visiting.</p>
<p>MT Motors offers pre-owned vehicle sales, car purchase, servicing and repair in ${escapeHtml(settings.address.area)}, ${escapeHtml(settings.address.city)}, ${escapeHtml(settings.address.state)}. <a href="${escapeHtml(siteUrl)}/contact">Contact and directions</a>.</p>
<p><a href="${escapeHtml(siteUrl)}/terms">Terms of Use</a>.</p>
</main>`;
}

export function termsFallback(settings: Settings, siteUrl: string): string {
  const sections = TERMS_SECTIONS.map(
    ({ heading, body }) => `<section>
<h2>${escapeHtml(heading.en)}</h2>
<p>${escapeHtml(body.en.replace('{businessName}', settings.businessName))}</p>
</section>`,
  ).join('\n');
  return `<main id="main">
<h1>Terms of Use</h1>
<p>These draft terms describe use of the MT Motors website. Please confirm the details with MT Motors before relying on them.</p>
${sections}
<p>Questions? <a href="${escapeHtml(siteUrl)}/contact">Contact MT Motors</a>.</p>
</main>`;
}

export function aboutFallback(settings: Settings, siteUrl: string): string {
  const clean = (value: string) => escapeHtml(value);
  return `<main id="main">
<h1>About ${clean(settings.businessName)} in ${clean(settings.address.city)}</h1>
<p>${clean(settings.businessName)} is a used-car dealership and car service and repair centre in ${clean(settings.address.area)}, ${clean(settings.address.city)}, ${clean(settings.address.state)}.</p>
<h2>Cars and workshop services</h2>
<p>Browse current used-car listings, ask about selling a car, or contact the workshop about servicing and repairs.</p>
<ul>
<li><a href="${clean(siteUrl)}/cars">Used cars for sale</a></li>
<li><a href="${clean(siteUrl)}/sell">Sell your car</a></li>
<li><a href="${clean(siteUrl)}/services">Car service and repair</a></li>
</ul>
<h2>Visit or contact ${clean(settings.businessName)}</h2>
<p>${clean(addressLine(settings))}. <a href="${clean(telHref(settings.phone))}">${clean(settings.phone)}</a>. ${clean(settings.hours)}.</p>
<p><a href="${clean(siteUrl)}/contact">Contact and directions</a>.</p>
</main>`;
}
