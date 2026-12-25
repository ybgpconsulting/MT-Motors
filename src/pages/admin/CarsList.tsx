import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Car, CarStatus } from '../../../shared/types';
import { CAR_STATUSES, STATUS_LABELS } from '../../../shared/types';
import { carName, formatKm, formatPrice } from '../../../shared/site';
import { Eye, Plus, Search } from '../../components/icons';
import { api } from '../../lib/api';
import { Confirm, PageHeader, ToastHost, useToast } from './admin-ui';

export function CarsList() {
  const [cars, setCars] = useState<Car[] | null>(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'all' | CarStatus>('all');
  const [pending, setPending] = useState<Car | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const { toast, showToast } = useToast();

  const load = () => {
    setLoadError(null);
    api.admin
      .cars()
      .then((payload) => setCars(payload.cars))
      .catch((err: Error) => setLoadError(err.message));
  };

  useEffect(load, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (cars ?? []).filter((car) => {
      if (status !== 'all' && car.status !== status) return false;
      if (!q) return true;
      return `${car.make} ${car.model} ${car.variant ?? ''} ${car.slug}`.toLowerCase().includes(q);
    });
  }, [cars, query, status]);

  const changeStatus = async (car: Car, next: CarStatus) => {
    try {
      await api.admin.setStatus(car.id, next);
      setCars((current) =>
        (current ?? []).map((item) => (item.id === car.id ? { ...item, status: next } : item)),
      );
      showToast(`${carName(car)} marked ${STATUS_LABELS[next].toLowerCase()}`);
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const remove = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      await api.admin.deleteCar(pending.id);
      setCars((current) => (current ?? []).filter((item) => item.id !== pending.id));
      showToast('Listing deleted');
      setPending(null);
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Cars"
        subtitle="Add, edit and manage every vehicle listing."
        actions={
          <Link className="btn btn--primary btn--sm" to="/admin/cars/new">
            <Plus size={16} /> Add car
          </Link>
        }
      />

      <div className="cars-toolbar">
        <div className="cars-toolbar__search">
          <Search size={17} />
          <input
            className="input"
            type="search"
            placeholder="Search by make, model or slug"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search listings"
          />
        </div>
        <select
          className="select cars-toolbar__sort"
          value={status}
          onChange={(event) => setStatus(event.target.value as 'all' | CarStatus)}
          aria-label="Filter by status"
        >
          <option value="all">All statuses</option>
          {CAR_STATUSES.map((value) => (
            <option key={value} value={value}>
              {STATUS_LABELS[value]}
            </option>
          ))}
        </select>
        <span className="cars-toolbar__count">{filtered.length} shown</span>
      </div>

      <section className="card">
        <div className="table-wrap">
          {cars === null ? (
            loadError ? (
              <div className="admin-empty stack">
                <div className="alert alert--error" role="alert">{loadError}</div>
                <button type="button" className="btn btn--primary btn--sm" onClick={load}>Try again</button>
              </div>
            ) : (
              <div className="admin-empty">Loading listings…</div>
            )
          ) : filtered.length === 0 ? (
            <div className="admin-empty">
              No listings match. <Link to="/admin/cars/new">Add the first car</Link> or clear the filters.
            </div>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Vehicle</th>
                  <th>Price</th>
                  <th>Details</th>
                  <th>Status</th>
                  <th>Featured</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((car) => (
                  <tr key={car.id}>
                    <td>
                      <div className="admin-table__car">
                        <div className="admin-table__thumb">
                          {car.images[0] ? <img src={car.images[0].url} alt="" loading="lazy" /> : null}
                        </div>
                        <div className="admin-table__title">
                          <strong>{carName(car)}</strong>
                          <span>
                            {car.images.length} photo{car.images.length === 1 ? '' : 's'} · /cars/{car.slug}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="numeric">
                      {formatPrice(car.price)}
                      {car.priceNegotiable ? <span className="muted tiny"> · negotiable</span> : null}
                    </td>
                    <td>
                      <span className="tiny muted">
                        {[
                          car.registrationYear,
                          car.fuelType,
                          car.transmission,
                          car.kilometers !== null ? formatKm(car.kilometers) : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || '—'}
                      </span>
                    </td>
                    <td>
                      <select
                        className="select"
                        style={{ minHeight: 34, padding: '5px 30px 5px 10px', fontSize: '0.8rem' }}
                        value={car.status}
                        onChange={(event) => void changeStatus(car, event.target.value as CarStatus)}
                        aria-label={`Status for ${carName(car)}`}
                      >
                        {CAR_STATUSES.map((value) => (
                          <option key={value} value={value}>
                            {STATUS_LABELS[value]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>{car.featured ? <span className="badge badge--featured">Featured</span> : '—'}</td>
                    <td>
                      <div className="row-actions">
                        <a
                          className="icon-btn icon-btn--sm"
                          href={`/cars/${car.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Preview ${carName(car)}`}
                        >
                          <Eye size={15} />
                        </a>
                        <Link className="btn btn--ghost btn--sm" to={`/admin/cars/${car.id}`}>
                          Edit
                        </Link>
                        <button
                          type="button"
                          className="btn btn--danger btn--sm"
                          onClick={() => setPending(car)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <Confirm
        open={Boolean(pending)}
        title="Delete this listing?"
        confirmLabel="Delete listing"
        busy={busy}
        onCancel={() => setPending(null)}
        onConfirm={() => void remove()}
      >
        {pending ? (
          <>
            <strong>{carName(pending)}</strong> and its {pending.images.length} photo
            {pending.images.length === 1 ? '' : 's'} will be permanently removed from the website and storage.
          </>
        ) : null}
      </Confirm>

      <ToastHost toast={toast} />
    </>
  );
}
