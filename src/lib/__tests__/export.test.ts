import { describe, expect, it } from 'vitest';
import {
  computeVideoFrameState,
  pickSupportedVideoMimeType,
  VIDEO_ANIMATION_MS,
  VIDEO_HOLD_MS,
  VIDEO_TOTAL_MS,
} from '../exportVideo';
import { buildSafeFilename } from '../shareHelper';

describe('exportVideo & shareHelper', () => {
  it('uses 5s animation followed by 5s hold on the final poster', () => {
    expect(VIDEO_ANIMATION_MS).toBe(5000);
    expect(VIDEO_HOLD_MS).toBe(5000);
    expect(VIDEO_TOTAL_MS).toBe(10000);

    const start = computeVideoFrameState(0);
    expect(start.phase).toBe('wipe');
    expect(start.posterProgress).toBe(0);

    const niceWork = computeVideoFrameState(1700);
    expect(niceWork.phase).toBe('nice_work');
    expect(niceWork.niceWorkAlpha).toBeGreaterThan(0);

    const midPoster = computeVideoFrameState(3750);
    expect(midPoster.phase).toBe('poster_anim');
    expect(midPoster.posterProgress).toBeCloseTo(0.5, 2);

    const holdStart = computeVideoFrameState(5000);
    expect(holdStart.phase).toBe('poster_hold');
    expect(holdStart.posterProgress).toBe(1);

    const holdEnd = computeVideoFrameState(10000);
    expect(holdEnd.phase).toBe('poster_hold');
    expect(holdEnd.posterProgress).toBe(1);
  });

  it('prefers MP4 when MediaRecorder supports it and falls back to WebM', () => {
    const mp4 = pickSupportedVideoMimeType((m) => m === 'video/mp4');
    expect(mp4).toEqual({ mimeType: 'video/mp4', ext: 'mp4' });

    const webm = pickSupportedVideoMimeType((m) => m === 'video/webm;codecs=vp9');
    expect(webm).toEqual({ mimeType: 'video/webm;codecs=vp9', ext: 'webm' });

    const none = pickSupportedVideoMimeType(() => false);
    expect(none).toBeNull();
  });

  it('builds safe download filenames', () => {
    expect(buildSafeFilename('Kailash P!', 2026, 'poster', 'png')).toBe(
      'year-in-motion-2026-kailash-p-poster.png'
    );
    expect(buildSafeFilename('   ', 2026, 'reel', 'webm')).toBe(
      'year-in-motion-2026-athlete-reel.webm'
    );
  });
});
