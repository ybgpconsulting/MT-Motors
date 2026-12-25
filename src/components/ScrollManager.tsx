import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

const STORE = 'mtmotors.scroll';

function readPositions(): Record<string, number> {
  try {
    return JSON.parse(window.sessionStorage.getItem(STORE) ?? '{}') as Record<string, number>;
  } catch {
    return {};
  }
}

const positions = readPositions();

/** The first screen of every visit has the key "default", so tell those apart by page. */
const positionId = (key: string, pathname: string) => (key === 'default' ? pathname : key);

/** A fresh visit starts at the top; a reload or a return from another site does not. */
function isFreshVisit(): boolean {
  const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  return !entry || entry.type === 'navigate';
}

let firstScreen = true;

/** New screens open at the top; going back returns to where the visitor was. */
export function ScrollManager() {
  const { pathname, key } = useLocation();
  const id = positionId(key, pathname);
  const navigation = useNavigationType();
  const currentId = useRef(id);

  useEffect(() => {
    window.history.scrollRestoration = 'manual';
    const remember = () => {
      positions[currentId.current] = window.scrollY;
    };
    const save = () => {
      try {
        window.sessionStorage.setItem(STORE, JSON.stringify(positions));
      } catch {
        /* Storage can be blocked; positions still work until the page reloads. */
      }
    };
    window.addEventListener('scroll', remember, { passive: true });
    window.addEventListener('pagehide', save);
    return () => {
      window.removeEventListener('scroll', remember);
      window.removeEventListener('pagehide', save);
    };
  }, []);

  useLayoutEffect(() => {
    currentId.current = id;
  }, [id]);

  useLayoutEffect(() => {
    const target = navigation === 'POP' && !(firstScreen && isFreshVisit()) ? (positions[id] ?? 0) : 0;
    let frame = 0;
    let tries = 0;
    // The list may still be loading, so keep trying briefly until the page is tall enough.
    const apply = () => {
      window.scrollTo({ top: target, behavior: 'instant' });
      if (Math.abs(window.scrollY - target) > 2 && tries++ < 40) frame = requestAnimationFrame(apply);
    };
    const stop = () => cancelAnimationFrame(frame);
    apply();
    const started = window.setTimeout(() => {
      firstScreen = false;
    });
    window.addEventListener('wheel', stop, { passive: true, once: true });
    window.addEventListener('touchstart', stop, { passive: true, once: true });
    return () => {
      stop();
      window.clearTimeout(started);
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchstart', stop);
    };
    // Only a change of screen moves the page; filters on the same screen do not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return null;
}
