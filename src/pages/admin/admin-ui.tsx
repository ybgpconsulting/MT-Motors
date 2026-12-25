import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AlertTriangle, Close, Upload } from '../../components/icons';
import { api } from '../../lib/api';
import { prepareImage } from '../../lib/image';
import { useDialog } from '../../lib/useDialog';

export interface ToastState {
  message: string;
  tone: 'success' | 'error';
}

export function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timer = useRef<number | null>(null);

  const showToast = (message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), 4200);
  };

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  return { toast, showToast };
}

export function ToastHost({ toast }: { toast: ToastState | null }) {
  if (!toast) return null;
  return (
    <div className={`toast toast--${toast.tone}`} role="status">
      {toast.message}
    </div>
  );
}

export function Confirm({
  open,
  title,
  children,
  confirmLabel = 'Delete',
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useDialog<HTMLDivElement>(open, onCancel);

  if (!open) return null;

  return (
    <div className="modal" ref={ref} role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal__panel">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onCancel} aria-label="Close">
            <Close size={16} />
          </button>
        </div>
        <div className="alert alert--error">
          <AlertTriangle size={17} />
          <span>This cannot be undone.</span>
        </div>
        <div style={{ fontSize: '0.88rem', color: 'var(--muted)' }}>{children}</div>
        <div className="modal__actions">
          <button type="button" className="btn btn--ghost btn--sm" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn btn--danger btn--sm" onClick={onConfirm} disabled={busy}>
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Uploads a single image (poster, service photo) and returns its public URL. */
export function MediaUpload({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  hint?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const prepared = await prepareImage(file);
      const result = await api.admin.uploadMedia(prepared.file);
      onChange(result.url);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="field">
      <span className="field__label">{label}</span>
      <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
        {value ? (
          <img
            src={value}
            alt=""
            style={{
              width: 92,
              height: 68,
              objectFit: 'cover',
              borderRadius: 10,
              border: '1px solid var(--line)',
            }}
          />
        ) : null}
        <div style={{ display: 'grid', gap: 8, flex: 1, minWidth: 180 }}>
          <input
            className="input"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            aria-label={label}
            placeholder="Upload an image"
          />
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            style={{ justifySelf: 'start' }}
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            <Upload size={15} /> {busy ? 'Uploading…' : 'Upload image'}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            hidden
            aria-label={`Upload: ${label}`}
            onChange={(event) => void handleFiles(event.target.files)}
          />
        </div>
      </div>
      {hint ? <span className="field__hint">{hint}</span> : null}
      {error ? <span className="field__error" role="alert">{error}</span> : null}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="admin-topbar">
      <div>
        <h1>{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {actions ? <div className="admin-actions">{actions}</div> : null}
    </div>
  );
}
