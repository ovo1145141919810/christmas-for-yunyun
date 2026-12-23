import { describe, expect, it } from 'vitest';
import {
  computeFireLayerParams,
  generateFlameRoarSamples,
  generateSizzleBufferSamples,
} from '../src/audio/fireAudio';

describe('Realistic wood-burning fire audio synthesis', () => {
  it('mutes all fire layers when disabled and scales sizzle/crackle monotonically with flame intensity', () => {
    const off = computeFireLayerParams(0.8, false, false);
    expect(off.roarGain).toBe(0);
    expect(off.sizzleGain).toBe(0);
    expect(off.crackleRatePerSec).toBe(0);

    const low = computeFireLayerParams(0.2, true, false);
    const high = computeFireLayerParams(0.95, true, false);
    expect(high.roarGain).toBeGreaterThan(low.roarGain);
    expect(high.sizzleGain).toBeGreaterThan(low.sizzleGain);
    expect(high.crackleRatePerSec).toBeGreaterThan(low.crackleRatePerSec);
    expect(high.roarCutoffHz).toBeGreaterThan(low.roarCutoffHz);
  });

  it('muffles indoor fireplace and lifts crisp winter breeze when outdoors', () => {
    const indoor = computeFireLayerParams(0.75, true, false);
    const outdoor = computeFireLayerParams(0.75, true, true);
    expect(outdoor.roarGain).toBeLessThan(indoor.roarGain * 0.25);
    expect(outdoor.sizzleGain).toBeLessThan(indoor.sizzleGain * 0.15);
    expect(outdoor.outdoorWindGain).toBeGreaterThan(indoor.outdoorWindGain * 4);
  });

  it('generates bounded sizzle buffer with crisp high crest factor (micro-sizzle transients)', () => {
    let seed = 42;
    const rng = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const samples = generateSizzleBufferSamples(44100, 44100, rng);
    let peak = 0;
    let sumSq = 0;
    for (let i = 0; i < samples.length; i++) {
      const a = Math.abs(samples[i]);
      if (a > peak) peak = a;
      sumSq += samples[i] * samples[i];
    }
    const rms = Math.sqrt(sumSq / samples.length);
    expect(peak).toBeLessThanOrEqual(1);
    expect(peak).toBeGreaterThan(0.35);
    expect(rms).toBeGreaterThan(0.02);
    // High peak-to-RMS ratio proves authentic sizzling micro-transients rather than flat white noise
    expect(peak / rms).toBeGreaterThan(4.5);
  });

  it('generates bounded low-rumble flame roar buffer', () => {
    const roar = generateFlameRoarSamples(16000);
    let peak = 0;
    for (let i = 0; i < roar.length; i++) {
      peak = Math.max(peak, Math.abs(roar[i]));
    }
    expect(peak).toBeGreaterThan(0.05);
    expect(peak).toBeLessThanOrEqual(1);
  });
});
