import { useLang } from '../lib/i18n';

/** Compact EN / हिं segmented switch used in the header and mobile menu. */
export function LanguageSwitch({ block = false }: { block?: boolean }) {
  const { lang, setLang, t } = useLang();

  return (
    <div
      className={block ? 'lang-switch lang-switch--block' : 'lang-switch'}
      role="group"
      aria-label={t('lang.label')}
    >
      <button
        type="button"
        className={lang === 'en' ? 'is-active' : undefined}
        aria-pressed={lang === 'en'}
        onClick={() => setLang('en')}
      >
        EN
      </button>
      <button
        type="button"
        className={lang === 'hi' ? 'is-active' : undefined}
        aria-pressed={lang === 'hi'}
        onClick={() => setLang('hi')}
        lang="hi"
      >
        हिं
      </button>
    </div>
  );
}
