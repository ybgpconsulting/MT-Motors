import type {
  Car,
  CarListResponse,
  GoogleReviewsResponse,
  PublicBootstrap,
  Settings,
} from '../../shared/types';

export type ApiError = Error & { status: number; code?: string; fields?: Record<string, string> };

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    credentials: 'same-origin',
    headers: init.body && !(init.body instanceof FormData) ? { 'Content-Type': 'application/json' } : undefined,
    ...init,
  });

  const isJson = (response.headers.get('Content-Type') ?? '').includes('application/json');
  const payload = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    const message =
      (payload as { error?: string } | null)?.error ??
      (response.status === 401 ? 'Please sign in again.' : `Request failed (${response.status})`);
    const error = new Error(message) as ApiError;
    error.status = response.status;
    error.code = (payload as { code?: string } | null)?.code;
    error.fields = (payload as { fields?: Record<string, string> } | null)?.fields;
    throw error;
  }

  return payload as T;
}

const json = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });

export const api = {
  bootstrap: () => request<PublicBootstrap>('/api/public/bootstrap', { cache: 'no-store' }),
  cars: (query = '') => request<CarListResponse>(`/api/public/cars${query}`),
  car: (slug: string) => request<{ car: Car; meta: { title: string; description: string } }>(`/api/public/cars/${slug}`),
  sold: () => request<{ cars: Car[] }>('/api/public/sold'),
  googleReviews: () =>
    request<GoogleReviewsResponse>('/api/public/reviews', { cache: 'no-store' }),

  trackEvent: (type: 'whatsapp' | 'call', car?: string) => {
    const body = JSON.stringify({ type, car });
    if (typeof navigator !== 'undefined' && 'sendBeacon' in navigator) {
      try {
        navigator.sendBeacon('/api/public/events', new Blob([body], { type: 'application/json' }));
        return;
      } catch {
        /* fall through to fetch */
      }
    }
    void fetch('/api/public/events', {
      method: 'POST',
      body,
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
    }).catch(() => undefined);
  },

  admin: {
    status: () => request<{ setupRequired: boolean }>('/api/admin/status'),
    session: () =>
      request<{
        authenticated: boolean;
        admin: { id: string; email: string; mustChangePassword: boolean } | null;
        setupRequired: boolean;
      }>('/api/admin/session'),
    setup: (payload: { email: string; password: string; confirmPassword: string }, setupSecret: string) =>
      request<{ ok: true }>('/api/admin/setup', {
        ...json(payload),
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Setup-Secret': setupSecret,
        },
      }),
    resetPassword: (payload: { email: string; password: string; confirmPassword: string }, setupSecret: string) =>
      request<{ ok: true }>('/api/admin/reset-password', {
        ...json(payload),
        headers: { 'Content-Type': 'application/json', 'X-Admin-Setup-Secret': setupSecret },
      }),
    changePassword: (payload: { currentPassword: string; password: string; confirmPassword: string }) =>
      request<{ ok: true }>('/api/admin/password', json(payload)),
    login: (payload: { email: string; password: string }) =>
      request<{ ok: true }>('/api/admin/login', json(payload)),
    logout: () => request<{ ok: true }>('/api/admin/logout', { method: 'POST' }),
    me: () =>
      request<{
        ok: true;
        admin: { id: string; email: string; mustChangePassword: boolean };
      }>('/api/admin/me'),
    overview: () => request<import('../../shared/types').AdminOverview>('/api/admin/overview'),
    cars: () => request<{ cars: Car[] }>('/api/admin/cars'),
    car: (id: string) => request<{ car: Car }>(`/api/admin/cars/${id}`),
    createCar: (payload: Record<string, unknown>) =>
      request<{ ok: true; car: Car }>('/api/admin/cars', json(payload)),
    updateCar: (id: string, payload: Record<string, unknown>) =>
      request<{ ok: true; car: Car }>(`/api/admin/cars/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
    deleteCar: (id: string) => request<{ ok: true }>(`/api/admin/cars/${id}`, { method: 'DELETE' }),
    setStatus: (id: string, status: string) =>
      request<{ ok: true }>(`/api/admin/cars/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    reorderImages: (id: string, order: string[]) =>
      request<{ ok: true }>(`/api/admin/cars/${id}/images/order`, { method: 'PUT', body: JSON.stringify({ order }) }),
    setPrimaryImage: (id: string, imageId: string) =>
      request<{ ok: true }>(`/api/admin/cars/${id}/images/${imageId}/primary`, { method: 'POST' }),
    deleteImage: (imageId: string) => request<{ ok: true }>(`/api/admin/images/${imageId}`, { method: 'DELETE' }),
    services: () => request<{ services: import('../../shared/types').Service[] }>('/api/admin/services'),
    createService: (payload: Record<string, unknown>) =>
      request<{ ok: true; service: import('../../shared/types').Service }>('/api/admin/services', json(payload)),
    updateService: (id: string, payload: Record<string, unknown>) =>
      request<{ ok: true; service: import('../../shared/types').Service }>(`/api/admin/services/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    deleteService: (id: string) =>
      request<{ ok: true }>(`/api/admin/services/${id}`, { method: 'DELETE' }),
    reviews: () => request<{ reviews: import('../../shared/types').Review[] }>('/api/admin/reviews'),
    deleteReview: (id: string) => request<{ ok: true }>(`/api/admin/reviews/${id}`, { method: 'DELETE' }),
    settings: () => request<{ settings: Settings }>('/api/admin/settings'),
    saveSettings: (settings: Settings) =>
      request<{ ok: true; settings: Settings }>('/api/admin/settings', { method: 'PUT', body: JSON.stringify(settings) }),
    uploadMedia: (file: File) => {
      const form = new FormData();
      form.append('file', file);
      return request<{ ok: true; url: string }>('/api/admin/media', { method: 'POST', body: form });
    },
    uploadCarImages: (carId: string, files: File[], meta: { width: number; height: number }[]) => {
      const form = new FormData();
      files.forEach((file) => form.append('files', file));
      form.append('meta', JSON.stringify(meta));
      return request<{ ok: true; images: { id: string; url: string }[] }>(`/api/admin/cars/${carId}/images`, {
        method: 'POST',
        body: form,
      });
    },
  },
};

export type { Car, Settings };
