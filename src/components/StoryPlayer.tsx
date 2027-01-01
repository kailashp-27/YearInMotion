import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Pause,
  Play,
  RotateCcw,
  Share2,
  X,
} from 'lucide-react';
import { MeasurementUnit, PosterThemeId, SlideId, YearRecap } from '../types/strava';
import { StorySlideContent } from './StorySlides';
import { SportGlyph } from './BrandMotifs';
import { renderSlideCardPng } from '../lib/exportCard';
import { buildSafeFilename, saveOrShareBlob } from '../lib/shareHelper';

interface StoryPlayerProps {
  recap: YearRecap;
  unit: MeasurementUnit;
  onUnitChange: (unit: MeasurementUnit) => void;
  onClose: () => void;
}

const SLIDE_DURATION_MS = 7800;

/**
 * Matching-topology Cubic Bezier paths so Framer Motion smoothly morphs
 * one persistent #FC4C02 ribbon across slides like a continuous video.
 */
const RIBBON_CONFIG: Record<SlideId, { d: string; opacity: number }> = {
  intro: {
    d: 'M -35 170 C 95 160, 155 80, 195 5 C 235 -70, 325 45, 435 110',
    opacity: 0.85,
  },
  totals: {
    d: 'M 430 10 C 310 120, 60 175, 85 380 C 110 585, 385 565, 435 760',
    opacity: 0.28,
  },
  sports: {
    d: 'M 410 35 C 260 -15, 70 130, 110 345 C 150 560, 405 555, 430 355',
    opacity: 0.9,
  },
  peaks: {
    d: 'M -35 120 C 110 40, 295 85, 395 260 C 460 390, 295 620, 40 735',
    opacity: 0.26,
  },
  months: {
    d: 'M 420 90 C 265 170, 95 230, 55 430 C 15 630, 230 680, 430 610',
    opacity: 0.22,
  },
  streak: {
    d: 'M -25 80 C 130 160, 260 220, 385 130 C 440 90, 410 520, 190 700',
    opacity: 0.14,
  },
  habits: {
    d: 'M 435 160 C 280 95, 115 215, 95 405 C 75 595, 305 645, 430 520',
    opacity: 0.22,
  },
  routes: {
    d: 'M -25 630 C 85 530, 175 430, 215 280 C 255 130, 360 95, 435 160',
    opacity: 0.24,
  },
  summary: {
    d: 'M 18 -10 C 12 115, 225 115, 295 275 C 352 405, 155 375, -18 295',
    opacity: 0,
  },
};

export const StoryPlayer: React.FC<StoryPlayerProps> = ({
  recap,
  unit,
  onUnitChange,
  onClose,
}) => {
  const reduceMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [isJump, setIsJump] = useState(false);
  const [paused, setPaused] = useState(false);
  const [isHolding, setIsHolding] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [heatmapMode, setHeatmapMode] = useState<'grid' | 'combined'>('grid');
  const [posterTheme, setPosterTheme] = useState<PosterThemeId>('orange');
  const [savingSlide, setSavingSlide] = useState<false | 'download' | 'share'>(false);
  const [slideFeedback, setSlideFeedback] = useState<string | null>(null);
  const [showOpeningWipe, setShowOpeningWipe] = useState(() => !reduceMotion);
  const [wipeEpoch, setWipeEpoch] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (reduceMotion) {
      setShowOpeningWipe(false);
      return;
    }
    setShowOpeningWipe(true);
    const timer = window.setTimeout(() => setShowOpeningWipe(false), 1550);
    return () => window.clearTimeout(timer);
  }, [reduceMotion, wipeEpoch]);

  const replayStory = useCallback(() => {
    setIsJump(true);
    setDirection(-1);
    setPaused(false);
    setProgress(0);
    setIndex(0);
    setWipeEpoch((e) => e + 1);
  }, []);

  const touchStartX = useRef<number | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const holdTriggeredRef = useRef(false);
  const elapsedRef = useRef(0);

  const slides = recap.visibleSlides;
  const total = slides.length;
  const currentSlide = slides[Math.min(index, Math.max(0, total - 1))];
  const isLastSlide = index >= total - 1;
  const canShareCurrentSlide = currentSlide !== 'intro' && !isLastSlide;
  const effectivePaused = paused || isHolding || lightboxOpen || savingSlide !== false;

  useEffect(() => {
    elapsedRef.current = 0;
  }, [index, wipeEpoch]);

  const handleSlidePhotoAction = useCallback(
    async (mode: 'download' | 'share') => {
      if (!currentSlide || savingSlide) return;
      try {
        setSavingSlide(mode);
        const blob = await renderSlideCardPng(currentSlide, recap, unit, {
          posterTheme,
          heatmapMode,
        });
        const suffix =
          currentSlide === 'routes' && heatmapMode === 'combined' ? 'heatmap' : currentSlide;
        const filename = buildSafeFilename(recap.athleteName, recap.year, suffix, 'png');
        const outcome = await saveOrShareBlob({
          blob,
          filename,
          title: `${recap.athleteName}'s ${recap.year} Year in Motion`,
          mode,
        });
        if (outcome !== 'cancelled') {
          setSlideFeedback(outcome === 'shared' ? 'Shared!' : 'Saved!');
          window.setTimeout(() => setSlideFeedback(null), 1800);
        }
      } finally {
        setSavingSlide(false);
      }
    },
    [currentSlide, savingSlide, recap, unit, posterTheme, heatmapMode]
  );

  const goNext = useCallback(() => {
    setIsJump(false);
    setDirection(1);
    setProgress(0);
    setIndex((prev) => (prev < total - 1 ? prev + 1 : prev));
  }, [total]);

  const goPrev = useCallback(() => {
    setIsJump(false);
    setDirection(-1);
    setProgress(0);
    setIndex((prev) => (prev > 0 ? prev - 1 : prev));
  }, []);

  const jumpTo = (target: number) => {
    setIsJump(true);
    setDirection(target >= index ? 1 : -1);
    setProgress(0);
    setIndex(target);
  };

  // Timed auto-advancing progress bar (preserves elapsed time across pause/resume)
  useEffect(() => {
    if (effectivePaused || isLastSlide || reduceMotion) {
      if (isLastSlide) setProgress(1);
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(120, now - lastTs);
      lastTs = now;
      elapsedRef.current += dt;
      const ratio = Math.min(1, elapsedRef.current / SLIDE_DURATION_MS);
      setProgress(ratio);

      if (ratio >= 1) {
        goNext();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [index, effectivePaused, isLastSlide, reduceMotion, goNext]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (lightboxOpen) {
        if (e.key === 'Escape') setLightboxOpen(false);
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev, onClose, lightboxOpen]);

  const startHold = (target: EventTarget | null) => {
    const el = target as HTMLElement | null;
    if (el?.closest('button, a, input, [role="button"]')) return;
    holdTriggeredRef.current = false;
    if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
    holdTimerRef.current = window.setTimeout(() => {
      holdTriggeredRef.current = true;
      setIsHolding(true);
    }, 180);
  };

  const endHold = () => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setIsHolding(false);
  };

  if (!currentSlide) return null;
  const ribbon = RIBBON_CONFIG[currentSlide];

  return (
    <div
      className="story-viewport"
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (holdTriggeredRef.current) {
          touchStartX.current = null;
          return;
        }
        if (touchStartX.current === null) return;
        const dx = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
        touchStartX.current = null;
        if (dx < -45) goNext();
        else if (dx > 45) goPrev();
      }}
    >
      <div className="story-frame">
        {/* Subtle atmospheric topo contour lines behind all slides */}
        <svg
          viewBox="0 0 400 760"
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            opacity: 0.075,
            pointerEvents: 'none',
            zIndex: 0,
          }}
        >
          {[90, 135, 180, 225, 270].map((rx, idx) => (
            <ellipse
              key={rx}
              cx="65"
              cy="610"
              rx={rx}
              ry={rx * 0.58}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1"
              transform={`rotate(${-24 + idx * 3} 65 610)`}
            />
          ))}
        </svg>

        {/* Full-frame main.mp4 curved liquid #FC4C02 opening wave */}
        <AnimatePresence>
          {showOpeningWipe && !reduceMotion && (
            <motion.div
              key="opening-wipe"
              initial={{ y: '100%' }}
              animate={{ y: ['100%', '0%', '-112%'] }}
              transition={{
                duration: 1.48,
                times: [0, 0.44, 1],
                ease: [0.65, 0, 0.35, 1],
              }}
              style={{
                position: 'absolute',
                inset: '-14% -8%',
                background: '#FC4C02',
                borderRadius: '44% 44% 44% 44% / 14% 14% 14% 14%',
                zIndex: 45,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'none',
              }}
            >
              <motion.div
                initial={{ scale: 0.72, opacity: 0 }}
                animate={{ scale: [0.72, 1.12, 0.92], opacity: [0, 1, 0] }}
                transition={{ duration: 1.38, times: [0, 0.48, 1], ease: 'easeInOut' }}
              >
                <SportGlyph sport={recap.sports[0]?.type ?? 'Run'} size={58} color="#FFFFFF" />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Persistent morphing #FC4C02 ribbon across slides */}
        <svg
          viewBox="0 0 400 760"
          preserveAspectRatio="none"
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            zIndex: 1,
          }}
        >
          <motion.path
            fill="none"
            stroke="#FC4C02"
            strokeWidth={34}
            strokeLinecap="round"
            initial={false}
            animate={{ d: ribbon.d, opacity: ribbon.opacity }}
            transition={
              reduceMotion
                ? { duration: 0.05 }
                : { duration: 1.25, ease: [0.22, 1, 0.36, 1] }
            }
          />
        </svg>

        {/* Progress bar (fades cleanly while holding to pause) */}
        <div
          className="story-progress-bar"
          role="tablist"
          aria-label="Story progress"
          style={{
            opacity: isHolding ? 0 : 1,
            pointerEvents: isHolding ? 'none' : 'auto',
            transition: 'opacity 0.2s ease',
          }}
        >
          {slides.map((id, idx) => {
            const fillPct =
              idx < index ? 100 : idx === index ? Math.round(progress * 100) : 0;
            return (
              <button
                key={id}
                type="button"
                aria-label={`Go to slide ${idx + 1} of ${total}`}
                className="story-progress-segment"
                onClick={() => jumpTo(idx)}
              >
                <div
                  className="story-progress-fill"
                  style={{
                    width: `${fillPct}%`,
                    transition: idx === index ? 'none' : 'width 0.2s ease',
                  }}
                />
              </button>
            );
          })}
        </div>

        {/* Top bar (fades cleanly while holding to pause) */}
        <div
          className="story-topbar"
          style={{
            opacity: isHolding ? 0 : 1,
            pointerEvents: isHolding ? 'none' : 'auto',
            transition: 'opacity 0.2s ease',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              className="font-display"
              style={{
                fontSize: 14,
                fontWeight: 800,
                letterSpacing: '0.04em',
                color: '#FFFFFF',
              }}
            >
              YEAR IN MOTION
            </span>
            <span style={{ fontSize: 12, color: '#FC4C02', fontWeight: 700 }}>
              {recap.year}
            </span>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {index + 1}/{total}
            </span>
            {paused && !isLastSlide && (
              <span
                style={{
                  fontSize: 9.5,
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  color: '#FC4C02',
                  background: 'rgba(252,76,2,0.16)',
                  border: '1px solid rgba(252,76,2,0.35)',
                  borderRadius: 99,
                  padding: '2px 7px',
                }}
              >
                PAUSED
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {canShareCurrentSlide && (
              <>
                <button
                  type="button"
                  aria-label="Download slide photo"
                  title="Download this slide as PNG"
                  disabled={savingSlide !== false}
                  onClick={() => handleSlidePhotoAction('download')}
                  style={{
                    background: 'rgba(255,255,255,0.08)',
                    border: 'none',
                    color: slideFeedback === 'Saved!' ? '#4ADE80' : '#FFFFFF',
                    borderRadius: 99,
                    width: 30,
                    height: 30,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  {slideFeedback === 'Saved!' ? <Check size={14} /> : <Download size={14} />}
                </button>
                <button
                  type="button"
                  aria-label="Share slide photo"
                  title="Share this slide"
                  disabled={savingSlide !== false}
                  onClick={() => handleSlidePhotoAction('share')}
                  style={{
                    background: 'rgba(255,255,255,0.08)',
                    border: 'none',
                    color: slideFeedback === 'Shared!' ? '#4ADE80' : '#FFFFFF',
                    borderRadius: 99,
                    width: 30,
                    height: 30,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  {slideFeedback === 'Shared!' ? <Check size={14} /> : <Share2 size={14} />}
                </button>
              </>
            )}
            {!isLastSlide && !reduceMotion && (
              <button
                type="button"
                aria-label={paused ? 'Play story' : 'Pause story'}
                aria-pressed={paused}
                title={paused ? 'Resume story (Space)' : 'Pause story (Space)'}
                onClick={() => setPaused((p) => !p)}
                style={{
                  background: paused ? 'rgba(252,76,2,0.22)' : 'rgba(255,255,255,0.08)',
                  border: paused ? '1px solid rgba(252,76,2,0.45)' : 'none',
                  color: paused ? '#FC4C02' : '#FFFFFF',
                  borderRadius: 99,
                  width: 30,
                  height: 30,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                {paused ? <Play size={13} fill="currentColor" /> : <Pause size={14} />}
              </button>
            )}
            <button
              type="button"
              aria-label="Previous slide"
              disabled={index === 0}
              onClick={goPrev}
              style={{
                background: 'rgba(255,255,255,0.08)',
                border: 'none',
                color: '#FFFFFF',
                borderRadius: 99,
                width: 30,
                height: 30,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: index === 0 ? 'default' : 'pointer',
                opacity: index === 0 ? 0.35 : 1,
              }}
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              aria-label="Next slide"
              disabled={isLastSlide}
              onClick={goNext}
              style={{
                background: 'rgba(255,255,255,0.08)',
                border: 'none',
                color: '#FFFFFF',
                borderRadius: 99,
                width: 30,
                height: 30,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: isLastSlide ? 'default' : 'pointer',
                opacity: isLastSlide ? 0.35 : 1,
              }}
            >
              <ChevronRight size={17} />
            </button>
            {isLastSlide && (
              <button
                type="button"
                aria-label="Replay from start"
                title="Replay from Slide 1"
                onClick={replayStory}
                style={{
                  background: 'rgba(255,255,255,0.1)',
                  border: 'none',
                  color: '#FFFFFF',
                  borderRadius: 99,
                  width: 30,
                  height: 30,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <RotateCcw size={14} />
              </button>
            )}
            <button
              type="button"
              aria-label="Close 2026 Wrapped"
              onClick={onClose}
              style={{
                background: 'rgba(255,255,255,0.1)',
                border: 'none',
                color: '#FFFFFF',
                borderRadius: 99,
                width: 30,
                height: 30,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Slide stage: tap left 32% = prev, right 68% = next; hold to pause & hide chrome */}
        <div
          className="story-stage"
          onPointerDown={(e) => startHold(e.target)}
          onPointerUp={endHold}
          onPointerCancel={endHold}
          onPointerLeave={endHold}
          onClick={(e) => {
            if (holdTriggeredRef.current) {
              holdTriggeredRef.current = false;
              return;
            }
            if (lightboxOpen) return;
            const target = e.target as HTMLElement | null;
            if (target?.closest('button, a, input, [role="button"]')) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
            if (relX < 0.32) goPrev();
            else goNext();
          }}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={currentSlide}
              initial={
                reduceMotion
                  ? { opacity: 0 }
                  : isJump
                  ? { opacity: 0, scale: 0.985 }
                  : { opacity: 0, x: direction > 0 ? 40 : -40, scale: 0.97 }
              }
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={
                reduceMotion
                  ? { opacity: 0 }
                  : isJump
                  ? { opacity: 0, transition: { duration: 0.08 } }
                  : { opacity: 0, x: direction > 0 ? -24 : 24, transition: { duration: 0.1 } }
              }
              transition={
                reduceMotion
                  ? { duration: 0.08 }
                  : isJump
                  ? { duration: 0.16, ease: 'easeOut' }
                  : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
              }
              style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative' }}
            >
              <StorySlideContent
                slideId={currentSlide}
                recap={recap}
                unit={unit}
                onUnitChange={onUnitChange}
                posterTheme={posterTheme}
                onPosterThemeChange={setPosterTheme}
                heatmapMode={heatmapMode}
                onHeatmapModeChange={setHeatmapMode}
                lightboxOpen={lightboxOpen}
                onLightboxChange={setLightboxOpen}
              />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
