import { describe, expect, it } from 'vitest';
import {
  generateCoutureBowSlots,
  generateGarlandSpiral,
  treeOuterRadius,
} from '../src/scene/luxuryTreeDecor';

describe('Luxury couture Christmas tree decorations', () => {
  it('tapers outer tree radius monotonically from lower boughs to crown', () => {
    expect(treeOuterRadius(0.1)).toBeGreaterThan(treeOuterRadius(0.5));
    expect(treeOuterRadius(0.5)).toBeGreaterThan(treeOuterRadius(0.9));
    expect(treeOuterRadius(0.95)).toBeGreaterThan(0.05);
  });

  it('generates scalloped garland spiral points ascending around the tree cone', () => {
    const pts = generateGarlandSpiral(100, 4.5, 0.2);
    expect(pts.length).toBe(100);
    expect(pts[pts.length - 1].y).toBeGreaterThan(pts[0].y + 2.0);
    const rLow = Math.hypot(pts[0].x, pts[0].z);
    const rTop = Math.hypot(pts[pts.length - 1].x, pts[pts.length - 1].z);
    expect(rLow).toBeGreaterThan(rTop);
  });

  it('places 24 couture satin pink bow slots including the star-collar crown bow', () => {
    const slots = generateCoutureBowSlots();
    expect(slots.length).toBe(24);
    const crown = slots[slots.length - 1];
    expect(crown.y).toBeGreaterThan(3.6);
    expect(crown.scale).toBeGreaterThan(0.35);
  });
});
