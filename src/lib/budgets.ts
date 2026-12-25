import type { TKey } from './i18n';

export interface Budget {
  key: string;
  min: string;
  max: string;
  label: TKey;
}

export const BUDGETS: Budget[] = [
  { key: 'all', min: '', max: '', label: 'cars.chipAll' },
  { key: 'u3', min: '', max: '300000', label: 'cars.chipUnder3' },
  { key: '3to5', min: '300000', max: '500000', label: 'cars.chip3to5' },
  { key: '5to8', min: '500000', max: '800000', label: 'cars.chip5to8' },
  { key: '8plus', min: '800000', max: '', label: 'cars.chip8plus' },
];

export function budgetSearch({ min, max }: Budget): string {
  const params = new URLSearchParams();
  if (min) params.set('minPrice', min);
  if (max) params.set('maxPrice', max);
  return `?${params}`;
}
