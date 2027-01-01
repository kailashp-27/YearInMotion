import { MeasurementUnit, PosterThemeId, YearRecap } from '../types/strava';
import {
  drawSportMiniIcon,
  drawSummaryPosterFrame,
  loadImage,
  THEME_MAP,
} from './exportCard';

export const VIDEO_ANIMATION_MS = 5000;
export const VIDEO_HOLD_MS = 5000;
export const VIDEO_TOTAL_MS = VIDEO_ANIMATION_MS + VIDEO_HOLD_MS;

const VIDEO_MIME_CANDIDATES = [
  'video/mp4;codecs=avc1.42E01E',
  'video/mp4',
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
];

export function pickSupportedVideoMimeType(
  isSupported: (mime: string) => boolean = (m) =>
    typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)
): { mimeType: string; ext: 'mp4' | 'webm' } | null {
  for (const mime of VIDEO_MIME_CANDIDATES) {
    if (isSupported(mime)) {
      return {
        mimeType: mime,
        ext: mime.startsWith('video/mp4') ? 'mp4' : 'webm',
      };
    }
  }
  return null;
}

export interface VideoFrameState {
  phase: 'wipe' | 'nice_work' | 'poster_anim' | 'poster_hold';
  /** 0..1 wave progress during wipe */
  wipeProgress: number;
  /** 0..1 opacity/scale for Nice work */
  niceWorkAlpha: number;
  niceWorkScale: number;
  /** 0..1 poster build progress (1 during poster_hold) */
  posterProgress: number;
}

/**
 * Computes deterministic animation state for any timestamp `elapsedMs` in [0..10000]:
 * - 0..1400ms: Full-frame orange liquid wave sweep
 * - 700..2500ms: "Nice work!" reveal & shrink out
 * - 2500..5000ms: Poster S-ribbon, square, ticker & stats animate in
 * - 5000..10000ms: Holds steadily on the finished final poster
 */
export function computeVideoFrameState(elapsedMs: number): VideoFrameState {
  const t = Math.max(0, Math.min(VIDEO_TOTAL_MS, elapsedMs));

  if (t >= VIDEO_ANIMATION_MS) {
    return {
      phase: 'poster_hold',
      wipeProgress: 1,
      niceWorkAlpha: 0,
      niceWorkScale: 0.4,
      posterProgress: 1,
    };
  }

  if (t >= 2500) {
    const posterProgress = (t - 2500) / (VIDEO_ANIMATION_MS - 2500);
    return {
      phase: 'poster_anim',
      wipeProgress: 1,
      niceWorkAlpha: 0,
      niceWorkScale: 0.4,
      posterProgress: Math.max(0, Math.min(1, posterProgress)),
    };
  }

  const wipeProgress = Math.min(1, t / 1450);
  // Nice work fades in around 650ms and shrinks away smoothly 2150..2500ms
  let niceWorkAlpha = 0;
  let niceWorkScale = 0.9;
  if (t >= 600 && t < 2150) {
    const fadeIn = Math.min(1, (t - 600) / 450);
    niceWorkAlpha = fadeIn;
    niceWorkScale = 0.9 + 0.1 * fadeIn;
  } else if (t >= 2150) {
    const fadeOut = Math.min(1, (t - 2150) / 350);
    niceWorkAlpha = 1 - fadeOut;
    niceWorkScale = 1 - 0.55 * fadeOut;
  }

  return {
    phase: t < 1450 ? 'wipe' : 'nice_work',
    wipeProgress,
    niceWorkAlpha,
    niceWorkScale,
    posterProgress: 0,
  };
}

function drawIntroFrame(
  ctx: CanvasRenderingContext2D,
  recap: YearRecap,
  themeId: PosterThemeId,
  state: VideoFrameState
): void {
  const W = 1080;
  const H = 1920;
  const theme = THEME_MAP[themeId] ?? THEME_MAP.orange;
  const waveFg = themeId === 'volt' || themeId === 'mono' ? '#0B0B0D' : '#FFFFFF';
  const primarySport = recap.sports[0]?.type ?? 'Run';

  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, W, H);

  // Warm ambient top glow matching poster theme
  const glow = ctx.createRadialGradient(W * 0.5, 0, 40, W * 0.5, 0, 920);
  glow.addColorStop(0, `${theme.accent}2E`);
  glow.addColorStop(1, 'rgba(5,5,7,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 940);

  // Subtle top curved ribbon matching poster theme
  ctx.save();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 88;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-70, 420);
  ctx.bezierCurveTo(260, 400, 420, 210, 520, 20);
  ctx.bezierCurveTo(620, -150, 880, 110, 1160, 270);
  ctx.stroke();
  ctx.restore();

  // "Nice work!" centered reveal
  if (state.niceWorkAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = state.niceWorkAlpha;
    ctx.translate(W / 2, H / 2);
    ctx.scale(state.niceWorkScale, state.niceWorkScale);

    // Theme-synced pill tag above the icon
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.roundRect(-130, -238, 260, 48, 24);
    ctx.fill();
    ctx.fillStyle = waveFg;
    ctx.textAlign = 'center';
    ctx.font = '800 22px "Inter", system-ui, sans-serif';
    ctx.fillText('2026 WRAPPED', 0, -206);

    drawSportMiniIcon(ctx, primarySport, 0, -108, theme.accent, 2.8);

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.font = '800 96px "Plus Jakarta Sans", "Inter", system-ui, sans-serif';
    ctx.fillText('Nice work!', 0, 18);

    ctx.fillStyle = 'rgba(255,255,255,0.74)';
    ctx.font = '600 34px "Inter", system-ui, sans-serif';
    ctx.fillText('Rewinding your 2026 highlights…', 0, 86);
    ctx.restore();
  }

  // Full-frame curved liquid wave curtain synced to chosen poster theme (0..1450ms)
  if (state.wipeProgress < 0.999) {
    const p = state.wipeProgress;
    // Ease in-out across screen: bottom (+H) -> cover (0) -> top (-H*1.2)
    const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    const waveTopY = H * (1 - eased * 2.25);
    const waveH = H * 1.25;

    ctx.save();
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.moveTo(-60, waveTopY + 180);
    ctx.quadraticCurveTo(W * 0.5, waveTopY - 140, W + 60, waveTopY + 180);
    ctx.lineTo(W + 60, waveTopY + waveH);
    ctx.quadraticCurveTo(W * 0.5, waveTopY + waveH + 140, -60, waveTopY + waveH);
    ctx.closePath();
    ctx.fill();

    // Centered high-contrast sport glyph inside wave
    const iconAlpha = Math.sin(Math.min(1, p) * Math.PI);
    if (iconAlpha > 0.05) {
      ctx.globalAlpha = iconAlpha;
      drawSportMiniIcon(ctx, primarySport, W / 2, waveTopY + waveH * 0.45, waveFg, 4.2);
    }
    ctx.restore();
  }
}

export async function renderSummaryVideo(params: {
  recap: YearRecap;
  unit: MeasurementUnit;
  themeId: PosterThemeId;
  onProgress?: (info: { pct: number; elapsedSec: number; totalSec: number }) => void;
  signal?: AbortSignal;
}): Promise<{ blob: Blob; ext: 'mp4' | 'webm' }> {
  const { recap, unit, themeId, onProgress, signal } = params;

  const format = pickSupportedVideoMimeType();
  if (!format) {
    throw new Error('Video recording is not supported in this browser. Try Photo download instead.');
  }

  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize 2D canvas context.');

  if (typeof canvas.captureStream !== 'function') {
    throw new Error('Canvas video capture is not supported in this browser.');
  }

  const avatarImg = recap.avatarDataUrl ? await loadImage(recap.avatarDataUrl) : null;

  // Render first frame before starting MediaRecorder so frame 0 is never blank
  drawIntroFrame(ctx, recap, themeId, computeVideoFrameState(0));

  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, {
    mimeType: format.mimeType,
    videoBitsPerSecond: 6_000_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  return new Promise((resolve, reject) => {
    let rafId = 0;
    let settled = false;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      stream.getTracks().forEach((tr) => tr.stop());
    };

    if (signal) {
      signal.addEventListener(
        'abort',
        () => {
          if (settled) return;
          settled = true;
          cleanup();
          try {
            if (recorder.state !== 'inactive') recorder.stop();
          } catch {
            // ignore
          }
          reject(new DOMException('Video export cancelled', 'AbortError'));
        },
        { once: true }
      );
    }

    recorder.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Failed while recording video.'));
    };

    recorder.onstop = () => {
      if (settled) return;
      settled = true;
      cleanup();
      const blob = new Blob(chunks, { type: format.mimeType });
      resolve({ blob, ext: format.ext });
    };

    const startTime = performance.now();
    let lastReportedPct = -1;
    onProgress?.({ pct: 0, elapsedSec: 0, totalSec: 10 });
    recorder.start(250);

    const drawLoop = (now: number) => {
      if (settled) return;
      const elapsed = now - startTime;
      const pct = Math.min(100, Math.round((elapsed / VIDEO_TOTAL_MS) * 100));
      const sec = Math.min(10, Math.floor(elapsed / 1000) + 1);
      if (pct >= lastReportedPct + 2 || pct === 100) {
        lastReportedPct = pct;
        onProgress?.({ pct, elapsedSec: Math.min(10, sec), totalSec: 10 });
      }

      const state = computeVideoFrameState(elapsed);
      if (state.phase === 'wipe' || state.phase === 'nice_work') {
        drawIntroFrame(ctx, recap, themeId, state);
      } else {
        drawSummaryPosterFrame(ctx, recap, unit, themeId, avatarImg, state.posterProgress, 0);
      }

      if (elapsed >= VIDEO_TOTAL_MS) {
        // Hold final frame cleanly and stop recorder
        drawSummaryPosterFrame(ctx, recap, unit, themeId, avatarImg, 1, 0);
        recorder.stop();
        return;
      }

      rafId = requestAnimationFrame(drawLoop);
    };

    rafId = requestAnimationFrame(drawLoop);
  });
}
