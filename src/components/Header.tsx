import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { TKey } from '../lib/i18n';
import { useContact } from '../lib/contact';
import { useLang } from '../lib/i18n';
import { useSite } from '../lib/site-context';
import { LanguageSwitch } from './LanguageSwitch';
import { BrandLogo } from './BrandLogo';
import { ArrowRight, Close, Menu, Phone, WhatsApp } from './icons';

const NAV_ITEMS: { label: TKey; href: string }[] = [
  { label: 'nav.home', href: '/' },
  { label: 'nav.cars', href: '/cars' },
  { label: 'nav.sell', href: '/sell' },
  { label: 'nav.services', href: '/services' },
  { label: 'nav.contact', href: '/contact' },
];

function isActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Header() {
  const { settings } = useSite();
  const { t, wa } = useLang();
  const contact = useContact();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const whatsapp = contact.waAction(wa.general);
  const call = contact.callAction();

  return (
    <>
      <header className={`site-header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="shell header-inner">
          <Link to="/" className="brand" aria-label={`${settings.businessName} — home`}>
            <BrandLogo />
          </Link>

          <nav className="nav-desktop" aria-label={t('nav.quick')}>
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                to={item.href}
                className={isActive(location.pathname, item.href) ? 'is-active' : undefined}
                aria-current={isActive(location.pathname, item.href) ? 'page' : undefined}
              >
                {t(item.label)}
              </Link>
            ))}
          </nav>

          <div className="header-actions">
            <LanguageSwitch />
            <a className="header-phone" href={contact.tel} onClick={call.onClick}>
              <Phone size={15} />
              {settings.phone}
            </a>
            <Link to="/cars" className="btn btn--primary btn--sm header-cta">
              {t('home.buyCta')}
            </Link>
            <button
              type="button"
              className="menu-toggle"
              onClick={() => setOpen(true)}
              aria-label={t('nav.openMenu')}
              aria-expanded={open}
              aria-controls="mobile-menu"
            >
              <Menu size={19} />
            </button>
          </div>
        </div>
      </header>

      {open ? (
        <div className="mobile-menu" id="mobile-menu" role="dialog" aria-modal="true" aria-label={t('nav.openMenu')}>
          <div className="mobile-menu__head">
            <span className="brand">
              <BrandLogo />
            </span>
            <button
              type="button"
              className="menu-toggle"
              onClick={() => setOpen(false)}
              aria-label={t('nav.closeMenu')}
              ref={closeRef}
            >
              <Close size={19} />
            </button>
          </div>
          <div>
            <nav className="mobile-menu__links" aria-label={t('nav.quick')}>
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  to={item.href}
                  className={isActive(location.pathname, item.href) ? 'is-active' : undefined}
                >
                  {t(item.label)}
                  <ArrowRight size={18} />
                </Link>
              ))}
              <Link to="/sold" className={isActive(location.pathname, '/sold') ? 'is-active' : undefined}>
                {t('nav.sold')}
                <ArrowRight size={18} />
              </Link>
            </nav>
            <div className="mobile-menu__cta">
              <LanguageSwitch block />
              <a
                className="btn btn--whatsapp btn--block"
                href={whatsapp.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={whatsapp.onClick}
              >
                <WhatsApp size={18} /> {t('common.whatsappUs')}
              </a>
              <a className="btn btn--ghost btn--block" href={contact.tel} onClick={call.onClick}>
                <Phone size={17} /> {settings.phone}
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
