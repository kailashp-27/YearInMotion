import { MeasurementUnit, PosterThemeId, SlideId, YearRecap } from '../types/strava';
import { formatDistance, formatDuration, formatElevation, formatShortDate } from './formatters';

export const THEME_MAP: Record<PosterThemeId, { accent: string; tickerBg: string }> = {
  orange: { accent: '#FC4C02', tickerBg: 'rgba(20, 4, 4, 0.84)' },
  volt: { accent: '#FFD200', tickerBg: 'rgba(18, 16, 4, 0.86)' },
  ice: { accent: '#00C2E0', tickerBg: 'rgba(4, 18, 22, 0.86)' },
  mono: { accent: '#E5E7EB', tickerBg: 'rgba(12, 12, 14, 0.88)' },
};

const DISPLAY_FONT = '"Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif';
const BODY_FONT = '"Inter", system-ui, -apple-system, sans-serif';
const TICKER_FONT = '"Barlow Condensed", "Plus Jakarta Sans", sans-serif';

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function drawSportMiniIcon(
  ctx: CanvasRenderingContext2D,
  sport: string,
  cx: number,
  cy: number,
  color: string,
  scale = 1
): void {
  const s = sport.toLowerCase();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (s.includes('ride') || s.includes('cycl') || s.includes('bike')) {
    ctx.beginPath();
    ctx.arc(-10, 5, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(10, 5, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-10, 5);
    ctx.lineTo(-2, -7);
    ctx.lineTo(7, -7);
    ctx.lineTo(10, 5);
    ctx.stroke();
  } else if (s.includes('swim') || s.includes('water') || s.includes('row') || s.includes('kayak')) {
    ctx.beginPath();
    ctx.moveTo(-12, -3);
    ctx.quadraticCurveTo(-6, -8, 0, -3);
    ctx.quadraticCurveTo(6, 2, 12, -3);
    ctx.moveTo(-12, 6);
    ctx.quadraticCurveTo(-6, 1, 0, 6);
    ctx.quadraticCurveTo(6, 11, 12, 6);
    ctx.stroke();
  } else if (s.includes('hike') || s.includes('trail') || s.includes('climb')) {
    ctx.beginPath();
    ctx.moveTo(-13, 8);
    ctx.lineTo(-3, -9);
    ctx.lineTo(5, 2);
    ctx.lineTo(9, -4);
    ctx.lineTo(14, 8);
    ctx.closePath();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-14, 6);
    ctx.lineTo(14, 6);
    ctx.lineTo(10, -3);
    ctx.lineTo(2, -8);
    ctx.lineTo(-5, -2);
    ctx.lineTo(-12, -5);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Draws a single frame of the photo-matched Slide 9 poster onto a 1080x1920 Canvas.
 * `animProgress` in [0..1] animates the S-ribbon, square reveal, ticker, and stats;
 * `animProgress = 1` renders the static final poster.
 */
export function drawSummaryPosterFrame(
  ctx: CanvasRenderingContext2D,
  recap: YearRecap,
  unit: MeasurementUnit,
  themeId: PosterThemeId,
  avatarImg: HTMLImageElement | null,
  animProgress = 1,
  tickerOffsetPx = 0
): void {
  const W = 1080;
  const H = 1920;
  const theme = THEME_MAP[themeId] ?? THEME_MAP.orange;
  const p = clamp01(animProgress);

  const cardAlpha = easeOutCubic(p / 0.25);
  const ribbonT = easeOutCubic((p - 0.08) / 0.65);
  const squareScale = 0.84 + 0.16 * easeOutCubic((p - 0.2) / 0.45);
  const squareAlpha = easeOutCubic((p - 0.2) / 0.4);
  const tickerAlpha = easeOutCubic((p - 0.42) / 0.35);
  const statsT = easeOutCubic((p - 0.48) / 0.48);

  // Pitch-black outer background
  ctx.fillStyle = '#060607';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.globalAlpha = cardAlpha;

  const cardX = 56;
  const cardY = 64;
  const cardW = W - cardX * 2;
  const cardH = H - cardY * 2;

  ctx.fillStyle = '#0E0F12';
  roundRect(ctx, cardX, cardY, cardW, cardH, 46);
  ctx.fill();

  ctx.save();
  roundRect(ctx, cardX, cardY, cardW, cardH, 46);
  ctx.clip();

  // Subtle topo contour ellipses on left
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 2;
  [120, 175, 230, 285, 340].forEach((rx, idx) => {
    ctx.beginPath();
    ctx.ellipse(cardX + 185, cardY + 520, rx, rx * 0.54, -0.42 + idx * 0.06, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.restore();

  // Thick themed S-ribbon curving around center square (progressively drawn when animProgress < 1)
  if (ribbonT > 0.01) {
    ctx.save();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 112;
    ctx.lineCap = 'round';
    const approxRibbonLen = 3600;
    if (ribbonT < 0.999) {
      ctx.setLineDash([approxRibbonLen * ribbonT, approxRibbonLen]);
    }
    ctx.beginPath();
    ctx.moveTo(cardX + 64, cardY - 30);
    ctx.bezierCurveTo(cardX + 55, cardY + 380, cardX + 350, cardY + 360, cardX + 650, cardY + 380);
    ctx.bezierCurveTo(cardX + 940, cardY + 400, cardX + 990, cardY + 740, cardX + 790, cardY + 915);
    ctx.bezierCurveTo(cardX + 580, cardY + 1100, cardX + 430, cardY + 1230, cardX + 355, cardY + 1060);
    ctx.bezierCurveTo(cardX + 290, cardY + 910, cardX + 120, cardY + 920, cardX - 60, cardY + 950);
    ctx.stroke();
    ctx.restore();
  }

  // Top-center stacked title: 2026 / YEAR IN / MOTION
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = `800 28px ${BODY_FONT}`;
  ctx.fillText('2026', W / 2, cardY + 98);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 66px ${DISPLAY_FONT}`;
  ctx.fillText('YEAR IN', W / 2, cardY + 166);
  ctx.fillText('MOTION', W / 2, cardY + 230);
  ctx.textAlign = 'left';

  // Top-right tilted emblem
  ctx.save();
  ctx.translate(cardX + cardW - 115, cardY + 128);
  ctx.rotate(0.14);
  ctx.fillStyle = theme.accent;
  roundRect(ctx, -56, -56, 112, 112, 26);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 7;
  roundRect(ctx, -56, -56, 112, 112, 26);
  ctx.stroke();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-28, 22);
  ctx.lineTo(-10, -20);
  ctx.lineTo(4, 6);
  ctx.lineTo(17, -12);
  ctx.lineTo(30, 22);
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(28, -24, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Center rounded square (490 x 490)
  const sqSize = 490;
  const sqX = (W - sqSize) / 2;
  const sqY = cardY + 370;

  if (squareAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = cardAlpha * squareAlpha;
    ctx.translate(W / 2, sqY + sqSize / 2);
    ctx.scale(squareScale, squareScale);
    ctx.translate(-W / 2, -(sqY + sqSize / 2));

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 45;
    ctx.shadowOffsetY = 18;
    ctx.fillStyle = '#181A20';
    roundRect(ctx, sqX, sqY, sqSize, sqSize, 42);
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRect(ctx, sqX, sqY, sqSize, sqSize, 42);
    ctx.clip();

    if (avatarImg) {
      const scale = Math.max(sqSize / avatarImg.width, sqSize / avatarImg.height);
      const dw = avatarImg.width * scale;
      const dh = avatarImg.height * scale;
      ctx.drawImage(avatarImg, sqX + (sqSize - dw) / 2, sqY + (sqSize - dh) / 2, dw, dh);
    } else {
      const grad = ctx.createRadialGradient(sqX + 150, sqY + 120, 20, W / 2, sqY + sqSize / 2, 340);
      grad.addColorStop(0, `${theme.accent}55`);
      grad.addColorStop(1, '#14161B');
      ctx.fillStyle = grad;
      ctx.fillRect(sqX, sqY, sqSize, sqSize);

      const heroRoute = recap.routes[0];
      if (heroRoute && heroRoute.normalized.length >= 2) {
        const pad = 74;
        const inner = sqSize - pad * 2;
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        heroRoute.normalized.forEach((pt, idx) => {
          const px = sqX + pad + pt.x * inner;
          const py = sqY + pad - 20 + pt.y * inner;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 38px ${DISPLAY_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(recap.athleteName.slice(0, 20), W / 2, sqY + sqSize - 64);
      ctx.textAlign = 'left';
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 3;
    roundRect(ctx, sqX, sqY, sqSize, sqSize, 42);
    ctx.stroke();
    ctx.restore();
  }

  // Dark translucent diagonal sport ticker cutting across bottom edge of square
  const primarySport = recap.sports[0]?.type ?? 'Run';
  const sportLabel = primarySport.toUpperCase();
  if (tickerAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = cardAlpha * tickerAlpha;
    ctx.translate(W / 2, sqY + sqSize - 10);
    ctx.rotate(-0.055);
    ctx.fillStyle = theme.tickerBg;
    ctx.fillRect(-W, -32, W * 2, 64);
    ctx.fillStyle = theme.accent;
    ctx.font = `800 32px ${TICKER_FONT}`;
    const textWidth = ctx.measureText(sportLabel).width;
    const step = textWidth + 86;
    const shift = ((tickerOffsetPx % step) + step) % step;
    let tx = -540 - shift;
    while (tx < 600) {
      ctx.fillText(sportLabel, tx, 11);
      drawSportMiniIcon(ctx, primarySport, tx + textWidth + 32, 0, theme.accent);
      tx += step;
    }
    ctx.restore();
  }

  // Spacious 2x2 clean white typography stats
  if (statsT > 0.01) {
    const gridLeft = cardX + 76;
    const col2X = cardX + cardW / 2 + 24;
    const row1Y = cardY + 1230;
    const row2Y = cardY + 1480;
    const yLift = (1 - statsT) * 26;

    const animActivities = Math.round(recap.totalActivities * statsT);
    const animDist = recap.totalDistanceMeters * statsT;
    const animElev = recap.totalElevationGainMeters * statsT;
    const animTime = recap.totalMovingTimeSec * statsT;

    const statCells = [
      { x: gridLeft, y: row1Y, label: 'TOTAL ACTIVITIES', value: String(animActivities) },
      {
        x: col2X,
        y: row1Y,
        label: 'TOTAL DISTANCE',
        value:
          recap.totalDistanceMeters > 0
            ? formatDistance(animDist, unit)
            : formatDuration(animTime),
      },
      {
        x: gridLeft,
        y: row2Y,
        label: recap.totalElevationGainMeters > 0 ? 'TOTAL ELEVATION' : 'WEEKLY STREAK',
        value:
          recap.totalElevationGainMeters > 0
            ? formatElevation(animElev, unit)
            : `${Math.max(1, Math.round(recap.weeklyConsistency.longestWeeklyStreak * statsT))} wks`,
      },
      { x: col2X, y: row2Y, label: 'TOTAL TIME', value: formatDuration(animTime) },
    ];

    ctx.save();
    ctx.globalAlpha = cardAlpha * statsT;
    statCells.forEach((cell) => {
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.font = `700 24px ${BODY_FONT}`;
      ctx.fillText(cell.label, cell.x, cell.y + yLift);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 72px ${DISPLAY_FONT}`;
      ctx.fillText(cell.value, cell.x, cell.y + 84 + yLift);
    });
    ctx.restore();
  }

  ctx.restore(); // end card clip

  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2.5;
  roundRect(ctx, cardX, cardY, cardW, cardH, 46);
  ctx.stroke();
  ctx.restore();
}

export async function renderSummaryCardPng(
  recap: YearRecap,
  unit: MeasurementUnit,
  themeId: PosterThemeId = 'orange'
): Promise<Blob> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize 2D canvas context.');

  const avatarImg = recap.avatarDataUrl ? await loadImage(recap.avatarDataUrl) : null;
  drawSummaryPosterFrame(ctx, recap, unit, themeId, avatarImg, 1, 0);

  return canvasToPngBlob(canvas);
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to generate PNG image.'));
    }, 'image/png');
  });
}

function drawSlideChrome(
  ctx: CanvasRenderingContext2D,
  recap: YearRecap,
  eyebrow: string,
  heading: string
): void {
  const W = 1080;
  const H = 1920;

  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, W, H);

  // Warm orange radial glow at top
  const glow = ctx.createRadialGradient(W * 0.5, 0, 40, W * 0.5, 0, 900);
  glow.addColorStop(0, 'rgba(252, 76, 2, 0.16)');
  glow.addColorStop(1, 'rgba(5, 5, 7, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 920);

  // Subtle topo ellipses bottom-left
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  [180, 270, 360, 450].forEach((rx, idx) => {
    ctx.beginPath();
    ctx.ellipse(160, 1560, rx, rx * 0.58, -0.4 + idx * 0.05, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.restore();

  // Subtle sweeping S-ribbon behind content
  ctx.save();
  ctx.strokeStyle = 'rgba(252, 76, 2, 0.24)';
  ctx.lineWidth = 84;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(W + 40, 60);
  ctx.bezierCurveTo(W * 0.72, 340, 140, 480, 210, 1020);
  ctx.bezierCurveTo(280, 1520, W * 0.85, 1460, W + 40, 1860);
  ctx.stroke();
  ctx.restore();

  // Top header lockup
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 32px ${DISPLAY_FONT}`;
  ctx.fillText('YEAR IN MOTION', 76, 114);
  ctx.fillStyle = '#FC4C02';
  ctx.font = `800 26px ${BODY_FONT}`;
  ctx.fillText(`${recap.year}`, 362, 112);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.58)';
  ctx.font = `700 24px ${BODY_FONT}`;
  ctx.fillText(recap.athleteName.toUpperCase(), W - 76, 112);
  ctx.textAlign = 'left';

  // Eyebrow + Heading
  ctx.fillStyle = '#FC4C02';
  ctx.font = `800 28px ${BODY_FONT}`;
  ctx.fillText(eyebrow.toUpperCase(), 76, 224);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 76px ${DISPLAY_FONT}`;
  const words = heading.split(' ');
  let line = '';
  let hy = 312;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > W - 152) {
      ctx.fillText(line, 76, hy);
      line = w;
      hy += 82;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, 76, hy);
}

/**
 * Renders any story slide as a shareable 1080x1920 PNG image.
 */
export async function renderSlideCardPng(
  slideId: SlideId,
  recap: YearRecap,
  unit: MeasurementUnit,
  options: {
    posterTheme?: PosterThemeId;
    heatmapMode?: 'grid' | 'combined';
  } = {}
): Promise<Blob> {
  if (slideId === 'summary') {
    return renderSummaryCardPng(recap, unit, options.posterTheme ?? 'orange');
  }

  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize 2D canvas context.');

  const primarySport = recap.sports[0]?.type ?? 'Run';

  if (slideId === 'totals') {
    drawSlideChrome(ctx, recap, '2026 BY THE NUMBERS', recap.punchlines.totalsHeadline);

    // Big hero box
    ctx.fillStyle = 'rgba(19, 21, 24, 0.96)';
    roundRect(ctx, 76, 480, W - 152, 340, 36);
    ctx.fill();
    ctx.strokeStyle = '#FC4C02';
    ctx.lineWidth = 4;
    roundRect(ctx, 76, 480, W - 152, 340, 36);
    ctx.stroke();

    ctx.fillStyle = '#FC4C02';
    ctx.font = `800 26px ${BODY_FONT}`;
    ctx.fillText('TOTAL ACTIVITIES IN 2026', 120, 556);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 170px ${DISPLAY_FONT}`;
    ctx.fillText(String(recap.totalActivities), 120, 742);

    ctx.fillStyle = '#FC4C02';
    ctx.beginPath();
    ctx.arc(W - 180, 650, 62, 0, Math.PI * 2);
    ctx.fill();
    drawSportMiniIcon(ctx, primarySport, W - 180, 650, '#FFFFFF', 2.2);

    const cards: { label: string; value: string; sub: string }[] = [];
    if (recap.totalDistanceMeters > 0) {
      cards.push({
        label: 'TOTAL DISTANCE',
        value: formatDistance(recap.totalDistanceMeters, unit),
        sub: recap.comparisons.distanceText ?? 'covered in 2026',
      });
    }
    if (recap.totalMovingTimeSec > 0) {
      cards.push({
        label: 'MOVING TIME',
        value: formatDuration(recap.totalMovingTimeSec),
        sub: recap.comparisons.timeText ?? 'pure active effort',
      });
    }
    if (recap.totalElevationGainMeters > 0) {
      cards.push({
        label: 'ELEVATION GAIN',
        value: formatElevation(recap.totalElevationGainMeters, unit),
        sub: recap.comparisons.elevationText ?? 'climbed upward',
      });
    }

    cards.forEach((c, idx) => {
      const cy = 865 + idx * 290;
      ctx.fillStyle = 'rgba(19, 21, 24, 0.96)';
      roundRect(ctx, 76, cy, W - 152, 252, 32);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 2;
      roundRect(ctx, 76, cy, W - 152, 252, 32);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = `800 24px ${BODY_FONT}`;
      ctx.fillText(c.label, 120, cy + 66);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 88px ${DISPLAY_FONT}`;
      ctx.fillText(c.value, 120, cy + 166);

      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.font = `600 26px ${BODY_FONT}`;
      ctx.fillText(c.sub, 120, cy + 216);
    });
  } else if (slideId === 'sports') {
    const punch =
      recap.sports.length >= 3
        ? "Well aren't you versatile."
        : `Locked in on ${primarySport}.`;
    drawSlideChrome(ctx, recap, 'TOP SPORTS', punch);

    const cardX = 76;
    const cardY = 500;
    const cardW = W - 152;
    const topSports = recap.sports.slice(0, 4);
    const cardH = 180 + topSports.length * 225;

    ctx.fillStyle = '#14171A';
    roundRect(ctx, cardX, cardY, cardW, cardH, 36);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    roundRect(ctx, cardX, cardY, cardW, cardH, 36);
    ctx.stroke();

    topSports.forEach((sp, idx) => {
      const ry = cardY + 120 + idx * 225;
      // Yellow circle badge
      ctx.fillStyle = '#FFD200';
      ctx.beginPath();
      ctx.arc(cardX + 95, ry + 10, 52, 0, Math.PI * 2);
      ctx.fill();
      drawSportMiniIcon(ctx, sp.type, cardX + 95, ry + 10, '#0B0B0D', 1.7);

      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.font = `700 26px ${BODY_FONT}`;
      ctx.fillText(
        `#${idx + 1} ${sp.type} • ${sp.count} ${sp.count === 1 ? 'session' : 'sessions'}`,
        cardX + 178,
        ry - 6
      );

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 62px ${DISPLAY_FONT}`;
      ctx.fillText(
        sp.distanceMeters > 0
          ? formatDistance(sp.distanceMeters, unit)
          : formatDuration(sp.movingTimeSec),
        cardX + 178,
        ry + 62
      );

      ctx.fillStyle = '#FFD200';
      ctx.font = `800 32px ${BODY_FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(`${sp.percentage}%`, cardX + cardW - 48, ry + 26);
      ctx.textAlign = 'left';
    });

    // Yellow ticker bottom of card
    ctx.save();
    roundRect(ctx, cardX, cardY, cardW, cardH, 36);
    ctx.clip();
    ctx.fillStyle = '#FFD200';
    ctx.fillRect(cardX, cardY + cardH - 76, cardW, 76);
    ctx.fillStyle = '#0B0B0D';
    ctx.font = `800 30px ${TICKER_FONT}`;
    ctx.fillText('⚡  TOP SPORTS   ⚡   TOP SPORTS   ⚡   TOP SPORTS', cardX + 42, cardY + cardH - 28);
    ctx.restore();
  } else if (slideId === 'peaks') {
    drawSlideChrome(ctx, recap, 'PEAK EFFORTS', recap.punchlines.peaksHeadline);

    let y = 500;
    if (recap.longestActivity) {
      const la = recap.longestActivity;
      ctx.fillStyle = '#FC4C02';
      roundRect(ctx, 76, y, W - 152, 460, 36);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = `800 26px ${BODY_FONT}`;
      ctx.fillText('LONGEST SINGLE ACTIVITY', 124, y + 76);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 124px ${DISPLAY_FONT}`;
      ctx.fillText(formatDistance(la.distanceMeters, unit), 124, y + 226);

      ctx.font = `800 44px ${DISPLAY_FONT}`;
      ctx.fillText(la.name.slice(0, 26), 124, y + 322);

      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = `600 28px ${BODY_FONT}`;
      ctx.fillText(
        `${la.type} • ${formatShortDate(la.timestampMs)} • ${formatDuration(la.movingTimeSec)}`,
        124,
        y + 382
      );
      y += 510;
    }

    if (recap.biggestClimb) {
      const bc = recap.biggestClimb;
      ctx.fillStyle = '#131518';
      roundRect(ctx, 76, y, W - 152, 460, 36);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 2.5;
      roundRect(ctx, 76, y, W - 152, 460, 36);
      ctx.stroke();

      ctx.fillStyle = '#FC4C02';
      ctx.font = `800 26px ${BODY_FONT}`;
      ctx.fillText('BIGGEST CLIMB', 124, y + 76);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 120px ${DISPLAY_FONT}`;
      ctx.fillText(formatElevation(bc.elevationGainMeters, unit), 124, y + 226);

      ctx.font = `800 44px ${DISPLAY_FONT}`;
      ctx.fillText(bc.name.slice(0, 26), 124, y + 322);

      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.font = `600 28px ${BODY_FONT}`;
      ctx.fillText(`${bc.type} • ${formatShortDate(bc.timestampMs)}`, 124, y + 382);
    }
  } else if (slideId === 'months') {
    drawSlideChrome(ctx, recap, 'MOST ACTIVE MONTH', recap.punchlines.monthsHeadline);
    const top = recap.topMonth;
    if (top) {
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.font = `600 32px ${BODY_FONT}`;
      ctx.fillText(
        `${top.count} ${top.count === 1 ? 'activity' : 'activities'}${
          top.distanceMeters > 0 ? ` • ${formatDistance(top.distanceMeters, unit)}` : ''
        }`,
        76,
        460
      );
    }

    const boxX = 76;
    const boxY = 560;
    const boxW = W - 152;
    const boxH = 820;
    ctx.fillStyle = '#131518';
    roundRect(ctx, boxX, boxY, boxW, boxH, 36);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    roundRect(ctx, boxX, boxY, boxW, boxH, 36);
    ctx.stroke();

    const maxCount = Math.max(1, ...recap.months.map((m) => m.count));
    const innerW = boxW - 88;
    const colGap = 14;
    const barW = (innerW - colGap * 11) / 12;
    const maxBarH = 560;
    const baseLineY = boxY + boxH - 110;

    recap.months.forEach((m, idx) => {
      const isPeak = top && m.monthIndex === top.monthIndex && m.count > 0;
      const h = m.count > 0 ? Math.max(40, Math.round((m.count / maxCount) * maxBarH)) : 16;
      const bx = boxX + 44 + idx * (barW + colGap);
      const by = baseLineY - h;

      ctx.fillStyle = isPeak
        ? '#FC4C02'
        : m.count > 0
        ? 'rgba(255,255,255,0.3)'
        : 'rgba(255,255,255,0.08)';
      roundRect(ctx, bx, by, barW, h, 10);
      ctx.fill();

      if (m.count > 0) {
        ctx.textAlign = 'center';
        ctx.fillStyle = isPeak ? '#FFD200' : 'rgba(255,255,255,0.72)';
        ctx.font = `800 24px ${BODY_FONT}`;
        ctx.fillText(String(m.count), bx + barW / 2, by - 16);
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = isPeak ? '#FFFFFF' : 'rgba(255,255,255,0.55)';
      ctx.font = `800 26px ${BODY_FONT}`;
      ctx.fillText(m.shortLabel.slice(0, 1), bx + barW / 2, baseLineY + 46);
      ctx.textAlign = 'left';
    });
  } else if (slideId === 'streak') {
    const wc = recap.weeklyConsistency;
    drawSlideChrome(ctx, recap, 'WEEKLY CONSISTENCY', 'Week in, week out.');

    const cardX = 76;
    const cardY = 470;
    const cardW = W - 152;
    const cardH = 1040;

    ctx.fillStyle = '#FC4C02';
    roundRect(ctx, cardX, cardY, cardW, cardH, 38);
    ctx.fill();

    // Yellow flame badge
    ctx.save();
    ctx.translate(W / 2 - 120, cardY + 80);
    ctx.scale(2.4, 2.4);
    ctx.fillStyle = '#FFD200';
    const flame = new Path2D(
      'M52 4C52 4 82 28 82 62C82 88 66 106 49 106C28 106 16 88 16 64C16 44 29 31 35 23C35 23 36 39 45 43C45 43 42 22 52 4Z'
    );
    ctx.fill(flame);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FC4C02';
    ctx.font = `800 94px ${DISPLAY_FONT}`;
    ctx.fillText(String(wc.longestWeeklyStreak), W / 2, cardY + 266);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 66px ${DISPLAY_FONT}`;
    ctx.fillText('Week Streak', W / 2, cardY + 410);

    ctx.font = `600 30px ${BODY_FONT}`;
    ctx.fillText(
      `At least 1 activity every week • ${wc.activeWeeksCount} / ${wc.totalWeeksInYear} active weeks`,
      W / 2,
      cardY + 470
    );
    ctx.textAlign = 'left';

    // 52-week 13x4 grid
    const gridX = cardX + 56;
    const gridY = cardY + 530;
    const gridW = cardW - 112;
    const gap = 10;
    const cell = (gridW - gap * 12) / 13;

    ctx.fillStyle = 'rgba(11,11,13,0.22)';
    roundRect(ctx, gridX - 20, gridY - 20, gridW + 40, cell * 4 + gap * 3 + 40, 24);
    ctx.fill();

    wc.weeklyActivityCounts.slice(0, 52).forEach((cnt, wIdx) => {
      const col = wIdx % 13;
      const row = Math.floor(wIdx / 13);
      ctx.fillStyle =
        cnt >= 2 ? '#FFD200' : cnt === 1 ? '#FFFFFF' : 'rgba(255,255,255,0.2)';
      roundRect(ctx, gridX + col * (cell + gap), gridY + row * (cell + gap), cell, cell, 8);
      ctx.fill();
    });

    // Bottom yellow ticker
    ctx.save();
    roundRect(ctx, cardX, cardY, cardW, cardH, 38);
    ctx.clip();
    ctx.fillStyle = '#FFD200';
    ctx.fillRect(cardX, cardY + cardH - 82, cardW, 82);
    ctx.fillStyle = '#0B0B0D';
    ctx.font = `800 30px ${TICKER_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(
      `🔥  ${wc.activeWeeksCount} / ${wc.totalWeeksInYear} ACTIVE WEEKS IN 2026  🔥`,
      W / 2,
      cardY + cardH - 30
    );
    ctx.textAlign = 'left';
    ctx.restore();
  } else if (slideId === 'habits') {
    drawSlideChrome(
      ctx,
      recap,
      'YOUR PLAYBOOK',
      `No one does it like ${recap.athleteName.split(' ')[0]}.`
    );

    const pills = [
      {
        label: 'TOP DAY OF THE WEEK',
        value: recap.favouriteWeekday?.label ?? 'Sunday',
        bg: '#00C2E0',
        fg: '#0B0B0D',
        rot: -0.035,
        y: 560,
      },
      {
        label: 'MOST ACTIVE TIME',
        value: recap.peakHourWindow,
        bg: '#FC4C02',
        fg: '#FFFFFF',
        rot: 0.03,
        y: 860,
      },
      {
        label: 'AVG ACTIVITY LENGTH',
        value: formatDuration(recap.avgMovingTimeSec),
        bg: '#FFD200',
        fg: '#0B0B0D',
        rot: -0.025,
        y: 1160,
      },
    ];

    pills.forEach((pl) => {
      ctx.save();
      ctx.translate(W / 2, pl.y + 115);
      ctx.rotate(pl.rot);
      ctx.fillStyle = pl.bg;
      roundRect(ctx, -450, -115, 900, 230, 34);
      ctx.fill();

      ctx.fillStyle = pl.fg;
      ctx.globalAlpha = 0.78;
      ctx.font = `800 24px ${BODY_FONT}`;
      ctx.fillText(pl.label, -396, -34);

      ctx.globalAlpha = 1;
      ctx.font = `800 78px ${DISPLAY_FONT}`;
      ctx.fillText(pl.value, -396, 62);
      ctx.restore();
    });
  } else if (slideId === 'routes') {
    const mode = options.heatmapMode ?? 'grid';
    drawSlideChrome(
      ctx,
      recap,
      'PERSONAL HEATMAP',
      mode === 'combined' ? 'All routes stacked.' : 'Lines across the map.'
    );

    const boxX = 76;
    const boxY = 470;
    const boxW = W - 152;
    const boxH = 1040;
    ctx.fillStyle = '#131518';
    roundRect(ctx, boxX, boxY, boxW, boxH, 36);
    ctx.fill();

    if (mode === 'combined' && recap.combinedHeatmap.tracks.length > 0) {
      const mapX = boxX + 36;
      const mapY = boxY + 36;
      const mapW = boxW - 72;
      const mapH = boxH - 148;
      ctx.fillStyle = '#07080A';
      roundRect(ctx, mapX, mapY, mapW, mapH, 26);
      ctx.fill();

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      recap.combinedHeatmap.tracks.forEach((track) => {
        if (track.length < 2) return;
        ctx.beginPath();
        track.forEach((p, idx) => {
          const px = mapX + p.x * mapW;
          const py = mapY + p.y * mapH;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.strokeStyle = 'rgba(252, 76, 2, 0.34)';
        ctx.lineWidth = 14;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 170, 95, 0.65)';
        ctx.lineWidth = 5;
        ctx.stroke();
      });
      ctx.restore();
    } else {
      const routes = recap.routes.slice(0, 9);
      const cols = routes.length <= 2 ? 1 : routes.length <= 6 ? 2 : 3;
      const rows = Math.ceil(routes.length / cols);
      const pad = 34;
      const gap = 22;
      const cellW = (boxW - pad * 2 - gap * (cols - 1)) / cols;
      const cellH = Math.min(cellW * 1.05, (boxH - 130 - pad * 2 - gap * (rows - 1)) / rows);

      routes.forEach((rt, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const rx = boxX + pad + col * (cellW + gap);
        const ry = boxY + pad + row * (cellH + gap);

        ctx.fillStyle = '#0A0B0D';
        roundRect(ctx, rx, ry, cellW, cellH, 20);
        ctx.fill();

        if (rt.normalized.length >= 2) {
          const innerPad = 24;
          const iw = cellW - innerPad * 2;
          const ih = cellH - 64;
          ctx.strokeStyle = '#FC4C02';
          ctx.lineWidth = 6;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          rt.normalized.forEach((p, i) => {
            const px = rx + innerPad + p.x * iw;
            const py = ry + 18 + p.y * ih;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.stroke();
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.font = `700 22px ${BODY_FONT}`;
        ctx.fillText(formatDistance(rt.distanceMeters, unit), rx + 18, ry + cellH - 18);
      });
    }

    ctx.save();
    roundRect(ctx, boxX, boxY, boxW, boxH, 36);
    ctx.clip();
    ctx.fillStyle = '#FC4C02';
    ctx.fillRect(boxX, boxY + boxH - 76, boxW, 76);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 30px ${TICKER_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('PERSONAL HEATMAP  •  2026', W / 2, boxY + boxH - 28);
    ctx.textAlign = 'left';
    ctx.restore();
  } else {
    // Fallback intro card
    drawSlideChrome(ctx, recap, '2026 WRAPPED', 'Year in Motion.');
  }

  // Shared bottom subtle footer on 1080x1920 image export
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.font = `600 22px ${BODY_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('Year in Motion • 2026 Wrapped', W / 2, H - 56);
  ctx.textAlign = 'left';

  return canvasToPngBlob(canvas);
}
