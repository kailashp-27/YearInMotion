import { MeasurementUnit, PosterThemeId, YearRecap } from '../types/strava';
import { formatDistance, formatDuration, formatElevation } from './formatters';

const THEME_MAP: Record<PosterThemeId, { accent: string; tickerBg: string }> = {
  orange: { accent: '#FC4C02', tickerBg: 'rgba(20, 4, 4, 0.84)' },
  volt: { accent: '#FFD200', tickerBg: 'rgba(18, 16, 4, 0.86)' },
  ice: { accent: '#00C2E0', tickerBg: 'rgba(4, 18, 22, 0.86)' },
  mono: { accent: '#E5E7EB', tickerBg: 'rgba(12, 12, 14, 0.88)' },
};

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawSportMiniIcon(
  ctx: CanvasRenderingContext2D,
  sport: string,
  cx: number,
  cy: number,
  color: string
) {
  const s = sport.toLowerCase();
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (s.includes('ride') || s.includes('cycl') || s.includes('bike')) {
    ctx.beginPath();
    ctx.arc(cx - 10, cy + 5, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 10, cy + 5, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy + 5);
    ctx.lineTo(cx - 2, cy - 7);
    ctx.lineTo(cx + 7, cy - 7);
    ctx.lineTo(cx + 10, cy + 5);
    ctx.stroke();
  } else {
    // Crisp running shoe silhouette
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy + 6);
    ctx.lineTo(cx + 14, cy + 6);
    ctx.lineTo(cx + 10, cy - 3);
    ctx.lineTo(cx + 2, cy - 8);
    ctx.lineTo(cx - 5, cy - 2);
    ctx.lineTo(cx - 12, cy - 5);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Renders the 1080x1920 PNG poster matching the clean Year in Sport poster photo:
 * - Dark card #0E0F12 with top-center stacked "2026 / YEAR IN MOTION" & tilted right emblem
 * - Subtle topo contour rings behind the left side
 * - Thick #FC4C02 S-ribbon curving around the center rounded square
 * - Center square with profile photo (or GPS route + name) & diagonal dark ticker across bottom
 * - Clean spacious 2x2 white typography stats below
 */
export async function renderSummaryCardPng(
  recap: YearRecap,
  unit: MeasurementUnit,
  themeId: PosterThemeId = 'orange'
): Promise<Blob> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const theme = THEME_MAP[themeId] ?? THEME_MAP.orange;

  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize 2D canvas context.');

  const displayFont = '"Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif';
  const bodyFont = '"Inter", system-ui, -apple-system, sans-serif';
  const tickerFont = '"Barlow Condensed", "Plus Jakarta Sans", sans-serif';

  // Pitch-black outer background
  ctx.fillStyle = '#060607';
  ctx.fillRect(0, 0, W, H);

  // Inner dark poster card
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

  // Subtle topo contour ellipses on left behind square
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 2;
  [120, 175, 230, 285, 340].forEach((rx, idx) => {
    ctx.beginPath();
    ctx.ellipse(cardX + 185, cardY + 520, rx, rx * 0.54, -0.42 + idx * 0.06, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.restore();

  // Thick themed S-ribbon curving around center square (matching reference photo!)
  ctx.save();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 112;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cardX + 64, cardY - 30);
  ctx.bezierCurveTo(
    cardX + 55,
    cardY + 380,
    cardX + 350,
    cardY + 360,
    cardX + 650,
    cardY + 380
  );
  ctx.bezierCurveTo(
    cardX + 940,
    cardY + 400,
    cardX + 990,
    cardY + 740,
    cardX + 790,
    cardY + 915
  );
  ctx.bezierCurveTo(
    cardX + 580,
    cardY + 1100,
    cardX + 430,
    cardY + 1230,
    cardX + 355,
    cardY + 1060
  );
  ctx.bezierCurveTo(
    cardX + 290,
    cardY + 910,
    cardX + 120,
    cardY + 920,
    cardX - 60,
    cardY + 950
  );
  ctx.stroke();
  ctx.restore();

  // Top-center stacked title: 2026 / YEAR IN / MOTION
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = `800 28px ${bodyFont}`;
  ctx.fillText('2026', W / 2, cardY + 98);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 66px ${displayFont}`;
  ctx.fillText('YEAR IN', W / 2, cardY + 166);
  ctx.fillText('MOTION', W / 2, cardY + 230);
  ctx.textAlign = 'left';

  // Top-right tilted themed emblem with white outline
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

  const avatarImg = recap.avatarDataUrl ? await loadImage(recap.avatarDataUrl) : null;
  if (avatarImg) {
    // Cover-crop avatar inside rounded square
    const scale = Math.max(sqSize / avatarImg.width, sqSize / avatarImg.height);
    const dw = avatarImg.width * scale;
    const dh = avatarImg.height * scale;
    ctx.drawImage(avatarImg, sqX + (sqSize - dw) / 2, sqY + (sqSize - dh) / 2, dw, dh);
  } else {
    // Dark radial showcase with flagship route silhouette & athlete name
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
    ctx.font = `800 38px ${displayFont}`;
    ctx.textAlign = 'center';
    ctx.fillText(recap.athleteName.slice(0, 20), W / 2, sqY + sqSize - 64);
    ctx.textAlign = 'left';
  }
  ctx.restore();

  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 3;
  roundRect(ctx, sqX, sqY, sqSize, sqSize, 42);
  ctx.stroke();

  // Dark translucent diagonal sport ticker cutting across bottom edge of square
  const primarySport = recap.sports[0]?.type ?? 'Run';
  const sportLabel = primarySport.toUpperCase();
  ctx.save();
  ctx.translate(W / 2, sqY + sqSize - 10);
  ctx.rotate(-0.055);
  ctx.fillStyle = theme.tickerBg;
  ctx.fillRect(-W, -32, W * 2, 64);
  ctx.fillStyle = theme.accent;
  ctx.font = `800 32px ${tickerFont}`;
  let tx = -520;
  while (tx < 560) {
    ctx.fillText(sportLabel, tx, 11);
    const w = ctx.measureText(sportLabel).width;
    drawSportMiniIcon(ctx, primarySport, tx + w + 32, 0, theme.accent);
    tx += w + 86;
  }
  ctx.restore();

  // Spacious 2x2 clean white typography stats below (matching attached photo)
  const gridLeft = cardX + 76;
  const col2X = cardX + cardW / 2 + 24;
  const row1Y = cardY + 1230;
  const row2Y = cardY + 1480;

  const statCells = [
    { x: gridLeft, y: row1Y, label: 'TOTAL ACTIVITIES', value: String(recap.totalActivities) },
    {
      x: col2X,
      y: row1Y,
      label: 'TOTAL DISTANCE',
      value:
        recap.totalDistanceMeters > 0
          ? formatDistance(recap.totalDistanceMeters, unit)
          : formatDuration(recap.totalMovingTimeSec),
    },
    {
      x: gridLeft,
      y: row2Y,
      label: recap.totalElevationGainMeters > 0 ? 'TOTAL ELEVATION' : 'WEEKLY STREAK',
      value:
        recap.totalElevationGainMeters > 0
          ? formatElevation(recap.totalElevationGainMeters, unit)
          : `${recap.weeklyConsistency.longestWeeklyStreak} wks`,
    },
    { x: col2X, y: row2Y, label: 'TOTAL TIME', value: formatDuration(recap.totalMovingTimeSec) },
  ];

  statCells.forEach((cell) => {
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.font = `700 24px ${bodyFont}`;
    ctx.fillText(cell.label, cell.x, cell.y);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 72px ${displayFont}`;
    ctx.fillText(cell.value, cell.x, cell.y + 84);
  });

  ctx.restore(); // end card clip

  // Subtle card border
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2.5;
  roundRect(ctx, cardX, cardY, cardW, cardH, 46);
  ctx.stroke();

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to generate PNG image.'));
    }, 'image/png');
  });
}
