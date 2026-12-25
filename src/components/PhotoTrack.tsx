import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

/**
 * Swipeable row of photos using native scrolling. `index` can also be changed
 * from outside (thumbnails, buttons, arrow keys) and the row follows it.
 */
export function PhotoTrack({
  index,
  onIndex,
  className = '',
  children,
}: {
  index: number;
  onIndex: (index: number) => void;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const settle = useRef(0);
  const mounted = useRef(false);

  useEffect(() => {
    const track = ref.current;
    if (!track) return;
    const left = index * track.clientWidth;
    if (Math.abs(track.scrollLeft - left) > 2) {
      const calm = !mounted.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      track.scrollTo({ left, behavior: calm ? 'instant' : 'smooth' });
    }
    mounted.current = true;
  }, [index]);

  // Rotating the phone changes the slide width; stay on the same photo.
  useEffect(() => {
    const track = ref.current;
    if (!track) return;
    const observer = new ResizeObserver(() => track.scrollTo({ left: index * track.clientWidth, behavior: 'instant' }));
    observer.observe(track);
    return () => observer.disconnect();
  }, [index]);

  useEffect(() => () => window.clearTimeout(settle.current), []);

  return (
    <div
      ref={ref}
      className={`photo-track ${className}`.trim()}
      onScroll={(event) => {
        const track = event.currentTarget;
        window.clearTimeout(settle.current);
        // Report the photo only once scrolling stops, so a jump of several photos is not cut short.
        settle.current = window.setTimeout(() => onIndex(Math.round(track.scrollLeft / track.clientWidth)), 80);
      }}
    >
      {children}
    </div>
  );
}
