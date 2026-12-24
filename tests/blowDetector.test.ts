import { describe, expect, it, vi } from 'vitest';
import {
  MicrophoneBlowDetector,
  advanceBlowProgress,
  computeBlowIntensity,
} from '../src/audio/blowDetector';

describe('computeBlowIntensity', () => {
  const sampleRate = 48000;
  const fftSize = 1024;
  const binHz = sampleRate / fftSize;

  it('returns 0 for silence', () => {
    const bins = new Uint8Array(512);
    expect(computeBlowIntensity(bins, sampleRate, fftSize)).toBe(0);
  });

  it('rejects a narrow single-tone whistle/speech fundamental spike', () => {
    const bins = new Uint8Array(512);
    const spikeBin = Math.round(440 / binHz);
    bins[spikeBin] = 220;
    bins[spikeBin + 1] = 160;
    expect(computeBlowIntensity(bins, sampleRate, fftSize)).toBe(0);
  });

  it('detects sustained broadband low-mid blowing breath turbulence', () => {
    const bins = new Uint8Array(512);
    const start = Math.floor(120 / binHz);
    const end = Math.ceil(900 / binHz);
    for (let i = start; i <= end; i++) {
      bins[i] = 135;
    }
    const score = computeBlowIntensity(bins, sampleRate, fftSize);
    expect(score).toBeGreaterThan(0.6);
    expect(score).toBeLessThanOrEqual(1);
  });

  it('detects phone-distance blowing with upper-mid air rush above ambient floor', () => {
    const bins = new Uint8Array(512);
    const lowStart = Math.floor(100 / binHz);
    const midEnd = Math.ceil(3000 / binHz);
    for (let i = lowStart; i <= midEnd; i++) {
      bins[i] = i < Math.floor(1150 / binHz) ? 48 : 62;
    }
    const score = computeBlowIntensity(bins, sampleRate, fftSize, 16);
    expect(score).toBeGreaterThan(0.5);
    expect(score).toBeLessThanOrEqual(1);
  });

  it('detects soft/gentle mouth blowing at comfortable mobile holding distance', () => {
    const bins = new Uint8Array(512);
    const lowStart = Math.floor(100 / binHz);
    const midEnd = Math.ceil(2800 / binHz);
    for (let i = lowStart; i <= midEnd; i++) {
      bins[i] = i < Math.floor(1150 / binHz) ? 26 : 34;
    }
    const score = computeBlowIntensity(bins, sampleRate, fftSize, 10);
    expect(score).toBeGreaterThan(0.22);
    expect(score).toBeLessThanOrEqual(1);
  });

  it('detects very gentle mouth blowing at relaxed phone-holding distance (~25cm)', () => {
    const bins = new Uint8Array(512);
    const lowStart = Math.floor(120 / binHz);
    const midEnd = Math.ceil(4200 / binHz);
    for (let i = lowStart; i <= midEnd; i++) {
      bins[i] = i < Math.floor(1150 / binHz) ? 18 : 22;
    }
    const score = computeBlowIntensity(bins, sampleRate, fftSize, 10);
    expect(score).toBeGreaterThan(0.2);
    expect(score).toBeLessThanOrEqual(1);
  });

  it('ignores steady room background or fan hum below calibrated ambient floor', () => {
    const bins = new Uint8Array(512);
    bins.fill(58);
    expect(computeBlowIntensity(bins, sampleRate, fftSize, 62)).toBe(0);
  });
});

describe('advanceBlowProgress', () => {
  it('progressively extinguishes all 5 candles under steady blowing', () => {
    let progress = 0;
    let last = advanceBlowProgress(0, 0.85, 0.05, 5);
    for (let step = 0; step < 30; step++) {
      last = advanceBlowProgress(progress, 0.85, 0.05, 5);
      progress = last.progress;
    }
    expect(last.completed).toBe(true);
    expect(last.candlesExtinguished).toBe(5);
  });

  it('gently decays partial progress when user pauses blowing', () => {
    const after = advanceBlowProgress(0.5, 0, 0.1, 5);
    expect(after.progress).toBeLessThan(0.5);
    expect(after.completed).toBe(false);
  });
});

describe('MicrophoneBlowDetector iOS fallback & retry resilience', () => {
  it('falls back to plain { audio: true } if strict audio constraints fail', async () => {
    const mockStop = vi.fn();
    const mockStream = { getTracks: () => [{ stop: mockStop }] } as unknown as MediaStream;
    const getUserMedia = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('Overconstrained'), { name: 'OverconstrainedError' }))
      .mockResolvedValueOnce(mockStream);

    const mockAnalyser = {
      fftSize: 1024,
      smoothingTimeConstant: 0.42,
      frequencyBinCount: 512,
      getByteFrequencyData: vi.fn(),
    };
    class MockAudioContext {
      state = 'running';
      sampleRate = 48000;
      resume = vi.fn().mockResolvedValue(undefined);
      close = vi.fn().mockResolvedValue(undefined);
      createMediaStreamSource = vi.fn().mockReturnValue({ connect: vi.fn() });
      createAnalyser = vi.fn().mockReturnValue(mockAnalyser);
    }

    const origWindow = globalThis.window;
    const origNav = globalThis.navigator;
    Object.defineProperty(globalThis, 'window', {
      value: { AudioContext: MockAudioContext, setTimeout: globalThis.setTimeout },
      configurable: true,
    });
    Object.defineProperty(globalThis, 'navigator', {
      value: { mediaDevices: { getUserMedia } },
      configurable: true,
    });

    try {
      const detector = new MicrophoneBlowDetector();
      const status = await detector.start();
      expect(status).toBe('listening');
      expect(getUserMedia).toHaveBeenCalledTimes(2);
      expect(getUserMedia).toHaveBeenNthCalledWith(2, { audio: true });
      detector.stop();
      expect(mockStop).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(globalThis, 'window', { value: origWindow, configurable: true });
      Object.defineProperty(globalThis, 'navigator', { value: origNav, configurable: true });
    }
  });
});
