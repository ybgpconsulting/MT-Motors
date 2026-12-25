import { Link } from 'react-router-dom';
import { addressLine } from '../../shared/defaults';
import { pageMeta } from '../../shared/meta';
import { Clock } from '../components/icons';
import { useContact } from '../lib/contact';
import { useLang } from '../lib/i18n';
import { useSite } from '../lib/site-context';
import { usePageMeta } from '../lib/usePageMeta';

export function About() {
  const { settings } = useSite();
  const { t, pick } = useLang();
  const call = useContact().callAction();

  usePageMeta(pageMeta('/about', settings, window.location.origin));

  return (
    <>
      <section className="page-head">
        <div className="shell">
          <h1>{pick('About MT Motors in Baghpat', 'बागपत में MT Motors के बारे में')}</h1>
          <p>
            {pick(
              'MT Motors is a used-car dealership and car service and repair centre in Tatiri, Baghpat, Uttar Pradesh.',
              'MT Motors टटीरी, बागपत, उत्तर प्रदेश में सेकंड-हैंड कारों की डीलरशिप और कार सर्विस व मरम्मत केंद्र है।',
            )}
          </p>
        </div>
      </section>

      <section className="section section--tight">
        <div className="shell">
          <h2 className="h2">{pick('What we do', 'हम क्या करते हैं')}</h2>
          <div className="value-grid">
            <article className="value-item">
              <h3>{pick('Used cars', 'सेकंड-हैंड कारें')}</h3>
              <p>
                {pick(
                  'Browse current vehicles listed by MT Motors. Contact the team to confirm availability, price and viewing details.',
                  'MT Motors की मौजूदा कारें देखें। उपलब्धता, कीमत और कार देखने की जानकारी के लिए टीम से संपर्क करें।',
                )}
              </p>
              <Link className="link-arrow" to="/cars">
                {t('footer.usedCars')}
              </Link>
            </article>
            <article className="value-item">
              <h3>{pick('Sell your car', 'अपनी कार बेचें')}</h3>
              <p>
                {pick(
                  'Talk to MT Motors about your car and the next steps for selling it.',
                  'अपनी कार बेचने की प्रक्रिया और अगले कदमों के बारे में MT Motors से बात करें।',
                )}
              </p>
              <Link className="link-arrow" to="/sell">
                {t('footer.sellYours')}
              </Link>
            </article>
            <article className="value-item">
              <h3>{pick('Service and repair', 'सर्विस और मरम्मत')}</h3>
              <p>
                {pick(
                  'Contact the workshop in Tatiri for car servicing, repairs and breakdown assistance.',
                  'कार सर्विस, मरम्मत और ब्रेकडाउन सहायता के लिए टटीरी स्थित वर्कशॉप से संपर्क करें।',
                )}
              </p>
              <Link className="link-arrow" to="/services">
                {t('footer.serviceRepair')}
              </Link>
            </article>
          </div>
        </div>
      </section>

      <section className="section section--tight">
        <div className="shell">
          <div className="contact-card">
            <h2 className="h2">{pick('Visit or contact MT Motors', 'MT Motors आएँ या संपर्क करें')}</h2>
            <p>{addressLine(settings)}</p>
            <p className="hours-pill">
              <Clock size={14} /> {pick(settings.hours, '24 घंटे खुला')}
            </p>
            <div className="row">
              <a className="btn btn--primary" href={call.href} onClick={call.onClick}>
                {settings.phone}
              </a>
              <Link className="btn btn--ghost" to="/contact">
                {t('footer.contactDir')}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
