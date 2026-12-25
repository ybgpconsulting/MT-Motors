import { Link } from 'react-router-dom';
import type { Car } from '../../shared/types';
import { carName, formatKm, formatPrice } from '../../shared/site';
import { useContact } from '../lib/contact';
import type { TKey } from '../lib/i18n';
import { useLang } from '../lib/i18n';
import { useSite } from '../lib/site-context';
import { Image, WhatsApp } from './icons';

const STATUS_KEY: Record<Car['status'], TKey> = {
  available: 'status.available',
  reserved: 'status.reserved',
  sold: 'status.sold',
  inactive: 'status.inactive',
};

export function CarCard({ car, priority = false }: { car: Car; priority?: boolean }) {
  const { settings } = useSite();
  const contact = useContact();
  const { t, wa } = useLang();
  const primary = car.images[0];
  const name = carName(car);
  const url = `${window.location.origin}/cars/${car.slug}`;
  const whatsapp = contact.waAction(wa.carEnquiry(name, url), car.slug);
  const specs = [
    car.registrationYear ?? car.manufacturingYear,
    car.kilometers !== null ? formatKm(car.kilometers) : null,
    car.fuelType,
    car.transmission,
  ].filter(Boolean);

  return (
    <article className="car-card">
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
          {/* "Available" is the normal case; only say so when it is not. */}
          {car.status !== 'available' ? (
            <span className={`badge badge--${car.status}`}>{t(STATUS_KEY[car.status])}</span>
          ) : null}
          {car.featured ? <span className="badge badge--featured">{t('card.featured')}</span> : null}
        </div>
        {car.images.length > 1 ? (
          <span className="car-card__count">
            <Image size={13} /> {car.images.length}
          </span>
        ) : null}
      </div>

      <div className="car-card__body">
        <h3 className="car-card__title">
          <Link to={`/cars/${car.slug}`}>{name}</Link>
        </h3>
        <ul className="car-card__specs">
          {specs.map((spec) => (
            <li key={spec}>{spec}</li>
          ))}
        </ul>
        <div className="car-card__foot">
          <p className="car-card__price">
            <strong>{formatPrice(car.price)}</strong>
            {car.price !== null && car.priceNegotiable ? <span>{t('card.negotiable')}</span> : null}
          </p>
          <a
            className="icon-btn icon-btn--whatsapp"
            href={whatsapp.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={whatsapp.onClick}
            aria-label={t('card.enquireAria', { name })}
          >
            <WhatsApp size={20} />
          </a>
        </div>
      </div>
    </article>
  );
}
