import { useEffect } from 'react';
import { applyTitleSuffix } from '../../shared/meta';
import { useSite } from './site-context';

interface Meta {
  title: string;
  description: string;
  canonical?: string;
  noindex?: boolean;
  ogImage?: string;
  ogImageAlt?: string;
}

function setTag(selector: string, create: () => HTMLElement, apply: (el: HTMLElement) => void) {
  let el = document.head.querySelector<HTMLElement>(selector);
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  apply(el);
}

/**
 * Keeps document metadata in sync during client-side navigation. The server
 * already renders the correct tags for the first load (crawlers see those);
 * this covers in-app route changes.
 */
export function usePageMeta({ title, description, canonical, noindex, ogImage, ogImageAlt }: Meta) {
  const { settings } = useSite();
  // Keep the admin-configured title suffix in sync during client navigation,
  // exactly as the server does for the first (crawlable) response.
  const finalTitle = applyTitleSuffix(title, settings);

  useEffect(() => {
    document.title = finalTitle;

    setTag(
      'meta[name="description"]',
      () => {
        const el = document.createElement('meta');
        el.setAttribute('name', 'description');
        return el;
      },
      (el) => el.setAttribute('content', description),
    );

    setTag(
      'meta[name="robots"]',
      () => {
        const el = document.createElement('meta');
        el.setAttribute('name', 'robots');
        return el;
      },
      (el) => el.setAttribute('content', noindex ? 'noindex, follow' : 'index, follow'),
    );

    if (canonical) {
      const requestedCanonical = new URL(canonical, window.location.origin);
      const renderedCanonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (renderedCanonical) {
        const canonicalOrigin = new URL(renderedCanonical.href);
        requestedCanonical.protocol = canonicalOrigin.protocol;
        requestedCanonical.host = canonicalOrigin.host;
      }
      setTag(
        'link[rel="canonical"]',
        () => {
          const el = document.createElement('link');
          el.setAttribute('rel', 'canonical');
          return el;
        },
        (el) => el.setAttribute('href', requestedCanonical.toString()),
      );
    }

    const currentCanonical =
      document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ?? window.location.href;
    const image = new URL(ogImage ?? '/img/hero-poster.jpg', currentCanonical).toString();
    for (const property of ['og:title', 'og:description', 'og:url', 'og:image']) {
      const value =
        property === 'og:title'
          ? finalTitle
          : property === 'og:description'
            ? description
            : property === 'og:url'
              ? currentCanonical
              : image;
      setTag(
        `meta[property="${property}"]`,
        () => {
          const el = document.createElement('meta');
          el.setAttribute('property', property);
          return el;
        },
        (el) => el.setAttribute('content', value),
      );
    }
    for (const name of ['twitter:title', 'twitter:description', 'twitter:image']) {
      const value = name === 'twitter:title' ? finalTitle : name === 'twitter:description' ? description : image;
      setTag(
        `meta[name="${name}"]`,
        () => {
          const el = document.createElement('meta');
          el.setAttribute('name', name);
          return el;
        },
        (el) => el.setAttribute('content', value),
      );
    }
    setTag(
      'meta[property="og:image:alt"]',
      () => {
        const el = document.createElement('meta');
        el.setAttribute('property', 'og:image:alt');
        return el;
      },
      (el) => el.setAttribute('content', ogImageAlt || `${settings.businessName} — ${settings.tagline}`),
    );
  }, [finalTitle, description, canonical, noindex, ogImage, ogImageAlt, settings.businessName, settings.tagline]);
}
