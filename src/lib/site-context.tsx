import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { DEFAULT_SETTINGS } from '../../shared/defaults';
import type { Car, PublicBootstrap, Service, Settings } from '../../shared/types';
import { api } from './api';
import { initialData } from './initial-data';

interface SiteState {
  settings: Settings;
  services: Service[];
  featured: Car[];
  inventory: PublicBootstrap['inventory'];
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

const EMPTY_INVENTORY = { available: 0, reserved: 0, sold: 0, total: 0 };

const SiteContext = createContext<SiteState>({
  settings: DEFAULT_SETTINGS,
  services: [],
  featured: [],
  inventory: EMPTY_INVENTORY,
  loading: true,
  error: null,
  refresh: () => undefined,
});

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

function lighten(rgb: [number, number, number], amount: number): string {
  const mix = (value: number) => Math.round(value + (255 - value) * amount);
  return `rgb(${mix(rgb[0])}, ${mix(rgb[1])}, ${mix(rgb[2])})`;
}

/** Applies the admin-configured highlight colour to the whole design system. */
function applyAccent(hex: string) {
  const rgb = hexToRgb(hex);
  if (!rgb) return;
  const root = document.documentElement.style;
  root.setProperty('--accent', hex);
  root.setProperty('--accent-strong', lighten(rgb, 0.22));
  root.setProperty('--accent-soft', `rgba(${rgb.join(', ')}, 0.12)`);
  root.setProperty('--line-accent', `rgba(${rgb.join(', ')}, 0.36)`);
}

export function SiteProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<PublicBootstrap | null>(initialData.bootstrap ?? null);
  const [loading, setLoading] = useState(!initialData.bootstrap);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    api
      .bootstrap()
      .then((payload) => {
        if (cancelled) return;
        setData(payload);
        setError(null);
      })
      .catch((err: Error) => {
        if (cancelled) return;
        setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => (initialData.bootstrap ? undefined : load()), [load]);

  const settings = data?.settings ?? DEFAULT_SETTINGS;

  useEffect(() => {
    applyAccent(settings.branding.accent);
  }, [settings.branding.accent]);

  const value = useMemo<SiteState>(
    () => ({
      settings,
      services: data?.services ?? [],
      featured: data?.featured ?? [],
      inventory: data?.inventory ?? EMPTY_INVENTORY,
      loading,
      error,
      refresh: load,
    }),
    [settings, data, loading, error, load],
  );

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export function useSite(): SiteState {
  return useContext(SiteContext);
}
