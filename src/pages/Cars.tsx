import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { Car } from '../../shared/types';
import { formatNumber } from '../../shared/site';
import { pageMeta } from '../../shared/meta';
import { CarCard } from '../components/CarCard';
import { Reveal } from '../components/Reveal';
import { CardSkeletons, EmptyState } from '../components/ui';
import { ChevronDown, Close, Search, WhatsApp } from '../components/icons';
import { api } from '../lib/api';
import { initialData, isInitialDataFresh } from '../lib/initial-data';
import { useContact } from '../lib/contact';
import type { TKey } from '../lib/i18n';
import { useLang } from '../lib/i18n';
import { useSite } from '../lib/site-context';
import { usePageMeta } from '../lib/usePageMeta';

type SortKey = 'newest' | 'price-asc' | 'price-desc' | 'year-desc' | 'km-asc';

const SORT_LABELS: Record<SortKey, TKey> = {
  newest: 'cars.sortNewest',
  'price-asc': 'cars.sortPriceAsc',
  'price-desc': 'cars.sortPriceDesc',
  'year-desc': 'cars.sortYear',
  'km-asc': 'cars.sortKm',
};

const BUDGETS: { key: string; min: string; max: string; label: TKey }[] = [
  { key: 'all', min: '', max: '', label: 'cars.chipAll' },
  { key: 'u3', min: '', max: '300000', label: 'cars.chipUnder3' },
  { key: '3to5', min: '300000', max: '500000', label: 'cars.chip3to5' },
  { key: '5to8', min: '500000', max: '800000', label: 'cars.chip5to8' },
  { key: '8plus', min: '800000', max: '', label: 'cars.chip8plus' },
];

function effectiveYear(car: Car): number {
  return car.registrationYear ?? car.manufacturingYear ?? 0;
}

export function Cars() {
  const { settings } = useSite();
  const contact = useContact();
  const { t, wa } = useLang();
  const [params, setParams] = useSearchParams();
  const [cars, setCars] = useState<Car[] | null>(initialData.cars ?? null);
  const [error, setError] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  usePageMeta(pageMeta('/cars', settings, window.location.origin));

  useEffect(() => {
    if (initialData.cars && isInitialDataFresh()) return;
    let cancelled = false;
    setError(null);
    api
      .cars('?perPage=200')
      .then((payload) => {
        if (!cancelled) setCars(payload.cars);
      })
      .catch((err: Error) => {
        if (!cancelled && !initialData.cars) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const get = (key: string, fallback = '') => params.get(key) ?? fallback;

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === 'make') next.delete('model');
    setParams(next, { replace: true });
  };

  const reset = () => setParams(new URLSearchParams(), { replace: true });

  const setBudget = (min: string, max: string) => {
    const next = new URLSearchParams(params);
    next.delete('minPrice');
    next.delete('maxPrice');
    if (min) next.set('minPrice', min);
    if (max) next.set('maxPrice', max);
    setParams(next, { replace: true });
  };

  const pool = useMemo(
    () => (cars ?? []).filter((car) => car.status === 'available' || car.status === 'reserved'),
    [cars],
  );

  const facets = useMemo(() => {
    const makes = new Set<string>();
    const models = new Set<string>();
    const fuels = new Set<string>();
    const transmissions = new Set<string>();
    const bodies = new Set<string>();
    const years: number[] = [];
    for (const car of pool) {
      makes.add(car.make);
      models.add(`${car.make}|||${car.model}`);
      if (car.fuelType) fuels.add(car.fuelType);
      if (car.fuelType === 'Petrol + CNG') fuels.add('CNG');
      if (car.transmission) transmissions.add(car.transmission);
      if (car.bodyType) bodies.add(car.bodyType);
      const year = effectiveYear(car);
      if (year) years.push(year);
    }
    return {
      makes: [...makes].sort(),
      models: [...models].sort(),
      fuels: [...fuels].sort(),
      transmissions: [...transmissions].sort(),
      bodies: [...bodies].sort(),
      minYear: years.length ? Math.min(...years) : null,
      maxYear: years.length ? Math.max(...years) : null,
    };
  }, [pool]);

  const modelOptions = useMemo(() => {
    const make = get('make');
    return facets.models
      .filter((entry) => (make ? entry.startsWith(`${make}|||`) : true))
      .map((entry) => entry.split('|||')[1])
      .filter((value, index, all) => all.indexOf(value) === index)
      .sort();
  }, [facets.models, params]);

  const filtered = useMemo(() => {
    const q = get('q').trim().toLowerCase();
    const make = get('make');
    const model = get('model');
    const fuel = get('fuel');
    const transmission = get('transmission');
    const body = get('body');
    const status = get('status', 'all');
    const minPrice = Number(get('minPrice')) || 0;
    const maxPrice = Number(get('maxPrice')) || 0;
    const minYear = Number(get('minYear')) || 0;
    const maxYear = Number(get('maxYear')) || 0;
    const maxKm = Number(get('maxKm')) || 0;

    const result = pool.filter((car) => {
      if (status === 'available' && car.status !== 'available') return false;
      if (status === 'reserved' && car.status !== 'reserved') return false;
      if (make && car.make !== make) return false;
      if (model && car.model !== model) return false;
      // A petrol car with a CNG kit is still a CNG car to a buyer.
      if (fuel && car.fuelType !== fuel && !(fuel === 'CNG' && car.fuelType === 'Petrol + CNG')) return false;
      if (transmission && car.transmission !== transmission) return false;
      if (body && car.bodyType !== body) return false;
      if (minPrice && (car.price === null || car.price < minPrice)) return false;
      if (maxPrice && (car.price === null || car.price > maxPrice)) return false;
      const year = effectiveYear(car);
      if (minYear && year < minYear) return false;
      if (maxYear && year > maxYear) return false;
      if (maxKm && (car.kilometers === null || car.kilometers > maxKm)) return false;
      if (q) {
        const haystack = `${car.make} ${car.model} ${car.variant ?? ''} ${car.description ?? ''} ${car.bodyType ?? ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const sort = get('sort', 'newest') as SortKey;
    result.sort((a, b) => {
      switch (sort) {
        case 'price-asc':
          return (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER);
        case 'price-desc':
          return (b.price ?? -1) - (a.price ?? -1);
        case 'year-desc':
          return effectiveYear(b) - effectiveYear(a);
        case 'km-asc':
          return (a.kilometers ?? Number.MAX_SAFE_INTEGER) - (b.kilometers ?? Number.MAX_SAFE_INTEGER);
        default:
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });
    return result;
  }, [pool, params]);

  const activeChips: { key: string; label: string }[] = [];
  const chip = (key: string, label: string, value: string) => {
    if (value) activeChips.push({ key, label });
  };
  chip('q', `“${get('q')}”`, get('q'));
  chip('make', get('make'), get('make'));
  chip('model', get('model'), get('model'));
  chip('fuel', get('fuel'), get('fuel'));
  chip('transmission', get('transmission'), get('transmission'));
  chip('body', get('body'), get('body'));
  if (get('minPrice') || get('maxPrice')) {
    const minPriceLabel = Number(get('minPrice')) > 0 ? `₹${formatNumber(Number(get('minPrice')))}` : '₹0';
    const maxPriceLabel = Number(get('maxPrice')) > 0 ? `₹${formatNumber(Number(get('maxPrice')))}` : '…';
    activeChips.push({
      key: 'price',
      label: `${minPriceLabel} – ${maxPriceLabel}`,
    });
  }
  if (get('minYear') || get('maxYear')) {
    activeChips.push({ key: 'year', label: `${get('minYear') || '…'} – ${get('maxYear') || '…'}` });
  }
  chip('maxKm', `≤ ${formatNumber(Number(get('maxKm')))} km`, get('maxKm'));
  if (get('status', 'all') !== 'all') {
    activeChips.push({ key: 'status', label: get('status') === 'available' ? t('cars.available') : t('cars.reserved') });
  }

  const removeChip = (key: string) => {
    const next = new URLSearchParams(params);
    if (key === 'price') {
      next.delete('minPrice');
      next.delete('maxPrice');
    } else if (key === 'year') {
      next.delete('minYear');
      next.delete('maxYear');
    } else {
      next.delete(key);
      if (key === 'make') next.delete('model');
    }
    setParams(next, { replace: true });
  };

  const waAsk = contact.waAction(wa.general);
  const budgetKey = BUDGETS.find((b) => get('minPrice') === b.min && get('maxPrice') === b.max)?.key;
  const resultCount =
    cars === null
      ? t('cars.loading')
      : filtered.length === 1
        ? t('cars.countOne', { count: filtered.length })
        : t('cars.countMany', { count: filtered.length });

  return (
    <>
      <section className="page-head cars-page-head">
        <div className="shell">
          <div className="cars-intro">
            <div className="cars-intro__copy">
              <span className="eyebrow">
                {settings.businessName} · {settings.address.city}
              </span>
              <h1>{t('cars.h1')}</h1>
              <p>{t('cars.lede')}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section section--tight cars-section">
        <div className="shell">
          <div className="cars-explorer">
            <div className="cars-toolbar">
              <div className="cars-toolbar__search">
                <Search size={17} />
                <input
                  className="input"
                  type="search"
                  placeholder={t('cars.search')}
                  aria-label={t('cars.search')}
                  value={get('q')}
                  onChange={(event) => setFilter('q', event.target.value)}
                />
              </div>
              <select
                className="select cars-toolbar__sort"
                aria-label={t('cars.sort')}
                value={get('sort', 'newest')}
                onChange={(event) => setFilter('sort', event.target.value)}
              >
                {Object.entries(SORT_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {t(label)}
                  </option>
                ))}
              </select>
            </div>

            <div className="cars-results-head">
              <h2>{t('cars.results')}</h2>
              <div className="cars-results-actions">
                <span className="cars-results-count" aria-live="polite">
                  {resultCount}
                </span>
                <div className="cars-filter-actions">
                  <button
                    type="button"
                    className="cars-filter-trigger"
                    onClick={() => setFiltersOpen((open) => !open)}
                    aria-expanded={filtersOpen}
                    aria-controls="cars-advanced-filters"
                    aria-label={filtersOpen ? t('cars.hideFilters') : t('cars.filters')}
                  >
                    <span>{filtersOpen ? t('cars.hideFilters') : t('cars.filters')}</span>
                    {activeChips.length > 0 ? (
                      <span className="cars-filter-count">{activeChips.length}</span>
                    ) : null}
                    <ChevronDown size={17} />
                  </button>
                  {activeChips.length > 0 ? (
                    <button type="button" className="btn btn--quiet btn--sm" onClick={reset}>
                      {t('cars.reset')}
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            <section
              className={`filters ${filtersOpen ? 'is-open' : ''}`.trim()}
              id="cars-advanced-filters"
              aria-label={t('cars.filters')}
              aria-hidden={!filtersOpen}
            >
              <div className="filters__head">
                <h2>{t('cars.filters')}</h2>
                <p>{t('cars.filterHint')}</p>
              </div>
              <div className="filters__quick">
                <span className="cars-quick__label">{t('cars.quick')}</span>
                <div className="quick-chips" role="group" aria-label={t('cars.quick')}>
                  {BUDGETS.map((budget) => (
                    <button
                      key={budget.key}
                      type="button"
                      className={`chip ${budgetKey === budget.key ? 'is-active' : ''}`.trim()}
                      aria-pressed={budgetKey === budget.key}
                      onClick={() => setBudget(budget.min, budget.max)}
                    >
                      {t(budget.label)}
                    </button>
                  ))}
                  {facets.fuels.map((fuel) => (
                    <button
                      key={fuel}
                      type="button"
                      className={`chip ${get('fuel') === fuel ? 'is-active' : ''}`.trim()}
                      aria-pressed={get('fuel') === fuel}
                      onClick={() => setFilter('fuel', get('fuel') === fuel ? '' : fuel)}
                    >
                      {fuel}
                    </button>
                  ))}
                  {facets.transmissions.includes('Automatic') ? (
                    <button
                      type="button"
                      className={`chip ${get('transmission') === 'Automatic' ? 'is-active' : ''}`.trim()}
                      aria-pressed={get('transmission') === 'Automatic'}
                      onClick={() =>
                        setFilter('transmission', get('transmission') === 'Automatic' ? '' : 'Automatic')
                      }
                    >
                      {t('cars.chipAutomatic')}
                    </button>
                  ) : null}
                </div>
              </div>
              <div className="filters__body">
                <div className="filters__group">
                  <label className="field__label" htmlFor="filter-make">
                    {t('cars.brand')}
                  </label>
                  <select
                    id="filter-make"
                    className="select"
                    value={get('make')}
                    onChange={(event) => setFilter('make', event.target.value)}
                  >
                    <option value="">{t('cars.allBrands')}</option>
                    {facets.makes.map((make) => (
                      <option key={make} value={make}>
                        {make}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="filters__group">
                  <label className="field__label" htmlFor="filter-model">
                    {t('cars.model')}
                  </label>
                  <select
                    id="filter-model"
                    className="select"
                    value={get('model')}
                    onChange={(event) => setFilter('model', event.target.value)}
                    disabled={modelOptions.length === 0}
                  >
                    <option value="">{t('cars.allModels')}</option>
                    {modelOptions.map((model) => (
                      <option key={model} value={model}>
                        {model}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="filters__group">
                  <span className="field__label">{t('cars.budget')}</span>
                  <div className="row" style={{ gap: 8 }}>
                    <input
                      className="input"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      placeholder={t('cars.min')}
                      aria-label={t('cars.min')}
                      value={get('minPrice')}
                      onChange={(event) => setFilter('minPrice', event.target.value)}
                    />
                    <input
                      className="input"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      placeholder={t('cars.max')}
                      aria-label={t('cars.max')}
                      value={get('maxPrice')}
                      onChange={(event) => setFilter('maxPrice', event.target.value)}
                    />
                  </div>
                </div>

                <div className="filters__group">
                  <span className="field__label">{t('cars.year')}</span>
                  <div className="row" style={{ gap: 8 }}>
                    <select
                      className="select"
                      aria-label={t('cars.from')}
                      value={get('minYear')}
                      onChange={(event) => setFilter('minYear', event.target.value)}
                    >
                      <option value="">{t('cars.from')}</option>
                      {facets.minYear && facets.maxYear
                        ? Array.from({ length: facets.maxYear - facets.minYear + 1 }, (_, i) => facets.minYear! + i)
                            .reverse()
                            .map((year) => (
                              <option key={year} value={year}>
                                {year}
                              </option>
                            ))
                        : null}
                    </select>
                    <select
                      className="select"
                      aria-label={t('cars.to')}
                      value={get('maxYear')}
                      onChange={(event) => setFilter('maxYear', event.target.value)}
                    >
                      <option value="">{t('cars.to')}</option>
                      {facets.minYear && facets.maxYear
                        ? Array.from({ length: facets.maxYear - facets.minYear + 1 }, (_, i) => facets.minYear! + i)
                            .reverse()
                            .map((year) => (
                              <option key={year} value={year}>
                                {year}
                              </option>
                            ))
                        : null}
                    </select>
                  </div>
                </div>

                <div className="filters__group">
                  <label className="field__label" htmlFor="filter-fuel">
                    {t('cars.fuel')}
                  </label>
                  <select
                    id="filter-fuel"
                    className="select"
                    value={get('fuel')}
                    onChange={(event) => setFilter('fuel', event.target.value)}
                  >
                    <option value="">{t('cars.anyFuel')}</option>
                    {facets.fuels.map((fuel) => (
                      <option key={fuel} value={fuel}>
                        {fuel}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="filters__group">
                  <label className="field__label" htmlFor="filter-transmission">
                    {t('cars.transmission')}
                  </label>
                  <select
                    id="filter-transmission"
                    className="select"
                    value={get('transmission')}
                    onChange={(event) => setFilter('transmission', event.target.value)}
                  >
                    <option value="">{t('cars.anyTransmission')}</option>
                    {facets.transmissions.map((transmission) => (
                      <option key={transmission} value={transmission}>
                        {transmission}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="filters__group">
                  <label className="field__label" htmlFor="filter-body">
                    {t('cars.body')}
                  </label>
                  <select
                    id="filter-body"
                    className="select"
                    value={get('body')}
                    onChange={(event) => setFilter('body', event.target.value)}
                  >
                    <option value="">{t('cars.anyBody')}</option>
                    {facets.bodies.map((body) => (
                      <option key={body} value={body}>
                        {body}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="filters__group">
                  <label className="field__label" htmlFor="filter-km">
                    {t('cars.km')}
                  </label>
                  <select
                    id="filter-km"
                    className="select"
                    value={get('maxKm')}
                    onChange={(event) => setFilter('maxKm', event.target.value)}
                  >
                    <option value="">{t('cars.anyKm')}</option>
                    <option value="20000">{t('cars.km20')}</option>
                    <option value="40000">{t('cars.km40')}</option>
                    <option value="60000">{t('cars.km60')}</option>
                    <option value="80000">{t('cars.km80')}</option>
                    <option value="100000">{t('cars.km100')}</option>
                  </select>
                </div>

                <div className="filters__group">
                  <label className="field__label" htmlFor="filter-status">
                    {t('cars.availability')}
                  </label>
                  <select
                    id="filter-status"
                    className="select"
                    value={get('status', 'all')}
                    onChange={(event) => setFilter('status', event.target.value === 'all' ? '' : event.target.value)}
                  >
                    <option value="all">{t('cars.allAvailable')}</option>
                    <option value="available">{t('cars.available')}</option>
                    <option value="reserved">{t('cars.reserved')}</option>
                  </select>
                </div>

              </div>
            </section>

            {activeChips.length > 0 ? (
              <div className="active-filters" role="group" aria-label={t('cars.activeFilters')}>
                {activeChips.map((item) => (
                  <button key={item.key} type="button" onClick={() => removeChip(item.key)}>
                    {item.label} <Close size={13} />
                  </button>
                ))}
              </div>
            ) : null}

            {error ? (
              <EmptyState
                title={t('cars.loadError', { phone: settings.phone })}
                actions={
                  <button type="button" className="btn btn--primary" onClick={() => setReloadKey((key) => key + 1)}>
                    {t('cars.retry')}
                  </button>
                }
              />
            ) : cars === null ? (
              <CardSkeletons count={4} layout="list" />
            ) : filtered.length > 0 ? (
              <ul className="car-list">
                {filtered.map((car, index) => (
                  <li key={car.id}>
                    <Reveal delay={Math.min(index, 5) * 60}>
                      <CarCard car={car} priority={index < 3} layout="list" />
                    </Reveal>
                  </li>
                ))}
              </ul>
            ) : pool.length === 0 ? (
              <EmptyState
                title={t('cars.emptyTitle')}
                actions={
                  <>
                    <a className="btn btn--whatsapp" href={waAsk.href} target="_blank" rel="noopener noreferrer" onClick={waAsk.onClick}>
                      <WhatsApp size={17} /> {t('home.askAvailable')}
                    </a>
                    <Link className="btn btn--ghost" to="/sell">
                      {t('cars.sellInstead')}
                    </Link>
                  </>
                }
              >
                {t('cars.emptyText')}
              </EmptyState>
            ) : (
              <EmptyState
                title={t('cars.noMatch')}
                actions={
                  <button type="button" className="btn btn--primary" onClick={reset}>
                    {t('cars.showAll')}
                  </button>
                }
              >
                {t('cars.noMatchText')}
              </EmptyState>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
