import { useMemo, useState } from 'react';
import { FUEL_TYPES } from '../../shared/types';
import { pageMeta } from '../../shared/meta';
import { KM_BANDS, VEHICLE_MAKES, modelsFor, yearOptions } from '../../shared/vehicles';
import { Reveal } from '../components/Reveal';
import { Check, Phone, WhatsApp } from '../components/icons';
import { useContact } from '../lib/contact';
import type { TKey } from '../lib/i18n';
import { useLang } from '../lib/i18n';
import { useSite } from '../lib/site-context';
import { usePageMeta } from '../lib/usePageMeta';

const OWNERS = [
  { value: 'First owner', hi: 'पहले मालिक' },
  { value: 'Second owner', hi: 'दूसरे मालिक' },
  { value: 'Third owner', hi: 'तीसरे मालिक' },
  { value: 'Fourth owner or more', hi: 'चौथे या ज़्यादा मालिक' },
];

const FUEL_HI: Record<string, string> = {
  Petrol: 'पेट्रोल',
  Diesel: 'डीज़ल',
  CNG: 'CNG',
  'Petrol + CNG': 'पेट्रोल + CNG',
  Electric: 'इलेक्ट्रिक',
  Hybrid: 'हाइब्रिड',
  LPG: 'LPG',
};

const KM_HI: Record<string, string> = {
  '0-20000': '20,000 किमी से कम',
  '20000-40000': '20,000 – 40,000 किमी',
  '40000-60000': '40,000 – 60,000 किमी',
  '60000-80000': '60,000 – 80,000 किमी',
  '80000-100000': '80,000 – 1,00,000 किमी',
  '100000-999999': '1,00,000 किमी से ज़्यादा',
};

const KM_EN: Record<string, string> = {
  '0-20000': 'Under 20,000 km',
  '20000-40000': '20,000 – 40,000 km',
  '40000-60000': '40,000 – 60,000 km',
  '60000-80000': '60,000 – 80,000 km',
  '80000-100000': '80,000 – 1,00,000 km',
  '100000-999999': 'Over 1,00,000 km',
};

export function SellCar() {
  const { settings } = useSite();
  const contact = useContact();
  const { t, pick, lang, wa } = useLang();
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [otherModel, setOtherModel] = useState('');
  const [year, setYear] = useState('');
  const [fuel, setFuel] = useState('');
  const [km, setKm] = useState('');
  const [owner, setOwner] = useState('');

  usePageMeta(pageMeta('/sell', settings, window.location.origin));

  const models = modelsFor(make);
  const isOther = make === 'Other';
  const chosenModel = isOther ? otherModel.trim() : model;

  const message = useMemo(() => {
    const lines: string[] = [];
    const vehicle = [year, make === 'Other' ? '' : make, chosenModel].filter(Boolean).join(' ');
    if (vehicle) lines.push(`Car: ${vehicle}`);
    if (fuel) lines.push(`Fuel: ${fuel}`);
    if (km) lines.push(`Driven: ${KM_EN[km] ?? km}`);
    if (owner) lines.push(`Owner: ${owner}`);
    return lines.length ? wa.sellVehicle(lines.join('\n')) : wa.sell;
  }, [chosenModel, fuel, km, make, owner, wa, year]);

  const whatsapp = contact.waAction(message);
  const call = contact.callAction();
  const complete = Boolean(make && chosenModel && year);

  const years = useMemo(() => yearOptions(), []);

  return (
    <>
      <section className="page-head">
        <div className="shell">
          <h1>{t('sell.h1')}</h1>
          <p>{t('sell.lede')}</p>
          <div className="contact-hero-actions">
            <a className="btn btn--primary btn--lg" href={call.href} onClick={call.onClick}>
              <Phone size={18} /> {t('common.call')}
            </a>
            <a className="btn btn--whatsapp btn--lg" href={whatsapp.href} target="_blank" rel="noopener noreferrer" onClick={whatsapp.onClick}>
              <WhatsApp size={18} /> {t('common.whatsappUs')}
            </a>
          </div>
        </div>
      </section>

      <section className="section section--tight">
        <div className="shell">
          <Reveal>
            <div className="sell-card">
              <div className="sell-card__head">
                <h2>{t('sell.formTitle')}</h2>
                <p className="muted tiny">{t('sell.formHint')}</p>
              </div>

              <div className="sell-form">
                <div className="field">
                  <label htmlFor="sell-make">{t('sell.make')}</label>
                  <select
                    id="sell-make"
                    className="select"
                    value={make}
                    onChange={(event) => {
                      setMake(event.target.value);
                      setModel('');
                      setOtherModel('');
                    }}
                  >
                    <option value="">{t('sell.pickMake')}</option>
                    {VEHICLE_MAKES.map((entry) => (
                      <option key={entry.make} value={entry.make}>
                        {entry.make}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="sell-model">{t('sell.model')}</label>
                  {isOther ? (
                    <input
                      id="sell-model"
                      className="input"
                      value={otherModel}
                      onChange={(event) => setOtherModel(event.target.value.slice(0, 40))}
                      placeholder={t('sell.model')}
                      autoComplete="off"
                    />
                  ) : (
                    <select
                      id="sell-model"
                      className="select"
                      value={model}
                      onChange={(event) => setModel(event.target.value)}
                      disabled={!make}
                    >
                      <option value="">{t('sell.pickModel')}</option>
                      {models.map((entry) => (
                        <option key={entry} value={entry}>
                          {entry}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="sell-year">{t('sell.year')}</label>
                  <select
                    id="sell-year"
                    className="select"
                    value={year}
                    onChange={(event) => setYear(event.target.value)}
                  >
                    <option value="">{t('sell.pickYear')}</option>
                    {years.map((entry) => (
                      <option key={entry} value={entry}>
                        {entry}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="sell-fuel">{t('sell.fuel')}</label>
                  <select
                    id="sell-fuel"
                    className="select"
                    value={fuel}
                    onChange={(event) => setFuel(event.target.value)}
                  >
                    <option value="">{t('sell.pickFuel')}</option>
                    {FUEL_TYPES.map((entry) => (
                      <option key={entry} value={entry}>
                        {lang === 'hi' ? (FUEL_HI[entry] ?? entry) : entry}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="sell-km">{t('sell.km')}</label>
                  <select id="sell-km" className="select" value={km} onChange={(event) => setKm(event.target.value)}>
                    <option value="">{t('sell.pickKm')}</option>
                    {KM_BANDS.map((entry) => (
                      <option key={entry} value={entry}>
                        {lang === 'hi' ? (KM_HI[entry] ?? entry) : (KM_EN[entry] ?? entry)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="sell-owner">{t('sell.owner')}</label>
                  <select
                    id="sell-owner"
                    className="select"
                    value={owner}
                    onChange={(event) => setOwner(event.target.value)}
                  >
                    <option value="">{t('sell.pickOwner')}</option>
                    {OWNERS.map((entry) => (
                      <option key={entry.value} value={entry.value}>
                        {lang === 'hi' ? entry.hi : entry.value}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="sell-submit">
                {complete ? (
                  <a className="btn btn--whatsapp btn--lg btn--block" href={whatsapp.href} target="_blank" rel="noopener noreferrer" onClick={whatsapp.onClick}>
                    <WhatsApp size={19} /> {t('sell.send')}
                  </a>
                ) : (
                  <button type="button" className="btn btn--whatsapp btn--lg btn--block" disabled>
                    <WhatsApp size={19} /> {t('sell.send')}
                  </button>
                )}
                <p className="tiny muted">
                  {complete
                    ? t('sell.sendHint')
                    : pick('Choose company, model and year to continue.', 'कंपनी, मॉडल और साल चुनें, फिर आगे बढ़ें।')}
                </p>
                <a className="btn btn--ghost btn--sm btn--block" href={call.href} onClick={call.onClick}>
                  <Phone size={16} /> {t('sell.callInstead', { phone: settings.phone })}
                </a>
              </div>
            </div>
          </Reveal>

          <Reveal delay={60}>
            <p className="sell-note tiny muted">{t('sell.noValuation')}</p>
          </Reveal>
        </div>
      </section>

      <section className="section section--tight">
        <div className="shell">
          <Reveal>
            <h2 className="h2">{t('sell.stepsTitle')}</h2>
            <div className="steps">
              {([
                { title: 'sell.step1t', text: 'sell.step1x' },
                { title: 'sell.step2t', text: 'sell.step2x' },
                { title: 'sell.step3t', text: 'sell.step3x' },
              ] as { title: TKey; text: TKey }[]).map((step, index) => (
                <div className="step" key={step.title}>
                  <span className="step__num">{String(index + 1).padStart(2, '0')}</span>
                  <h3>{t(step.title)}</h3>
                  <p>{t(step.text)}</p>
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal delay={80}>
            <div className="sell-ready">
              <h3>{t('sell.readyTitle')}</h3>
              <ul className="checklist">
                {(['sell.ready1', 'sell.ready2', 'sell.ready3', 'sell.ready4'] as const).map((key) => (
                  <li key={key}>
                    <Check size={16} />
                    <span>{t(key)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
