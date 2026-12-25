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

export function CardSkeletons({ count = 3 }: { count?: number }) {
  return (
    <div className="car-grid" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div className="skeleton skeleton--card" key={i} />
      ))}
    </div>
  );
}
