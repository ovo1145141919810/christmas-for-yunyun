import { describe, expect, it } from 'vitest';
import { PinkBowBurstEngine } from '../src/scene/treeAndBows';

describe('PinkBowBurstEngine', () => {
  it('spawns pink bows on tree explosion and enforces fixed pool capacity on rapid clicks', () => {
    const engine = new PinkBowBurstEngine(64);
    expect(engine.activeCount()).toBe(0);

    const spawned1 = engine.triggerBurst(-2.3, 2.2, -1.2, 48, () => 0.42);
    expect(spawned1).toBe(48);
    expect(engine.activeCount()).toBe(48);
    expect(engine.burstProgress).toBe(1);

    // Rapid repeated clicks reuse the 64-item pool without exceeding capacity
    engine.triggerBurst(-2.3, 2.2, -1.2, 48, () => 0.65);
    engine.triggerBurst(-2.3, 2.2, -1.2, 48, () => 0.25);
    expect(engine.activeCount()).toBeLessThanOrEqual(64);
    expect(engine.burstCount).toBe(3);
  });

  it('reassembles tree and settles scattered pink bows safely onto floor/table', () => {
    const engine = new PinkBowBurstEngine(32);
    engine.triggerBurst(-2.3, 2.2, -1.2, 24, () => 0.5);

    for (let i = 0; i < 120; i++) {
      engine.step(0.05);
    }

    // Tree explosion rebound completes
    expect(engine.burstProgress).toBe(0);
    // Scattered bows settle onto surfaces within room bounds
    const settledCount = engine.particles.filter((p) => p.active && p.settled).length;
    expect(settledCount).toBeGreaterThan(0);
    for (const p of engine.particles) {
      if (!p.active) continue;
      expect(p.x).toBeGreaterThanOrEqual(-5.2);
      expect(p.x).toBeLessThanOrEqual(5.2);
      expect(p.y).toBeGreaterThanOrEqual(0.06);
    }
  });
});
