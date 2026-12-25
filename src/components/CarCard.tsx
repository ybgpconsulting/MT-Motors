import { useRef } from 'react';
import { Link } from 'react-router-dom';
import type { Car } from '../../shared/types';
import { carName, formatKm, formatPrice } from '../../shared/site';
import { useContact } from '../lib/contact';
import type { TKey } from '../lib/i18n';
import { useLang } from '../lib/i18n';
import { useSite } from '../lib/site-context';
import { WhatsApp } from './icons';

const STATUS_KEY: Record<Car['status'], TKey> = {
  available: 'status.available',
  reserved: 'status.reserved',
  sold: 'status.sold',
  inactive: 'status.inactive',
};

export function CarCard({
  car,
  priority = false,
  layout = 'grid',
}: {
  car: Car;
  priority?: boolean;
  layout?: 'grid' | 'list';
}) {
  const cardRef = useRef<HTMLElement>(null);
  const { settings } = useSite();
  const contact = useContact();
  const { t, wa } = useLang();
  const primary = car.images[0];
  const name = carName(car);
  const year = car.registrationYear ?? car.manufacturingYear;
  const url = `${typeof window !== 'undefined' ? window.location.origin : ''}/cars/${car.slug}`;
  const whatsapp = contact.waAction(wa.carEnquiry(name, url), car.slug);

  const handleMove = (event: React.PointerEvent<HTMLElement>) => {
    const node = cardRef.current;
    if (layout === 'list' || !node || event.pointerType === 'touch') return;
    if (!window.matchMedia('(hover: hover)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = node.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    node.style.transform = `perspective(900px) rotateX(${(-py * 3).toFixed(2)}deg) rotateY(${(
      px * 3
    ).toFixed(2)}deg) translateY(-4px)`;
  };

  const handleLeave = () => {
    if (cardRef.current) cardRef.current.style.transform = '';
  };

  return (
    <article
      className={`car-card ${layout === 'list' ? 'car-card--list' : ''}`.trim()}
      ref={cardRef}
      onPointerMove={layout === 'list' ? undefined : handleMove}
      onPointerLeave={layout === 'list' ? undefined : handleLeave}
    >
      <div className="car-card__media">
        {primary ? (
          <img
            src={primary.url}
            alt={primary.alt || `${name} at ${settings.businessName}`}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            width={primary.width ?? 1200}
            height={primary.height ?? 900}
            fetchPriority={priority ? 'high' : 'auto'}
          />
        ) : (
          <div className="car-card__placeholder">{t('card.photosSoon')}</div>
        )}
        <div className="car-card__badges">
          <span className={`badge badge--${car.status}`}>{t(STATUS_KEY[car.status])}</span>
          {car.featured ? <span className="badge badge--featured">{t('card.featured')}</span> : null}
        </div>
      </div>

      <div className="car-card__body">
        <div className="car-card__head">
          <h3 className="car-card__title">
            <Link to={`/cars/${car.slug}`}>{name}</Link>
          </h3>
          {layout === 'grid' && car.variant ? <span className="car-card__variant">{car.variant}</span> : null}
        </div>

        <div className="car-card__price">
          <strong>{formatPrice(car.price)}</strong>
          {car.price !== null && car.priceNegotiable ? <span>{t('card.negotiable')}</span> : null}
        </div>

        <ul className="car-card__specs">
          {year ? <li>{year}</li> : null}
          {car.fuelType ? <li>{car.fuelType}</li> : null}
          {car.transmission ? <li>{car.transmission}</li> : null}
          {car.kilometers !== null ? <li>{formatKm(car.kilometers)}</li> : null}
        </ul>

        <div className="car-card__foot">
          <span className="car-card__location">
            {car.location || `${settings.address.city}, ${settings.address.state}`}
          </span>
          <div className="car-card__actions">
            <Link className="btn btn--ghost btn--sm" to={`/cars/${car.slug}`}>
              {t('card.view')}
            </Link>
            <a
              className="icon-btn icon-btn--whatsapp"
              href={whatsapp.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={whatsapp.onClick}
              aria-label={t('card.enquireAria', { name })}
            >
              <WhatsApp size={17} />
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
