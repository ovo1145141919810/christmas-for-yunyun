import { describe, expect, it } from 'vitest';
import { DoubleTapDetector, computeOutdoorSleighPose } from '../src/scene/outdoorWorld';

describe('Outdoor aurora winter world trajectory and double-tap gesture', () => {
  it('moves Santa sleigh smoothly left-to-right in a high aurora arc and hides briefly between loops', () => {
    const start = computeOutdoorSleighPose(0.05);
    const mid = computeOutdoorSleighPose(0.44);
    const end = computeOutdoorSleighPose(0.84);
    const gap = computeOutdoorSleighPose(0.95);

    expect(start.visible).toBe(true);
    expect(mid.visible).toBe(true);
    expect(end.visible).toBe(true);
    expect(gap.visible).toBe(false);

    expect(mid.x).toBeGreaterThan(start.x);
    expect(end.x).toBeGreaterThan(mid.x);
    expect(mid.y).toBeGreaterThan(start.y);
  });

  it('detects rapid double-tap on the same target and rejects slow or mismatched taps', () => {
    const det = new DoubleTapDetector(380, 36);
    expect(det.recordTap('window', 500, 200, 1000)).toBe(false);
    expect(det.recordTap('window', 512, 206, 1220)).toBe(true);
    // Reset after double-tap so a 3rd tap doesn't immediately re-trigger
    expect(det.recordTap('window', 512, 206, 1340)).toBe(false);
    // Too slow (> 380ms)
    expect(det.recordTap('window', 512, 206, 1900)).toBe(false);
    // Different target
    expect(det.recordTap('cabin_return', 512, 206, 2050)).toBe(false);
    // Far away (> 36px)
    expect(det.recordTap('cabin_return', 620, 206, 2180)).toBe(false);
  });
});
