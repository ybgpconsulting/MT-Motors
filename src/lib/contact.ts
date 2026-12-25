import { telHref, waHref } from '../../shared/site';
import { api } from './api';
import { useSite } from './site-context';

export interface ContactAction {
  href: string;
  onClick: () => void;
  target?: string;
  rel?: string;
}

/**
 * Central place for every conversion link so phone numbers, WhatsApp messages
 * and click tracking stay consistent across the site.
 */
export function useContact() {
  const { settings } = useSite();

  return {
    phone: settings.phone,
    tel: telHref(settings.phone),
    whatsapp: settings.whatsapp,
    whatsappHref: (message: string) => waHref(settings.whatsapp, message),
    waAction: (message: string, car?: string): ContactAction => ({
      href: waHref(settings.whatsapp, message),
      onClick: () => api.trackEvent('whatsapp', car),
      target: '_blank',
      rel: 'noopener noreferrer',
    }),
    callAction: (car?: string): ContactAction => ({
      href: telHref(settings.phone),
      onClick: () => api.trackEvent('call', car),
    }),
  };
}
