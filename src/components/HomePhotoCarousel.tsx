import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight, Pause, Play } from './icons';
import { useLang } from '../lib/i18n';

const PHOTOS = [
  { src: '/img/home-cars/verna.jpg', alt: 'White Hyundai Verna' },
  { src: '/img/home-cars/tigor.jpg', alt: 'Yellow Tata Tigor' },
  { src: '/img/home-cars/hatchback.jpg', alt: 'White compact hatchback' },
  { src: '/img/home-cars/brezza.jpg', alt: 'White Maruti Suzuki Brezza' },
  { src: '/img/home-cars/tour-h3.jpg', alt: 'White Maruti Suzuki Tour H3' },
  { src: '/img/home-cars/compact-suv.jpg', alt: 'Blue compact SUV' },
] as const;

const SLIDE_INTERVAL_MS = 6000;
const SLIDE_FADE_SECONDS = 0.4;
const SLIDE_ZOOM_SCALE = 1.06;

export function HomePhotoCarousel() {
  const { t } = useLang();
  const shouldReduceMotion = useReducedMotion() ?? false;
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);
  const activePhoto = PHOTOS[activeIndex];

  useEffect(() => {
    if (shouldReduceMotion) setIsPlaying(false);
  }, [shouldReduceMotion]);

  useEffect(() => {
    const nextPhoto = new Image();
    nextPhoto.src = PHOTOS[(activeIndex + 1) % PHOTOS.length].src;
  }, [activeIndex]);

  useEffect(() => {
    if (!isPlaying || shouldReduceMotion || isHovered || hasFocus) return;
    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % PHOTOS.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [activeIndex, hasFocus, isHovered, isPlaying, shouldReduceMotion]);

  const showPrevious = () => {
    setActiveIndex((index) => (index - 1 + PHOTOS.length) % PHOTOS.length);
  };

  const showNext = () => {
    setActiveIndex((index) => (index + 1) % PHOTOS.length);
  };

  return (
    <div
      className="home-photo-carousel"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={() => setHasFocus(true)}
      onBlurCapture={(event) => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
          setHasFocus(false);
        }
      }}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activePhoto.src}
          className="home-photo-slide"
          role="group"
          aria-label={t('home.gallerySlide', { current: activeIndex + 1, total: PHOTOS.length })}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{
            duration: SLIDE_FADE_SECONDS,
            ease: [0.22, 1, 0.36, 1],
          }}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.18}
          dragSnapToOrigin
          onDragEnd={(_, info) => {
            if (info.offset.x < -50) showNext();
            else if (info.offset.x > 50) showPrevious();
          }}
        >
          <motion.div
            className="home-photo-slide__zoom"
            initial={{ scale: 1 }}
            animate={{ scale: shouldReduceMotion ? 1 : SLIDE_ZOOM_SCALE }}
            transition={{
              duration: shouldReduceMotion ? SLIDE_FADE_SECONDS : SLIDE_INTERVAL_MS / 1000,
              ease: 'linear',
            }}
          >
            <img
              className="home-photo-slide__image"
              src={activePhoto.src}
              alt={activePhoto.alt}
              draggable={false}
              fetchPriority="high"
              decoding="sync"
            />
          </motion.div>
        </motion.div>
      </AnimatePresence>

      <div className="home-photo-controls" role="group" aria-label={t('home.galleryControls')}>
        <button
          type="button"
          className="home-photo-control"
          onClick={showPrevious}
          aria-label={t('home.galleryPrevious')}
        >
          <ChevronLeft size={20} />
        </button>
        <div className="home-photo-progress" aria-hidden="true">
          {PHOTOS.map((photo, index) => (
            <span className={index === activeIndex ? 'is-active' : ''} key={photo.src} />
          ))}
        </div>
        <button
          type="button"
          className="home-photo-control"
          onClick={() => setIsPlaying((playing) => !playing)}
          aria-label={t(isPlaying ? 'home.galleryPause' : 'home.galleryPlay')}
          aria-pressed={isPlaying}
        >
          {isPlaying ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <button
          type="button"
          className="home-photo-control"
          onClick={showNext}
          aria-label={t('home.galleryNext')}
        >
          <ChevronRight size={20} />
        </button>
      </div>
    </div>
  );
}
