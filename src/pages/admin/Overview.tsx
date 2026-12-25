import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { AdminOverview } from '../../../shared/types';
import { STATUS_LABELS } from '../../../shared/types';
import { formatPrice } from '../../../shared/site';
import { ArrowRight, Check, Plus } from '../../components/icons';
import { api } from '../../lib/api';
import { PageHeader, ToastHost, useToast } from './admin-ui';

export function Overview() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { toast, showToast } = useToast();

  const load = () => {
    setError(null);
    api.admin
      .overview()
      .then(setData)
      .catch((err: Error) => {
        setError(err.message);
        showToast(err.message, 'error');
      });
  };

  useEffect(load, []);

  const totals = data?.totals;

  return (
    <>
      <PageHeader
        title="Overview"
        subtitle="Live status of the MT Motors inventory and enquiry activity."
        actions={
          <Link className="btn btn--primary btn--sm" to="/admin/cars/new">
            <Plus size={16} /> Add car
          </Link>
        }
      />

      {error ? (
        <div className="alert alert--error" role="alert">
          {error}
          <button type="button" className="btn btn--ghost btn--sm" onClick={load}>Try again</button>
        </div>
      ) : null}

      <div className="stat-grid">
        <div className="stat-card stat-card--accent">
          <span className="stat-card__label">Total listings</span>
          <span className="stat-card__value">{totals?.cars ?? '—'}</span>
          <span className="stat-card__hint">{totals?.images ?? 0} vehicle photos</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">Available</span>
          <span className="stat-card__value">{totals?.available ?? '—'}</span>
          <span className="stat-card__hint">Visible in inventory</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">Reserved</span>
          <span className="stat-card__value">{totals?.reserved ?? '—'}</span>
          <span className="stat-card__hint">Still listed, marked reserved</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">Sold</span>
          <span className="stat-card__value">{totals?.sold ?? '—'}</span>
          <span className="stat-card__hint">Hidden from inventory</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">Inactive</span>
          <span className="stat-card__value">{totals?.inactive ?? '—'}</span>
          <span className="stat-card__hint">Drafts, not published</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">Featured</span>
          <span className="stat-card__value">{totals?.featured ?? '—'}</span>
          <span className="stat-card__hint">Shown on the homepage</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">WhatsApp clicks</span>
          <span className="stat-card__value">{data?.engagement.tracked ? data.engagement.whatsapp : '—'}</span>
          <span className="stat-card__hint">
            {data?.engagement.tracked ? `${data.engagement.whatsapp7d} in the last 7 days` : 'Tracked from CTA taps'}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">Call clicks</span>
          <span className="stat-card__value">{data?.engagement.tracked ? data.engagement.calls : '—'}</span>
          <span className="stat-card__hint">
            {data?.engagement.tracked ? `${data.engagement.calls7d} in the last 7 days` : 'Tracked from CTA taps'}
          </span>
        </div>
      </div>

      <div className="admin-split">
        <section className="card">
          <div className="card__head">
            <div>
              <h2>Recently updated</h2>
              <p>The last five listings touched in the dashboard.</p>
            </div>
            <Link className="btn btn--ghost btn--sm" to="/admin/cars">
              All cars <ArrowRight size={15} />
            </Link>
          </div>
          <div className="table-wrap">
            {data && data.recent.length === 0 ? (
              <p className="admin-empty">
                No cars yet. Use <strong>Add car</strong> to publish the first listing — the homepage and inventory page
                update as soon as you save.
              </p>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Vehicle</th>
                    <th>Price</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {(data?.recent ?? []).map((car) => (
                    <tr key={car.id}>
                      <td>
                        <div className="admin-table__car">
                          <div className="admin-table__thumb">
                            {car.images[0] ? <img src={car.images[0].url} alt="" /> : null}
                          </div>
                          <div className="admin-table__title">
                            <strong>
                              {car.make} {car.model}
                            </strong>
                            <span>
                              {car.variant ?? '—'} · {car.registrationYear ?? '—'}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="numeric">{formatPrice(car.price)}</td>
                      <td>
                        <span className={`badge badge--${car.status}`}>{STATUS_LABELS[car.status]}</span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <Link className="btn btn--ghost btn--sm" to={`/admin/cars/${car.id}`}>
                            Edit
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        <section className="card">
          <div className="card__head">
            <h2>Checklist</h2>
          </div>
          <div className="card__body stack" style={{ gap: 12 }}>
            <p className="admin-help">
              Add a car with photos and it appears on the homepage (featured cars, or the newest when none are featured) and in the inventory immediately. Sold
              and inactive listings never appear in the available inventory.
            </p>
            <ul className="checklist" style={{ fontSize: '0.85rem' }}>
              <li>
                <Check size={16} />
                <span>Upload at least 3 clear photos per car</span>
              </li>
              <li>
                <Check size={16} />
                <span>Set the primary photo — it is used on cards and social previews</span>
              </li>
              <li>
                <Check size={16} />
                <span>Check the state, year and kilometres before publishing</span>
              </li>
              <li>
                <Check size={16} />
                <span>Mark a car reserved while a deal is in progress</span>
              </li>
              <li>
                <Check size={16} />
                <span>Mark it sold to remove it from inventory automatically</span>
              </li>
            </ul>
            <Link className="btn btn--ghost btn--sm" to="/admin/settings">
              Business details &amp; branding
            </Link>
          </div>
        </section>
      </div>

      <ToastHost toast={toast} />
    </>
  );
}
