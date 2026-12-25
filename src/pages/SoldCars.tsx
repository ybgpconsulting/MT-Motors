import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Car } from '../../shared/types';
import { pageMeta } from '../../shared/meta';
import { CarCard } from '../components/CarCard';
import { CardSkeletons, EmptyState } from '../components/ui';
import { WhatsApp } from '../components/icons';
import { api } from '../lib/api';
import { initialData, isInitialDataFresh } from '../lib/initial-data';
import { useContact } from '../lib/contact';
import { useLang } from '../lib/i18n';
import { useSite } from '../lib/site-context';
import { usePageMeta } from '../lib/usePageMeta';

export function SoldCars() {
  const { settings } = useSite();
  const contact = useContact();
  const { t, wa } = useLang();
  const [cars, setCars] = useState<Car[] | null>(initialData.sold ?? null);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  usePageMeta(pageMeta('/sold', settings, window.location.origin));

  useEffect(() => {
    if (initialData.sold && isInitialDataFresh()) return;
    let cancelled = false;
    setError(false);
    api
      .sold()
      .then((payload) => {
        if (!cancelled) setCars(payload.cars);
      })
      .catch(() => {
        if (!cancelled && !initialData.sold) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const whatsapp = contact.waAction(wa.general);

  return (
    <>
      <section className="page-head">
        <div className="shell">
          <h1>{t('sold.h1')}</h1>
          <p>{t('sold.lede')}</p>
        </div>
      </section>

      <section className="section section--tight">
        <div className="shell">
          {error ? (
            <EmptyState
              title={t('sold.loadError')}
              actions={
                <button type="button" className="btn btn--primary" onClick={() => setReloadKey((key) => key + 1)}>
                  {t('common.retry')}
                </button>
              }
            />
          ) : cars === null ? (
            <CardSkeletons count={3} />
          ) : cars.length > 0 ? (
            <div className="car-grid car-grid--3">
              {cars.map((car) => (
                <CarCard key={car.id} car={car} />
              ))}
            </div>
          ) : (
            <EmptyState
              title={t('sold.emptyTitle')}
              actions={
                <>
                  <Link className="btn btn--primary" to="/cars">
                    {t('cd.browse')}
                  </Link>
                  <a className="btn btn--whatsapp" href={whatsapp.href} target="_blank" rel="noopener noreferrer" onClick={whatsapp.onClick}>
                    <WhatsApp size={17} /> {t('sold.askStock')}
                  </a>
                </>
              }
            >
              {t('sold.emptyText')}
            </EmptyState>
          )}
        </div>
      </section>
    </>
  );
}
