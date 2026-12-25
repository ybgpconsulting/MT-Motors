import type { Car, PublicBootstrap } from '../../shared/types';

interface InitialData {
  bootstrap?: PublicBootstrap;
  car?: Car;
  cars?: Car[];
  sold?: Car[];
}

function read(): InitialData {
  try {
    return JSON.parse(document.getElementById('mt-data')?.textContent ?? '{}') as InitialData;
  } catch {
    return {};
  }
}

/** What the server embedded in the page, so the first screen needs no loading state. */
export const initialData = read();

/** Just after a page load that data is current; later it is shown while a newer copy loads. */
export const isInitialDataFresh = () => performance.now() < 10_000;
