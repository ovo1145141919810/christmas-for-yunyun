import { describe, expect, it } from 'vitest';
import { SNOWLETTER_TIMELINE, computeSnowletterPhase } from '../src/scene/snowletterCinema';

describe('Snowletter dynamic Christmas tree cinema timeline', () => {
  it('smoothly fades screen to dark twilight, plays full tree build, holds, and fades back out', () => {
    const idle = computeSnowletterPhase(-0.1);
    expect(idle.phase).toBe('idle');
    expect(idle.overlayOpacity).toBe(0);
    expect(idle.fullyOpaque).toBe(false);

    const fadeMid = computeSnowletterPhase(SNOWLETTER_TIMELINE.fadeInDuration * 0.5);
    expect(fadeMid.phase).toBe('fade-in');
    expect(fadeMid.overlayOpacity).toBeGreaterThan(0.3);
    expect(fadeMid.overlayOpacity).toBeLessThan(0.7);
    expect(fadeMid.fullyOpaque).toBe(false);

    const playing = computeSnowletterPhase(5.2);
    expect(playing.phase).toBe('playing');
    expect(playing.overlayOpacity).toBe(1);
    expect(playing.fullyOpaque).toBe(true);
    expect(playing.animTime).toBeGreaterThan(4.5);

    const hold = computeSnowletterPhase(11.8);
    expect(hold.phase).toBe('hold');
    expect(hold.overlayOpacity).toBe(1);
    expect(hold.greetingOpacity).toBe(1);
    expect(hold.fullyOpaque).toBe(true);

    const fadeOutMid = computeSnowletterPhase(14.5);
    expect(fadeOutMid.phase).toBe('fade-out');
    expect(fadeOutMid.overlayOpacity).toBeGreaterThan(0.1);
    expect(fadeOutMid.overlayOpacity).toBeLessThan(0.9);
    expect(fadeOutMid.fullyOpaque).toBe(false);

    const done = computeSnowletterPhase(16.0);
    expect(done.phase).toBe('done');
    expect(done.overlayOpacity).toBe(0);
    expect(done.fullyOpaque).toBe(false);
  });
});
