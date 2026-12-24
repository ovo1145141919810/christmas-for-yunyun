import { describe, expect, it } from 'vitest';
import {
  SNOWLETTER_TIMELINE,
  computeSnowletterLayout,
  computeSnowletterPhase,
} from '../src/scene/snowletterCinema';

describe('Snowletter dynamic Christmas tree cinema timeline & framing', () => {
  it('smoothly fades screen to dark twilight, builds the tree faster, holds, and fades back out', () => {
    const idle = computeSnowletterPhase(-0.1);
    expect(idle.phase).toBe('idle');
    expect(idle.overlayOpacity).toBe(0);
    expect(idle.fullyOpaque).toBe(false);

    const fadeMid = computeSnowletterPhase(SNOWLETTER_TIMELINE.fadeInDuration * 0.5);
    expect(fadeMid.phase).toBe('fade-in');
    expect(fadeMid.overlayOpacity).toBeGreaterThan(0.3);
    expect(fadeMid.overlayOpacity).toBeLessThan(0.7);
    expect(fadeMid.fullyOpaque).toBe(false);

    // Faster build: by 3.5s real time, animTime is already past 5.8s
    const playing = computeSnowletterPhase(3.5);
    expect(playing.phase).toBe('playing');
    expect(playing.overlayOpacity).toBe(1);
    expect(playing.fullyOpaque).toBe(true);
    expect(playing.animTime).toBeGreaterThan(5.5);

    // Completed tree holding around 7.0s
    const hold = computeSnowletterPhase(7.0);
    expect(hold.phase).toBe('hold');
    expect(hold.overlayOpacity).toBe(1);
    expect(hold.greetingOpacity).toBe(1);
    expect(hold.fullyOpaque).toBe(true);

    // Smooth fade-out around 9.4s
    const fadeOutMid = computeSnowletterPhase(9.4);
    expect(fadeOutMid.phase).toBe('fade-out');
    expect(fadeOutMid.overlayOpacity).toBeGreaterThan(0.1);
    expect(fadeOutMid.overlayOpacity).toBeLessThan(0.9);
    expect(fadeOutMid.fullyOpaque).toBe(false);

    const done = computeSnowletterPhase(10.6);
    expect(done.phase).toBe('done');
    expect(done.overlayOpacity).toBe(0);
    expect(done.fullyOpaque).toBe(false);
  });

  it('frames a larger Christmas tree cleanly inside both mobile landscape and portrait viewports without overflow', () => {
    for (const [w, h] of [
      [844, 310], // iPhone Safari landscape with URL bar
      [844, 390], // Full mobile landscape
      [1280, 800], // Desktop
      [390, 740], // Mobile portrait
    ]) {
      const { scale, originX, originY } = computeSnowletterLayout(w, h);
      const starTipY = originY + 71 * scale;
      const lowestGiftY = originY + 579 * scale;
      const leftEdgeX = originX - 195 * scale;
      const rightEdgeX = originX + 195 * scale;

      expect(starTipY).toBeGreaterThan(4);
      expect(lowestGiftY).toBeLessThan(h - 2);
      expect(leftEdgeX).toBeGreaterThan(0);
      expect(rightEdgeX).toBeLessThan(w);
    }
  });
});
