import { describe, expect, it, vi } from 'vitest';
import { OutdoorFireworksEngine } from '../src/scene/outdoorFireworks';

describe('Outdoor aurora sky fireworks engine', () => {
  it('launches a rocket toward tapped coordinates, bursts into colorful sparks, and returns to idle', () => {
    const onBurst = vi.fn();
    const engine = new OutdoorFireworksEngine(onBurst);

    expect(engine.activeCount()).toBe(0);
    engine.launch(420, 140, 844, 390);
    expect(engine.rockets.length).toBe(1);
    expect(engine.sparks.length).toBe(0);

    // Step forward past ascent duration (~0.55s)
    for (let i = 0; i < 20; i++) {
      engine.step(0.035, 0.85);
    }
    expect(onBurst).toHaveBeenCalledTimes(1);
    expect(engine.rockets.length).toBe(0);
    expect(engine.sparks.length).toBeGreaterThan(30);

    // Step forward until all sparks expire cleanly
    for (let i = 0; i < 80; i++) {
      engine.step(0.04, 0.85);
    }
    expect(engine.activeCount()).toBe(0);
  });

  it('caps simultaneous bursts cleanly during rapid multi-tap and clears immediately on exit', () => {
    const engine = new OutdoorFireworksEngine();
    for (let i = 0; i < 12; i++) {
      engine.launch(120 + i * 50, 100 + (i % 3) * 40, 844, 390);
    }
    expect(engine.rockets.length).toBeLessThanOrEqual(7);

    engine.clear();
    expect(engine.activeCount()).toBe(0);
  });
});
