import { Link, useLocation } from 'react-router-dom';
import { useContact } from '../lib/contact';
import type { TKey } from '../lib/i18n';
import { useLang } from '../lib/i18n';
import { Car, Home, Key, Phone, Wrench } from './icons';

const ITEMS: { label: TKey; href: string; icon: typeof Home; primary?: boolean }[] = [
  { label: 'nav.home', href: '/', icon: Home },
  { label: 'nav.cars', href: '/cars', icon: Car },
  { label: 'nav.sell', href: '/sell', icon: Key, primary: true },
  { label: 'nav.services', href: '/services', icon: Wrench },
];

export function BottomNav() {
  const { pathname } = useLocation();
  const { t } = useLang();
  const contact = useContact();
  const call = contact.callAction();

  return (
    <nav className="bottom-nav" aria-label={t('nav.quick')}>
      {ITEMS.map((item) => {
        const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            to={item.href}
            className={`bottom-nav__item ${active ? 'is-active' : ''} ${item.primary ? 'bottom-nav__item--primary' : ''}`.trim()}
            aria-current={active ? 'page' : undefined}
          >
            <Icon size={21} />
            <span>{t(item.label)}</span>
          </Link>
        );
      })}
      <a className="bottom-nav__item" href={contact.tel} onClick={call.onClick} aria-label={t('common.callAria')}>
        <Phone size={20} />
        <span>{t('common.callShort')}</span>
      </a>
    </nav>
  );
}
