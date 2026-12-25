import { Outlet } from 'react-router-dom';
import { useLang } from '../lib/i18n';
import { useSite } from '../lib/site-context';
import { BottomNav } from './BottomNav';
import { Footer } from './Footer';
import { Header } from './Header';

export function SiteLayout() {
  const { settings, error, loading, refresh } = useSite();
  const { t } = useLang();
  const announcement = settings.announcement;

  return (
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
      <main id="main">
        <Outlet />
      </main>
      <Footer />
      <BottomNav />
    </div>
  );
}
