import { describe, expect, it } from 'vitest';
import { getPlaylist, midiToFreq, normalizeVoiceAmplitude } from '../src/audio/soundEngine';

describe('soundEngine helpers', () => {
  it('converts standard MIDI note A4 (69) to 440Hz', () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 4);
    expect(midiToFreq(81)).toBeCloseTo(880, 4);
  });

  it('provides at least 4 built-in classic Christmas tracks', () => {
    const tracks = getPlaylist();
    expect(tracks.length).toBeGreaterThanOrEqual(4);
    expect(tracks.map((t) => t.id)).toContain('jingle-bells');
    expect(tracks.map((t) => t.id)).toContain('silent-night');
  });

  it('normalizes silent and loud time-domain voice frames into [0, 1]', () => {
    const silence = new Uint8Array(128).fill(128);
    expect(normalizeVoiceAmplitude(silence)).toBe(0);

    const loud = new Uint8Array(128);
    for (let i = 0; i < loud.length; i++) {
      loud[i] = i % 2 === 0 ? 230 : 26;
    }
    const amp = normalizeVoiceAmplitude(loud);
    expect(amp).toBeGreaterThan(0.7);
    expect(amp).toBeLessThanOrEqual(1);
  });
});
