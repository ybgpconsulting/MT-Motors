import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { Close, Sparkle } from './icons';

export function SectionHead({
  eyebrow,
  title,
  lede,
  action,
}: {
  eyebrow?: string;
  title: ReactNode;
  lede?: string;
  action?: ReactNode;
}) {
  return (
    <div className="section-head">
      <div className="section-head__text">
        {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
        <h2 className="h2">{title}</h2>
        {lede ? <p className="lede">{lede}</p> : null}
      </div>
      {action}
    </div>
  );
}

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

export function Toast({ message, tone = 'success' }: { message: string; tone?: 'success' | 'error' }) {
  return (
    <div className={`toast toast--${tone}`} role="status">
      {message}
    </div>
  );
}

export function Modal({
  title,
  children,
  onClose,
  actions,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  actions: ReactNode;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal__panel">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Close size={16} />
          </button>
        </div>
        <div className="stack">{children}</div>
        <div className="modal__actions">{actions}</div>
      </div>
    </div>
  );
}
