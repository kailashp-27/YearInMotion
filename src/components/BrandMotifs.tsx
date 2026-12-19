import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

/**
 * Original Year in Motion geometric peak/pulse crest (not Strava's logo).
 */
export const YearInMotionMark: React.FC<{ size?: number; inverted?: boolean }> = ({
  size = 38,
  inverted = false,
}) => {
  const bg = inverted ? 'rgba(11, 11, 13, 0.34)' : '#FC4C02';
  const stroke = '#FFFFFF';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <rect width="64" height="64" rx="16" fill={bg} />
      <path
        d="M14 44L25 20L33 34L40 24L50 44"
        stroke={stroke}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="48" cy="18" r="4" fill={stroke} />
    </svg>
  );
};

export const YearInMotionLockup: React.FC<{
  inverted?: boolean;
  subtitle?: string;
}> = ({ inverted = false, subtitle }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
    <YearInMotionMark size={40} inverted={inverted} />
    <div>
      <div
        className="font-display"
        style={{
          fontSize: 22,
          fontWeight: 800,
          lineHeight: 1,
          letterSpacing: '-0.02em',
          textTransform: 'uppercase',
          color: '#FFFFFF',
        }}
      >
        Year in Motion
      </div>
      {subtitle && (
        <div
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: inverted ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.62)',
            marginTop: 3,
          }}
        >
          {subtitle}
        </div>
      )}
    </div>
  </div>
);

/**
 * Thick curved #FC4C02 ribbon path inspired by main.mp4 & YEAR_IN_SPORT.mp4.
 */
export const SweepingOrangeRibbon: React.FC<{
  variant?: 'hook' | 'scurve' | 'loop' | 'arc';
  strokeWidth?: number;
  opacity?: number;
}> = ({ variant = 'scurve', strokeWidth = 34, opacity = 1 }) => {
  const reduceMotion = useReducedMotion();
  const d =
    variant === 'hook'
      ? 'M -25 260 C 95 260, 140 165, 130 95 C 122 40, 195 25, 240 85'
      : variant === 'loop'
      ? 'M 380 40 C 260 -20, 90 120, 120 340 C 150 560, 410 560, 440 360'
      : variant === 'arc'
      ? 'M -30 90 C 90 20, 260 40, 430 190 C 520 270, 390 540, 140 690'
      : 'M 430 -20 C 310 110, 60 150, 75 370 C 90 590, 390 570, 445 790';

  return (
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
        opacity,
        zIndex: 1,
      }}
    >
      <motion.path
        d={d}
        fill="none"
        stroke="#FC4C02"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        initial={reduceMotion ? { pathLength: 1 } : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: reduceMotion ? 0 : 2.3, ease: [0.22, 1, 0.36, 1] }}
      />
    </svg>
  );
};

/**
 * Thin orbital / contour ring accent from YEAR_IN_SPORT.mp4 (0:04, 0:16, 0:32, 0:47).
 */
export const OrbitalRingsAccent: React.FC<{ mode?: 'orbit' | 'burst' }> = ({
  mode = 'orbit',
}) => {
  const reduceMotion = useReducedMotion();
  if (mode === 'burst') {
    return (
      <motion.svg
        width="88"
        height="88"
        viewBox="0 0 100 100"
        aria-hidden="true"
        initial={reduceMotion ? false : { rotate: -25, scale: 0.7, opacity: 0 }}
        animate={{ rotate: 0, scale: 1, opacity: 0.65 }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
      >
        {Array.from({ length: 12 }, (_, i) => {
          const ang = (i * Math.PI) / 6;
          return (
            <line
              key={i}
              x1="50"
              y1="50"
              x2={50 + Math.cos(ang) * 42}
              y2={50 + Math.sin(ang) * 42}
              stroke="rgba(255,255,255,0.65)"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          );
        })}
      </motion.svg>
    );
  }

  return (
    <motion.svg
      width="240"
      height="240"
      viewBox="0 0 240 240"
      fill="none"
      aria-hidden="true"
      initial={reduceMotion ? false : { rotate: -18, scale: 0.9, opacity: 0 }}
      animate={{ rotate: 12, scale: 1, opacity: 0.28 }}
      transition={{ duration: 1.2, ease: 'easeOut' }}
      style={{ position: 'absolute', pointerEvents: 'none', zIndex: 2 }}
    >
      <ellipse cx="120" cy="120" rx="108" ry="62" stroke="#FFFFFF" strokeWidth="1.1" transform="rotate(-24 120 120)" />
      <ellipse cx="120" cy="120" rx="108" ry="62" stroke="#FFFFFF" strokeWidth="1.1" transform="rotate(24 120 120)" />
      <ellipse cx="120" cy="120" rx="92" ry="50" stroke="#FFFFFF" strokeWidth="0.9" transform="rotate(66 120 120)" />
    </motion.svg>
  );
};

/**
 * Small crisp inline sport icon (used inside badges, cards, and tickers — never as wallpaper).
 */
export const SportGlyph: React.FC<{
  sport: string;
  size?: number;
  color?: string;
}> = ({ sport, size = 18, color = 'currentColor' }) => {
  const s = sport.toLowerCase();
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth: 2.1,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    style: { flexShrink: 0 },
  };

  if (s.includes('ride') || s.includes('cycl') || s.includes('bike')) {
    return (
      <svg {...common}>
        <circle cx="6.5" cy="16.5" r="3.5" />
        <circle cx="17.5" cy="16.5" r="3.5" />
        <path d="M6.5 16.5 10.5 9h4.5l2.5 7.5M10.5 9l2 7.5h5M10 7h3" />
      </svg>
    );
  }
  if (s.includes('swim') || s.includes('water') || s.includes('row') || s.includes('kayak')) {
    return (
      <svg {...common}>
        <path d="M3 10c2-2 4-2 6 0s4 2 6 0 4-2 6 0" />
        <path d="M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0" />
      </svg>
    );
  }
  if (s.includes('hike') || s.includes('trail') || s.includes('climb') || s.includes('alpine')) {
    return (
      <svg {...common}>
        <path d="M4 19l6.5-11.5L15 14l2.5-4L21 19H4z" />
      </svg>
    );
  }
  if (s.includes('weight') || s.includes('strength') || s.includes('workout') || s.includes('crossfit')) {
    return (
      <svg {...common}>
        <path d="M4 9v6M7 7v10M7 12h10M17 7v10M20 9v6" />
      </svg>
    );
  }
  if (s.includes('ski') || s.includes('snow')) {
    return (
      <svg {...common}>
        <path d="M12 3v18M5 8l14 8M19 8L5 16" />
      </svg>
    );
  }
  // Running / Walking shoe icon (matches main.mp4)
  return (
    <svg {...common}>
      <path d="M4 16h15c1.2 0 2-.9 1.6-2l-2.4-4-3.2-3.5-2.6 2c-1.8 1.2-3.8.6-5.2-1L4.6 10.6C3.8 11.7 4 13.5 4 16z" />
      <path d="M4 19h16.5" />
    </svg>
  );
};

/**
 * Yellow scalloped medal badge from YEAR_IN_SPORT.mp4 Top Sports slide.
 */
export const YellowScallopBadge: React.FC<{
  sport: string;
  size?: number;
}> = ({ sport, size = 44 }) => (
  <div
    style={{
      position: 'relative',
      width: size,
      height: size,
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    }}
  >
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0 }}
    >
      <path
        d="M32 3l6.8 5.2 8.4-1.2 3.2 7.8 7.8 3.2-1.2 8.4L61 32l-5.2 6.8 1.2 8.4-7.8 3.2-3.2 7.8-8.4-1.2L32 61l-6.8-5.2-8.4 1.2-3.2-7.8-7.8-3.2 1.2-8.4L3 32l5.2-6.8-1.2-8.4 7.8-3.2 3.2-7.8 8.4 1.2L32 3z"
        fill="#FFD200"
      />
    </svg>
    <div style={{ position: 'relative', zIndex: 2, display: 'inline-flex' }}>
      <SportGlyph sport={sport} size={Math.round(size * 0.45)} color="#0B0B0D" />
    </div>
  </div>
);

/**
 * Scrolling marquee ticker tape inspired by YEAR_IN_SPORT.mp4.
 */
export const ScrollingTicker: React.FC<{
  label: string;
  bg?: string;
  color?: string;
  rotateDeg?: number;
  icon?: React.ReactNode;
}> = ({ label, bg = '#FFD200', color = '#0B0B0D', rotateDeg = 0, icon }) => {
  const items = Array.from({ length: 10 }, (_, i) => i);
  return (
    <div
      style={{
        overflow: 'hidden',
        background: bg,
        color,
        padding: '6px 0',
        transform: rotateDeg !== 0 ? `rotate(${rotateDeg}deg)` : undefined,
        width: rotateDeg !== 0 ? '114%' : '100%',
        marginLeft: rotateDeg !== 0 ? '-7%' : undefined,
      }}
    >
      <div className="ticker-track">
        {items.map((i) => (
          <span
            key={i}
            className="font-ticker"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              paddingRight: 18,
              fontSize: 13,
              fontWeight: 800,
              textTransform: 'uppercase',
              whiteSpace: 'nowrap',
            }}
          >
            {icon ?? <span style={{ fontSize: 11 }}>⚡</span>}
            <span>{label}</span>
          </span>
        ))}
      </div>
    </div>
  );
};
