import { describe, expect, it } from 'vitest';
import { PinkBowBurst3D } from '../src/scene/treeBowBurst3D';

describe('PinkBowBurst3D (real 3D Sculta satin bow burst pool)', () => {
  it('spawns 3D bows on tree explosion and enforces fixed pool capacity on rapid clicks', () => {
    const engine = new PinkBowBurst3D(52);
    expect(engine.activeCount()).toBe(0);

    const spawned = engine.triggerBurst(-1.91, 2.35, -0.73, 46, () => 0.42);
    expect(spawned).toBe(46);
    expect(engine.activeCount()).toBe(46);
    expect(engine.burstProgress).toBe(1);

    engine.triggerBurst(-1.91, 2.35, -0.73, 46, () => 0.7);
    engine.triggerBurst(-1.91, 2.35, -0.73, 46, () => 0.2);
    expect(engine.activeCount()).toBeLessThanOrEqual(52);
    expect(engine.burstCount).toBe(3);
  });

  it('reassembles tree and settles scattered 3D pink bows safely onto rug or coffee table', () => {
    const engine = new PinkBowBurst3D(32);
    engine.triggerBurst(-1.91, 2.35, -0.73, 28, () => 0.5);

    for (let i = 0; i < 120; i++) {
      engine.step(0.05);
    }

    expect(engine.burstProgress).toBe(0);
    const settled = engine.particles.filter((p) => p.active && p.settled).length;
    expect(settled).toBeGreaterThan(0);
    for (const p of engine.particles) {
      if (!p.active) continue;
      expect(p.x).toBeGreaterThanOrEqual(-3.6);
      expect(p.x).toBeLessThanOrEqual(3.6);
      expect(p.y).toBeGreaterThanOrEqual(0.07);
    }
  });
});
