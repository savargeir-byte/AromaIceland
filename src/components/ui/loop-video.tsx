'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Silent looping animation (a converted GIF) drawn over its poster.
 *
 * The video source is attached only after mount, when the element is near the
 * viewport and the visitor has not asked for reduced motion, so the poster is
 * all that loads for reduced-motion visitors, without JavaScript, and off
 * screen. It pauses again when scrolled away. Hidden from assistive technology:
 * the poster underneath carries the description.
 */
export function LoopVideo({ src, className }: { src: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video || !src || !('IntersectionObserver' in window)) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return video.pause();
        setActive(true);
        void video.play().catch(() => undefined);
      },
      { rootMargin: '200px 0px' },
    );
    io.observe(video);
    const onMotion = () => {
      if (motion.matches) {
        video.pause();
        setActive(false);
      }
    };
    motion.addEventListener('change', onMotion);
    return () => {
      io.disconnect();
      motion.removeEventListener('change', onMotion);
    };
  }, [src]);

  return (
    <video
      ref={ref}
      src={active ? src : undefined}
      muted
      loop
      playsInline
      autoPlay={active}
      preload="none"
      aria-hidden
      data-active={active || undefined}
      className={className}
    />
  );
}
