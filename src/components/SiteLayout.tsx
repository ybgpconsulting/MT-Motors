import { useEffect, useMemo, useRef } from 'react';
import { MotionConfig } from 'motion/react';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { useLang } from '../lib/i18n';
import { useSite } from '../lib/site-context';
import { BottomNav } from './BottomNav';
import { Footer } from './Footer';
import { Header } from './Header';

const TABS = ['/', '/cars', '/sell', '/services'];

export function SiteLayout() {
  const { settings, error, loading, refresh } = useSite();
  const { t } = useLang();
  const { pathname } = useLocation();
  const navigation = useNavigationType();
  const main = useRef<HTMLElement>(null);
  const shown = useRef(pathname);
  const announcement = settings.announcement;

  // Tabs cross-fade, deeper screens slide in, going back slides the other way.
  // The first screen appears without animation.
  const motionClass = useMemo(() => {
    if (shown.current === pathname) return '';
    if (navigation === 'POP') return 'screen--back';
    return TABS.includes(pathname) ? 'screen--tab' : 'screen--push';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    if (shown.current === pathname) return;
    shown.current = pathname;
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="site">
        <a className="skip-link" href="#main">
          {t('nav.skip')}
        </a>

        {announcement.enabled && announcement.text ? (
          <div className="announcement">
            <div className="shell announcement__inner">
              {announcement.href ? (
                <a href={announcement.href}>{announcement.text}</a>
              ) : (
                <span>{announcement.text}</span>
              )}
            </div>
          </div>
        ) : null}

        {error && !loading ? (
          <div className="shell" role="alert">
            <div className="alert alert--error">
              {t('common.siteDataError')}{' '}
              <button type="button" className="btn btn--ghost btn--sm" onClick={refresh}>
                {t('common.retry')}
              </button>
            </div>
          </div>
        ) : null}

        <Header />
        <main id="main" ref={main} tabIndex={-1}>
          <div className={`screen ${motionClass}`.trim()} key={pathname}>
            <Outlet />
          </div>
        </main>
        <Footer />
        <BottomNav />
      </div>
    </MotionConfig>
  );
}
