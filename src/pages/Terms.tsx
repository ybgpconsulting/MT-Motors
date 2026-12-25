import { pageMeta } from '../../shared/meta';
import { TERMS_SECTIONS } from '../../shared/terms';
import { useLang } from '../lib/i18n';
import { useSite } from '../lib/site-context';
import { usePageMeta } from '../lib/usePageMeta';

export function Terms() {
  const { settings } = useSite();
  const { pick } = useLang();

  usePageMeta(pageMeta('/terms', settings, window.location.origin));

  return (
    <>
      <section className="page-head">
        <div className="shell">
          <h1>{pick('Terms of Use', 'उपयोग की शर्तें')}</h1>
          <p>
            {pick(
              'These terms explain how to use the MT Motors website and understand its vehicle listings.',
              'इन शर्तों में MT Motors वेबसाइट के उपयोग और वाहन सूची की जानकारी दी गई है।',
            )}
          </p>
        </div>
      </section>
      <section className="section">
        <div className="shell">
          {TERMS_SECTIONS.map((section) => (
            <section key={section.heading.en}>
              <h2 className="h2">{pick(section.heading.en, section.heading.hi)}</h2>
              <p>{pick(section.body.en, section.body.hi).replace('{businessName}', settings.businessName)}</p>
            </section>
          ))}
        </div>
      </section>
    </>
  );
}
