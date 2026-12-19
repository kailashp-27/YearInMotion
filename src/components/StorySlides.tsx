import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Calendar,
  Camera,
  Check,
  Clock,
  Download,
  Flame,
  Mountain,
  Zap,
} from 'lucide-react';
import { MeasurementUnit, SlideId, YearRecap } from '../types/strava';
import {
  formatDistance,
  formatDistanceNumber,
  formatDuration,
  formatElevation,
  formatShortDate,
} from '../lib/formatters';
import { renderSummaryCardPng } from '../lib/exportCard';
import {
  OrbitalRingsAccent,
  ScrollingTicker,
  SportGlyph,
  SweepingOrangeRibbon,
  YearInMotionMark,
  YellowScallopBadge,
} from './BrandMotifs';

interface SlideProps {
  slideId: SlideId;
  recap: YearRecap;
  unit: MeasurementUnit;
}

function AnimatedNumber({
  value,
  decimals = 0,
  durationMs = 1150,
}: {
  value: number;
  decimals?: number;
  durationMs?: number;
}) {
  const reduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(reduceMotion ? value : 0);

  useEffect(() => {
    if (reduceMotion) {
      setDisplay(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(value * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
      else setDisplay(value);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, durationMs, reduceMotion]);

  if (!Number.isFinite(value)) return <>0</>;
  if (decimals > 0) return <>{display.toFixed(decimals)}</>;
  return <>{Math.round(display).toLocaleString()}</>;
}

export const StorySlideContent: React.FC<SlideProps> = ({ slideId, recap, unit }) => {
  const reduceMotion = useReducedMotion();
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [customPhoto, setCustomPhoto] = useState<string | undefined>(undefined);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // 3-beat opening on Slide 1 inspired directly by main.mp4 -> YEAR_IN_SPORT.mp4
  // Beat 1 (0-1.1s): Full-bleed #FC4C02 swipe curtain with centered white sport icon
  // Beat 2 (1.1-2.7s): Pitch-black + curved top/bottom orange ribbon + icon + "Nice work!"
  // Beat 3 (2.7s+): "26 / YEAR IN MOTION" + diagonal ticker
  const [introBeat, setIntroBeat] = useState<1 | 2 | 3>(reduceMotion ? 3 : 1);
  useEffect(() => {
    if (slideId !== 'intro' || reduceMotion) {
      setIntroBeat(3);
      return;
    }
    setIntroBeat(1);
    const t1 = setTimeout(() => setIntroBeat(2), 1100);
    const t2 = setTimeout(() => setIntroBeat(3), 2700);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [slideId, reduceMotion]);

  const effectiveAvatar = customPhoto ?? recap.avatarDataUrl;
  const primarySport = recap.sports[0]?.type ?? 'Run';

  const handleDownloadPng = async () => {
    try {
      setExporting(true);
      setExportError(null);
      const blob = await renderSummaryCardPng(
        { ...recap, avatarDataUrl: effectiveAvatar },
        unit
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeName =
        recap.athleteName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'athlete';
      a.download = `year-in-motion-${recap.year}-${safeName}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setExported(true);
      setTimeout(() => setExported(false), 3000);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Could not export PNG.');
    } finally {
      setExporting(false);
    }
  };

  // SLIDE 1: MAIN.MP4 OPENING ANIMATION -> YEAR IN MOTION 2026 REVEAL
  if (slideId === 'intro') {
    return (
      <div
        style={{
          position: 'relative',
          flex: 1,
          borderRadius: 24,
          background: '#060607',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          padding: '24px 20px',
        }}
      >
        {/* Beat 1: main.mp4 full-bleed #FC4C02 curved curtain wipe */}
        {introBeat === 1 && (
          <motion.div
            key="main-curtain"
            initial={{ x: '-100%' }}
            animate={{ x: '0%' }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            style={{
              position: 'absolute',
              inset: 0,
              background: '#FC4C02',
              zIndex: 8,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <motion.div
              initial={{ scale: 0.65, rotate: -14, opacity: 0 }}
              animate={{ scale: 1.1, rotate: 0, opacity: 1 }}
              transition={{ duration: 0.55, delay: 0.25, ease: 'easeOut' }}
            >
              <SportGlyph sport={primarySport} size={56} color="#FFFFFF" />
            </motion.div>
          </motion.div>
        )}

        {/* Beat 2: main.mp4 dark screen with top-left & bottom orange arcs + "Nice work!" */}
        {introBeat === 2 && (
          <motion.div
            key="main-nice-work"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.45 }}
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 6,
            }}
          >
            <svg
              viewBox="0 0 400 760"
              preserveAspectRatio="none"
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
            >
              <motion.path
                d="M -20 190 Q 170 155 245 -20"
                fill="none"
                stroke="#FC4C02"
                strokeWidth="36"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
              />
              <motion.path
                d="M 15 620 Q 200 735 385 620"
                fill="none"
                stroke="#FC4C02"
                strokeWidth="36"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.1, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
              />
            </svg>
            <motion.div
              initial={{ y: 14, scale: 0.85, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
              style={{ position: 'relative', zIndex: 2, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}
            >
              <SportGlyph sport={primarySport} size={34} color="#FFFFFF" />
              <div className="font-display" style={{ fontSize: 38, fontWeight: 800, color: '#FFFFFF' }}>
                Nice work!
              </div>
              <div style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.72)' }}>
                Rewinding your 2026 highlights…
              </div>
            </motion.div>
          </motion.div>
        )}

        {/* Beat 3: YEAR IN MOTION 2026 Reveal */}
        {introBeat === 3 && (
          <>
            <SweepingOrangeRibbon variant="hook" strokeWidth={34} />
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'none',
              }}
            >
              <OrbitalRingsAccent mode="orbit" />
            </div>

            <motion.div
              key="beat3"
              initial={reduceMotion ? false : { opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 220, damping: 22 }}
              style={{
                position: 'relative',
                zIndex: 4,
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: '0.16em',
                  color: 'rgba(255,255,255,0.74)',
                  textTransform: 'uppercase',
                  marginBottom: 14,
                }}
              >
                WELCOME {recap.athleteName.toUpperCase()}
              </div>

              <div style={{ position: 'relative', width: '100%', padding: '24px 0' }}>
                <motion.div
                  initial={reduceMotion ? false : { scale: 0.78, opacity: 0 }}
                  animate={{ scale: 1, opacity: 0.92 }}
                  transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                  className="font-display tabular-nums"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 130,
                    fontWeight: 800,
                    color: '#FC4C02',
                    lineHeight: 0.85,
                    zIndex: 1,
                  }}
                >
                  26
                </motion.div>

                <div style={{ position: 'relative', zIndex: 2 }}>
                  <div
                    className="font-display"
                    style={{
                      fontSize: 40,
                      fontWeight: 800,
                      lineHeight: 0.95,
                      letterSpacing: '-0.02em',
                      color: '#FFFFFF',
                      textShadow: '0 6px 24px rgba(0,0,0,0.65)',
                    }}
                  >
                    YEAR IN
                    <br />
                    MOTION
                  </div>
                </div>
              </div>

              <div style={{ marginTop: 14, width: '100%' }}>
                <ScrollingTicker
                  label="2026 WRAPPED"
                  bg="#FC4C02"
                  color="#FFFFFF"
                  rotateDeg={-6}
                  icon={<SportGlyph sport={primarySport} size={13} color="#FFFFFF" />}
                />
              </div>

              <div
                style={{
                  marginTop: 28,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 12.5,
                  color: 'rgba(255,255,255,0.78)',
                }}
              >
                <YearInMotionMark size={24} />
                <span>{recap.totalActivities} activities in 2026</span>
              </div>
            </motion.div>
          </>
        )}
      </div>
    );
  }

  // SLIDE 2: TOTALS
  if (slideId === 'totals') {
    const dist = formatDistanceNumber(recap.totalDistanceMeters, unit);
    const numericDist = Number(dist.value.replace(/,/g, ''));
    const distDecimals = dist.value.includes('.') ? 1 : 0;
    const hasDist = recap.totalDistanceMeters > 0;
    const hasElev = recap.totalElevationGainMeters > 0;
    const hasTime = recap.totalMovingTimeSec > 0;

    return (
      <div
        style={{
          position: 'relative',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 14,
          overflow: 'hidden',
        }}
      >
        <SweepingOrangeRibbon variant="scurve" strokeWidth={24} opacity={0.25} />

        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          style={{ position: 'relative', zIndex: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}
        >
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'rgba(255,255,255,0.72)' }}>
              We know you don&apos;t do it for the bragging rights.
            </div>
            <h2 className="font-display" style={{ margin: '6px 0 0', fontSize: 32, fontWeight: 800, lineHeight: 1.02 }}>
              Here&apos;s the <span style={{ color: '#FC4C02' }}>good stuff.</span>
            </h2>
          </div>
          <OrbitalRingsAccent mode="burst" />
        </motion.div>

        <motion.div
          initial={reduceMotion ? false : { opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 240, damping: 22 }}
          style={{
            position: 'relative',
            zIndex: 2,
            borderRadius: 22,
            background: '#131518',
            border: '1.5px solid #FC4C02',
            padding: '20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '0.08em', color: '#FC4C02' }}>
              TOTAL ACTIVITIES IN 2026
            </div>
            <div className="font-display tabular-nums" style={{ fontSize: 78, fontWeight: 800, lineHeight: 0.92, marginTop: 4 }}>
              <AnimatedNumber value={recap.totalActivities} />
            </div>
          </div>
          <motion.div
            animate={reduceMotion ? undefined : { scale: [1, 1.08, 1] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            style={{
              width: 50,
              height: 50,
              borderRadius: 999,
              background: '#FC4C02',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <SportGlyph sport={primarySport} size={24} color="#FFFFFF" />
          </motion.div>
        </motion.div>

        <div style={{ position: 'relative', zIndex: 2, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {hasDist && (
            <StatBlock
              label="TOTAL DISTANCE"
              value={
                <>
                  <AnimatedNumber value={numericDist} decimals={distDecimals} /> {dist.unitLabel}
                </>
              }
              sub="covered in 2026"
              delay={0.12}
            />
          )}
          {hasTime && (
            <StatBlock
              label="MOVING TIME"
              value={formatDuration(recap.totalMovingTimeSec)}
              sub="pure active effort"
              delay={0.22}
            />
          )}
          {hasElev && (
            <StatBlock
              label="ELEVATION GAIN"
              value={formatElevation(recap.totalElevationGainMeters, unit)}
              sub="climbed upward"
              spanFull={!hasDist || !hasTime}
              delay={0.32}
            />
          )}
        </div>
      </div>
    );
  }

  // SLIDE 3: TOP SPORTS (Dark card + Yellow scalloped badges + slow yellow ticker)
  if (slideId === 'sports') {
    const topSports = recap.sports.slice(0, 4);
    const punchline =
      recap.sports.length >= 3
        ? "Well aren't you versatile."
        : `Locked in on ${recap.sports[0]?.type ?? 'moving'}.`;

    return (
      <div
        style={{
          position: 'relative',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          alignItems: 'center',
          overflow: 'hidden',
          paddingTop: 6,
        }}
      >
        <SweepingOrangeRibbon variant="loop" strokeWidth={32} />

        <div style={{ position: 'relative', zIndex: 3, fontSize: 12, fontWeight: 700, letterSpacing: '0.12em', color: 'rgba(255,255,255,0.82)' }}>
          TOP SPORTS
        </div>

        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 26, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 240, damping: 22 }}
          style={{
            position: 'relative',
            zIndex: 3,
            width: '100%',
            background: '#14171A',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: 22,
            overflow: 'hidden',
            boxShadow: '0 24px 60px rgba(0,0,0,0.65)',
          }}
        >
          <div style={{ padding: '22px 20px 18px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            {topSports.map((sport, idx) => (
              <motion.div
                key={sport.type}
                initial={reduceMotion ? false : { opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.16 + idx * 0.12 }}
                style={{ display: 'flex', alignItems: 'center', gap: 14 }}
              >
                <motion.div
                  initial={reduceMotion ? false : { rotate: -22, scale: 0.7 }}
                  animate={{ rotate: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.2 + idx * 0.12 }}
                >
                  <YellowScallopBadge sport={sport.type} size={46} />
                </motion.div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'rgba(255,255,255,0.65)' }}>
                    #{idx + 1} {sport.type} • {sport.count} {sport.count === 1 ? 'session' : 'sessions'}
                  </div>
                  <div className="font-display tabular-nums" style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.05 }}>
                    {sport.distanceMeters > 0
                      ? formatDistance(sport.distanceMeters, unit)
                      : formatDuration(sport.movingTimeSec)}
                  </div>
                </div>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 800,
                    color: '#FFD200',
                    background: 'rgba(255, 210, 0, 0.12)',
                    padding: '4px 9px',
                    borderRadius: 999,
                  }}
                >
                  {sport.percentage}%
                </div>
              </motion.div>
            ))}
          </div>

          <ScrollingTicker
            label="TOP SPORTS"
            bg="#FFD200"
            color="#0B0B0D"
            icon={<SportGlyph sport={primarySport} size={13} color="#0B0B0D" />}
          />
        </motion.div>

        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          style={{ position: 'relative', zIndex: 3, fontSize: 15, fontWeight: 600, color: '#FFFFFF', paddingBottom: 6 }}
        >
          {punchline}
        </motion.div>
      </div>
    );
  }

  // SLIDE 4: PEAKS (Longest Activity & Biggest Climb)
  if (slideId === 'peaks') {
    return (
      <div style={{ position: 'relative', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14, overflow: 'hidden' }}>
        <SweepingOrangeRibbon variant="scurve" strokeWidth={22} opacity={0.22} />
        <div style={{ position: 'relative', zIndex: 2 }}>
          <Eyebrow>Peak Efforts</Eyebrow>
          <SlideHeading>Your biggest days.</SlideHeading>
        </div>

        <div style={{ position: 'relative', zIndex: 2, display: 'flex', flexDirection: 'column', gap: 14, margin: 'auto 0' }}>
          {recap.longestActivity && (
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 240, damping: 22 }}
              style={{
                borderRadius: 20,
                background: 'linear-gradient(135deg, #FC4C02 0%, #D43B00 100%)',
                padding: '20px',
                color: '#FFFFFF',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '0.1em', opacity: 0.92 }}>
                  LONGEST SINGLE ACTIVITY
                </span>
                <SportGlyph sport={recap.longestActivity.type} size={20} color="#FFFFFF" />
              </div>
              <div className="font-display tabular-nums" style={{ fontSize: 54, fontWeight: 800, lineHeight: 0.96, marginTop: 6 }}>
                {formatDistance(recap.longestActivity.distanceMeters, unit)}
              </div>
              <div style={{ fontSize: 16, fontWeight: 700, marginTop: 10 }}>
                {recap.longestActivity.name}
              </div>
              <div style={{ fontSize: 13, opacity: 0.9, marginTop: 4 }}>
                {recap.longestActivity.type} • {formatShortDate(recap.longestActivity.timestampMs)} •{' '}
                {formatDuration(recap.longestActivity.movingTimeSec)}
              </div>
            </motion.div>
          )}

          {recap.biggestClimb && (
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 240, damping: 22, delay: 0.18 }}
              style={{
                borderRadius: 20,
                background: '#131518',
                border: '1px solid var(--border)',
                padding: '20px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '0.1em', color: '#FC4C02' }}>
                  BIGGEST CLIMB
                </span>
                <Mountain size={20} color="#FFD200" />
              </div>
              <div className="font-display tabular-nums" style={{ fontSize: 52, fontWeight: 800, lineHeight: 0.96, marginTop: 6 }}>
                {formatElevation(recap.biggestClimb.elevationGainMeters, unit)}
              </div>
              <div style={{ fontSize: 16, fontWeight: 700, marginTop: 10 }}>
                {recap.biggestClimb.name}
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
                {recap.biggestClimb.type} • {formatShortDate(recap.biggestClimb.timestampMs)}
                {recap.biggestClimb.distanceMeters > 0
                  ? ` • ${formatDistance(recap.biggestClimb.distanceMeters, unit)}`
                  : ''}
              </div>
            </motion.div>
          )}
        </div>
      </div>
    );
  }

  // SLIDE 5: MOST ACTIVE MONTH (Animated bar rise)
  if (slideId === 'months') {
    const maxCount = Math.max(1, ...recap.months.map((m) => m.count));
    const top = recap.topMonth;

    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          <Eyebrow>Most Active Month</Eyebrow>
          <SlideHeading>
            <span style={{ color: '#FC4C02' }}>{top?.label}</span> led the year.
          </SlideHeading>
          {top && (
            <p style={{ margin: '6px 0 0', fontSize: 14, color: 'var(--text-muted)' }}>
              {top.count} {top.count === 1 ? 'activity' : 'activities'}
              {top.distanceMeters > 0 ? ` • ${formatDistance(top.distanceMeters, unit)}` : ''}
            </p>
          )}
        </motion.div>

        <div
          style={{
            background: '#131518',
            border: '1px solid var(--border)',
            borderRadius: 20,
            padding: '20px 14px 16px',
            margin: 'auto 0',
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 6, alignItems: 'end', height: 220 }}>
            {recap.months.map((m) => {
              const isPeak = top && m.monthIndex === top.monthIndex && m.count > 0;
              const heightPct = m.count > 0 ? Math.max(12, Math.round((m.count / maxCount) * 100)) : 4;
              return (
                <div
                  key={m.monthIndex}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%', gap: 6 }}
                >
                  <motion.span
                    initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.35 + m.monthIndex * 0.04 }}
                    className="tabular-nums"
                    style={{ fontSize: 10.5, fontWeight: 700, color: isPeak ? '#FFD200' : 'var(--text-muted)', minHeight: 14 }}
                  >
                    {m.count > 0 ? m.count : ''}
                  </motion.span>
                  <motion.div
                    initial={{ height: reduceMotion ? `${heightPct}%` : '0%' }}
                    animate={{ height: `${heightPct}%` }}
                    transition={{ duration: reduceMotion ? 0 : 0.9, delay: m.monthIndex * 0.045, ease: [0.22, 1, 0.36, 1] }}
                    style={{
                      width: '100%',
                      borderRadius: 6,
                      background: isPeak ? '#FC4C02' : m.count > 0 ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.07)',
                    }}
                  />
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: isPeak ? '#FFFFFF' : 'var(--text-muted)' }}>
                    {m.shortLabel.slice(0, 1)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // SLIDE 6: WEEKLY CONSISTENCY
  if (slideId === 'streak') {
    const wc = recap.weeklyConsistency;
    const daily = recap.longestStreak;
    const tickerLabel =
      wc.streakStartWeek > 0
        ? `WEEK ${wc.streakStartWeek} – WEEK ${wc.streakEndWeek}  •  ${wc.activeWeeksCount} / ${wc.totalWeeksInYear} ACTIVE WEEKS`
        : `${wc.activeWeeksCount} ACTIVE WEEKS IN 2026`;

    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.12em', color: 'rgba(255,255,255,0.82)' }}>
          WEEKLY CONSISTENCY
        </div>

        <motion.div
          initial={reduceMotion ? false : { opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 240, damping: 22 }}
          style={{
            width: '100%',
            borderRadius: 22,
            background: '#FC4C02',
            overflow: 'hidden',
            color: '#FFFFFF',
            boxShadow: '0 22px 55px rgba(252, 76, 2, 0.3)',
          }}
        >
          <div style={{ padding: '22px 20px 18px', textAlign: 'center' }}>
            <motion.div
              initial={reduceMotion ? false : { scale: 0.65, y: 12 }}
              animate={reduceMotion ? { scale: 1, y: 0 } : { scale: [0.65, 1.06, 1], y: 0 }}
              transition={{ duration: 0.75, delay: 0.1 }}
              style={{ position: 'relative', width: 96, height: 106, margin: '0 auto 6px' }}
            >
              <svg viewBox="0 0 100 112" width="96" height="106" aria-hidden="true">
                <path
                  d="M52 4C52 4 82 28 82 62C82 88 66 106 49 106C28 106 16 88 16 64C16 44 29 31 35 23C35 23 36 39 45 43C45 43 42 22 52 4Z"
                  fill="#FFD200"
                />
              </svg>
              <div
                className="font-display tabular-nums"
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingTop: 22,
                  fontSize: 42,
                  fontWeight: 800,
                  color: '#FC4C02',
                }}
              >
                <AnimatedNumber value={wc.longestWeeklyStreak} />
              </div>
            </motion.div>

            <div className="font-display" style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.05 }}>
              Week Streak
            </div>
            <div style={{ fontSize: 12.5, fontWeight: 600, opacity: 0.92, marginTop: 4 }}>
              At least 1 activity every week • {wc.activeWeeksCount} / {wc.totalWeeksInYear} active weeks
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(13, 1fr)',
                gap: 4,
                marginTop: 14,
                background: 'rgba(11,11,13,0.18)',
                padding: 8,
                borderRadius: 12,
              }}
            >
              {wc.weeklyActivityCounts.slice(0, 52).map((cnt, wIdx) => (
                <motion.div
                  key={wIdx}
                  title={`Week ${wIdx + 1}: ${cnt}`}
                  initial={reduceMotion ? false : { scale: 0.3, opacity: 0.2 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: reduceMotion ? 0 : 0.28, delay: wIdx * 0.012 }}
                  style={{
                    aspectRatio: '1 / 1',
                    borderRadius: 3.5,
                    background:
                      cnt >= 2 ? '#FFD200' : cnt === 1 ? '#FFFFFF' : 'rgba(255,255,255,0.18)',
                  }}
                />
              ))}
            </div>
          </div>

          <ScrollingTicker label={tickerLabel} bg="#FFD200" color="#0B0B0D" icon={<Flame size={13} />} />
        </motion.div>

        <div style={{ fontSize: 14, fontWeight: 600, textAlign: 'center', color: '#FFFFFF' }}>
          {daily
            ? `You weren't shy about showing up — plus a ${daily.days}-day daily streak.`
            : 'Consistency beats intensity every single week.'}
        </div>
      </div>
    );
  }

  // SLIDE 7: YOUR PLAYBOOK (3 tilted colorful cards)
  if (slideId === 'habits') {
    const favDay = recap.favouriteWeekday;
    const avgLen = formatDuration(recap.avgMovingTimeSec);

    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.12em', color: 'rgba(255,255,255,0.82)' }}>
          YOUR PLAYBOOK
        </div>

        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 14, margin: 'auto 0', position: 'relative' }}>
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, x: 48, rotate: 5 }}
            animate={{ opacity: 1, x: 0, rotate: -2 }}
            transition={{ type: 'spring', stiffness: 220, damping: 20, delay: 0.06 }}
            style={{
              background: '#00C2E0',
              color: '#0B0B0D',
              borderRadius: 16,
              padding: '16px 18px',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              boxShadow: '0 14px 30px rgba(0, 194, 224, 0.22)',
            }}
          >
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 11,
                background: 'rgba(11,11,13,0.14)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Calendar size={20} color="#0B0B0D" />
            </div>
            <div>
              <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '0.08em', opacity: 0.78 }}>
                TOP DAY OF THE WEEK
              </div>
              <div className="font-display" style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.02 }}>
                {favDay?.label ?? 'Sunday'}
              </div>
            </div>
          </motion.div>

          <div style={{ position: 'relative' }}>
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, x: -48, rotate: -5 }}
              animate={{ opacity: 1, x: 0, rotate: 1.8 }}
              transition={{ type: 'spring', stiffness: 220, damping: 20, delay: 0.22 }}
              style={{
                background: '#FC4C02',
                color: '#FFFFFF',
                borderRadius: 16,
                padding: '16px 18px',
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                boxShadow: '0 14px 30px rgba(252, 76, 2, 0.26)',
              }}
            >
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 11,
                  background: 'rgba(11,11,13,0.2)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Clock size={20} color="#FFFFFF" />
              </div>
              <div>
                <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '0.08em', opacity: 0.9 }}>
                  MOST ACTIVE TIME
                </div>
                <div className="font-display tabular-nums" style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.02 }}>
                  {recap.peakHourWindow}
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={reduceMotion ? false : { scale: 0, rotate: -20 }}
              animate={reduceMotion ? { scale: 1 } : { scale: 1, rotate: [-12, -4, -12] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut', delay: 0.45 }}
              style={{
                position: 'absolute',
                left: -8,
                top: -12,
                width: 34,
                height: 34,
                borderRadius: 10,
                background: '#FFD200',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 8px 18px rgba(0,0,0,0.4)',
              }}
            >
              <Zap size={18} color="#0B0B0D" fill="#0B0B0D" />
            </motion.div>
          </div>

          <div style={{ position: 'relative' }}>
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, x: 48, rotate: 5 }}
              animate={{ opacity: 1, x: 0, rotate: -1.4 }}
              transition={{ type: 'spring', stiffness: 220, damping: 20, delay: 0.38 }}
              style={{
                background: '#FFD200',
                color: '#0B0B0D',
                borderRadius: 16,
                padding: '16px 18px',
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                boxShadow: '0 14px 30px rgba(255, 210, 0, 0.2)',
              }}
            >
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 11,
                  background: 'rgba(11,11,13,0.14)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <SportGlyph sport={primarySport} size={20} color="#0B0B0D" />
              </div>
              <div>
                <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '0.08em', opacity: 0.78 }}>
                  AVG ACTIVITY LENGTH
                </div>
                <div className="font-display tabular-nums" style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.02 }}>
                  {avgLen}
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={reduceMotion ? false : { scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 280, damping: 18, delay: 0.52 }}
              style={{ position: 'absolute', right: -6, bottom: -10 }}
            >
              <YearInMotionMark size={34} />
            </motion.div>
          </div>
        </div>

        <div style={{ fontSize: 14.5, fontWeight: 600, textAlign: 'center', color: '#FFFFFF', paddingBottom: 4 }}>
          No one does it like {recap.athleteName.split(' ')[0]}. This is your magic formula.
        </div>
      </div>
    );
  }

  // SLIDE 8: PERSONAL HEATMAP / ROUTE ART
  if (slideId === 'routes') {
    const gridCols = recap.routes.length <= 2 ? 1 : recap.routes.length <= 6 ? 2 : 3;
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.12em', color: 'rgba(255,255,255,0.82)' }}>
          PERSONAL HEATMAP
        </div>

        <div
          style={{
            width: '100%',
            background: '#131518',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: 20,
            overflow: 'hidden',
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${gridCols}, 1fr)`, gap: 6, padding: 10 }}>
            {recap.routes.slice(0, 9).map((route, idx) => {
              const pathD = route.normalized
                .map((p, i) => `${i === 0 ? 'M' : 'L'} ${(p.x * 100).toFixed(1)} ${(p.y * 100).toFixed(1)}`)
                .join(' ');
              const startPt = route.normalized[0];
              const endPt = route.normalized[route.normalized.length - 1];
              return (
                <div
                  key={route.activityId}
                  style={{
                    background: '#0A0B0D',
                    border: '1px solid rgba(255,255,255,0.07)',
                    borderRadius: 11,
                    padding: 5,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3,
                  }}
                >
                  <svg
                    viewBox="0 0 100 100"
                    style={{
                      width: '100%',
                      aspectRatio: '1.2 / 1',
                      background:
                        'linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)',
                      backgroundSize: '20px 20px',
                      borderRadius: 6,
                    }}
                  >
                    <motion.path
                      d={pathD}
                      fill="none"
                      stroke="#FC4C02"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={reduceMotion ? { pathLength: 1 } : { pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: reduceMotion ? 0 : 1.15, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                    />
                    {startPt && <circle cx={startPt.x * 100} cy={startPt.y * 100} r="2.6" fill="#FFFFFF" />}
                    {endPt && (
                      <motion.circle
                        cx={endPt.x * 100}
                        cy={endPt.y * 100}
                        r={2.9}
                        fill="#FFD200"
                        style={{ transformOrigin: 'center', transformBox: 'fill-box' }}
                        initial={{ scale: 1 }}
                        animate={reduceMotion ? undefined : { scale: [1, 1.45, 1] }}
                        transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                      />
                    )}
                  </svg>
                  <div style={{ fontSize: 10.5, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {formatDistance(route.distanceMeters, unit)}
                  </div>
                </div>
              );
            })}
          </div>

          <ScrollingTicker
            label="PERSONAL HEATMAP  •  2026"
            bg="#FC4C02"
            color="#FFFFFF"
            icon={<SportGlyph sport={primarySport} size={13} color="#FFFFFF" />}
          />
        </div>

        <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center' }}>
          {recap.isDemo
            ? 'Sample synthetic GPS loops (Demo Mode).'
            : 'Real GPS tracks from your 2026 ZIP — start & end trimmed for privacy.'}
        </div>
      </div>
    );
  }

  // SLIDE 9: FINAL POSTER (Matches user's attached photo layout + ONLY 'Download' button)
  const heroRoute = recap.routes[0];
  const heroRoutePath = heroRoute
    ? heroRoute.normalized
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${(p.x * 100).toFixed(1)} ${(p.y * 100).toFixed(1)}`)
        .join(' ')
    : '';

  const handlePhotoPick = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setCustomPhoto(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          handlePhotoPick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {/* Exact Photo-Matched Poster Card */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 220, damping: 22 }}
        style={{
          position: 'relative',
          flex: 1,
          borderRadius: 22,
          background: '#0E0F12',
          border: '1px solid rgba(255,255,255,0.12)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '18px 20px 22px',
          boxShadow: '0 24px 64px rgba(0,0,0,0.75)',
        }}
      >
        {/* Subtle topo contour rings behind left of center square */}
        <svg
          viewBox="0 0 220 220"
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: -28,
            top: 64,
            width: 210,
            height: 210,
            opacity: 0.24,
            pointerEvents: 'none',
            zIndex: 1,
          }}
        >
          {[42, 62, 82, 102, 122].map((rx, idx) => (
            <ellipse
              key={rx}
              cx="110"
              cy="110"
              rx={rx}
              ry={rx * 0.56}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1"
              transform={`rotate(${-26 + idx * 4} 110 110)`}
            />
          ))}
        </svg>

        {/* Thick #FC4C02 S-ribbon curving behind & around the center square (exact photo curve!) */}
        <svg
          viewBox="0 0 360 480"
          preserveAspectRatio="none"
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            zIndex: 2,
          }}
        >
          <motion.path
            d="M 18 -10 C 12 115, 115 110, 225 115 C 325 120, 352 210, 295 275 C 240 335, 155 375, 125 320 C 102 278, 35 285, -18 295"
            fill="none"
            stroke="#FC4C02"
            strokeWidth="42"
            strokeLinecap="round"
            initial={reduceMotion ? { pathLength: 1 } : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: reduceMotion ? 0 : 2.1, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>

        {/* Top header: centered stacked YEAR IN MOTION + top-right tilted badge */}
        <div style={{ position: 'relative', zIndex: 4, display: 'flex', justifyContent: 'center', alignItems: 'flex-start' }}>
          <div style={{ textAlign: 'center', paddingTop: 2 }}>
            <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '0.16em', color: 'rgba(255,255,255,0.88)' }}>
              2026
            </div>
            <div className="font-display" style={{ fontSize: 22, fontWeight: 800, lineHeight: 0.94, marginTop: 2 }}>
              YEAR IN
              <br />
              MOTION
            </div>
          </div>

          <motion.div
            initial={reduceMotion ? false : { scale: 0.7, rotate: 18 }}
            animate={{ scale: 1, rotate: 8 }}
            transition={{ type: 'spring', stiffness: 250, damping: 18, delay: 0.25 }}
            style={{
              position: 'absolute',
              right: 0,
              top: 2,
              borderRadius: 14,
              border: '2.5px solid #FFFFFF',
              boxShadow: '0 8px 20px rgba(0,0,0,0.45)',
              overflow: 'hidden',
            }}
          >
            <YearInMotionMark size={40} />
          </motion.div>
        </div>

        {/* Center Square + Diagonal Dark Translucent Ticker across bottom of square */}
        <div style={{ position: 'relative', zIndex: 5, margin: '12px auto 10px', width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div
            onClick={() => photoInputRef.current?.click()}
            title="Tap to use a custom photo on your poster"
            style={{
              position: 'relative',
              width: 162,
              height: 162,
              borderRadius: 20,
              overflow: 'hidden',
              background: '#191C22',
              border: '1.5px solid rgba(255,255,255,0.18)',
              boxShadow: '0 18px 40px rgba(0,0,0,0.6)',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {effectiveAvatar ? (
              <img
                src={effectiveAvatar}
                alt={recap.athleteName}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'radial-gradient(circle at 30% 20%, rgba(252,76,2,0.28), #14161B 75%)',
                }}
              >
                {heroRoutePath ? (
                  <svg viewBox="0 0 100 100" style={{ width: 96, height: 96 }}>
                    <path
                      d={heroRoutePath}
                      fill="none"
                      stroke="#FC4C02"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  <SportGlyph sport={primarySport} size={46} color="#FC4C02" />
                )}
                <div
                  className="font-display"
                  style={{ fontSize: 14, fontWeight: 800, color: '#FFFFFF', marginTop: 4, textAlign: 'center' }}
                >
                  {recap.athleteName}
                </div>
              </div>
            )}

            <span
              style={{
                position: 'absolute',
                top: 8,
                right: 8,
                width: 24,
                height: 24,
                borderRadius: 999,
                background: 'rgba(11,11,13,0.62)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Camera size={12} color="#FFFFFF" />
            </span>
          </div>

          {/* Dark translucent diagonal ticker right over the bottom edge of the square */}
          <div style={{ width: '116%', marginTop: -16, zIndex: 6 }}>
            <ScrollingTicker
              label={primarySport.toUpperCase()}
              bg="rgba(20, 4, 4, 0.82)"
              color="#FC4C02"
              rotateDeg={-3}
              icon={<SportGlyph sport={primarySport} size={13} color="#FC4C02" />}
            />
          </div>
        </div>

        {/* Clean Spacious 2x2 Stats Grid (exact layout from photo) */}
        <div
          style={{
            position: 'relative',
            zIndex: 5,
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            columnGap: 18,
            rowGap: 16,
            paddingTop: 10,
          }}
        >
          <SummaryStatItem label="TOTAL ACTIVITIES" value={String(recap.totalActivities)} />
          <SummaryStatItem
            label="TOTAL DISTANCE"
            value={
              recap.totalDistanceMeters > 0
                ? formatDistance(recap.totalDistanceMeters, unit)
                : formatDuration(recap.totalMovingTimeSec)
            }
          />
          <SummaryStatItem
            label={recap.totalElevationGainMeters > 0 ? 'TOTAL ELEVATION' : 'WEEKLY STREAK'}
            value={
              recap.totalElevationGainMeters > 0
                ? formatElevation(recap.totalElevationGainMeters, unit)
                : `${recap.weeklyConsistency.longestWeeklyStreak} wks`
            }
          />
          <SummaryStatItem label="TOTAL TIME" value={formatDuration(recap.totalMovingTimeSec)} />
        </div>
      </motion.div>

      {/* ONLY ONE button labeled 'Download' */}
      <div className="story-interactive">
        <button
          type="button"
          className="btn-primary"
          disabled={exporting}
          onClick={handleDownloadPng}
          style={{
            width: '100%',
            padding: '15px 20px',
            fontSize: 16,
            background: '#FFFFFF',
            color: '#0B0B0D',
            boxShadow: '0 14px 36px rgba(0,0,0,0.45)',
          }}
        >
          {exported ? <Check size={18} /> : <Download size={18} />}
          {exporting ? 'Downloading…' : exported ? 'Downloaded' : 'Download'}
        </button>

        {exportError && (
          <div style={{ fontSize: 12, color: '#FCA5A5', textAlign: 'center', marginTop: 6 }}>
            {exportError}
          </div>
        )}
      </div>
    </div>
  );
};

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        fontSize: 11.5,
        fontWeight: 800,
        letterSpacing: '0.12em',
        textTransform: 'uppercase',
        color: '#FC4C02',
        marginBottom: 4,
      }}
    >
      {children}
    </div>
  );
}

function SlideHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2
      className="font-display"
      style={{
        margin: 0,
        fontSize: 'clamp(28px, 7.5vw, 36px)',
        fontWeight: 800,
        lineHeight: 1.04,
      }}
    >
      {children}
    </h2>
  );
}

function StatBlock({
  label,
  value,
  sub,
  spanFull = false,
  delay = 0,
}: {
  label: string;
  value: React.ReactNode;
  sub: string;
  spanFull?: boolean;
  delay?: number;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay }}
      style={{
        gridColumn: spanFull ? '1 / -1' : undefined,
        background: '#131518',
        border: '1px solid var(--border)',
        borderRadius: 18,
        padding: '15px',
      }}
    >
      <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.08em', color: 'var(--text-muted)' }}>
        {label}
      </div>
      <div className="font-display tabular-nums" style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.05, marginTop: 6 }}>
        {value}
      </div>
      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>{sub}</div>
    </motion.div>
  );
}

function SummaryStatItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', color: 'rgba(255,255,255,0.62)' }}>
        {label}
      </div>
      <div className="font-display tabular-nums" style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.12, marginTop: 3 }}>
        {value}
      </div>
    </div>
  );
}
