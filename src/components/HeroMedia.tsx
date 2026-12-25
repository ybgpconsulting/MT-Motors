import { useEffect, useState } from 'react';
import type { Settings } from '../../shared/types';

interface NetworkInformation {
  saveData?: boolean;
  effectiveType?: string;
}

/**
 * Cinematic hero background.
 *
 * The poster image is always rendered (and is the LCP element). Video is only
 * attached when a URL is configured, the visitor has not asked for reduced
 * motion, and the connection is not a slow/save-data one. If the video never
 * becomes playable the poster simply stays, so nothing shifts or breaks.
 */
export function HeroMedia({ hero }: { hero: Settings['hero'] }) {
  const [allowVideo, setAllowVideo] = useState(false);
  const [playing, setPlaying] = useState(false);

  const desktopVideo = hero.videoUrl?.trim();
  const mobileVideo = hero.videoUrlMobile?.trim();
  const poster = hero.posterMobileUrl?.trim() || hero.posterUrl?.trim() || '/img/hero-poster.jpg';

  useEffect(() => {
    if (!desktopVideo && !mobileVideo) {
      setAllowVideo(false);
      return;
    }
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection;
    const slow =
      connection?.saveData === true || /(^|-)2g$/.test(connection?.effectiveType ?? '');
    setAllowVideo(!reduceMotion && !slow);
  }, [desktopVideo, mobileVideo]);

  return (
    <div className="hero__media" aria-hidden>
      <img
        className="hero__poster"
        src={poster}
        alt=""
        fetchPriority="high"
        decoding="async"
        width={1392}
        height={752}
      />
      {allowVideo ? (
        <video
          className={playing ? 'hero__video is-playing' : 'hero__video'}
          autoPlay
          muted
          loop
          playsInline
          preload="none"
          poster={poster}
          onPlaying={() => setPlaying(true)}
        >
          {mobileVideo ? <source src={mobileVideo} media="(max-width: 720px)" type="video/mp4" /> : null}
          {desktopVideo ? <source src={desktopVideo} type="video/mp4" /> : null}
        </video>
      ) : null}
      <div className="hero__scrim" />
      <div className="hero__grain" />
    </div>
  );
}
