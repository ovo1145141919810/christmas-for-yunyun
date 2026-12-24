import { BUILTIN_SONGS, GIFT_CONFIG } from '../config/themes';
import type { SongEntry } from '../types';

interface NoteStep {
  midi: number; // 0 = rest
  beats: number;
  harmony?: number;
}

const SONG_SCORES: Record<string, { bpm: number; notes: NoteStep[] }> = {
  'jingle-bells': {
    bpm: 138,
    notes: [
      { midi: 76, beats: 1, harmony: 60 },
      { midi: 76, beats: 1 },
      { midi: 76, beats: 2, harmony: 64 },
      { midi: 76, beats: 1, harmony: 60 },
      { midi: 76, beats: 1 },
      { midi: 76, beats: 2, harmony: 67 },
      { midi: 76, beats: 1, harmony: 60 },
      { midi: 79, beats: 1 },
      { midi: 72, beats: 1.5, harmony: 64 },
      { midi: 74, beats: 0.5 },
      { midi: 76, beats: 4, harmony: 60 },
      { midi: 77, beats: 1, harmony: 65 },
      { midi: 77, beats: 1 },
      { midi: 77, beats: 1.5, harmony: 69 },
      { midi: 77, beats: 0.5 },
      { midi: 77, beats: 1, harmony: 64 },
      { midi: 76, beats: 1 },
      { midi: 76, beats: 1, harmony: 60 },
      { midi: 76, beats: 0.5 },
      { midi: 76, beats: 0.5 },
      { midi: 74, beats: 1, harmony: 62 },
      { midi: 74, beats: 1 },
      { midi: 76, beats: 1, harmony: 67 },
      { midi: 74, beats: 1 },
      { midi: 79, beats: 4, harmony: 67 },
    ],
  },
  'silent-night': {
    bpm: 84,
    notes: [
      { midi: 67, beats: 1.5, harmony: 60 },
      { midi: 69, beats: 0.5 },
      { midi: 67, beats: 1 },
      { midi: 64, beats: 3, harmony: 60 },
      { midi: 67, beats: 1.5, harmony: 60 },
      { midi: 69, beats: 0.5 },
      { midi: 67, beats: 1 },
      { midi: 64, beats: 3, harmony: 60 },
      { midi: 74, beats: 2, harmony: 62 },
      { midi: 74, beats: 1 },
      { midi: 71, beats: 3, harmony: 67 },
      { midi: 72, beats: 2, harmony: 64 },
      { midi: 72, beats: 1 },
      { midi: 67, beats: 3, harmony: 60 },
      { midi: 69, beats: 2, harmony: 65 },
      { midi: 69, beats: 1 },
      { midi: 72, beats: 1.5, harmony: 65 },
      { midi: 71, beats: 0.5 },
      { midi: 69, beats: 1 },
      { midi: 67, beats: 1.5, harmony: 64 },
      { midi: 69, beats: 0.5 },
      { midi: 67, beats: 1 },
      { midi: 64, beats: 3, harmony: 60 },
    ],
  },
  'merry-christmas': {
    bpm: 132,
    notes: [
      { midi: 67, beats: 1 },
      { midi: 72, beats: 1, harmony: 60 },
      { midi: 72, beats: 0.5 },
      { midi: 74, beats: 0.5 },
      { midi: 72, beats: 0.5 },
      { midi: 71, beats: 0.5 },
      { midi: 69, beats: 1, harmony: 65 },
      { midi: 69, beats: 1 },
      { midi: 69, beats: 1 },
      { midi: 74, beats: 1, harmony: 62 },
      { midi: 74, beats: 0.5 },
      { midi: 76, beats: 0.5 },
      { midi: 74, beats: 0.5 },
      { midi: 72, beats: 0.5 },
      { midi: 71, beats: 1, harmony: 67 },
      { midi: 67, beats: 1 },
      { midi: 67, beats: 1 },
      { midi: 76, beats: 1, harmony: 64 },
      { midi: 76, beats: 0.5 },
      { midi: 77, beats: 0.5 },
      { midi: 76, beats: 0.5 },
      { midi: 74, beats: 0.5 },
      { midi: 72, beats: 1, harmony: 65 },
      { midi: 69, beats: 1 },
      { midi: 67, beats: 0.5 },
      { midi: 67, beats: 0.5 },
      { midi: 69, beats: 1, harmony: 62 },
      { midi: 74, beats: 1, harmony: 67 },
      { midi: 71, beats: 1 },
      { midi: 72, beats: 3, harmony: 60 },
    ],
  },
  'deck-the-halls': {
    bpm: 126,
    notes: [
      { midi: 79, beats: 1.5, harmony: 60 },
      { midi: 77, beats: 0.5 },
      { midi: 76, beats: 1, harmony: 64 },
      { midi: 74, beats: 1 },
      { midi: 72, beats: 1, harmony: 60 },
      { midi: 74, beats: 1 },
      { midi: 76, beats: 1, harmony: 64 },
      { midi: 72, beats: 1 },
      { midi: 74, beats: 0.5, harmony: 67 },
      { midi: 76, beats: 0.5 },
      { midi: 77, beats: 0.5 },
      { midi: 74, beats: 0.5 },
      { midi: 76, beats: 1.5, harmony: 64 },
      { midi: 74, beats: 0.5 },
      { midi: 72, beats: 1, harmony: 60 },
      { midi: 71, beats: 1, harmony: 67 },
      { midi: 72, beats: 2, harmony: 60 },
    ],
  },
};

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function getPlaylist(): SongEntry[] {
  return GIFT_CONFIG.customSongs.length > 0 ? GIFT_CONFIG.customSongs : BUILTIN_SONGS;
}

export function normalizeVoiceAmplitude(timeDomainBytes: Uint8Array): number {
  if (timeDomainBytes.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < timeDomainBytes.length; i++) {
    const centered = (timeDomainBytes[i] - 128) / 128;
    sumSq += centered * centered;
  }
  const rms = Math.sqrt(sumSq / timeDomainBytes.length);
  return Math.max(0, Math.min(1, rms * 3.8));
}

export class ChristmasSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  // Fireplace ambience
  private fireGain: GainNode | null = null;
  private fireFilter: BiquadFilterNode | null = null;
  private firePlaying = false;
  private fireLevel = 0.72;
  private crackleTimer: number | null = null;

  // Speaker music
  private playlist: SongEntry[] = getPlaylist();
  private songIndex = 0;
  private musicPlaying = false;
  private musicDucked = false;
  private noteIndex = 0;
  private seqTimer: number | null = null;
  private mp3Audio: HTMLAudioElement | null = null;
  private mp3SourceNode: MediaElementAudioSourceNode | null = null;
  private mp3GainNode: GainNode | null = null;
  private mp3PlaybackStarted = false;
  private micSilenced = false;
  private micMuteTimer: number | null = null;
  private micRestoreTimer: number | null = null;

  // Fairy voice player
  private voiceAudio: HTMLAudioElement | null = null;
  private voiceAnalyser: AnalyserNode | null = null;
  private voiceBytes: Uint8Array<ArrayBuffer> | null = null;
  private voiceSourceNode: MediaElementAudioSourceNode | null = null;
  private fairySpeaking = false;
  private fallbackSpeechTimer: number | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    // NOTE: Never set navigator.audioSession.type = 'playback' on iOS!
    // 'playback' disables iOS microphone capture (getUserMedia); leave Safari at default 'auto'.
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.72;
      this.masterGain.connect(this.ctx.destination);
      this.ctx.onstatechange = () => {
        if (this.ctx?.state === 'running' && this.musicPlaying && !this.mp3Audio && this.seqTimer === null) {
          this.runSequencerStep();
        }
      };
    }
    if (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Softly ducks music volume while fairy speaks */
  setMusicDuck(ducked: boolean): void {
    this.musicDucked = ducked;
    this.applyMp3Gain();
  }

  /**
   * Completely silences background music while the microphone is open (preventing iOS
   * PlayAndRecord voice-call loudness spikes & tinny mono audio distortion), then smoothly
   * fades back to crisp hi-fi stereo once the mic releases and iOS exits PlayAndRecord.
   */
  setMicSilence(silenced: boolean, restoreDelayMs = 380): void {
    if (this.micMuteTimer !== null) {
      window.clearTimeout(this.micMuteTimer);
      this.micMuteTimer = null;
    }
    if (this.micRestoreTimer !== null) {
      window.clearTimeout(this.micRestoreTimer);
      this.micRestoreTimer = null;
    }

    if (silenced) {
      this.micSilenced = true;
      if (this.mp3GainNode && this.ctx) {
        const now = this.ctx.currentTime;
        this.mp3GainNode.gain.cancelScheduledValues(now);
        this.mp3GainNode.gain.setTargetAtTime(0, now, 0.02);
      } else if (this.mp3Audio) {
        this.mp3Audio.volume = 0;
      }
      if (this.mp3Audio) {
        this.mp3Audio.muted = true;
      }
      return;
    }

    const restore = (): void => {
      this.micRestoreTimer = null;
      this.micSilenced = false;
      if (this.ctx && (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted')) {
        void this.ctx.resume().catch(() => {});
      }
      if (this.mp3Audio) {
        this.mp3Audio.muted = false;
        if (this.musicPlaying && this.mp3Audio.paused) {
          void this.mp3Audio.play().catch(() => {});
        }
      }
      this.applyMp3Gain(0.32);
    };

    if (restoreDelayMs <= 0) {
      restore();
    } else {
      this.micRestoreTimer = window.setTimeout(restore, restoreDelayMs);
    }
  }

  private applyMp3Gain(timeConstant = 0.14): void {
    const target = this.micSilenced ? 0 : this.fairySpeaking || this.musicDucked ? 0.18 : 0.78;
    if (this.mp3GainNode && this.ctx) {
      const now = this.ctx.currentTime;
      this.mp3GainNode.gain.cancelScheduledValues(now);
      this.mp3GainNode.gain.setTargetAtTime(target, now, timeConstant);
    } else if (this.mp3Audio) {
      this.mp3Audio.volume = target;
    }
  }

  unlock(): void {
    const ctx = this.ensureContext();

    if (ctx) {
      // Synchronous 1-sample silent buffer kickstart forces iOS Safari WebKit to unlock AudioContext immediately
      if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
        try {
          const silent = ctx.createBuffer(1, 1, 22050);
          const src = ctx.createBufferSource();
          src.buffer = silent;
          src.connect(ctx.destination);
          src.start(0);
        } catch {
          // Ignore if context forbids buffer creation before resume
        }
        void ctx
          .resume()
          .then(() => {
            if (this.musicPlaying && !this.mp3Audio && this.seqTimer === null && ctx.state === 'running') {
              this.runSequencerStep();
            }
          })
          .catch(() => {});
      } else if (ctx.state === 'running' && this.musicPlaying && !this.mp3Audio && this.seqTimer === null) {
        this.runSequencerStep();
      }
    }

    if (this.musicPlaying && this.mp3Audio && (this.mp3Audio.paused || !this.mp3PlaybackStarted)) {
      this.applyMp3Gain();
      void this.mp3Audio
        .play()
        .then(() => {
          this.mp3PlaybackStarted = true;
        })
        .catch(() => {});
    }
  }

  isAudioUnlocked(): boolean {
    if (this.mp3Audio) {
      return this.mp3PlaybackStarted && !this.mp3Audio.paused;
    }
    return !!this.ctx && this.ctx.state === 'running';
  }

  getCurrentSong(): SongEntry {
    return this.playlist[this.songIndex] ?? BUILTIN_SONGS[0];
  }

  isMusicPlaying(): boolean {
    return this.musicPlaying;
  }

  isFireSoundPlaying(): boolean {
    return this.firePlaying;
  }

  isFairySpeaking(): boolean {
    return this.fairySpeaking;
  }

  // ============== SPEAKER / CHRISTMAS SONGS ==============
  toggleSpeakerMusic(): boolean {
    if (this.musicPlaying) {
      this.stopSpeakerMusic();
      return false;
    }
    this.startSpeakerMusic();
    return true;
  }

  nextSong(): SongEntry {
    this.songIndex = (this.songIndex + 1) % this.playlist.length;
    this.noteIndex = 0;
    if (this.musicPlaying) {
      this.stopSpeakerMusic();
      this.startSpeakerMusic();
    } else {
      this.startSpeakerMusic();
    }
    return this.getCurrentSong();
  }

  startSpeakerMusic(): void {
    const ctx = this.ensureContext();
    this.stopSpeakerMusic();
    this.musicPlaying = true;
    const song = this.getCurrentSong();

    if (song.mp3Url) {
      const audio = new Audio(song.mp3Url);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = this.fairySpeaking || this.musicDucked ? 0.18 : 0.78;
      (audio as unknown as { playsInline?: boolean }).playsInline = true;
      this.mp3Audio = audio;
      this.mp3PlaybackStarted = false;

      // Route through Web Audio GainNode when available so volume ducking works even on iOS Safari
      if (ctx && typeof ctx.createMediaElementSource === 'function') {
        try {
          const srcNode = ctx.createMediaElementSource(audio);
          const gainNode = ctx.createGain();
          gainNode.gain.value = this.fairySpeaking || this.musicDucked ? 0.18 : 0.78;
          srcNode.connect(gainNode).connect(ctx.destination);
          this.mp3SourceNode = srcNode;
          this.mp3GainNode = gainNode;
          audio.volume = 1;
        } catch {
          this.mp3SourceNode = null;
          this.mp3GainNode = null;
        }
      }

      audio.addEventListener('playing', () => {
        if (this.mp3Audio === audio) {
          this.mp3PlaybackStarted = true;
        }
      });

      // Only fall back to synthesized melodies if the audio file genuinely failed to load (NOT autoplay block!)
      audio.addEventListener('error', () => {
        if (this.mp3Audio !== audio || !this.musicPlaying) return;
        this.teardownMp3Nodes();
        if (ctx && ctx.state === 'running') this.runSequencerStep();
      });

      void audio
        .play()
        .then(() => {
          if (this.mp3Audio === audio) {
            this.mp3PlaybackStarted = true;
          }
        })
        .catch(() => {
          // Autoplay blocked before first gesture (iOS Safari / Chrome / WeChat):
          // Keep mp3Audio ready so unlock() plays the real MP3 immediately on first tap!
        });
      return;
    }

    if (ctx) {
      this.noteIndex = 0;
      if (ctx.state === 'running') {
        this.runSequencerStep();
      } else {
        this.unlock();
      }
    }
  }

  private teardownMp3Nodes(): void {
    this.mp3PlaybackStarted = false;
    if (this.mp3SourceNode) {
      try {
        this.mp3SourceNode.disconnect();
      } catch {
        // ignore
      }
      this.mp3SourceNode = null;
    }
    if (this.mp3GainNode) {
      try {
        this.mp3GainNode.disconnect();
      } catch {
        // ignore
      }
      this.mp3GainNode = null;
    }
    if (this.mp3Audio) {
      this.mp3Audio.pause();
      this.mp3Audio.currentTime = 0;
      this.mp3Audio = null;
    }
  }

  stopSpeakerMusic(): void {
    this.musicPlaying = false;
    if (this.seqTimer !== null) {
      window.clearTimeout(this.seqTimer);
      this.seqTimer = null;
    }
    this.teardownMp3Nodes();
  }

  private runSequencerStep(): void {
    if (!this.musicPlaying) return;
    // Wait cleanly for mobile browser autoplay unlock instead of scheduling silent notes
    if (!this.ctx || this.ctx.state !== 'running') {
      this.seqTimer = null;
      return;
    }
    const song = this.getCurrentSong();
    const score = SONG_SCORES[song.id] ?? SONG_SCORES['jingle-bells'];
    const step = score.notes[this.noteIndex % score.notes.length];
    this.noteIndex = (this.noteIndex + 1) % score.notes.length;

    const beatSec = 60 / score.bpm;
    const dur = step.beats * beatSec;

    // Duck music slightly while fairy speaks; mute completely while mic is open
    const gainScale = this.micSilenced ? 0 : this.fairySpeaking || this.musicDucked ? 0.22 : 1.0;
    if (step.midi > 0) {
      this.playWarmCelesta(midiToFreq(step.midi), dur * 1.15, 0.16 * gainScale);
    }
    if (step.harmony && step.harmony > 0) {
      this.playWarmPad(midiToFreq(step.harmony), dur * 1.4, 0.065 * gainScale);
    }

    this.seqTimer = window.setTimeout(() => this.runSequencerStep(), dur * 1000);
  }

  private playWarmCelesta(freq: number, dur: number, volume: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);

    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.exponentialRampToValueAtTime(volume, now + 0.018);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.25, dur));

    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.exponentialRampToValueAtTime(volume * 0.25, now + 0.01);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.18, dur * 0.55));

    osc1.connect(g1).connect(this.masterGain);
    osc2.connect(g2).connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + Math.max(0.3, dur) + 0.05);
    osc2.stop(now + Math.max(0.25, dur) + 0.05);
  }

  private playWarmPad(freq: number, dur: number, volume: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.4, dur));
    osc.connect(filter).connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + Math.max(0.45, dur) + 0.05);
  }

  // ============== FAIRY VOICE PLAYBACK WITH REAL-TIME LIP-SYNC ==============
  async playFairyVoice(onEnded: () => void): Promise<'recording' | 'fallback'> {
    const ctx = this.ensureContext();
    this.stopFairyVoice();
    this.fairySpeaking = true;
    this.applyMp3Gain();

    // Try loading user's recording files (.mp3 / .m4a / .wav) when enabled
    if (GIFT_CONFIG.fairyVoiceEnabled) {
      for (const url of GIFT_CONFIG.fairyVoiceUrls) {
        try {
          const res = await fetch(url, { method: 'HEAD' });
          const contentType = (res.headers.get('content-type') || '').toLowerCase();
          // Guard against SPA/GitHub-Pages HTML fallback returning 200 text/html for absent files
          if (!res.ok || (!contentType.startsWith('audio/') && !contentType.includes('octet-stream'))) {
            continue;
          }

          const audio = new Audio(url);
          audio.crossOrigin = 'anonymous';
          this.voiceAudio = audio;

          if (ctx && this.masterGain) {
            this.voiceSourceNode = ctx.createMediaElementSource(audio);
            this.voiceAnalyser = ctx.createAnalyser();
            this.voiceAnalyser.fftSize = 256;
            this.voiceBytes = new Uint8Array(new ArrayBuffer(this.voiceAnalyser.fftSize));
            this.voiceSourceNode.connect(this.voiceAnalyser);
            this.voiceAnalyser.connect(this.masterGain);
          }

          audio.onended = () => {
            this.fairySpeaking = false;
            this.applyMp3Gain();
            onEnded();
          };
          await audio.play();
          return 'recording';
        } catch {
          // Try next candidate or gracefully fall back
        }
      }
    }

    // Graceful fallback when user hasn't dropped their recording yet:
    // Play our celebratory blessing fanfare and keep lip-sync animation alive for subtitle reading
    this.playBlessingFanfare();
    this.fallbackSpeechTimer = window.setTimeout(() => {
      this.fairySpeaking = false;
      this.applyMp3Gain();
      onEnded();
    }, 6200);
    return 'fallback';
  }

  stopFairyVoice(): void {
    this.fairySpeaking = false;
    this.applyMp3Gain();
    if (this.fallbackSpeechTimer !== null) {
      window.clearTimeout(this.fallbackSpeechTimer);
      this.fallbackSpeechTimer = null;
    }
    if (this.voiceAudio) {
      this.voiceAudio.pause();
      this.voiceAudio.currentTime = 0;
      this.voiceAudio = null;
    }
    if (this.voiceSourceNode) {
      try {
        this.voiceSourceNode.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.voiceSourceNode = null;
    }
    this.voiceAnalyser = null;
    this.voiceBytes = null;
  }

  getVoiceAmplitude(): number {
    if (!this.fairySpeaking) return 0;
    if (this.voiceAnalyser && this.voiceBytes) {
      this.voiceAnalyser.getByteTimeDomainData(this.voiceBytes);
      return normalizeVoiceAmplitude(this.voiceBytes);
    }
    return 0; // FairyActor synthesizes gentle lip-sync motion when speaking in fallback mode
  }

  // ============== FIREPLACE CRACKLE AMBIENCE ==============
  toggleFireSound(): boolean {
    if (this.firePlaying) {
      this.stopFireSound();
      return false;
    }
    this.startFireSound();
    return true;
  }

  setFireLevel(level: number): void {
    this.fireLevel = Math.max(0, Math.min(1, level));
    if (this.fireGain && this.ctx) {
      this.fireGain.gain.setTargetAtTime(this.fireLevel * 0.16, this.ctx.currentTime, 0.12);
    }
    if (this.fireFilter && this.ctx) {
      this.fireFilter.frequency.setTargetAtTime(140 + this.fireLevel * 180, this.ctx.currentTime, 0.15);
    }
  }

  private startFireSound(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.firePlaying = true;

    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.025 * white) / 1.025;
      data[i] = last * 2.8;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 140 + this.fireLevel * 180;
    this.fireFilter = filter;

    const gain = ctx.createGain();
    gain.gain.value = this.fireLevel * 0.16;
    this.fireGain = gain;

    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start();
    (gain as unknown as { _src?: AudioBufferSourceNode })._src = src;

    this.crackleTimer = window.setInterval(() => {
      if (!this.firePlaying || this.fireLevel < 0.08) return;
      if (Math.random() < 0.35 + this.fireLevel * 0.35) {
        this.playWoodPop();
      }
    }, 340);
  }

  private stopFireSound(): void {
    this.firePlaying = false;
    if (this.crackleTimer !== null) {
      window.clearInterval(this.crackleTimer);
      this.crackleTimer = null;
    }
    if (this.fireGain) {
      const src = (this.fireGain as unknown as { _src?: AudioBufferSourceNode })._src;
      if (src) {
        try {
          src.stop();
        } catch {
          // ignore
        }
      }
      this.fireGain.disconnect();
      this.fireGain = null;
      this.fireFilter = null;
    }
  }

  private playWoodPop(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(900 + Math.random() * 1400, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.035);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.05 * this.fireLevel, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  // ============== INTERACTIVE SOUND EFFECTS ==============
  playBowBurstSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [72, 76, 79, 84, 88, 91, 96];
    notes.forEach((m, idx) => {
      window.setTimeout(() => this.playWarmCelesta(midiToFreq(m), 0.75, 0.14), idx * 42);
    });
  }

  playFairySparkleChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [76, 79, 83, 88, 91, 95, 91, 88];
    notes.forEach((m, idx) => {
      window.setTimeout(() => this.playWarmCelesta(midiToFreq(m), 1.1, 0.13), idx * 95);
    });
  }

  /** Warm magical wish-granted blessing fanfare played when all 5 cake candles are blown out */
  playBlessingFanfare(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const arpeggio = [
      { midi: 72, harmony: 60, t: 0 },
      { midi: 76, harmony: 64, t: 110 },
      { midi: 79, harmony: 67, t: 220 },
      { midi: 84, harmony: 72, t: 340 },
      { midi: 88, harmony: 76, t: 480 },
      { midi: 91, harmony: 79, t: 620 },
      { midi: 96, harmony: 72, t: 780 },
    ];
    for (const step of arpeggio) {
      window.setTimeout(() => {
        this.playWarmCelesta(midiToFreq(step.midi), 1.35, 0.15);
        this.playWarmPad(midiToFreq(step.harmony), 1.5, 0.055);
      }, step.t);
    }
  }

  playPuffSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.24);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 520;
    filt.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(filt).connect(g).connect(this.masterGain);
    src.start(now);
  }

  playBellSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playWarmCelesta(1174.66, 1.4, 0.16);
    window.setTimeout(() => this.playWarmCelesta(987.77, 1.4, 0.14), 110);
  }

  playCuteChime(midi = 84): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playWarmCelesta(midiToFreq(midi), 0.55, 0.15);
    window.setTimeout(() => this.playWarmCelesta(midiToFreq(midi + 4), 0.65, 0.12), 75);
  }

  playPurrSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 26;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 140;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
    osc.connect(filter).connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.2);
  }

  playFireworkLaunchSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.28);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const p = i / len;
      data[i] = (Math.random() * 2 - 1) * Math.sin(p * Math.PI) * (0.4 + 0.6 * p);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(650, now);
    filt.frequency.exponentialRampToValueAtTime(2400, now + 0.26);
    filt.Q.value = 3.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.28);
    src.connect(filt).connect(g).connect(this.masterGain);
    src.start(now);
  }

  playFireworkBurstSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Warm distant sky thump
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145 + Math.random() * 45, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.24);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.16, now);
    subGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.28);
    sub.connect(subGain).connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.3);

    // Sparkling crackle tail
    const len = Math.floor(ctx.sampleRate * 0.52);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const p = i / len;
      const env = Math.pow(1 - p, 2.2);
      const crackle = Math.random() < 0.08 ? 2.4 : 0.65;
      data[i] = (Math.random() * 2 - 1) * env * crackle;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 2600 + Math.random() * 1100;
    hp.Q.value = 0.9;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.14, now);
    nGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.52);
    src.connect(hp).connect(nGain).connect(this.masterGain);
    src.start(now);
  }

  playSnowletterStarChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const chord = [72, 79, 84, 88, 91, 96];
    chord.forEach((m, idx) => {
      window.setTimeout(() => this.playWarmCelesta(midiToFreq(m), 1.8, 0.12), idx * 75);
    });
  }
}
