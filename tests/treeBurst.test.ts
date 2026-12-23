import { describe, expect, it } from 'vitest';
import { PinkBowBurstEngine } from '../src/scene/bowBurst2D';

describe('PinkBowBurstEngine (2.5D silky bow pool)', () => {
  it('spawns pink bows on tree explosion and enforces fixed pool capacity on rapid clicks', () => {
    const engine = new PinkBowBurstEngine(64);
    expect(engine.activeCount()).toBe(0);

    const spawned1 = engine.triggerBurst(0.292, 0.48, 52, () => 0.42);
    expect(spawned1).toBe(52);
    expect(engine.activeCount()).toBe(52);
    expect(engine.burstProgress).toBe(1);

    // Rapid repeated clicks reuse the 64-item pool without exceeding capacity
    engine.triggerBurst(0.292, 0.48, 52, () => 0.65);
    engine.triggerBurst(0.292, 0.48, 52, () => 0.25);
    expect(engine.activeCount()).toBeLessThanOrEqual(64);
    expect(engine.burstCount).toBe(3);
  });

  it('reassembles tree and settles scattered pink bows safely onto rug or coffee table', () => {
    const engine = new PinkBowBurstEngine(32);
    engine.triggerBurst(0.292, 0.48, 28, () => 0.5);

    for (let i = 0; i < 120; i++) {
      engine.step(0.05);
    }

    expect(engine.burstProgress).toBe(0);
    const settledCount = engine.particles.filter((p) => p.active && p.settled).length;
    expect(settledCount).toBeGreaterThan(0);
    for (const p of engine.particles) {
      if (!p.active) continue;
      expect(p.x).toBeGreaterThanOrEqual(0.05);
      expect(p.x).toBeLessThanOrEqual(0.95);
      expect(p.y).toBeLessThanOrEqual(0.92);
    }
  });
});
