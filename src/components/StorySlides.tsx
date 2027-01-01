import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Calendar,
  Camera,
  Check,
  Clock,
  Download,
  Film,
  Flame,
  Mountain,
  Share2,
  X,
  Zap,
} from 'lucide-react';
import {
  MeasurementUnit,
  ParsedRoute,
  PosterThemeId,
  SlideId,
  YearRecap,
} from '../types/strava';
import {
  formatDistance,
  formatDistanceNumber,
  formatDuration,
  formatElevation,
  formatShortDate,
} from '../lib/formatters';
import { renderSummaryCardPng } from '../lib/exportCard';
import { renderSummaryVideo } from '../lib/exportVideo';
import { buildSafeFilename, saveOrShareBlob } from '../lib/shareHelper';
import {
  OrbitalRingsAccent,
  ScrollingTicker,
  SportGlyph,
  YearInMotionMark,
  YellowScallopBadge,
} from './BrandMotifs';

interface SlideProps {
  slideId: SlideId;
  recap: YearRecap;
  unit: MeasurementUnit;
  onUnitChange: (unit: MeasurementUnit) => void;
  posterTheme: PosterThemeId;
  onPosterThemeChange: (theme: PosterThemeId) => void;
  heatmapMode: 'grid' | 'combined';
  onHeatmapModeChange: (mode: 'grid' | 'combined') => void;
  lightboxOpen: boolean;
  onLightboxChange: (open: boolean) => void;
}

export const POSTER_THEMES: {
  id: PosterThemeId;
  label: string;
  accent: string;
  ribbon: string;
  tickerBg: string;
}[] = [
  { id: 'orange', label: 'Orange', accent: '#FC4C02', ribbon: '#FC4C02', tickerBg: 'rgba(20, 4, 4, 0.84)' },
  { id: 'volt', label: 'Volt', accent: '#FFD200', ribbon: '#FFD200', tickerBg: 'rgba(18, 16, 4, 0.86)' },
  { id: 'ice', label: 'Ice', accent: '#00C2E0', ribbon: '#00C2E0', tickerBg: 'rgba(4, 18, 22, 0.86)' },
  { id: 'mono', label: 'Mono', accent: '#E5E7EB', ribbon: '#D1D5DB', tickerBg: 'rgba(12, 12, 14, 0.88)' },
];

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

function formatPaceOrSpeed(route: ParsedRoute, unit: MeasurementUnit): string {
  if (route.distanceMeters <= 0 || route.movingTimeSec <= 0) return '—';
  const isRide = route.activityType.toLowerCase().includes('ride') || route.activityType.toLowerCase().includes('cycl');
  if (isRide) {
    const kmh = (route.distanceMeters / 1000) / (route.movingTimeSec / 3600);
    return unit === 'imperial' ? `${(kmh / 1.609344).toFixed(1)} mph` : `${kmh.toFixed(1)} km/h`;
  }
  const distUnits = unit === 'imperial' ? route.distanceMeters / 1609.344 : route.distanceMeters / 1000;
  const minPerUnit = route.movingTimeSec / 60 / distUnits;
  const mins = Math.floor(minPerUnit);
  const secs = Math.round((minPerUnit - mins) * 60);
  const adjMins = secs === 60 ? mins + 1 : mins;
  const adjSecs = secs === 60 ? 0 : secs;
  return `${adjMins}:${String(adjSecs).padStart(2, '0')} /${unit === 'imperial' ? 'mi' : 'km'}`;
}

export const StorySlideContent: React.FC<SlideProps> = ({
  slideId,
  recap,
  unit,
  onUnitChange,
  posterTheme,
  onPosterThemeChange,
  heatmapMode,
  onHeatmapModeChange,
  onLightboxChange,
}) => {
  const reduceMotion = useReducedMotion();
  const [exportingKind, setExportingKind] = useState<null | 'photo' | 'video' | 'share'>(null);
  const [videoProgress, setVideoProgress] = useState<number | null>(null);
  const [exportedKind, setExportedKind] = useState<null | 'photo' | 'video' | 'share'>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [customPhoto, setCustomPhoto] = useState<string | undefined>(undefined);
  const [selectedRoute, setSelectedRoute] = useState<ParsedRoute | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      videoAbortRef.current?.abort();
    };
  }, []);

  // Smooth overlapping 2-phase Slide 1 intro timeline (pairs with full-frame StoryPlayer wave)
  // Phase 1 (0-2.55s): "Nice work!" + "Rewinding your 2026 highlights…" revealed cleanly as orange wave clears
  // Phase 2 (2.55s+): Cross-morphs smoothly into "26 / YEAR IN MOTION" + tilted ticker
  const [introPhase, setIntroPhase] = useState<1 | 2>(reduceMotion ? 2 : 1);
  useEffect(() => {
    if (slideId !== 'intro' || reduceMotion) {
      setIntroPhase(2);
      return;
    }
    setIntroPhase(1);
    const t = window.setTimeout(() => setIntroPhase(2), 2550);
    return () => window.clearTimeout(t);
  }, [slideId, reduceMotion]);

  useEffect(() => {
    if (slideId !== 'routes') {
      setSelectedRoute(null);
      onLightboxChange(false);
    }
  }, [slideId, onLightboxChange]);

  const effectiveAvatar = customPhoto ?? recap.avatarDataUrl;
  const primarySport = recap.sports[0]?.type ?? 'Run';
  const activeTheme = POSTER_THEMES.find((t) => t.id === posterTheme) ?? POSTER_THEMES[0];

  const openRoute = (route: ParsedRoute) => {
    setSelectedRoute(route);
    onLightboxChange(true);
  };

  const closeRoute = () => {
    setSelectedRoute(null);
    onLightboxChange(false);
  };

  const handlePhotoOrShare = async (mode: 'download' | 'share') => {
    const kind = mode === 'share' ? 'share' : 'photo';
    try {
      setExportingKind(kind);
      setExportError(null);
      const blob = await renderSummaryCardPng(
        { ...recap, avatarDataUrl: effectiveAvatar },
        unit,
        posterTheme
      );
      const filename = buildSafeFilename(recap.athleteName, recap.year, 'poster', 'png');
      const outcome = await saveOrShareBlob({
        blob,
        filename,
        title: `${recap.athleteName}'s ${recap.year} Year in Motion`,
        mode,
      });
      if (outcome !== 'cancelled') {
        setExportedKind(kind);
        window.setTimeout(() => setExportedKind(null), 2600);
      }
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Could not export PNG.');
    } finally {
      setExportingKind(null);
    }
  };

  const handleDownloadVideo = async () => {
    const ctrl = new AbortController();
    videoAbortRef.current = ctrl;
    try {
      setExportingKind('video');
      setVideoProgress(0);
      setExportError(null);
      const { blob, ext } = await renderSummaryVideo({
        recap: { ...recap, avatarDataUrl: effectiveAvatar },
        unit,
        themeId: posterTheme,
        signal: ctrl.signal,
        onProgress: ({ pct }) => setVideoProgress(pct),
      });
      const filename = buildSafeFilename(recap.athleteName, recap.year, 'reel', ext);
      await saveOrShareBlob({
        blob,
        filename,
        title: `${recap.athleteName}'s ${recap.year} Year in Motion`,
        mode: 'download',
      });
      setExportedKind('video');
      window.setTimeout(() => setExportedKind(null), 3000);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setExportError(err instanceof Error ? err.message : 'Could not record video.');
      }
    } finally {
      setExportingKind(null);
      setVideoProgress(null);
      videoAbortRef.current = null;
    }
  };

  // SLIDE 1: SEAMLESS OPEN CANVAS -> "Nice work!" -> "26 / YEAR IN MOTION"
  if (slideId === 'intro') {
    return (
      <div
        style={{
          position: 'relative',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          padding: '12px 6px',
        }}
      >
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

        <AnimatePresence mode="wait">
          {introPhase === 1 && (
            <motion.div
              key="phase-nice-work"
              initial={reduceMotion ? false : { opacity: 0, scale: 0.88, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={
                reduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.35, transition: { duration: 0.32, ease: [0.4, 0, 1, 1] } }
              }
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              style={{
                position: 'relative',
                zIndex: 6,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <motion.div
                initial={reduceMotion ? false : { scale: 0.85, rotate: -10 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ duration: 0.6, delay: 0.55, ease: 'easeOut' }}
              >
                <SportGlyph sport={primarySport} size={36} color="#FFFFFF" />
              </motion.div>
              <div className="font-display" style={{ fontSize: 42, fontWeight: 800, color: '#FFFFFF' }}>
                Nice work!
              </div>
              <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.74)' }}>
                Rewinding your 2026 highlights…
              </div>
            </motion.div>
          )}

          {introPhase === 2 && (
            <motion.div
              key="phase-reveal"
              initial={reduceMotion ? false : { opacity: 0, scale: 0.14 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={
                reduceMotion
                  ? { duration: 0.1 }
                  : { type: 'spring', stiffness: 135, damping: 17, mass: 0.95 }
              }
              style={{
                position: 'relative',
                zIndex: 6,
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                transformOrigin: 'center center',
              }}
            >
              <motion.div
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.25 }}
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: '0.16em',
                  color: 'rgba(255,255,255,0.76)',
                  textTransform: 'uppercase',
                  marginBottom: 14,
                }}
              >
                WELCOME {recap.athleteName.toUpperCase()}
              </motion.div>

              <div style={{ position: 'relative', width: '100%', padding: '24px 0' }}>
                <motion.div
                  initial={reduceMotion ? false : { scale: 0.25, opacity: 0 }}
                  animate={{ scale: 1, opacity: 0.94 }}
                  transition={{ type: 'spring', stiffness: 145, damping: 16, delay: 0.06 }}
                  className="font-display tabular-nums"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 132,
                    fontWeight: 800,
                    color: '#FC4C02',
                    lineHeight: 0.85,
                    zIndex: 1,
                  }}
                >
                  26
                </motion.div>

                <motion.div
                  initial={reduceMotion ? false : { scale: 0.2, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 160, damping: 17, delay: 0.12 }}
                  style={{ position: 'relative', zIndex: 2 }}
                >
                  <div
                    className="font-display"
                    style={{
                      fontSize: 42,
                      fontWeight: 800,
                      lineHeight: 0.95,
                      letterSpacing: '-0.02em',
                      color: '#FFFFFF',
                      textShadow: '0 6px 24px rgba(0,0,0,0.7)',
                    }}
                  >
                    YEAR IN
                    <br />
                    MOTION
                  </div>
                </motion.div>
              </div>

              <motion.div
                initial={reduceMotion ? false : { opacity: 0, scaleX: 0.2 }}
                animate={{ opacity: 1, scaleX: 1 }}
                transition={{ duration: 0.55, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
                style={{ marginTop: 14, width: '100%', transformOrigin: 'center center' }}
              >
                <ScrollingTicker
                  label="2026 WRAPPED"
                  bg="#FC4C02"
                  color="#FFFFFF"
                  rotateDeg={-6}
                  icon={<SportGlyph sport={primarySport} size={13} color="#FFFFFF" />}
                />
              </motion.div>

              <motion.div
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.42 }}
                style={{
                  marginTop: 28,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 12.5,
                  color: 'rgba(255,255,255,0.8)',
                }}
              >
                <YearInMotionMark size={24} />
                <span>{recap.totalActivities} activities in 2026</span>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // SLIDE 2: TOTALS + DYNAMIC PUNCHLINE + RELATABLE COMPARISONS
  if (slideId === 'totals') {
    const dist = formatDistanceNumber(recap.totalDistanceMeters, unit);
    const numericDist = Number(dist.value.replace(/,/g, ''));
    const distDecimals = dist.value.includes('.') ? 1 : 0;
    const hasDist = recap.totalDistanceMeters > 0;
    const hasElev = recap.totalElevationGainMeters > 0;
    const hasTime = recap.totalMovingTimeSec > 0;

    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}
        >
          <div>
            <Eyebrow>2026 By The Numbers</Eyebrow>
            <SlideHeading>{recap.punchlines.totalsHeadline}</SlideHeading>
          </div>
          <OrbitalRingsAccent mode="burst" />
        </motion.div>

        <motion.div
          initial={reduceMotion ? false : { opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 240, damping: 22 }}
          style={{
            borderRadius: 22,
            background: 'rgba(19, 21, 24, 0.94)',
            border: '1.5px solid #FC4C02',
            padding: '18px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '0.08em', color: '#FC4C02' }}>
              TOTAL ACTIVITIES IN 2026
            </div>
            <div className="font-display tabular-nums" style={{ fontSize: 74, fontWeight: 800, lineHeight: 0.92, marginTop: 4 }}>
              <AnimatedNumber value={recap.totalActivities} />
            </div>
          </div>
          <motion.div
            animate={reduceMotion ? undefined : { scale: [1, 1.09, 1], rotate: [0, 5, 0] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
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

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {hasDist && (
            <StatBlock
              label="TOTAL DISTANCE"
              value={
                <>
                  <AnimatedNumber value={numericDist} decimals={distDecimals} /> {dist.unitLabel}
                </>
              }
              sub={recap.comparisons.distanceText ?? 'covered in 2026'}
              delay={0.1}
            />
          )}
          {hasTime && (
            <StatBlock
              label="MOVING TIME"
              value={formatDuration(recap.totalMovingTimeSec)}
              sub={recap.comparisons.timeText ?? 'pure active effort'}
              delay={0.2}
            />
          )}
          {hasElev && (
            <StatBlock
              label="ELEVATION GAIN"
              value={formatElevation(recap.totalElevationGainMeters, unit)}
              sub={recap.comparisons.elevationText ?? 'climbed upward'}
              spanFull={!hasDist || !hasTime}
              delay={0.3}
            />
          )}
        </div>
      </div>
    );
  }

  // SLIDE 3: TOP SPORTS (3D flip-in medals + expanding sport bar + yellow ticker)
  if (slideId === 'sports') {
    const topSports = recap.sports.slice(0, 4);
    const punchline =
      recap.sports.length >= 3
        ? "Well aren't you versatile."
        : `Locked in on ${recap.sports[0]?.type ?? 'moving'}.`;

    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6 }}>
        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.12em', color: 'rgba(255,255,255,0.82)' }}>
          TOP SPORTS
        </div>

        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 240, damping: 22 }}
          style={{
            width: '100%',
            background: 'rgba(20, 23, 26, 0.96)',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: 22,
            overflow: 'hidden',
            boxShadow: '0 24px 60px rgba(0,0,0,0.65)',
          }}
        >
          <div style={{ padding: '20px 18px 16px', display: 'flex', flexDirection: 'column', gap: 15 }}>
            {topSports.map((sport, idx) => (
              <motion.div
                key={sport.type}
                initial={reduceMotion ? false : { opacity: 0, x: -18 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.12 + idx * 0.12 }}
                style={{ display: 'flex', alignItems: 'center', gap: 13 }}
              >
                <motion.div
                  initial={reduceMotion ? false : { rotateY: -90, scale: 0.7 }}
                  animate={{ rotateY: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 220, damping: 18, delay: 0.18 + idx * 0.12 }}
                >
                  <YellowScallopBadge sport={sport.type} size={46} />
                </motion.div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'rgba(255,255,255,0.65)' }}>
                    #{idx + 1} {sport.type} • {sport.count} {sport.count === 1 ? 'session' : 'sessions'}
                  </div>
                  <div className="font-display tabular-nums" style={{ fontSize: 27, fontWeight: 800, lineHeight: 1.05 }}>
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
          transition={{ delay: 0.45 }}
          style={{ fontSize: 15, fontWeight: 600, color: '#FFFFFF', paddingBottom: 6 }}
        >
          {punchline}
        </motion.div>
      </div>
    );
  }

  // SLIDE 4: PEAKS (Split left/right reveal + Dynamic punchline)
  if (slideId === 'peaks') {
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
        <div>
          <Eyebrow>Peak Efforts</Eyebrow>
          <SlideHeading>{recap.punchlines.peaksHeadline}</SlideHeading>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, margin: 'auto 0' }}>
          {recap.longestActivity && (
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, x: -36 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ type: 'spring', stiffness: 230, damping: 22 }}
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
              initial={reduceMotion ? false : { opacity: 0, x: 36 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ type: 'spring', stiffness: 230, damping: 22, delay: 0.16 }}
              style={{
                borderRadius: 20,
                background: 'rgba(19, 21, 24, 0.94)',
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

  // SLIDE 5: MOST ACTIVE MONTH (Dynamic Punchline + Wave Bar Rise)
  if (slideId === 'months') {
    const maxCount = Math.max(1, ...recap.months.map((m) => m.count));
    const top = recap.topMonth;

    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          <Eyebrow>Most Active Month</Eyebrow>
          <SlideHeading>{recap.punchlines.monthsHeadline}</SlideHeading>
          {top && (
            <p style={{ margin: '6px 0 0', fontSize: 14, color: 'var(--text-muted)' }}>
              {top.count} {top.count === 1 ? 'activity' : 'activities'}
              {top.distanceMeters > 0 ? ` • ${formatDistance(top.distanceMeters, unit)}` : ''}
            </p>
          )}
        </motion.div>

        <div
          style={{
            background: 'rgba(19, 21, 24, 0.94)',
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

  // SLIDE 6: WEEKLY CONSISTENCY (Pulse Halo + Staggered 52-Week Grid)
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
          <div style={{ padding: '22px 20px 18px', textAlign: 'center', position: 'relative' }}>
            <motion.div
              initial={reduceMotion ? false : { scale: 0.65, y: 12 }}
              animate={reduceMotion ? { scale: 1, y: 0 } : { scale: [0.65, 1.06, 1], y: 0 }}
              transition={{ duration: 0.8, delay: 0.1 }}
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

  // SLIDE 8: PERSONAL HEATMAP (GRID + COMBINED CITY OVERLAY + INTERACTIVE ROUTE LIGHTBOX)
  if (slideId === 'routes') {
    const gridCols = recap.routes.length <= 2 ? 1 : recap.routes.length <= 6 ? 2 : 3;
    const hasCombined = recap.combinedHeatmap.tracks.length > 0;
    return (
      <div style={{ position: 'relative', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.12em', color: 'rgba(255,255,255,0.82)' }}>
            PERSONAL HEATMAP
          </div>

          {hasCombined && (
            <div
              role="group"
              aria-label="Heatmap view mode"
              style={{
                display: 'inline-flex',
                background: '#14161B',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: 999,
                padding: 3,
              }}
            >
              {(['grid', 'combined'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onHeatmapModeChange(mode)}
                  style={{
                    border: 'none',
                    borderRadius: 999,
                    padding: '4px 10px',
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: heatmapMode === mode ? '#FC4C02' : 'transparent',
                    color: heatmapMode === mode ? '#FFFFFF' : 'rgba(255,255,255,0.65)',
                    transition: 'background-color 0.15s ease',
                  }}
                >
                  {mode === 'grid' ? 'Grid' : 'Combined Map'}
                </button>
              ))}
            </div>
          )}
        </div>

        <div
          style={{
            width: '100%',
            background: 'rgba(19, 21, 24, 0.96)',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: 20,
            overflow: 'hidden',
          }}
        >
          {heatmapMode === 'combined' && hasCombined ? (
            <div style={{ padding: 10 }}>
              <svg
                viewBox="0 0 100 100"
                style={{
                  width: '100%',
                  height: 310,
                  background:
                    'radial-gradient(circle at 50% 50%, rgba(252,76,2,0.09), transparent 70%), linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px), #07080A',
                  backgroundSize: 'auto, 16px 16px, 16px 16px, auto',
                  borderRadius: 14,
                }}
              >
                <g style={{ mixBlendMode: 'screen' }}>
                  {recap.combinedHeatmap.tracks.map((track, idx) => {
                    const pathD = track
                      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${(p.x * 100).toFixed(2)} ${(p.y * 100).toFixed(2)}`)
                      .join(' ');
                    return (
                      <g key={idx}>
                        {/* Outer additive heat halo */}
                        <motion.path
                          d={pathD}
                          fill="none"
                          stroke="rgba(252, 76, 2, 0.28)"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          initial={reduceMotion ? { pathLength: 1 } : { pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{
                            duration: reduceMotion ? 0 : 1.1,
                            delay: Math.min(0.6, idx * 0.03),
                            ease: [0.22, 1, 0.36, 1],
                          }}
                        />
                        {/* Inner bright core that glows hotter on repeated streets */}
                        <motion.path
                          d={pathD}
                          fill="none"
                          stroke="rgba(255, 165, 92, 0.58)"
                          strokeWidth="1.25"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          initial={reduceMotion ? { pathLength: 1 } : { pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{
                            duration: reduceMotion ? 0 : 1.1,
                            delay: Math.min(0.6, idx * 0.03),
                            ease: [0.22, 1, 0.36, 1],
                          }}
                        />
                      </g>
                    );
                  })}
                </g>
              </svg>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${gridCols}, 1fr)`, gap: 6, padding: 10 }}>
              {recap.routes.slice(0, 9).map((route, idx) => {
                const pathD = route.normalized
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${(p.x * 100).toFixed(1)} ${(p.y * 100).toFixed(1)}`)
                  .join(' ');
                const startPt = route.normalized[0];
                const endPt = route.normalized[route.normalized.length - 1];
                return (
                  <button
                    key={route.activityId}
                    type="button"
                    onClick={() => openRoute(route)}
                    aria-label={`Inspect ${route.activityName}`}
                    style={{
                      background: '#0A0B0D',
                      border: '1px solid rgba(255,255,255,0.09)',
                      borderRadius: 11,
                      padding: 5,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 3,
                      cursor: 'pointer',
                      color: '#FFFFFF',
                      textAlign: 'left',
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
                  </button>
                );
              })}
            </div>
          )}

          <ScrollingTicker
            label="PERSONAL HEATMAP  •  2026"
            bg="#FC4C02"
            color="#FFFFFF"
            icon={<SportGlyph sport={primarySport} size={13} color="#FFFFFF" />}
          />
        </div>

        <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center' }}>
          {heatmapMode === 'combined'
            ? `${recap.combinedHeatmap.routeCount} overlapping routes stacked — repeated roads glow brightest.`
            : 'Tap any route to inspect details.'}
        </div>

        {/* Interactive Route Lightbox */}
        <AnimatePresence>
          {selectedRoute && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeRoute}
              style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(6, 6, 8, 0.88)',
                backdropFilter: 'blur(8px)',
                zIndex: 40,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 10,
              }}
            >
              <motion.div
                initial={reduceMotion ? false : { scale: 0.9, y: 14 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.94, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                style={{
                  width: '100%',
                  background: '#131518',
                  border: '1px solid rgba(255,255,255,0.16)',
                  borderRadius: 20,
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#FC4C02', letterSpacing: '0.08em' }}>
                      {selectedRoute.activityType.toUpperCase()} • {formatShortDate(selectedRoute.timestampMs)}
                    </div>
                    <div className="font-display" style={{ fontSize: 22, fontWeight: 800, marginTop: 2 }}>
                      {selectedRoute.activityName}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Close route preview"
                    onClick={closeRoute}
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
                      flexShrink: 0,
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>

                <svg
                  viewBox="0 0 100 100"
                  style={{
                    width: '100%',
                    height: 200,
                    background:
                      'linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px), #0A0B0D',
                    backgroundSize: '20px 20px',
                    borderRadius: 14,
                  }}
                >
                  <motion.path
                    d={selectedRoute.normalized
                      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${(p.x * 100).toFixed(1)} ${(p.y * 100).toFixed(1)}`)
                      .join(' ')}
                    fill="none"
                    stroke="#FC4C02"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                  />
                </svg>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <SummaryStatItem label="DISTANCE" value={formatDistance(selectedRoute.distanceMeters, unit)} />
                  <SummaryStatItem label="MOVING TIME" value={formatDuration(selectedRoute.movingTimeSec)} />
                  <SummaryStatItem label="PACE / SPEED" value={formatPaceOrSpeed(selectedRoute, unit)} />
                  <SummaryStatItem
                    label="ELEVATION"
                    value={
                      selectedRoute.elevationGainMeters > 0
                        ? formatElevation(selectedRoute.elevationGainMeters, unit)
                        : 'Flat'
                    }
                  />
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // SLIDE 9: PHOTO-MATCHED POSTER + THEME/UNIT SWITCHER + 'Download' BUTTON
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
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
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
        initial={reduceMotion ? false : { opacity: 0, scale: 0.95, y: 12 }}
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
          padding: '16px 18px 18px',
          boxShadow: '0 24px 64px rgba(0,0,0,0.75)',
        }}
      >
        <svg
          viewBox="0 0 220 220"
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: -28,
            top: 56,
            width: 200,
            height: 200,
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
            stroke={activeTheme.ribbon}
            strokeWidth="42"
            strokeLinecap="round"
            initial={reduceMotion ? { pathLength: 1 } : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: reduceMotion ? 0 : 1.9, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>

        <div style={{ position: 'relative', zIndex: 4, display: 'flex', justifyContent: 'center', alignItems: 'flex-start' }}>
          <div style={{ textAlign: 'center', paddingTop: 2 }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.16em', color: 'rgba(255,255,255,0.88)' }}>
              2026
            </div>
            <div className="font-display" style={{ fontSize: 21, fontWeight: 800, lineHeight: 0.94, marginTop: 2 }}>
              YEAR IN
              <br />
              MOTION
            </div>
          </div>

          <motion.div
            initial={reduceMotion ? false : { scale: 0.7, rotate: 18 }}
            animate={{ scale: 1, rotate: 8 }}
            transition={{ type: 'spring', stiffness: 250, damping: 18, delay: 0.2 }}
            style={{
              position: 'absolute',
              right: 0,
              top: 2,
              borderRadius: 14,
              border: '2.5px solid #FFFFFF',
              boxShadow: '0 8px 20px rgba(0,0,0,0.45)',
              overflow: 'hidden',
              background: activeTheme.accent,
            }}
          >
            <YearInMotionMark size={38} />
          </motion.div>
        </div>

        <div style={{ position: 'relative', zIndex: 5, margin: '8px auto 6px', width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div
            onClick={() => photoInputRef.current?.click()}
            title="Tap to pick a photo"
            style={{
              position: 'relative',
              width: 148,
              height: 148,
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
                  padding: 14,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: `radial-gradient(circle at 30% 20%, ${activeTheme.accent}44, #14161B 75%)`,
                }}
              >
                {heroRoutePath ? (
                  <svg viewBox="0 0 100 100" style={{ width: 84, height: 84 }}>
                    <path
                      d={heroRoutePath}
                      fill="none"
                      stroke={activeTheme.accent}
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  <SportGlyph sport={primarySport} size={42} color={activeTheme.accent} />
                )}
                <div className="font-display" style={{ fontSize: 13.5, fontWeight: 800, color: '#FFFFFF', marginTop: 4, textAlign: 'center' }}>
                  {recap.athleteName}
                </div>
              </div>
            )}

            <span
              style={{
                position: 'absolute',
                top: 7,
                right: 7,
                width: 24,
                height: 24,
                borderRadius: 999,
                background: 'rgba(11,11,13,0.65)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Camera size={12} color="#FFFFFF" />
            </span>
          </div>

          <div style={{ width: '116%', marginTop: -14, zIndex: 6 }}>
            <ScrollingTicker
              label={primarySport.toUpperCase()}
              bg={activeTheme.tickerBg}
              color={activeTheme.accent}
              rotateDeg={-3}
              icon={<SportGlyph sport={primarySport} size={13} color={activeTheme.accent} />}
            />
          </div>
        </div>

        <div
          style={{
            position: 'relative',
            zIndex: 5,
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            columnGap: 18,
            rowGap: 12,
            paddingTop: 6,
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

      {/* Sleek Theme Color Pills + KM/MI Toggle right above Download */}
      <div
        className="story-interactive"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        <div
          role="group"
          aria-label="Poster accent theme"
          style={{ display: 'flex', alignItems: 'center', gap: 7 }}
        >
          {POSTER_THEMES.map((theme) => {
            const active = theme.id === posterTheme;
            return (
              <button
                key={theme.id}
                type="button"
                aria-label={`${theme.label} theme`}
                aria-pressed={active}
                onClick={() => onPosterThemeChange(theme.id)}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 999,
                  background: theme.accent,
                  border: active ? '2.5px solid #FFFFFF' : '2px solid rgba(255,255,255,0.2)',
                  cursor: 'pointer',
                  transform: active ? 'scale(1.1)' : 'scale(1)',
                  transition: 'transform 0.15s ease',
                }}
              />
            );
          })}
        </div>

        <div
          style={{
            display: 'flex',
            background: '#15171B',
            borderRadius: 999,
            padding: 3,
            border: '1px solid rgba(255,255,255,0.12)',
          }}
        >
          {(['metric', 'imperial'] as MeasurementUnit[]).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => onUnitChange(u)}
              style={{
                border: 'none',
                borderRadius: 999,
                padding: '5px 11px',
                fontSize: 11.5,
                fontWeight: 700,
                cursor: 'pointer',
                background: unit === u ? activeTheme.accent : 'transparent',
                color:
                  unit === u
                    ? posterTheme === 'volt' || posterTheme === 'mono'
                      ? '#0B0B0D'
                      : '#FFFFFF'
                    : 'rgba(255,255,255,0.65)',
              }}
            >
              {u === 'metric' ? 'KM' : 'MI'}
            </button>
          ))}
        </div>
      </div>

      {/* Photo / Video (5s anim + 5s hold) / Share row */}
      <div className="story-interactive" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 8 }}>
          <button
            type="button"
            className="btn-primary"
            disabled={exportingKind !== null}
            onClick={() => handlePhotoOrShare('download')}
            style={{
              padding: '13px 12px',
              fontSize: 14.5,
              background: '#FFFFFF',
              color: '#0B0B0D',
              boxShadow: '0 10px 26px rgba(0,0,0,0.45)',
            }}
          >
            {exportedKind === 'photo' ? <Check size={16} /> : <Download size={16} />}
            {exportingKind === 'photo'
              ? 'Saving…'
              : exportedKind === 'photo'
              ? 'Saved'
              : 'Photo'}
          </button>

          <button
            type="button"
            className="btn-primary"
            disabled={exportingKind !== null}
            onClick={handleDownloadVideo}
            style={{
              position: 'relative',
              overflow: 'hidden',
              padding: '13px 12px',
              fontSize: 14.5,
              background: activeTheme.accent,
              color: posterTheme === 'volt' || posterTheme === 'mono' ? '#0B0B0D' : '#FFFFFF',
              boxShadow: '0 10px 26px rgba(0,0,0,0.45)',
            }}
          >
            {exportingKind === 'video' && videoProgress !== null && (
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: `${videoProgress}%`,
                  background:
                    posterTheme === 'volt' || posterTheme === 'mono'
                      ? 'rgba(0,0,0,0.12)'
                      : 'rgba(255,255,255,0.22)',
                  transition: 'width 0.16s linear',
                  pointerEvents: 'none',
                }}
              />
            )}
            <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {exportedKind === 'video' ? <Check size={16} /> : <Film size={16} />}
              {exportingKind === 'video' && videoProgress !== null
                ? `Rendering ${videoProgress}%`
                : exportedKind === 'video'
                ? 'Saved'
                : 'Video (10s)'}
            </span>
          </button>

          <button
            type="button"
            aria-label="Share poster"
            title="Share poster"
            className="btn-secondary"
            disabled={exportingKind !== null}
            onClick={() => handlePhotoOrShare('share')}
            style={{
              padding: '13px 14px',
              background: '#17191E',
            }}
          >
            {exportedKind === 'share' ? <Check size={16} color="#4ADE80" /> : <Share2 size={16} />}
          </button>
        </div>

        {exportError && (
          <div style={{ fontSize: 12, color: '#FCA5A5', textAlign: 'center' }}>{exportError}</div>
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
        background: 'rgba(19, 21, 24, 0.94)',
        border: '1px solid var(--border)',
        borderRadius: 18,
        padding: '15px',
      }}
    >
      <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.08em', color: 'var(--text-muted)' }}>
        {label}
      </div>
      <div className="font-display tabular-nums" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.05, marginTop: 6 }}>
        {value}
      </div>
      <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.72)', marginTop: 5, lineHeight: 1.3 }}>
        {sub}
      </div>
    </motion.div>
  );
}

function SummaryStatItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', color: 'rgba(255,255,255,0.62)' }}>
        {label}
      </div>
      <div className="font-display tabular-nums" style={{ fontSize: 27, fontWeight: 800, lineHeight: 1.12, marginTop: 3 }}>
        {value}
      </div>
    </div>
  );
}
