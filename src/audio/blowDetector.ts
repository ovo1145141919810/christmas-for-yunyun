export type BlowDetectorStatus = 'idle' | 'listening' | 'denied' | 'unsupported' | 'completed';

/**
 * Pure spectral blow detector: distinguishes sustained broadband breath/wind turbulence
 * (100Hz - 950Hz wide energy spread) from silence or narrow tonal noise.
 * Returns normalized blow intensity in [0, 1].
 */
export function computeBlowIntensity(
  freqBins: Uint8Array,
  sampleRate = 48000,
  fftSize = 1024,
): number {
  if (freqBins.length === 0 || sampleRate <= 0 || fftSize <= 0) return 0;

  const binHz = sampleRate / fftSize;
  const lowStart = Math.max(1, Math.floor(100 / binHz));
  const lowEnd = Math.min(freqBins.length - 1, Math.ceil(950 / binHz));
  const highStart = Math.min(freqBins.length - 1, Math.floor(1400 / binHz));
  const highEnd = Math.min(freqBins.length - 1, Math.ceil(4200 / binHz));

  if (lowEnd <= lowStart) return 0;

  let lowSum = 0;
  let lowCount = 0;
  let activeBins = 0;
  let maxBin = 0;

  for (let i = lowStart; i <= lowEnd; i++) {
    const v = freqBins[i];
    lowSum += v;
    lowCount += 1;
    if (v > 52) activeBins += 1;
    if (v > maxBin) maxBin = v;
  }

  let highSum = 0;
  let highCount = 0;
  for (let i = highStart; i <= highEnd; i++) {
    highSum += freqBins[i];
    highCount += 1;
  }

  const lowMean = lowSum / Math.max(1, lowCount);
  const highMean = highCount > 0 ? highSum / highCount : 0;
  const spreadRatio = activeBins / Math.max(1, lowCount);
  // Tonal whistle / single pitch has lowMean << maxBin and narrow spreadRatio.
  // Real breath blowing into a phone mic floods most low-mid bins broadly.
  const flatness = maxBin > 0 ? lowMean / maxBin : 0;

  if (lowMean < 34 || spreadRatio < 0.35 || flatness < 0.32) {
    return 0;
  }

  // Breath is stronger in low-mid turbulence than shrill high frequencies
  const balance = lowMean >= highMean * 0.75 ? 1.0 : 0.45;
  const raw = ((lowMean - 30) / 115) * (0.55 + spreadRatio * 0.45) * balance;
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
  if (blowIntensity > 0.18) {
    next = Math.min(1, currentProgress + blowIntensity * safeDt * 1.05);
  } else {
    // Slowly decay partial progress if user pauses before finishing
    next = Math.max(0, currentProgress - safeDt * 0.12);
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
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtx();
      if (this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume();
      }
      const source = this.audioCtx.createMediaStreamSource(this.stream);
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyser.smoothingTimeConstant = 0.55;
      source.connect(this.analyser);
      this.freqBins = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      this.progress = 0;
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
    const intensity = computeBlowIntensity(
      this.freqBins,
      this.audioCtx.sampleRate,
      this.analyser.fftSize,
    );
    const state = advanceBlowProgress(this.progress, intensity, dt, totalCandles);
    this.progress = state.progress;
    if (state.completed) {
      this.status = 'completed';
      this.stop(false);
    }
    return { intensity, state };
  }

  resetProgress(): void {
    this.progress = 0;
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
