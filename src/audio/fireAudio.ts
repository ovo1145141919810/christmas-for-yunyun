export interface FireLayerParams {
  roarGain: number;
  roarCutoffHz: number;
  flameBodyGain: number;
  sizzleGain: number;
  crackleRatePerSec: number;
  outdoorWindGain: number;
}

/**
 * Pure intensity curve mapping flame level [0..1] + indoor/outdoor state
 * into physically balanced gain and filter parameters for realistic wood fire.
 */
export function computeFireLayerParams(
  intensity: number,
  enabled: boolean,
  isOutdoor = false,
): FireLayerParams {
  const lvl = Math.max(0, Math.min(1, intensity));
  if (!enabled) {
    return {
      roarGain: 0,
      roarCutoffHz: 140,
      flameBodyGain: 0,
      sizzleGain: 0,
      crackleRatePerSec: 0,
      outdoorWindGain: 0,
    };
  }

  // Outdoors: muffle hearth gently through cabin walls & bring in crisp winter night breeze
  const indoorScale = isOutdoor ? 0.14 : 1.0;
  return {
    roarGain: (0.06 + lvl * 0.28) * indoorScale,
    roarCutoffHz: isOutdoor ? 120 : 125 + lvl * 135,
    flameBodyGain: (0.04 + lvl * 0.19) * indoorScale,
    sizzleGain: (0.045 + lvl * 0.24) * (isOutdoor ? 0.06 : 1.0),
    crackleRatePerSec: isOutdoor ? 0 : 1.2 + lvl * 6.5,
    outdoorWindGain: isOutdoor ? 0.14 : 0.018,
  };
}

/**
 * Generates a realistic continuous resin/sap sizzle & glowing ember audio buffer ("滋滋声").
 * Combines subtle high-frequency hiss with dense power-law micro-sizzle bursts (1-4 ms)
 * so it sounds authentically like burning firewood sap rather than plain white noise.
 */
export function generateSizzleBufferSamples(
  length: number,
  sampleRate: number,
  rng: () => number = Math.random,
): Float32Array {
  const out = new Float32Array(length);
  let prevWhite = 0;

  // Fine high-passed continuous hiss floor
  for (let i = 0; i < length; i++) {
    const w = rng() * 2 - 1;
    // Simple 1-pole high-pass difference accentuates crisp sizzle texture
    const hp = w - 0.82 * prevWhite;
    prevWhite = w;
    out[i] = hp * 0.14;
  }

  // Embed dense organic micro-sizzle & sap-fizz bursts (~48 bursts per second)
  const durationSec = length / Math.max(1, sampleRate);
  const burstCount = Math.max(12, Math.floor(durationSec * 48));

  for (let b = 0; b < burstCount; b++) {
    const start = Math.floor(rng() * (length - 400));
    // Heavy-tailed amplitude: mostly subtle fizz, occasional crisp sizzling snap
    const amp = 0.18 + Math.pow(rng(), 3.2) * 0.82;
    const burstLen = Math.floor(sampleRate * (0.0014 + rng() * 0.0042));
    const decay = 3.5 + rng() * 4.5;
    let lp = 0;

    for (let k = 0; k < burstLen && start + k < length; k++) {
      const env = Math.exp((-k / Math.max(1, burstLen)) * decay);
      const raw = (rng() * 2 - 1);
      // Differentiate slightly for sizzling crispness
      const crisp = raw - 0.65 * lp;
      lp = raw;
      out[start + k] = Math.max(-1, Math.min(1, out[start + k] + crisp * env * amp));
    }
  }

  return out;
}

/**
 * Generates a warm low-rumble brown/pink hybrid noise buffer for hearth fire roar.
 */
export function generateFlameRoarSamples(
  length: number,
  rng: () => number = Math.random,
): Float32Array {
  const out = new Float32Array(length);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let brown = 0;

  for (let i = 0; i < length; i++) {
    const white = rng() * 2 - 1;
    brown = (brown + 0.028 * white) / 1.028;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    const pink = (b0 + b1 + b2) * 0.45;
    out[i] = Math.max(-1, Math.min(1, brown * 2.4 + pink * 0.55));
  }
  return out;
}

/**
 * Multi-layer procedural Web Audio fireplace synthesizer:
 * 1. Warm undulating hearth flame roar (LFO-modulated lowpass brown/pink noise)
 * 2. Mid-band leaping flame body & gust whooshes
 * 3. Continuous resin/sap sizzling ember hiss ("滋滋声")
 * 4. Authentic dry-wood noise-transient crackle & snap clusters ("噼啪声", zero synthetic beeps)
 * 5. Crisp winter night wind & distant sleigh chime when stepping outdoors
 */
export class RealisticFireAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  private roarFilter: BiquadFilterNode | null = null;
  private roarGain: GainNode | null = null;
  private bodyFilter: BiquadFilterNode | null = null;
  private bodyGain: GainNode | null = null;
  private sizzleGain: GainNode | null = null;
  private windGain: GainNode | null = null;

  private crackleNoiseBuffer: AudioBuffer | null = null;
  private crackleTimer: number | null = null;
  private lickTimer: number | null = null;

  private enabled = false;
  private intensity = 0.68;
  private isOutdoor = false;
  private micMuted = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);

      const sr = this.ctx.sampleRate;

      // 1. Flame Roar Buffer (5 seconds seamless loop)
      const roarLen = sr * 5;
      const roarBuf = this.ctx.createBuffer(1, roarLen, sr);
      roarBuf.getChannelData(0).set(generateFlameRoarSamples(roarLen));

      const roarSrc = this.ctx.createBufferSource();
      roarSrc.buffer = roarBuf;
      roarSrc.loop = true;

      this.roarFilter = this.ctx.createBiquadFilter();
      this.roarFilter.type = 'lowpass';
      this.roarFilter.frequency.value = 190;
      this.roarFilter.Q.value = 0.9;

      // Organic flame-breath LFO modulating roar filter cutoff
      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.42;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 42;
      lfo.connect(lfoGain).connect(this.roarFilter.frequency);
      lfo.start();

      this.roarGain = this.ctx.createGain();
      this.roarGain.gain.value = 0;
      roarSrc.connect(this.roarFilter).connect(this.roarGain).connect(this.masterGain);
      roarSrc.start();

      // 2. Warm Flame Body & Flicker Layer (mid-low band 300-650Hz)
      const bodySrc = this.ctx.createBufferSource();
      bodySrc.buffer = roarBuf;
      bodySrc.loop = true;
      this.bodyFilter = this.ctx.createBiquadFilter();
      this.bodyFilter.type = 'bandpass';
      this.bodyFilter.frequency.value = 390;
      this.bodyFilter.Q.value = 1.15;
      this.bodyGain = this.ctx.createGain();
      this.bodyGain.gain.value = 0;
      bodySrc.connect(this.bodyFilter).connect(this.bodyGain).connect(this.masterGain);
      bodySrc.start(0, 1.3);

      // 3. Continuous Sizzling Resin & Ember Hiss Layer ("滋滋声", 6 seconds seamless loop)
      const sizLen = sr * 6;
      const sizBuf = this.ctx.createBuffer(1, sizLen, sr);
      sizBuf.getChannelData(0).set(generateSizzleBufferSamples(sizLen, sr));

      const sizSrc = this.ctx.createBufferSource();
      sizSrc.buffer = sizBuf;
      sizSrc.loop = true;

      const sizHighpass = this.ctx.createBiquadFilter();
      sizHighpass.type = 'highpass';
      sizHighpass.frequency.value = 2100;

      const sizBand = this.ctx.createBiquadFilter();
      sizBand.type = 'peaking';
      sizBand.frequency.value = 4800;
      sizBand.Q.value = 0.85;
      sizBand.gain.value = 5.5;

      this.sizzleGain = this.ctx.createGain();
      this.sizzleGain.gain.value = 0;
      sizSrc.connect(sizHighpass).connect(sizBand).connect(this.sizzleGain).connect(this.masterGain);
      sizSrc.start();

      // 4. Crisp Winter Night Breeze (soft indoors, vivid outdoors)
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = roarBuf;
      windSrc.loop = true;
      const windBand = this.ctx.createBiquadFilter();
      windBand.type = 'bandpass';
      windBand.frequency.value = 520;
      windBand.Q.value = 2.4;
      const windLfo = this.ctx.createOscillator();
      windLfo.frequency.value = 0.14;
      const windLfoGain = this.ctx.createGain();
      windLfoGain.gain.value = 160;
      windLfo.connect(windLfoGain).connect(windBand.frequency);
      windLfo.start();
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      windSrc.connect(windBand).connect(this.windGain).connect(this.masterGain);
      windSrc.start(0, 2.7);

      // 5. Reusable short white-noise buffer for organic dry-wood crackles & snaps
      const crkLen = Math.floor(sr * 0.045);
      this.crackleNoiseBuffer = this.ctx.createBuffer(1, crkLen, sr);
      const crkData = this.crackleNoiseBuffer.getChannelData(0);
      for (let i = 0; i < crkLen; i++) {
        crkData[i] = Math.random() * 2 - 1;
      }

      this.scheduleNextCrackle();
      this.scheduleNextFlameLick();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (on) {
      this.ensureContext();
    }
    this.applyParams();
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setIntensity(level: number): void {
    this.intensity = Math.max(0, Math.min(1, level));
    this.applyParams();
  }

  setOutdoorMode(outdoor: boolean): void {
    this.isOutdoor = outdoor;
    this.applyParams();
  }

  /** Silences hearth synth cleanly while mobile mic is capturing breath so iOS PlayAndRecord never distorts it */
  setMicMuted(muted: boolean): void {
    this.micMuted = muted;
    if (!this.ctx || !this.masterGain) return;
    if (!muted && (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted')) {
      void this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.85, now, muted ? 0.025 : 0.32);
  }

  private applyParams(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const p = computeFireLayerParams(this.intensity, this.enabled, this.isOutdoor);
    this.roarGain?.gain.setTargetAtTime(p.roarGain, now, 0.22);
    this.roarFilter?.frequency.setTargetAtTime(p.roarCutoffHz, now, 0.25);
    this.bodyGain?.gain.setTargetAtTime(p.flameBodyGain, now, 0.22);
    this.sizzleGain?.gain.setTargetAtTime(p.sizzleGain, now, 0.2);
    this.windGain?.gain.setTargetAtTime(p.outdoorWindGain, now, 0.38);
  }

  /**
   * Fires a single crisp noise-based wood crackle/sizzle transient (zero oscillator beeps).
   */
  private triggerWoodCrackle(volumeScale = 1.0, delaySec = 0): void {
    if (!this.ctx || !this.masterGain || !this.crackleNoiseBuffer) return;
    const now = this.ctx.currentTime + delaySec;

    const src = this.ctx.createBufferSource();
    src.buffer = this.crackleNoiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    // Real wood snaps span 1.8kHz - 6.5kHz; hotter fires have brighter snaps
    bp.frequency.value = 1800 + Math.random() * 4400;
    bp.Q.value = 1.4 + Math.random() * 2.8;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1100;

    const dur = 0.006 + Math.random() * 0.018;
    const peak = (0.07 + Math.pow(Math.random(), 2.2) * 0.26) * (0.4 + this.intensity * 0.75) * volumeScale;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + 0.0008);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(hp).connect(bp).connect(env).connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.005);
  }

  /**
   * Schedules organic single crackles and natural 2-3 snap firewood split clusters.
   */
  private scheduleNextCrackle(): void {
    const run = (): void => {
      if (this.enabled && !this.isOutdoor && !this.micMuted && this.intensity > 0.05 && this.ctx) {
        this.triggerWoodCrackle(1.0, 0);
        // 42% chance of a quick follow-up sizzle-snap cluster (real pine wood splitting)
        if (Math.random() < 0.42) {
          this.triggerWoodCrackle(0.68, 0.016 + Math.random() * 0.032);
          if (Math.random() < 0.35) {
            this.triggerWoodCrackle(0.45, 0.052 + Math.random() * 0.045);
          }
        }
      }
      const p = computeFireLayerParams(this.intensity, this.enabled, this.isOutdoor);
      const meanMs = p.crackleRatePerSec > 0 ? 1000 / p.crackleRatePerSec : 420;
      const nextDelay = Math.max(55, meanMs * (0.35 + Math.random() * 1.45));
      this.crackleTimer = window.setTimeout(run, nextDelay);
    };
    run();
  }

  /**
   * Subtle leaping-flame whoosh modulation on the mid-band body filter.
   */
  private scheduleNextFlameLick(): void {
    const run = (): void => {
      if (this.enabled && !this.isOutdoor && this.intensity > 0.12 && this.ctx && this.bodyFilter) {
        const now = this.ctx.currentTime;
        const targetFreq = 320 + Math.random() * 380 * this.intensity;
        this.bodyFilter.frequency.setTargetAtTime(targetFreq, now, 0.16);
      }
      this.lickTimer = window.setTimeout(run, 380 + Math.random() * 680);
    };
    run();
  }

  dispose(): void {
    if (this.crackleTimer !== null) window.clearTimeout(this.crackleTimer);
    if (this.lickTimer !== null) window.clearTimeout(this.lickTimer);
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
