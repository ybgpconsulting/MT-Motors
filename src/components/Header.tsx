import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { TKey } from '../lib/i18n';
import { useContact } from '../lib/contact';
import { useLang } from '../lib/i18n';
import { useInstall } from '../lib/install';
import { useSite } from '../lib/site-context';
import { LanguageSwitch } from './LanguageSwitch';
import { BrandLogo } from './BrandLogo';
import { Sheet } from './Sheet';
import { Car, Check, ChevronLeft, ChevronRight, Info, MapPin, Menu, Phone, Upload, WhatsApp } from './icons';

const NAV_ITEMS: { label: TKey; href: string }[] = [
  { label: 'nav.home', href: '/' },
  { label: 'nav.cars', href: '/cars' },
  { label: 'nav.sell', href: '/sell' },
  { label: 'nav.services', href: '/services' },
  { label: 'nav.about', href: '/about' },
  { label: 'nav.contact', href: '/contact' },
];

/** Everything that is not already in the phone tab bar. */
const MORE_ITEMS: { label: TKey; href: string; icon: typeof Car }[] = [
  { label: 'footer.contactDir', href: '/contact', icon: MapPin },
  { label: 'footer.about', href: '/about', icon: Info },
  { label: 'footer.soldCars', href: '/sold', icon: Check },
];

const TABS = ['/', '/cars', '/sell', '/services'];

function isActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Header() {
  const { settings } = useSite();
  const { t, wa } = useLang();
  const contact = useContact();
  const install = useInstall();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const whatsapp = contact.waAction(wa.general);
  const call = contact.callAction();

  const goBack = () => {
    const state = window.history.state as { idx?: number } | null;
    if (state?.idx) navigate(-1);
    else navigate(pathname.startsWith('/cars/') ? '/cars' : '/', { replace: true });
  };

  return (
    <>
      <header className={`site-header ${scrolled ? 'is-scrolled' : ''}`.trim()}>
        <div className="shell header-inner">
          <div className="header-lead">
            {TABS.includes(pathname) ? null : (
              <button type="button" className="icon-btn header-back" onClick={goBack} aria-label={t('nav.back')}>
                <ChevronLeft size={20} />
              </button>
            )}
            <Link to="/" className="brand" aria-label={`${settings.businessName} — home`}>
              <BrandLogo />
            </Link>
          </div>

          <nav className="nav-desktop" aria-label={t('nav.quick')}>
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                to={item.href}
                className={isActive(pathname, item.href) ? 'is-active' : undefined}
                aria-current={isActive(pathname, item.href) ? 'page' : undefined}
              >
                {t(item.label)}
              </Link>
            ))}
          </nav>

          <div className="header-actions">
            <LanguageSwitch />
            <a className="btn btn--primary btn--sm header-phone" href={contact.tel} onClick={call.onClick}>
              <Phone size={15} /> {settings.phone}
            </a>
            <button
              type="button"
              className="icon-btn menu-toggle"
              onClick={() => setOpen(true)}
              aria-label={t('nav.openMenu')}
              aria-expanded={open}
              aria-controls="more-sheet"
            >
              <Menu size={20} />
            </button>
          </div>
        </div>
      </header>

      <Sheet id="more-sheet" open={open} onClose={() => setOpen(false)} title={t('nav.more')}>
        <nav className="menu-list" aria-label={t('nav.more')}>
          {MORE_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.href} to={item.href} onClick={() => setOpen(false)}>
                <Icon size={20} />
                <span>{t(item.label)}</span>
                <ChevronRight size={17} />
              </Link>
            );
          })}
          {install ? (
            <button type="button" onClick={install}>
              <Upload size={20} />
              <span>{t('nav.install')}</span>
              <ChevronRight size={17} />
            </button>
          ) : null}
        </nav>
        <div className="menu-actions">
          <a className="btn btn--whatsapp" href={whatsapp.href} target="_blank" rel="noopener noreferrer" onClick={whatsapp.onClick}>
            <WhatsApp size={18} /> {t('common.whatsapp')}
          </a>
          <a className="btn btn--ghost" href={contact.tel} onClick={call.onClick}>
            <Phone size={17} /> {t('common.callShort')}
          </a>
        </div>
      </Sheet>
    </>
  );
}
