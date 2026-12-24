export type BlowDetectorStatus = 'idle' | 'listening' | 'denied' | 'unsupported' | 'completed';

/**
 * Pure spectral blow detector calibrated for real mobile & laptop microphones:
 * distinguishes genuine close-range mouth blowing ("呼——", strong broadband
 * diaphragm wind turbulence in 80Hz - 1150Hz) from silence, steady room/fan noise,
 * background speakers, or narrow tonal speech/whistles.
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
  const midEnd = Math.min(freqBins.length - 1, Math.ceil(3400 / binHz));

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
    if (v >= 28) lowActive += 1;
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
    if (v > 26) midActive += 1;
    if (v > midMax) midMax = v;
  }

  const lowMean = lowSum / Math.max(1, lowCount);
  const midMean = midCount > 0 ? midSum / midCount : 0;
  const lowSpread = lowActive / Math.max(1, lowCount);
  const midSpread = midCount > 0 ? midActive / midCount : 0;

  // Broadband breath fills many bins evenly; speech/whistles spike narrow harmonics.
  const lowFlatness = lowMax > 0 ? lowMean / lowMax : 0;
  const midFlatness = midMax > 0 ? midMean / midMax : 0;

  // Real mouth blowing hits the mic capsule diaphragm with strong low-mid wind energy
  const isWindBreath =
    lowMean >= 34 &&
    lowSpread >= 0.36 &&
    lowFlatness >= 0.3 &&
    lowMean >= midMean * 0.58;

  // High-pass phone mics still carry broad air rush across both low & mid bands
  const isAirRushBreath =
    lowMean >= 22 &&
    midMean >= 36 &&
    lowSpread >= 0.28 &&
    midSpread >= 0.42 &&
    midFlatness >= 0.32;

  if (!isWindBreath && !isAirRushBreath) {
    return 0;
  }

  const combinedMean = Math.max(lowMean, midMean * 0.85, lowMean * 0.72 + midMean * 0.45);
  const spreadBoost = 0.62 + Math.max(lowSpread, midSpread) * 0.38;
  const raw = ((combinedMean - 24) / 76) * spreadBoost;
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
  if (blowIntensity > 0.14) {
    next = Math.min(1, currentProgress + blowIntensity * safeDt * 1.18);
  } else {
    next = Math.max(0, currentProgress - safeDt * 0.06);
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

  async start(): Promise<BlowDetectorStatus> {
    if (this.status === 'listening') return this.status;
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      this.status = 'unsupported';
      return this.status;
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtx();
      if (this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume();
      }
      const source = this.audioCtx.createMediaStreamSource(this.stream);
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyser.smoothingTimeConstant = 0.45;
      source.connect(this.analyser);
      this.freqBins = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      this.progress = 0;
      this.ambientFloor = 0;
      this.calibrationFrames = 0;
      this.silentWarmupFrames = 0;
      this.status = 'listening';
      return this.status;
    } catch {
      this.status = 'denied';
      this.stop(false);
      return this.status;
    }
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

    // Wait for audio hardware driver to finish silent startup before calibrating ambient floor!
    if (this.calibrationFrames < 18) {
      if (frameMax <= 3 && this.silentWarmupFrames < 45) {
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
          : Math.max(this.ambientFloor * 0.7 + frameMean * 0.3, frameMean * 0.92);
      this.calibrationFrames += 1;
      if (this.calibrationFrames >= 18) {
        this.ambientFloor = Math.min(this.ambientFloor * 1.18 + 6, 135);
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
      this.ambientFloor = Math.min(this.ambientFloor * 0.96 + (frameMean * 1.1 + 4) * 0.04, 135);
    }

    const state = advanceBlowProgress(this.progress, intensity, dt, totalCandles);
    this.progress = state.progress;
    if (state.completed) {
      this.status = 'completed';
      // Defer hardware mic teardown out of requestAnimationFrame to avoid WASAPI/CoreAudio UI stalls
      window.setTimeout(() => this.stop(false), 240);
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
    if (this.status === 'completed') {
      this.status = 'idle';
    }
  }

  stop(resetStatus = true): void {
    if (this.stream) {
      for (const track of this.stream.getTracks()) track.stop();
      this.stream = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
    this.analyser = null;
    this.freqBins = null;
    if (resetStatus && this.status === 'listening') {
      this.status = 'idle';
    }
  }
}
