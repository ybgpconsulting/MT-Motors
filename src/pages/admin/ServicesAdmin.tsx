import { useEffect, useId, useState } from 'react';
import type { Service } from '../../../shared/types';
import { Plus, Trash } from '../../components/icons';
import { api } from '../../lib/api';
import { Confirm, MediaUpload, PageHeader, ToastHost, useToast } from './admin-ui';

interface Draft {
  id: string;
  title: string;
  summary: string;
  description: string;
  imageUrl: string;
  sortOrder: string;
  visible: boolean;
}

function toDraft(service: Service): Draft {
  return {
    id: service.id,
    title: service.title,
    summary: service.summary,
    description: service.description,
    imageUrl: service.imageUrl ?? '',
    sortOrder: String(service.sortOrder),
    visible: service.visible,
  };
}

const BLANK: Draft = {
  id: '',
  title: '',
  summary: '',
  description: '',
  imageUrl: '',
  sortOrder: '10',
  visible: true,
};

function ServiceEditor({
  draft,
  onSaved,
  onDeleted,
  onCancel,
  notify,
}: {
  draft: Draft;
  onSaved: () => void;
  onDeleted?: () => void;
  onCancel?: () => void;
  notify: (message: string, tone?: 'success' | 'error') => void;
}) {
  const [state, setState] = useState<Draft>(draft);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const uid = useId();
  const isNew = !draft.id;

  useEffect(() => {
    setState(draft);
  }, [draft]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setState((current) => ({ ...current, [key]: value }));

  const save = async () => {
    setBusy(true);
    try {
      const payload = {
        title: state.title,
        summary: state.summary,
        description: state.description,
        imageUrl: state.imageUrl,
        sortOrder: Number(state.sortOrder) || 0,
        visible: state.visible,
      };
      if (isNew) {
        await api.admin.createService(payload);
        notify('Service added');
        onCancel?.();
      } else {
        await api.admin.updateService(draft.id, payload);
        notify('Service saved');
      }
      onSaved();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!onDeleted) return;
    setBusy(true);
    try {
      await api.admin.deleteService(draft.id);
      notify('Service removed');
      setConfirming(false);
      onDeleted();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="form-section">
      <header>
        <h2>{isNew ? 'New service' : state.title || 'Service'}</h2>
        <p>Shown on the services page, the homepage and in the footer.</p>
      </header>

      <div className="form-grid form-grid--2">
        <div className="field">
          <label htmlFor={`${uid}-title`}>Title</label>
          <input id={`${uid}-title`}
            className="input"
            value={state.title}
            onChange={(event) => set('title', event.target.value)}
            placeholder="Car Servicing"
            maxLength={120}
          />
        </div>
        <div className="field">
          <label htmlFor={`${uid}-order`}>Order</label>
          <input id={`${uid}-order`}
            className="input"
            inputMode="numeric"
            value={state.sortOrder}
            onChange={(event) => set('sortOrder', event.target.value.replace(/[^\d-]/g, ''))}
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor={`${uid}-summary`}>Summary</label>
        <input id={`${uid}-summary`}
          className="input"
          value={state.summary}
          onChange={(event) => set('summary', event.target.value)}
          placeholder="One line shown in lists"
          maxLength={300}
        />
      </div>

      <div className="field">
        <label htmlFor={`${uid}-description`}>Description</label>
        <textarea id={`${uid}-description`}
          className="textarea"
          rows={5}
          value={state.description}
          onChange={(event) => set('description', event.target.value)}
          maxLength={3000}
        />
      </div>

      <MediaUpload
        label="Service image"
        value={state.imageUrl}
        onChange={(url) => set('imageUrl', url)}
        hint="Landscape photos work best (4:3)."
      />

      <label className="switch">
        <input type="checkbox" checked={state.visible} onChange={(event) => set('visible', event.target.checked)} />
        <span className="switch__track" />
        <span>Visible on the website</span>
      </label>

      <div className="row">
        <button type="button" className="btn btn--primary btn--sm" onClick={() => void save()} disabled={busy || !state.title.trim()}>
          {busy ? 'Saving…' : isNew ? 'Add service' : 'Save'}
        </button>
        {onCancel ? (
          <button type="button" className="btn btn--ghost btn--sm" onClick={onCancel}>
            Cancel
          </button>
        ) : null}
        {!isNew && onDeleted ? (
          <button type="button" className="btn btn--danger btn--sm" onClick={() => setConfirming(true)}>
            <Trash size={14} /> Delete
          </button>
        ) : null}
      </div>

      <Confirm
        open={confirming}
        title="Delete this service?"
        confirmLabel="Delete service"
        busy={busy}
        onCancel={() => setConfirming(false)}
        onConfirm={() => void remove()}
      >
        “{state.title}” will be removed from the services page and footer.
      </Confirm>
    </section>
  );
}

export function ServicesAdmin() {
  const [services, setServices] = useState<Service[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const { toast, showToast } = useToast();

  const load = () => {
    setLoadError(null);
    api.admin
      .services()
      .then((payload) => setServices(payload.services))
      .catch((err: Error) => setLoadError(err.message));
  };

  useEffect(load, []);

  return (
    <>
      <PageHeader
        title="Services"
        subtitle="The workshop services shown across the website."
        actions={
          <button type="button" className="btn btn--primary btn--sm" onClick={() => setCreating(true)}>
            <Plus size={16} /> Add service
          </button>
        }
      />

      <div className="stack" style={{ gap: 16 }}>
        {services === null ? (
          loadError ? (
            <div className="admin-empty stack">
              <div className="alert alert--error" role="alert">{loadError}</div>
              <button type="button" className="btn btn--primary btn--sm" onClick={load}>Try again</button>
            </div>
          ) : <p className="admin-empty">Loading…</p>
        ) : null}
        {creating ? (
          <ServiceEditor
            draft={BLANK}
            notify={showToast}
            onSaved={load}
            onCancel={() => setCreating(false)}
          />
        ) : null}
        {(services ?? []).map((service) => (
          <ServiceEditor
            key={service.id}
            draft={toDraft(service)}
            notify={showToast}
            onSaved={load}
            onDeleted={load}
          />
        ))}
        {services && services.length === 0 && !creating ? (
          <p className="admin-empty">No services yet. Add the first one.</p>
        ) : null}
      </div>

      <ToastHost toast={toast} />
    </>
  );
}
