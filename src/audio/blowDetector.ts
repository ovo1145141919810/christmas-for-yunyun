export type BlowDetectorStatus = 'idle' | 'listening' | 'denied' | 'unsupported' | 'completed';

/**
 * Pure spectral blow detector calibrated for real mobile & laptop microphones:
 * distinguishes broadband breath/air turbulence ("呼——", 80Hz - 3400Hz)
 * from silence, steady room ambient hum, or narrow tonal speech/whistles.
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

  let lowSum = 0;
  let lowCount = 0;
  let lowActive = 0;
  let lowMax = 0;

  const floorOffset = Math.max(0, ambientFloor);

  for (let i = lowStart; i <= lowEnd; i++) {
    const v = Math.max(0, freqBins[i] - floorOffset);
    lowSum += v;
    lowCount += 1;
    if (v > 22) lowActive += 1;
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
    if (v > 18) midActive += 1;
    if (v > midMax) midMax = v;
  }

  const lowMean = lowSum / Math.max(1, lowCount);
  const midMean = midCount > 0 ? midSum / midCount : 0;
  const lowSpread = lowActive / Math.max(1, lowCount);
  const midSpread = midCount > 0 ? midActive / midCount : 0;

  // Broadband breath floods many bins evenly; a single whistle or tonal voice spikes 1-2 bins.
  const lowFlatness = lowMax > 0 ? lowMean / lowMax : 0;
  const midFlatness = midMax > 0 ? midMean / midMax : 0;

  const isLowBreath = lowMean >= 24 && lowSpread >= 0.3 && lowFlatness >= 0.25;
  // Soft "fff/hhh" blowing into an iPhone/laptop mic with hardware high-pass creates strong mid air-rush
  const isAirRushBreath = midMean >= 26 && midSpread >= 0.35 && midFlatness >= 0.28 && lowMean >= 12;

  if (!isLowBreath && !isAirRushBreath) {
    return 0;
  }

  const combinedMean = Math.max(lowMean, midMean * 0.85, lowMean * 0.68 + midMean * 0.52);
  const spreadBoost = 0.65 + Math.max(lowSpread, midSpread) * 0.35;
  const raw = ((combinedMean - 12) / 72) * spreadBoost;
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
  if (blowIntensity > 0.12) {
    next = Math.min(1, currentProgress + blowIntensity * safeDt * 1.18);
  } else {
    // Very gentle decay so pausing between two breaths doesn't feel frustrating
    next = Math.max(0, currentProgress - safeDt * 0.055);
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

    // Silent ~200ms ambient noise-floor calibration right after opening mic
    // (prevents false triggers from fireplace audio, Christmas music, or virtual mics)
    if (this.calibrationFrames < 12) {
      let sum = 0;
      const sampleEnd = Math.min(this.freqBins.length, 76);
      for (let i = 2; i < sampleEnd; i++) sum += this.freqBins[i];
      const frameMean = sum / Math.max(1, sampleEnd - 2);
      this.ambientFloor =
        this.calibrationFrames === 0 ? frameMean : this.ambientFloor * 0.72 + frameMean * 0.28;
      this.calibrationFrames += 1;
      if (this.calibrationFrames >= 12) {
        this.ambientFloor = Math.min(this.ambientFloor * 1.12 + 4, 95);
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
    const state = advanceBlowProgress(this.progress, intensity, dt, totalCandles);
    this.progress = state.progress;
    if (state.completed) {
      this.status = 'completed';
      this.stop(false);
    }
    return { intensity, state };
  }

  syncProgress(progress: number): void {
    this.progress = Math.max(this.progress, Math.min(1, progress));
  }

  resetProgress(): void {
    this.progress = 0;
    this.calibrationFrames = 0;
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
