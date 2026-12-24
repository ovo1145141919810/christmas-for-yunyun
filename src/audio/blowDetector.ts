export type BlowDetectorStatus = 'idle' | 'listening' | 'denied' | 'unsupported' | 'completed';

/**
 * Pure spectral blow detector calibrated for real mobile (iPhone/Android) & laptop microphones:
 * distinguishes genuine close-range mouth blowing ("呼——", broadband diaphragm wind turbulence
 * & air rush across 80Hz - 3400Hz) from silence, steady room/fan noise, or narrow tonal speech/whistles.
 * Returns normalized blow intensity in [0, 1].
 */
export function computeBlowIntensity(
  freqBins: Uint8Array,
  sampleRate = 48000,
  fftSize = 1024,
  ambientFloor = 0,
): number {
  if (freqBins.length === 0 || sampleRate <= 0 || fftSize <= 0) return 0;

  const binHz = sampleRate / fftSize;
  const lowStart = Math.max(1, Math.floor(80 / binHz));
  const lowEnd = Math.min(freqBins.length - 1, Math.ceil(1150 / binHz));
  const midStart = Math.min(freqBins.length - 1, Math.floor(1150 / binHz));
  const midEnd = Math.min(freqBins.length - 1, Math.ceil(4600 / binHz));

  if (lowEnd <= lowStart) return 0;

  const floorOffset = Math.max(0, ambientFloor);

  let lowSum = 0;
  let lowCount = 0;
  let lowActive = 0;
  let lowMax = 0;

  for (let i = lowStart; i <= lowEnd; i++) {
    const v = Math.max(0, freqBins[i] - floorOffset);
    lowSum += v;
    lowCount += 1;
    if (v >= 6) lowActive += 1;
    if (v > lowMax) lowMax = v;
  }

  let midSum = 0;
  let midCount = 0;
  let midActive = 0;
  let midMax = 0;
  for (let i = midStart; i <= midEnd; i++) {
    const v = Math.max(0, freqBins[i] - floorOffset);
    midSum += v;
    midCount += 1;
    if (v >= 6) midActive += 1;
    if (v > midMax) midMax = v;
  }

  const lowMean = lowSum / Math.max(1, lowCount);
  const midMean = midCount > 0 ? midSum / midCount : 0;
  const lowSpread = lowActive / Math.max(1, lowCount);
  const midSpread = midCount > 0 ? midActive / midCount : 0;

  // Broadband breath fills many bins evenly; speech/whistles spike narrow harmonics.
  const lowFlatness = lowMax > 0 ? lowMean / lowMax : 0;
  const midFlatness = midMax > 0 ? midMean / midMax : 0;

  // Close/medium mouth blowing hits the mic capsule with broad low-mid wind energy
  const isWindBreath =
    lowMean >= 7.5 &&
    lowSpread >= 0.22 &&
    lowFlatness >= 0.22 &&
    lowMean >= midMean * 0.4;

  // Gentle normal-distance phone blowing produces soft broadband air hiss across 1.1kHz - 4.6kHz
  const isAirRushBreath =
    midMean >= 7.5 &&
    midSpread >= 0.22 &&
    midFlatness >= 0.22 &&
    (lowMean >= 4.0 || midMean >= 9.0);

  if (!isWindBreath && !isAirRushBreath) {
    return 0;
  }

  const combinedMean = Math.max(lowMean, midMean * 0.9, lowMean * 0.72 + midMean * 0.5);
  const spreadBoost = 0.74 + Math.max(lowSpread, midSpread) * 0.26;
  const raw = ((combinedMean - 4.5) / 26) * spreadBoost;
  return Math.max(0, Math.min(1, raw));
}

export interface BlowProgressState {
  progress: number;
  candlesExtinguished: number;
  completed: boolean;
}

/**
 * Pure progress integrator for blowing out N candles smoothly.
 */
export function advanceBlowProgress(
  currentProgress: number,
  blowIntensity: number,
  dt: number,
  totalCandles = 5,
): BlowProgressState {
  const safeDt = Math.min(Math.max(dt, 0), 0.1);
  let next = currentProgress;
  if (blowIntensity > 0.04) {
    next = Math.min(1, currentProgress + blowIntensity * safeDt * 2.95);
  } else {
    next = Math.max(0, currentProgress - safeDt * 0.018);
  }
  const candlesExtinguished = Math.min(totalCandles, Math.floor(next * totalCandles + 0.0001));
  return {
    progress: next,
    candlesExtinguished,
    completed: next >= 0.995,
  };
}

export class MicrophoneBlowDetector {
  status: BlowDetectorStatus = 'idle';
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBins: Uint8Array<ArrayBuffer> | null = null;
  private progress = 0;
  private ambientFloor = 0;
  private calibrationFrames = 0;
  private silentWarmupFrames = 0;
  private startInFlight: Promise<BlowDetectorStatus> | null = null;

  /**
   * Starts microphone breath detection.
   * Must be invoked synchronously inside a trusted `click` gesture on iOS Safari:
   * creates & resumes AudioContext BEFORE awaiting getUserMedia so iOS never suspends the analyser!
   */
  start(): Promise<BlowDetectorStatus> {
    if (this.status === 'listening') return Promise.resolve(this.status);
    if (this.startInFlight) return this.startInFlight;

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      this.status = 'unsupported';
      return Promise.resolve(this.status);
    }

    // Create & unlock AudioContext synchronously inside user click BEFORE async getUserMedia prompt!
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      this.status = 'unsupported';
      return Promise.resolve(this.status);
    }

    // Ensure iOS audioSession is NOT stuck in playback-only mode before requesting mic
    try {
      const nav = navigator as unknown as { audioSession?: { type: string } };
      if (nav.audioSession && nav.audioSession.type === 'playback') {
        nav.audioSession.type = 'auto';
      }
    } catch {
      // Ignore on browsers without audioSession
    }

    let preCreatedCtx: AudioContext | null = null;
    try {
      preCreatedCtx = new AudioCtx();
      if (preCreatedCtx.state === 'suspended') {
        void preCreatedCtx.resume().catch(() => {});
      }
    } catch {
      preCreatedCtx = null;
    }

    const requestStream = async (): Promise<MediaStream> => {
      try {
        return await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
        });
      } catch (err) {
        const name = (err as { name?: string } | null)?.name ?? '';
        // If user explicitly denied permission, don't prompt twice
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
          throw err;
        }
        // Fallback to plain `{ audio: true }` for strict iOS/Android WebViews
        return await navigator.mediaDevices.getUserMedia({ audio: true });
      }
    };

    const run = (async (): Promise<BlowDetectorStatus> => {
      try {
        const stream = await requestStream();
        const ctx = preCreatedCtx ?? new AudioCtx();
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }
        this.stream = stream;
        this.audioCtx = ctx;
        const source = ctx.createMediaStreamSource(stream);
        this.analyser = ctx.createAnalyser();
        this.analyser.fftSize = 1024;
        this.analyser.smoothingTimeConstant = 0.38;
        // Boost low-to-moderate breath dynamic range on mobile mics (-95 dB to -42 dB)
        if ('minDecibels' in this.analyser && 'maxDecibels' in this.analyser) {
          this.analyser.minDecibels = -95;
          this.analyser.maxDecibels = -42;
        }
        source.connect(this.analyser);
        this.freqBins = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
        this.ambientFloor = 0;
        this.calibrationFrames = 0;
        this.silentWarmupFrames = 0;
        this.status = 'listening';
        return this.status;
      } catch {
        if (preCreatedCtx && preCreatedCtx !== this.audioCtx) {
          void preCreatedCtx.close().catch(() => {});
        }
        this.status = 'denied';
        this.stop(false);
        return this.status;
      } finally {
        this.startInFlight = null;
      }
    })();

    this.startInFlight = run;
    return run;
  }

  sample(dt: number, totalCandles = 5): { intensity: number; state: BlowProgressState } {
    if (this.status !== 'listening' || !this.analyser || !this.freqBins || !this.audioCtx) {
      return {
        intensity: 0,
        state: {
          progress: this.progress,
          candlesExtinguished: Math.floor(this.progress * totalCandles),
          completed: this.status === 'completed',
        },
      };
    }

    this.analyser.getByteFrequencyData(this.freqBins);

    const sampleEnd = Math.min(this.freqBins.length, 76);
    let sum = 0;
    let frameMax = 0;
    for (let i = 2; i < sampleEnd; i++) {
      const v = this.freqBins[i];
      sum += v;
      if (v > frameMax) frameMax = v;
    }
    const frameMean = sum / Math.max(1, sampleEnd - 2);

    // Wait for audio hardware driver to finish silent startup before calibrating ambient floor
    if (this.calibrationFrames < 8) {
      if (frameMax <= 3 && this.silentWarmupFrames < 24) {
        this.silentWarmupFrames += 1;
        return {
          intensity: 0,
          state: {
            progress: this.progress,
            candlesExtinguished: Math.floor(this.progress * totalCandles),
            completed: false,
          },
        };
      }
      this.ambientFloor =
        this.calibrationFrames === 0
          ? frameMean
          : Math.max(this.ambientFloor * 0.72 + frameMean * 0.28, frameMean * 0.88);
      this.calibrationFrames += 1;
      if (this.calibrationFrames >= 8) {
        this.ambientFloor = Math.min(this.ambientFloor * 1.03 + 1.5, 112);
      }
      return {
        intensity: 0,
        state: {
          progress: this.progress,
          candlesExtinguished: Math.floor(this.progress * totalCandles),
          completed: false,
        },
      };
    }

    const intensity = computeBlowIntensity(
      this.freqBins,
      this.audioCtx.sampleRate,
      this.analyser.fftSize,
      this.ambientFloor,
    );

    // Gently adapt ambient floor whenever user is not actively blowing
    if (intensity === 0) {
      this.ambientFloor = Math.min(this.ambientFloor * 0.96 + (frameMean * 1.02 + 1.5) * 0.04, 112);
    }

    const state = advanceBlowProgress(this.progress, intensity, dt, totalCandles);
    this.progress = state.progress;
    if (state.completed) {
      this.status = 'completed';
      // Release mic off-frame quickly so iOS exits PlayAndRecord back to hi-fi stereo with zero rAF stall
      window.setTimeout(() => this.stop(false), 40);
    }
    return { intensity, state };
  }

  syncProgress(progress: number): void {
    this.progress = Math.max(this.progress, Math.min(1, progress));
  }

  resetProgress(): void {
    this.progress = 0;
    this.calibrationFrames = 0;
    this.silentWarmupFrames = 0;
    this.ambientFloor = 0;
    if (this.status === 'completed' || this.status === 'denied') {
      this.status = 'idle';
    }
  }

  stop(resetStatus = true): void {
    if (this.stream) {
      for (const track of this.stream.getTracks()) track.stop();
      this.stream = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.analyser = null;
    this.freqBins = null;
    if (resetStatus && this.status === 'listening') {
      this.status = 'idle';
    }
  }
}
