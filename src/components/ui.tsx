import type { ReactNode } from 'react';
import { Sparkle } from './icons';

export function EmptyState({
  title,
  children,
  actions,
}: {
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-state__mark" aria-hidden>
        <Sparkle size={24} />
      </span>
      <h3>{title}</h3>
      {children ? <p>{children}</p> : null}
      {actions ? <div className="empty-state__actions">{actions}</div> : null}
    </div>
  );
}

export function CardSkeletons({ count = 3, layout = 'grid' }: { count?: number; layout?: 'grid' | 'list' }) {
  return (
    <div className={layout === 'list' ? 'car-list car-list--skeleton' : 'car-grid car-grid--3'} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div className={`skeleton ${layout === 'list' ? 'skeleton--row' : 'skeleton--card'}`} key={i} />
      ))}
    </div>
  );
}
