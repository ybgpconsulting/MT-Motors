import { useSyncExternalStore } from 'react';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
}

let pending: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

const update = (event: InstallPromptEvent | null) => {
  pending = event;
  listeners.forEach((notify) => notify());
};

// The browser fires this once, often before React has rendered, so listen on load.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    update(event as InstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => update(null));
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};

/** Opens the browser's install dialog, or null where installing is not offered. */
export function useInstall(): (() => void) | null {
  const event = useSyncExternalStore(subscribe, () => pending);
  if (!event) return null;
  return () => {
    void event.prompt();
    update(null); // A prompt can only be shown once.
  };
}
