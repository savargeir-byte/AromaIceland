'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Pause, Play } from 'lucide-react';
import type { HeroMotion, HeroVisual, LightingPreset } from '@/lib/content/types';
import { DEFAULT_HERO_VISUAL, intensityFactor } from '@/lib/content/presets';
import { cn } from '@/lib/cn';

export interface StageScene {
  key: string;
  lighting: LightingPreset;
  backdrop: ReactNode;
  /** Wide screens: the photograph in a floating frame (null without an image). */
  card: ReactNode;
  layers: ReactNode;
  copy: ReactNode;
}

/**
 * Client controller for the cinematic hero. The scenes themselves are rendered
 * on the server and passed in as nodes; this component only decides which
 * scene is active and whether motion runs:
 *
 *  - crossfades scenes (over `transitionSeconds`) every `sceneDuration` seconds
 *    (2+ scenes, unless the owner turned `autoRotate` off),
 *  - pauses on the user's request (WCAG 2.2.2), when the hero is off screen,
 *    when the tab is hidden and while keyboard focus is inside the hero,
 *  - never moves anything for `prefers-reduced-motion` (scene 0 stays),
 *  - drives the desktop pointer parallax through two CSS variables,
 *  - on wide screens deals the scene photographs as a small deck: the active
 *    card in front, the next one waiting behind it, the last one leaving,
 *  - scales the pointer parallax by the owner's animation intensity (Studio:
 *    Aðalmynd → Útlit og hreyfing); `off` attaches no pointer listener at all.
 */
export function HeroStage({
  scenes,
  motion,
  labels,
  video,
  visual = DEFAULT_HERO_VISUAL,
  children,
}: {
  scenes: StageScene[];
  motion: HeroMotion;
  visual?: HeroVisual;
  labels: { pause: string; play: string; scenes: string; scene: string[] };
  video?: { src: string; poster?: string };
  children?: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [inView, setInView] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  const [focusInside, setFocusInside] = useState(false);
  const [reduced, setReduced] = useState(false);

  const count = scenes.length;
  const parallax = visual.preset === 'minimal' ? 0 : intensityFactor(visual.intensity);
  const playing = motion.enabled && !userPaused && inView && pageVisible && !reduced;
  const rotating = playing && motion.autoRotate && !focusInside && count > 1;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    // Reduced motion pins the static fallback (scene 0).
    const sync = () => {
      setReduced(mq.matches);
      if (mq.matches) setActive(0);
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(Boolean(e?.isIntersecting)), { threshold: 0.05 });
    io.observe(el);
    // Ambient hero motion (light, mist, aurora, shafts) rests as soon as less than 70% of the hero is
    // on screen, so it never competes with the first touch scroll for the main thread (M10.2). No React
    // state: one attribute write per crossing, read by CSS (`.hero[data-calm]`).
    const calm = new IntersectionObserver(([e]) => el.toggleAttribute('data-calm', !e?.isIntersecting), { threshold: 0.7 });
    calm.observe(el);
    const onVis = () => setPageVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVis);
    return () => {
      io.disconnect();
      calm.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // Scene rotation.
  useEffect(() => {
    if (!rotating) return;
    const t = window.setTimeout(() => setActive((i) => (i + 1) % count), Math.max(4, motion.sceneDuration) * 1000);
    return () => window.clearTimeout(t);
  }, [rotating, active, count, motion.sceneDuration]);

  // Background video follows the same play state; it never starts for reduced motion.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (playing) void v.play().catch(() => undefined);
    else v.pause();
  }, [playing]);

  // Desktop pointer parallax (fine pointers only), throttled to one write per frame.
  useEffect(() => {
    const el = root.current;
    if (!el || !playing || parallax === 0 || !window.matchMedia('(pointer: fine)').matches) return;
    let frame = 0;
    let x = 0;
    let y = 0;
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      x = ((e.clientX - r.left) / r.width - 0.5) * 2 * parallax;
      y = ((e.clientY - r.top) / r.height - 0.5) * 2 * parallax;
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          el.style.setProperty('--px', x.toFixed(3));
          el.style.setProperty('--py', y.toFixed(3));
        });
    };
    const onLeave = () => {
      el.style.setProperty('--px', '0');
      el.style.setProperty('--py', '0');
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      onLeave();
    };
  }, [playing, parallax]);

  const go = useCallback((i: number) => setActive(i), []);
  const deckPos = (i: number) => (i === active ? 'active' : count > 1 && i === (active + 1) % count ? 'next' : 'out');
  const hasDeck = visual.preset === 'deck' && scenes.some((s) => s.card);
  const showPause = motion.enabled;

  return (
    <div
      ref={root}
      className="hero flex flex-col"
      data-testid="hero"
      data-active-scene={active}
      data-playing={playing ? 'true' : 'false'}
      data-speed={motion.speed}
      data-preset={motion.preset}
      data-static={motion.enabled ? undefined : 'true'}
      data-visual={visual.preset}
      data-intensity={visual.intensity}
      data-bg={visual.background}
      onFocus={() => setFocusInside(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setFocusInside(false);
      }}
      style={{ '--scene-duration': `${Math.max(4, motion.sceneDuration)}s`, '--scene-fade': `${motion.transitionSeconds}s` } as CSSProperties}
    >
      {/* Backdrops (photographs or atmosphere), crossfading */}
      <div aria-hidden className="hero-backdrop absolute inset-0 -z-10">
        {scenes.map((s, i) => (
          <div key={s.key} className="hero-scene" data-active={i === active || undefined}>
            {s.backdrop}
          </div>
        ))}
        {video ? (
          <video
            ref={videoRef}
            className="absolute inset-0 h-full w-full object-cover opacity-70 motion-reduce:hidden"
            muted
            loop
            playsInline
            preload="metadata"
            poster={video.poster}
            src={video.src}
          />
        ) : null}
      </div>

      {/* Steel-blue light, an aurora ribbon and mist, screened over the photograph; colours cross-fade with the scene */}
      <div aria-hidden className="hero-atmos" data-lighting={scenes[active]?.lighting ?? 'steel'}>
        <div className="hero-light hero-light--a" />
        <div className="hero-light hero-light--b" />
        <div className="hero-light hero-light--c" />
        <div className="hero-aurora" />
        <div className="hero-mist hero-mist--1" />
        <div className="hero-mist hero-mist--2" />
        <div className="light-shafts hero-shafts" />
      </div>

      {/* Floating layers per scene */}
      {scenes.map((s, i) => (
        <div key={s.key} aria-hidden className="hero-scene hero-layers" data-active={i === active || undefined}>
          {s.layers}
        </div>
      ))}

      {/* Readability scrims + film grain */}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-[3]">
        {/* Immersive: the full-colour photograph fills the screen, so on wide screens only the copy
            side is darkened and the right half keeps its natural light. */}
        <div
          className={cn(
            'absolute inset-0 bg-[linear-gradient(to_top,var(--color-ink-950)_4%,rgb(3_5_10/0.86)_34%,rgb(3_5_10/0.25)_62%,rgb(3_5_10/0.45)_100%)]',
            visual.preset === 'immersive'
              ? 'lg:bg-[linear-gradient(100deg,rgb(3_5_10/0.8)_0%,rgb(3_5_10/0.52)_30%,rgb(3_5_10/0.12)_56%,transparent_78%)]'
              : 'lg:bg-[linear-gradient(100deg,rgb(3_5_10/0.9)_8%,rgb(3_5_10/0.55)_42%,rgb(3_5_10/0.2)_70%,rgb(3_5_10/0.35)_100%)]',
          )}
        />
        <div className="absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-ink-950/70 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink-900 to-transparent" />
        <div className="rule-glow absolute inset-x-0 bottom-0 opacity-50" />
        <div className="grain absolute inset-0" />
        {/* Phones and tablets: a fine silver frame inset from the edges (magazine-cover framing). */}
        <div className="hero-frame" />
      </div>

      {/* Copy (left) and, on wide screens, the photograph deck (right). Every
          scene's copy sits in the same grid cell, so the height never jumps. */}
      <div
        className={cn(
          'container-page relative z-[5] mt-auto pb-24 pt-[calc(var(--header-h)+16rem)] md:pb-28 md:pt-[calc(var(--header-h)+12rem)]',
          hasDeck &&
            'lg:my-auto lg:grid lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] lg:items-center lg:gap-14 lg:pb-24 lg:pt-[calc(var(--header-h)+3.5rem)] xl:gap-20',
        )}
      >
        <div className="hero-copy-stack hero-scroll-out max-w-[44rem]">
          {scenes.map((s, i) => (
            <div key={s.key} className="hero-copy" data-active={i === active || undefined} inert={i !== active}>
              {s.copy}
            </div>
          ))}
        </div>
        {hasDeck ? (
          <div aria-hidden className="hero-deck">
            <div className="hero-deck-tilt">
              <div className="hero-deck-halo" />
              <div className="hero-deck-ring" />
              <div className="hero-floor" />
              {scenes.map((s, i) =>
                s.card ? (
                  <div key={s.key} className="hero-card" data-pos={deckPos(i)}>
                    {s.card}
                    <div className="hero-card-sheen" />
                    <div className="hero-card-rim" />
                  </div>
                ) : null,
              )}
              <div className="hero-dust" />
            </div>
          </div>
        ) : null}
        {children}
      </div>

      {/* Controls */}
      {showPause || count > 1 ? (
        <div className="container-page absolute inset-x-0 bottom-6 z-[6] flex items-center justify-end gap-4 md:bottom-8">
          {count > 1 ? (
            <p aria-hidden className="mr-1 hidden font-display text-lg tabular-nums text-fg-soft md:block">
              {String(active + 1).padStart(2, '0')}
              <span className="mx-2 inline-block h-px w-6 translate-y-[-0.3em] bg-silver/40 align-middle" />
              <span className="text-fg-subtle">{String(count).padStart(2, '0')}</span>
            </p>
          ) : null}
          {count > 1 ? (
            <div role="group" aria-label={labels.scenes} className="flex items-center gap-2">
              {scenes.map((s, i) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={labels.scene[i]}
                  aria-current={i === active ? 'true' : undefined}
                  className="group relative inline-flex h-11 w-12 items-center"
                  data-testid="hero-scene-button"
                >
                  <span className="relative block h-[3px] w-full overflow-hidden rounded-full bg-white/20">
                    <span
                      className="hero-progress absolute inset-0 rounded-full bg-accent-soft shadow-[0_0_8px_rgb(143_184_222/0.8)]"
                      style={!rotating && i === active ? { transform: 'scaleX(1)' } : undefined}
                      data-active={rotating && i === active ? true : undefined}
                      key={`${active}-${rotating}`}
                    />
                  </span>
                </button>
              ))}
            </div>
          ) : null}
          {showPause ? (
            <button
              type="button"
              onClick={() => setUserPaused((p) => !p)}
              aria-pressed={userPaused}
              aria-label={userPaused ? labels.play : labels.pause}
              data-testid="hero-pause"
              className="hero-pause inline-flex size-11 items-center justify-center rounded-full border border-line-strong bg-ink-900/55 text-fg-soft backdrop-blur-md transition-colors hover:border-accent-soft/60 hover:text-fg"
            >
              {userPaused ? <Play aria-hidden className="size-4" /> : <Pause aria-hidden className="size-4" />}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
