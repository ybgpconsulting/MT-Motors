import { useEffect, useState } from 'react';
import type { Review } from '../../../shared/types';
import { Trash } from '../../components/icons';
import { api } from '../../lib/api';
import { Confirm, PageHeader, ToastHost, useToast } from './admin-ui';

export function ReviewsAdmin() {
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [pending, setPending] = useState<Review | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const { toast, showToast } = useToast();

  const load = () => {
    setLoadError(null);
    api.admin
      .reviews()
      .then((payload) => setReviews(payload.reviews))
      .catch((err: Error) => setLoadError(err.message));
  };

  useEffect(load, []);

  const remove = async () => {
    if (!pending) return;
    try {
      await api.admin.deleteReview(pending.id);
      showToast('Review removed');
      setPending(null);
      load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  return (
    <>
      <PageHeader
        title="Reviews"
        subtitle="Manage existing Google review copies here. New reviews should be added on Google."
      />

      <section className="card">
        <div className="card__head">
          <div>
            <h2>Published reviews</h2>
            <p>Reviews copied from the Google Business Profile.</p>
          </div>
        </div>
        <div className="card__body stack">
          {reviews === null ? (
            loadError ? (
              <div className="admin-empty stack">
                <div className="alert alert--error" role="alert">{loadError}</div>
                <button type="button" className="btn btn--primary btn--sm" onClick={load}>Try again</button>
              </div>
            ) : <p className="admin-empty">Loading…</p>
          ) : null}
          {reviews && reviews.length === 0 ? (
            <div className="alert alert--info">
              No copied reviews are saved. The public page links to the Google Business Profile for current reviews.
            </div>
          ) : null}
          {(reviews ?? []).map((review) => (
            <article className="admin-list__item" key={review.id}>
              <div className="admin-list__head">
                <div>
                  <h3>{review.author}</h3>
                  <span className="tiny muted">
                    {'★'.repeat(review.rating)}
                    {'☆'.repeat(5 - review.rating)} {review.reviewedAt ? `· ${review.reviewedAt}` : ''}
                  </span>
                </div>
                <button type="button" className="btn btn--danger btn--sm" onClick={() => setPending(review)}>
                  <Trash size={14} /> Remove
                </button>
              </div>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-2)' }}>“{review.text}”</p>
            </article>
          ))}
        </div>
      </section>

      <Confirm
        open={Boolean(pending)}
        title="Remove this review?"
        confirmLabel="Remove review"
        onCancel={() => setPending(null)}
        onConfirm={() => void remove()}
      >
        This copied review will be permanently deleted.
      </Confirm>

      <ToastHost toast={toast} />
    </>
  );
}
