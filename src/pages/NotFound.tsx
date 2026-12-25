import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui';
import { useLang } from '../lib/i18n';
import { usePageMeta } from '../lib/usePageMeta';

export function NotFound() {
  const { t } = useLang();

  usePageMeta({
    title: 'Page not found',
    description: 'The page you were looking for does not exist.',
    noindex: true,
  });

  return (
    <section className="section">
      <div className="shell">
        <EmptyState
          title={t('nf.title')}
          actions={
            <>
              <Link className="btn btn--primary" to="/">
                {t('nf.home')}
              </Link>
              <Link className="btn btn--ghost" to="/cars">
                {t('cd.browse')}
              </Link>
            </>
          }
        >
          {t('nf.text')}
        </EmptyState>
      </div>
    </section>
  );
}
