import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react';
import { MeasurementUnit, YearRecap } from '../types/strava';
import { StorySlideContent } from './StorySlides';

interface StoryPlayerProps {
  recap: YearRecap;
  unit: MeasurementUnit;
  onClose: () => void;
}

const SLIDE_DURATION_MS = 7800;

export const StoryPlayer: React.FC<StoryPlayerProps> = ({
  recap,
  unit,
  onClose,
}) => {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const reduceMotion = useReducedMotion();
  const touchStartX = useRef<number | null>(null);

  const slides = recap.visibleSlides;
  const total = slides.length;
  const currentSlide = slides[Math.min(index, Math.max(0, total - 1))];
  const isLastSlide = index >= total - 1;

  const goNext = useCallback(() => {
    setDirection(1);
    setProgress(0);
    setIndex((prev) => (prev < total - 1 ? prev + 1 : prev));
  }, [total]);

  const goPrev = useCallback(() => {
    setDirection(-1);
    setProgress(0);
    setIndex((prev) => (prev > 0 ? prev - 1 : prev));
  }, []);

  const jumpTo = (target: number) => {
    setDirection(target >= index ? 1 : -1);
    setProgress(0);
    setIndex(target);
  };

  // Timed auto-advancing progress bar (pauses on final summary card or manual pause)
  useEffect(() => {
    if (paused || isLastSlide || reduceMotion) {
      if (isLastSlide) setProgress(1);
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const tick = (now: number) => {
      const dt = now - lastTs;
      lastTs = now;
      elapsed += dt;
      const ratio = Math.min(1, elapsed / SLIDE_DURATION_MS);
      setProgress(ratio);

      if (ratio >= 1) {
        goNext();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [index, paused, isLastSlide, reduceMotion, goNext]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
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
  }, [goNext, goPrev, onClose]);

  if (!currentSlide) return null;

  return (
    <div
      className="story-viewport"
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const dx = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
        touchStartX.current = null;
        if (dx < -45) goNext();
        else if (dx > 45) goPrev();
      }}
    >
      <div className="story-frame">
        {/* Progress bar */}
        <div className="story-progress-bar" role="tablist" aria-label="Story progress">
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
                    transition: idx === index ? 'none' : 'width 0.25s ease',
                  }}
                />
              </button>
            );
          })}
        </div>

        {/* Top bar */}
        <div className="story-topbar">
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
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {!isLastSlide && !reduceMotion && (
              <button
                type="button"
                aria-label={paused ? 'Play story' : 'Pause story'}
                onClick={() => setPaused((p) => !p)}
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
                  cursor: 'pointer',
                }}
              >
                {paused ? <Play size={14} fill="currentColor" /> : <Pause size={14} />}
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

        {/* Slide stage (tap left 32% = prev, right 68% = next unless clicking a control) */}
        <div
          className="story-stage"
          onClick={(e) => {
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
                  : { opacity: 0, x: direction > 0 ? 44 : -44, scale: 0.96 }
              }
              animate={
                reduceMotion
                  ? { opacity: 1 }
                  : { opacity: 1, x: 0, scale: 1 }
              }
              exit={
                reduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, x: direction > 0 ? -36 : 36, transition: { duration: 0.16, ease: 'easeIn' } }
              }
              transition={
                reduceMotion
                  ? { duration: 0.1 }
                  : { duration: 0.34, ease: [0.22, 1, 0.36, 1] }
              }
              style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative' }}
            >
              <StorySlideContent
                slideId={currentSlide}
                recap={recap}
                unit={unit}
              />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
