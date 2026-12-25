import { Link, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { useContact } from '../lib/contact';
import type { TKey } from '../lib/i18n';
import { useLang } from '../lib/i18n';
import { Car, Home, Key, Phone, Wrench } from './icons';

const ITEMS: { label: TKey; href: string; icon: typeof Home }[] = [
  { label: 'nav.home', href: '/', icon: Home },
  { label: 'nav.cars', href: '/cars', icon: Car },
  { label: 'nav.sell', href: '/sell', icon: Key },
  { label: 'nav.services', href: '/services', icon: Wrench },
];

export function BottomNav() {
  const { pathname } = useLocation();
  const { t } = useLang();
  const contact = useContact();
  const call = contact.callAction();

  // A single car has its own call and WhatsApp bar in this position.
  if (pathname.startsWith('/cars/')) return null;

  return (
    <nav className="tab-bar" aria-label={t('nav.quick')}>
      {ITEMS.map((item) => {
        const active = pathname === item.href;
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            to={item.href}
            className={`tab-bar__item ${active ? 'is-active' : ''}`.trim()}
            aria-current={active ? 'page' : undefined}
          >
            <span className="tab-bar__icon">
              {active ? (
                <motion.span
                  className="tab-bar__pill"
                  layoutId="tab-pill"
                  transition={{ type: 'spring', stiffness: 480, damping: 38 }}
                />
              ) : null}
              <Icon size={22} />
            </span>
            <span>{t(item.label)}</span>
          </Link>
        );
      })}
      <a className="tab-bar__item" href={contact.tel} onClick={call.onClick} aria-label={t('common.callAria')}>
        <span className="tab-bar__icon">
          <Phone size={21} />
        </span>
        <span>{t('common.callShort')}</span>
      </a>
    </nav>
  );
}
