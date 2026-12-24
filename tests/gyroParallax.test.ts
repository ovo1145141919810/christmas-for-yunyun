import { describe, expect, it } from 'vitest';
import {
  computeDeviceScreenQuaternion,
  computeRelativeScreenAnglesDeg,
  mapDeviceOrientationToParallax,
  mapRelativeScreenAnglesToParallax,
} from '../src/ui/gyroParallax';

describe('Mobile gyroscope 3D camera parallax mapping', () => {
  it('returns zero inside gentle holding deadzone', () => {
    const out = mapDeviceOrientationToParallax(45.5, -10.8, 90, 45, -10);
    expect(out.x).toBe(0);
    expect(out.y).toBe(0);
  });

  it('maps landscape-left (90 deg) beta/gamma tilts cleanly and clamps to [-1, 1]', () => {
    const tiltRight = mapDeviceOrientationToParallax(16, -40, 90, 0, -40);
    expect(tiltRight.x).toBeGreaterThan(0.5);
    expect(tiltRight.x).toBeLessThanOrEqual(1);
    expect(tiltRight.y).toBe(0);

    const extreme = mapDeviceOrientationToParallax(90, -120, 90, 0, -40);
    expect(extreme.x).toBe(1);
    expect(extreme.y).toBe(1);
  });

  it('inverts axes properly in landscape-right (270 deg) vs landscape-left (90 deg)', () => {
    const left = mapDeviceOrientationToParallax(15, -30, 90, 0, -40);
    const right = mapDeviceOrientationToParallax(15, -30, 270, 0, -40);
    expect(left.x).toBeCloseTo(-right.x, 5);
    expect(left.y).toBeCloseTo(-right.y, 5);
  });

  it('maps portrait (0 deg) gamma to horizontal X and beta to vertical Y', () => {
    const p = mapDeviceOrientationToParallax(58, 14, 0, 45, 0);
    expect(p.x).toBeGreaterThan(0.4);
    expect(p.y).toBeGreaterThan(0.4);
  });

  it('handles upright 90-degree landscape phone rotation via 3D quaternions without gimbal lock', () => {
    // Phone held upright in landscape-left (screenAngle=90, gamma=-80 near vertical)
    const neutral = computeDeviceScreenQuaternion(90, 0, -80, 90);
    // Slightly rotate phone horizontally (yaw by 10 degrees)
    const rotated = computeDeviceScreenQuaternion(100, 0, -80, 90);
    const rel = computeRelativeScreenAnglesDeg(neutral, rotated);

    expect(Math.abs(rel.yawDeg)).toBeGreaterThan(8);
    expect(Math.abs(rel.yawDeg)).toBeLessThan(12);

    const parallax = mapRelativeScreenAnglesToParallax(rel.pitchDeg, rel.yawDeg, rel.rollDeg);
    expect(Math.abs(parallax.x)).toBeGreaterThan(0.5);
    expect(Math.abs(parallax.x)).toBeLessThanOrEqual(1);
  });

  it('maps upright landscape pitch tilt cleanly without leaking into horizontal parallax', () => {
    const neutral = computeDeviceScreenQuaternion(90, 0, -70, 90);
    const tiltedUp = computeDeviceScreenQuaternion(90, 0, -82, 90);
    const rel = computeRelativeScreenAnglesDeg(neutral, tiltedUp);

    expect(Math.abs(rel.pitchDeg)).toBeGreaterThan(10);
    const parallax = mapRelativeScreenAnglesToParallax(rel.pitchDeg, rel.yawDeg, rel.rollDeg);
    expect(Math.abs(parallax.y)).toBeGreaterThan(0.6);
    expect(Math.abs(parallax.x)).toBeLessThan(0.15);
  });
});
