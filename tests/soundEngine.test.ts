import { describe, expect, it, vi } from 'vitest';
import { BUILTIN_SONGS } from '../src/config/themes';
import {
  ChristmasSoundEngine,
  getPlaylist,
  midiToFreq,
  normalizeVoiceAmplitude,
} from '../src/audio/soundEngine';

describe('soundEngine helpers', () => {
  it('converts standard MIDI note A4 (69) to 440Hz', () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 4);
    expect(midiToFreq(81)).toBeCloseTo(880, 4);
  });

  it('uses the custom Ghiblian Magic MP3 track in the gramophone playlist while keeping 4 fallback scores', () => {
    const tracks = getPlaylist();
    expect(tracks.length).toBe(1);
    expect(tracks[0].id).toBe('ghiblian-magic');
    expect(tracks[0].mp3Url).toBe('./audio/gramophone-bg.mp3');

    expect(BUILTIN_SONGS.length).toBeGreaterThanOrEqual(4);
    expect(BUILTIN_SONGS.map((t) => t.id)).toContain('jingle-bells');
    expect(BUILTIN_SONGS.map((t) => t.id)).toContain('silent-night');
  });

  it('preserves custom MP3 audio when initial autoplay is blocked and plays it cleanly on unlock()', async () => {
    const playMock = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('Autoplay blocked'), { name: 'NotAllowedError' }))
      .mockResolvedValueOnce(undefined);
    const pauseMock = vi.fn();

    class MockAudio {
      src: string;
      loop = false;
      preload = '';
      volume = 1;
      paused = true;
      currentTime = 0;
      private listeners: Record<string, Array<() => void>> = {};
      constructor(src: string) {
        this.src = src;
      }
      addEventListener(evt: string, fn: () => void) {
        (this.listeners[evt] ||= []).push(fn);
      }
      play() {
        return playMock().then(() => {
          this.paused = false;
          for (const fn of this.listeners.playing ?? []) fn();
        });
      }
      pause() {
        this.paused = true;
        pauseMock();
      }
    }

    const origAudio = globalThis.Audio;
    Object.defineProperty(globalThis, 'Audio', { value: MockAudio, configurable: true });
    try {
      const engine = new ChristmasSoundEngine();
      engine.startSpeakerMusic();
      await Promise.resolve();
      expect(engine.isMusicPlaying()).toBe(true);
      expect(engine.isAudioUnlocked()).toBe(false);

      engine.unlock();
      await Promise.resolve();
      await Promise.resolve();
      expect(playMock).toHaveBeenCalledTimes(2);
      expect(engine.isAudioUnlocked()).toBe(true);

      engine.stopSpeakerMusic();
      expect(pauseMock).toHaveBeenCalled();
    } finally {
      Object.defineProperty(globalThis, 'Audio', { value: origAudio, configurable: true });
    }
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
