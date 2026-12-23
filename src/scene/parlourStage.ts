import type { FocusTargetId, TreeLightMode, WallThemeId, WeatherMode } from '../types';
import { PinkBowBurstEngine } from './bowBurst2D';
import {
  CAKE_CANDLES,
  FOCUS_VIEW_PRESETS,
  MANTEL_CANDLES,
  SCENE_LANDMARKS,
} from './stageHotspots';

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  symbol?: string;
}

interface SmokeWisp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
}

interface EmberDot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
}

interface SnowDot {
  x: number;
  y: number;
  size: number;
  speed: number;
  drift: number;
}

interface TreeBulb {
  x: number;
  y: number;
  phase: number;
  size: number;
  vintageColor: string;
}

interface SoundRing {
  x: number;
  y: number;
  radius: number;
  alpha: number;
  color: string;
}

export interface ParlourStageCallbacks {
  onAllCandlesExtinguished: () => void;
}

/**
 * High-resolution 2.5D living parlour stage powered by the approved Nano Banana artwork
 * (parlour-scene.jpg, fairy-boy.png, pink-bow.png) layered with real-time dynamic lighting,
 * animated fireplace, aurora & snow window, exploding pink-bow Christmas tree, blowable
 * candle flames & smoke, animated anime-boy Christmas elf, and 20 interactive micro-animations.
 */
export class ParlourStage25D {
  readonly burstEngine = new PinkBowBurstEngine(64);

  private stageEl: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  private bgImg = new Image();
  private bowImg = new Image();
  private fairyImg = new Image();
  private bgReady = false;
  private bowReady = false;
  private fairyReady = false;

  // Stage dimensions (16:9 internal logical resolution)
  private logicalW = 1600;
  private logicalH = 900;

  // 2.5D perspective & focus zoom state
  private focusTarget: FocusTargetId = 'overview';
  private curCx = 0.5;
  private curCy = 0.5;
  private curZoom = 1.0;
  private parallaxX = 0;
  private parallaxY = 0;
  private targetParallaxX = 0;
  private targetParallaxY = 0;

  // Theme & atmosphere
  private themeId: WallThemeId = 'holly-green';
  private treeLightMode: TreeLightMode = 'warm-gold';
  private weatherMode: WeatherMode = 'aurora';
  private fireIntensity = 0.72;
  private speakerPlaying = false;

  // Candles & anime-boy fairy state
  private cakeCandlesLit = [true, true, true, true, true];
  private mantelCandlesLit = [true, true, true];
  private blowForce = 0;
  private notifiedAllOut = false;

  private fairyState: 'hidden' | 'entering' | 'speaking' | 'idle' = 'hidden';
  private fairyEnterProg = 0;
  private fairySpeaking = false;
  private fairyAmp = 0;
  private fairySmoothAmp = 0;

  // Micro-interaction timers
  private cinnaBounce = 0;
  private starMagicGlow = 0;
  private sleighProg = -1;
  private bellRingTimer = 0;
  private snowGlobeTimer = 0;
  private catPetTimer = 0;
  private rockerTimer = 0;
  private speakerNoteTimer = 0;
  private lastClockMinute = -1;

  // Particle pools
  private sparks: SparkParticle[] = [];
  private smokeWisps: SmokeWisp[] = [];
  private embers: EmberDot[] = [];
  private snowflakes: SnowDot[] = [];
  private dustMotes: SnowDot[] = [];
  private treeBulbs: TreeBulb[] = [];
  private soundRings: SoundRing[] = [];
  private crownBulbs: { x: number; y: number; phase: number }[] = [];

  constructor(
    stageEl: HTMLDivElement,
    canvas: HTMLCanvasElement,
    private callbacks: ParlourStageCallbacks,
  ) {
    this.stageEl = stageEl;
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas context unavailable');
    this.ctx = ctx;
    this.canvas.width = this.logicalW;
    this.canvas.height = this.logicalH;

    this.loadAssets();
    this.initAmbientPools();
  }

  private loadAssets(): void {
    this.bgImg.onload = () => {
      this.bgReady = true;
    };
    this.bgImg.src = './assets/parlour-scene.jpg';

    this.bowImg.onload = () => {
      this.bowReady = true;
    };
    this.bowImg.src = './assets/pink-bow.png';

    this.fairyImg.onload = () => {
      this.fairyReady = true;
    };
    this.fairyImg.src = './assets/fairy-boy.png';
  }

  private initAmbientPools(): void {
    // Embers inside fireplace
    for (let i = 0; i < 24; i++) {
      this.embers.push({
        x: 0.46 + Math.random() * 0.08,
        y: 0.62 + Math.random() * 0.11,
        vx: (Math.random() - 0.5) * 0.014,
        vy: -0.025 - Math.random() * 0.04,
        size: 1.8 + Math.random() * 2.5,
        life: Math.random(),
      });
    }

    // Snowflakes clipped to arched window
    for (let i = 0; i < 95; i++) {
      this.snowflakes.push({
        x: 0.68 + Math.random() * 0.155,
        y: 0.21 + Math.random() * 0.38,
        size: 1.4 + Math.random() * 2.8,
        speed: 0.03 + Math.random() * 0.055,
        drift: (Math.random() - 0.5) * 0.02,
      });
    }

    // Gentle indoor warm floating stardust motes
    for (let i = 0; i < 42; i++) {
      this.dustMotes.push({
        x: 0.06 + Math.random() * 0.88,
        y: 0.12 + Math.random() * 0.78,
        size: 1.2 + Math.random() * 2.4,
        speed: 0.004 + Math.random() * 0.008,
        drift: Math.random() * Math.PI * 2,
      });
    }

    // Twinkling tree fairy light pinpoints mapped across the painted Christmas tree triangle
    const vintageCols = ['#ff6b6b', '#ffe066', '#69f0ae', '#70c4ff', '#ffa6d4'];
    for (let i = 0; i < 115; i++) {
      const t = Math.random();
      const y = 0.275 + t * 0.42;
      const halfW = 0.015 + t * 0.072;
      const x = 0.29 + (Math.random() * 2 - 1) * halfW;
      this.treeBulbs.push({
        x,
        y,
        phase: Math.random() * Math.PI * 2,
        size: 2.2 + Math.random() * 3.0,
        vintageColor: vintageCols[i % vintageCols.length],
      });
    }

    // Upper crown fairy string light shimmer points matching Style 1
    for (let i = 0; i < 24; i++) {
      const t = i / 23;
      const x = 0.062 + t * 0.876;
      if (x > 0.385 && x < 0.61) continue; // Center gap above deer painting
      const y = 0.142 + Math.abs(Math.sin(t * Math.PI * 6)) * 0.035;
      this.crownBulbs.push({ x, y, phase: i * 0.7 });
    }
  }

  // ============== PUBLIC CONTROLS ==============
  setTheme(id: WallThemeId): void {
    this.themeId = id;
  }

  setFocusTarget(target: FocusTargetId): void {
    this.focusTarget = target;
  }

  getFocusTarget(): FocusTargetId {
    return this.focusTarget;
  }

  setParallax(nx: number, ny: number): void {
    this.targetParallaxX = Math.max(-1, Math.min(1, nx));
    this.targetParallaxY = Math.max(-1, Math.min(1, ny));
  }

  isFairyActive(): boolean {
    return this.fairyState !== 'hidden';
  }

  getFairyState(): string {
    return this.fairyState;
  }

  explodeTree(): void {
    this.burstEngine.triggerBurst(SCENE_LANDMARKS.treeCenter.x, SCENE_LANDMARKS.treeCenter.y, 54);
    this.spawnBurstSparks(SCENE_LANDMARKS.treeCenter.x, SCENE_LANDMARKS.treeCenter.y, 68, true);
    this.soundRings.push({
      x: SCENE_LANDMARKS.treeCenter.x,
      y: SCENE_LANDMARKS.treeCenter.y,
      radius: 0.02,
      alpha: 0.95,
      color: 'rgba(255, 178, 214, 0.85)',
    });
    if (this.treeLightMode === 'warm-gold') {
      this.treeLightMode = 'pink-dream';
    }
  }

  cycleTreeLightMode(): TreeLightMode {
    const order: TreeLightMode[] = ['warm-gold', 'pink-dream', 'vintage-color'];
    this.treeLightMode = order[(order.indexOf(this.treeLightMode) + 1) % order.length];
    return this.treeLightMode;
  }

  triggerStarMagic(): void {
    this.starMagicGlow = 1.0;
    this.spawnBurstSparks(SCENE_LANDMARKS.treeStar.x, SCENE_LANDMARKS.treeStar.y, 55, false);
  }

  setFireIntensity(val: number): void {
    this.fireIntensity = Math.max(0, Math.min(1, val));
  }

  getFireIntensity(): number {
    return this.fireIntensity;
  }

  stokeFire(): number {
    const next = this.fireIntensity >= 0.88 ? 0.34 : Math.min(1, this.fireIntensity + 0.16);
    this.setFireIntensity(next);
    this.spawnBurstSparks(SCENE_LANDMARKS.fireplaceCore.x, SCENE_LANDMARKS.fireplaceCore.y, 18, false);
    return next;
  }

  cycleWeatherMode(): WeatherMode {
    const order: WeatherMode[] = ['gentle-snow', 'blizzard', 'aurora'];
    this.weatherMode = order[(order.indexOf(this.weatherMode) + 1) % order.length];
    return this.weatherMode;
  }

  summonSleigh(): void {
    this.sleighProg = 0;
  }

  ringBells(): void {
    this.bellRingTimer = 1.4;
    this.soundRings.push({
      x: SCENE_LANDMARKS.bellsCenter.x,
      y: SCENE_LANDMARKS.bellsCenter.y,
      radius: 0.015,
      alpha: 0.9,
      color: 'rgba(255, 224, 140, 0.85)',
    });
    this.spawnBurstSparks(SCENE_LANDMARKS.bellsCenter.x, SCENE_LANDMARKS.bellsCenter.y, 18, false);
  }

  pokeStocking(index: number): void {
    const st = SCENE_LANDMARKS.stockings[index] ?? SCENE_LANDMARKS.stockings[0];
    this.spawnBurstSparks(st.x, st.y, 24, true);
  }

  toggleMantelCandle(index: number): boolean {
    if (index === 0) {
      const next = !this.mantelCandlesLit[0];
      this.mantelCandlesLit[0] = next;
      this.mantelCandlesLit[1] = next;
      if (!next) {
        this.spawnSmoke(MANTEL_CANDLES[0].x, MANTEL_CANDLES[0].y, 9);
        this.spawnSmoke(MANTEL_CANDLES[1].x, MANTEL_CANDLES[1].y, 9);
      }
      return next;
    }
    const next = !this.mantelCandlesLit[2];
    this.mantelCandlesLit[2] = next;
    if (!next) this.spawnSmoke(MANTEL_CANDLES[2].x, MANTEL_CANDLES[2].y, 9);
    return next;
  }

  shakeSnowGlobe(): void {
    this.snowGlobeTimer = 2.6;
    this.spawnBurstSparks(SCENE_LANDMARKS.snowGlobe.x, SCENE_LANDMARKS.snowGlobe.y, 18, false);
  }

  petCat(): void {
    this.catPetTimer = 2.4;
    this.spawnSymbols(SCENE_LANDMARKS.catCenter.x, SCENE_LANDMARKS.catCenter.y - 0.04, 6, ['♥', '✨'], '#ffbe88');
  }

  rockChair(): void {
    this.rockerTimer = 2.0;
    this.spawnBurstSparks(0.198, 0.68, 16, false);
  }

  pokePlush(which: 'teddy' | 'lion' | 'mouse'): void {
    const pos =
      which === 'teddy'
        ? { x: 0.81, y: 0.8 }
        : which === 'lion'
          ? { x: 0.13, y: 0.8 }
          : { x: 0.346, y: 0.75 };
    this.spawnSymbols(pos.x, pos.y - 0.04, 5, ['♥', '✦'], '#ffbcda');
  }

  pokeGift(index: number): void {
    const pos = index === 0 ? { x: 0.3, y: 0.77 } : { x: 0.378, y: 0.73 };
    this.spawnBurstSparks(pos.x, pos.y, 28, true);
  }

  wobbleCandyCane(index: number): void {
    const pos = index === 0 ? { x: 0.365, y: 0.845 } : { x: 0.485, y: 0.84 };
    this.spawnSymbols(pos.x, pos.y - 0.03, 5, ['✦', '♥'], '#ff98b6');
  }

  pokeStorybook(): void {
    this.spawnBurstSparks(0.616, 0.855, 24, false);
  }

  pulseHeartBox(): void {
    this.spawnSymbols(0.688, 0.84, 8, ['♥', '✨'], '#ff96be');
  }

  pokeCinnamoroll(): void {
    this.cinnaBounce = 1.0;
    this.spawnSymbols(SCENE_LANDMARKS.cinnamoroll.cx, 0.56, 8, ['♥'], '#8fd6ff');
    this.spawnSymbols(SCENE_LANDMARKS.cinnamoroll.cx, 0.57, 6, ['♥', '✨'], '#ffabc9');
  }

  setSpeakerPlaying(playing: boolean): void {
    this.speakerPlaying = playing;
    if (playing) {
      this.emitSpeakerWave();
    }
  }

  // ============== CAKE BLOW & ANIME-BOY ELF ==============
  setBlowForce(force: number): void {
    this.blowForce = Math.max(0, Math.min(1, force));
  }

  getLitCandleCount(): number {
    return this.cakeCandlesLit.filter(Boolean).length;
  }

  extinguishNextCandle(): number {
    const idx = this.cakeCandlesLit.findIndex(Boolean);
    if (idx >= 0) {
      this.cakeCandlesLit[idx] = false;
      const c = CAKE_CANDLES[idx];
      this.spawnSmoke(c.x, c.y - 0.008, 12);
    }
    this.checkAllCandlesOut();
    return this.getLitCandleCount();
  }

  extinguishAllCandles(): void {
    CAKE_CANDLES.forEach((c, idx) => {
      if (this.cakeCandlesLit[idx]) {
        this.cakeCandlesLit[idx] = false;
        this.spawnSmoke(c.x, c.y - 0.008, 12);
      }
    });
    this.checkAllCandlesOut();
  }

  relightCandles(): void {
    this.notifiedAllOut = false;
    this.blowForce = 0;
    this.cakeCandlesLit = [true, true, true, true, true];
    this.dismissFairy();
    this.spawnBurstSparks(0.681, 0.59, 20, false);
  }

  private checkAllCandlesOut(): void {
    if (!this.notifiedAllOut && this.getLitCandleCount() === 0) {
      this.notifiedAllOut = true;
      this.callbacks.onAllCandlesExtinguished();
    }
  }

  summonFairy(): void {
    this.fairyState = 'entering';
    this.fairyEnterProg = 0;
    this.spawnBurstSparks(SCENE_LANDMARKS.fairyAnchor.x, SCENE_LANDMARKS.fairyAnchor.y, 44, true);
    this.soundRings.push({
      x: SCENE_LANDMARKS.fairyAnchor.x,
      y: SCENE_LANDMARKS.fairyAnchor.y,
      radius: 0.015,
      alpha: 0.9,
      color: 'rgba(255, 224, 152, 0.85)',
    });
  }

  dismissFairy(): void {
    this.fairyState = 'hidden';
    this.fairySpeaking = false;
    this.fairyAmp = 0;
  }

  setFairySpeaking(speaking: boolean, amplitude = 0): void {
    this.fairySpeaking = speaking;
    this.fairyAmp = speaking ? Math.max(0, Math.min(1, amplitude)) : 0;
    if (this.fairyState !== 'hidden' && this.fairyState !== 'entering') {
      this.fairyState = speaking ? 'speaking' : 'idle';
    }
  }

  exportSnapshotDataUrl(): string {
    return this.canvas.toDataURL('image/png');
  }

  /** Converts pointer viewport coordinates to exact [0, 1] stage image coordinates */
  clientToNormalized(clientX: number, clientY: number): { nx: number; ny: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const nx = (clientX - rect.left) / rect.width;
    const ny = (clientY - rect.top) / rect.height;
    if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return null;
    return { nx, ny };
  }

  // ============== PARTICLE SPAWNERS ==============
  private spawnBurstSparks(cx: number, cy: number, count: number, pinkMix: boolean): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 0.04 + Math.random() * 0.24;
      this.sparks.push({
        x: cx + (Math.random() - 0.5) * 0.02,
        y: cy + (Math.random() - 0.5) * 0.02,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 0.06,
        size: 2.2 + Math.random() * 4.5,
        color: pinkMix && i % 2 === 0 ? '#ffb5d8' : '#ffe69c',
        life: 0,
        maxLife: 0.9 + Math.random() * 1.1,
      });
    }
  }

  private spawnSymbols(cx: number, cy: number, count: number, symbols: string[], color: string): void {
    for (let i = 0; i < count; i++) {
      this.sparks.push({
        x: cx + (Math.random() - 0.5) * 0.06,
        y: cy + (Math.random() - 0.5) * 0.03,
        vx: (Math.random() - 0.5) * 0.035,
        vy: -0.055 - Math.random() * 0.055,
        size: 16 + Math.random() * 11,
        color,
        life: 0,
        maxLife: 1.5 + Math.random() * 0.8,
        symbol: symbols[i % symbols.length],
      });
    }
  }

  private spawnSmoke(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      this.smokeWisps.push({
        x: x + (Math.random() - 0.5) * 0.004,
        y: y - i * 0.003,
        vx: (Math.random() - 0.5) * 0.01,
        vy: -0.028 - Math.random() * 0.024,
        radius: 5 + Math.random() * 8,
        life: 0,
        maxLife: 1.8 + Math.random() * 1.1,
      });
    }
  }

  private emitSpeakerWave(): void {
    const horn = SCENE_LANDMARKS.speakerHorn;
    this.soundRings.push({
      x: horn.x,
      y: horn.y,
      radius: 0.008,
      alpha: 0.72,
      color: 'rgba(255, 224, 148, 0.75)',
    });
    this.spawnSymbols(
      horn.x - 0.008,
      horn.y - 0.015,
      2,
      ['♪', '♫'],
      Math.random() > 0.45 ? '#ffe394' : '#ffb8d8',
    );
  }

  // ============== MAIN FRAME STEP & RENDER ==============
  update(elapsed: number, dt: number): void {
    const safeDt = Math.min(dt, 0.05);

    // 1. Update 2.5D camera transform (smooth focus zoom + subtle 3D parallax)
    const preset = FOCUS_VIEW_PRESETS[this.focusTarget];
    const damp = Math.min(1, safeDt * 5.2);
    this.curCx += (preset.cx - this.curCx) * damp;
    this.curCy += (preset.cy - this.curCy) * damp;
    this.curZoom += (preset.zoom - this.curZoom) * damp;
    this.parallaxX += (this.targetParallaxX - this.parallaxX) * damp;
    this.parallaxY += (this.targetParallaxY - this.parallaxY) * damp;

    const pScale = this.focusTarget === 'overview' ? 1 : 0.25;
    const rotY = this.parallaxX * 2.8 * pScale;
    const rotX = -this.parallaxY * 1.8 * pScale;
    const txPct = (0.5 - this.curCx) * 100 * this.curZoom - this.parallaxX * 1.1 * pScale;
    const tyPct = (0.5 - this.curCy) * 100 * this.curZoom - this.parallaxY * 0.7 * pScale;

    this.stageEl.style.transform = `perspective(1400px) translate3d(${txPct.toFixed(2)}%, ${tyPct.toFixed(2)}%, 0) scale(${this.curZoom.toFixed(4)}) rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg)`;

    // 2. Step physics & timers
    this.burstEngine.step(safeDt);
    if (this.cinnaBounce > 0) this.cinnaBounce = Math.max(0, this.cinnaBounce - safeDt * 0.85);
    if (this.starMagicGlow > 0) this.starMagicGlow = Math.max(0, this.starMagicGlow - safeDt * 0.65);
    if (this.bellRingTimer > 0) this.bellRingTimer = Math.max(0, this.bellRingTimer - safeDt);
    if (this.snowGlobeTimer > 0) this.snowGlobeTimer = Math.max(0, this.snowGlobeTimer - safeDt);
    if (this.catPetTimer > 0) this.catPetTimer = Math.max(0, this.catPetTimer - safeDt);
    if (this.rockerTimer > 0) this.rockerTimer = Math.max(0, this.rockerTimer - safeDt);

    if (this.sleighProg >= 0) {
      this.sleighProg += safeDt * 0.24;
      if (this.sleighProg > 1.15) this.sleighProg = -1;
    }

    if (this.speakerPlaying) {
      this.speakerNoteTimer += safeDt;
      if (this.speakerNoteTimer >= 0.75) {
        this.speakerNoteTimer = 0;
        this.emitSpeakerWave();
      }
    }

    if (this.fairyState === 'entering') {
      this.fairyEnterProg = Math.min(1, this.fairyEnterProg + safeDt * 1.25);
      if (this.fairyEnterProg >= 1) {
        this.fairyState = this.fairySpeaking ? 'speaking' : 'idle';
      }
    }

    const synthAmp =
      this.fairySpeaking && this.fairyAmp < 0.05
        ? 0.35 + Math.abs(Math.sin(elapsed * 11.5)) * 0.55
        : this.fairyAmp;
    this.fairySmoothAmp += (synthAmp - this.fairySmoothAmp) * Math.min(1, safeDt * 14);

    this.stepParticles(elapsed, safeDt);
    this.renderFrame(elapsed);
  }

  private stepParticles(elapsed: number, dt: number): void {
    // Embers
    for (const e of this.embers) {
      e.y += e.vy * dt * (0.45 + this.fireIntensity);
      e.x += (e.vx + Math.sin(elapsed * 4 + e.life * 8) * 0.008) * dt;
      e.life += dt * 0.65;
      if (e.y < 0.58 || e.life > 1) {
        e.x = 0.468 + Math.random() * 0.062;
        e.y = 0.715;
        e.life = 0;
      }
    }

    // Window snow
    const snowSpeedMul = this.weatherMode === 'blizzard' ? 2.4 : 1.0;
    const snowDriftMul = this.weatherMode === 'blizzard' ? -0.08 : -0.012;
    for (const s of this.snowflakes) {
      s.y += s.speed * snowSpeedMul * dt;
      s.x += (s.drift + snowDriftMul + Math.sin(elapsed * 1.8 + s.y * 12) * 0.008) * dt;
      if (s.y > 0.59) {
        s.y = 0.21;
        s.x = 0.68 + Math.random() * 0.155;
      }
      if (s.x < 0.675) s.x += 0.16;
    }

    // Indoor dust motes
    for (const m of this.dustMotes) {
      m.y -= m.speed * dt;
      m.x += Math.sin(elapsed * 0.6 + m.drift) * 0.004 * dt;
      if (m.y < 0.08) m.y = 0.88;
    }

    // Sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        this.sparks.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      if (!sp.symbol) sp.vy += 0.14 * dt;
    }

    // Smoke wisps
    for (let i = this.smokeWisps.length - 1; i >= 0; i--) {
      const sm = this.smokeWisps[i];
      sm.life += dt;
      if (sm.life >= sm.maxLife) {
        this.smokeWisps.splice(i, 1);
        continue;
      }
      sm.x += (sm.vx + Math.sin(elapsed * 3.5 + sm.life * 6) * 0.006) * dt;
      sm.y += sm.vy * dt;
      sm.radius += dt * 7.5;
    }

    // Expanding sound rings
    for (let i = this.soundRings.length - 1; i >= 0; i--) {
      const r = this.soundRings[i];
      r.radius += dt * 0.085;
      r.alpha -= dt * 0.95;
      if (r.alpha <= 0.02) this.soundRings.splice(i, 1);
    }
  }

  private renderFrame(elapsed: number): void {
    const ctx = this.ctx;
    const W = this.logicalW;
    const H = this.logicalH;

    ctx.clearRect(0, 0, W, H);

    // 1. Base high-resolution Nano Banana parlour artwork with optional atmospheric wall color grading
    if (this.bgReady) {
      ctx.save();
      if (this.themeId === 'cream-rose') {
        ctx.filter = 'brightness(1.1) saturate(0.92) sepia(0.16) hue-rotate(-14deg)';
      } else if (this.themeId === 'oat-cream') {
        ctx.filter = 'brightness(1.12) saturate(0.86) sepia(0.22)';
      }
      ctx.drawImage(this.bgImg, 0, 0, W, H);
      ctx.restore();
    } else {
      ctx.fillStyle = '#14231d';
      ctx.fillRect(0, 0, W, H);
    }

    // Soft theme ambient wash
    if (this.themeId === 'cream-rose') {
      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = 'rgba(248, 178, 198, 0.34)';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    } else if (this.themeId === 'oat-cream') {
      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = 'rgba(246, 224, 184, 0.28)';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    // 2. Arched Window Exterior FX (Aurora curtains + Snowfall + Santa's Sleigh)
    this.drawWindowExterior(ctx, W, H, elapsed);

    // 3. Fireplace living flames, dynamic room firelight wash & rising embers
    this.drawFireplaceFx(ctx, W, H, elapsed);

    // 4. Live analog mantel clock hands & snow globe swirl & mantel candlesticks
    this.drawMantelDetails(ctx, W, H, elapsed);

    // 5. Christmas tree twinkling lights, topper star, & ELASTIC TREE EXPLOSION OVERLAY
    this.drawTreeAndExplosion(ctx, W, H, elapsed);

    // 6. Cinnamoroll interactive hop/blush cutout & Brass Speaker beat pulse
    this.drawCinnamorollAndSpeakerFx(ctx, W, H, elapsed);

    // 7. Strawberry Cake 5 blowable candles (flames OR seamless extinguished wicks + rising smoke!)
    this.drawCakeCandles(ctx, W, H, elapsed);

    // 8. Cute Anime-Boy Christmas Elf floating above cake when candles blown out!
    this.drawAnimeBoyElf(ctx, W, H, elapsed);

    // 9. Photorealistic 3D-tumbling silky pink satin bows scattered across the room!
    this.drawScatteredPinkBows(ctx, W, H);

    // 10. Soundwave rings, smoke wisps, burst sparks, hearts, music notes, and warm dust motes
    this.drawForegroundParticles(ctx, W, H, elapsed);
  }

  private drawWindowExterior(ctx: CanvasRenderingContext2D, W: number, H: number, elapsed: number): void {
    const win = SCENE_LANDMARKS.windowArch;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(win.left * W, win.bottom * H);
    ctx.lineTo(win.left * W, win.springY * H);
    ctx.ellipse(win.centerX * W, win.springY * H, win.rx * W, win.ry * H, 0, Math.PI, 0, false);
    ctx.lineTo(win.right * W, win.bottom * H);
    ctx.closePath();
    ctx.clip();

    // Animated aurora curtains (soft feathered radial glow inside arch — zero hard edges)
    const auroraAlpha = this.weatherMode === 'aurora' ? 0.34 : this.weatherMode === 'gentle-snow' ? 0.1 : 0.05;
    if (auroraAlpha > 0.04) {
      ctx.globalCompositeOperation = 'screen';
      for (let ribbon = 0; ribbon < 2; ribbon++) {
        const cx = (win.centerX + Math.sin(elapsed * (0.55 + ribbon * 0.25) + ribbon * 2.1) * 0.025) * W;
        const cy = (0.34 + ribbon * 0.06) * H;
        const rx = 0.072 * W;
        const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
        const col =
          ribbon === 0
            ? this.themeId === 'cream-rose'
              ? 'rgba(255, 146, 206,'
              : 'rgba(54, 245, 190,'
            : 'rgba(72, 168, 255,';
        grad.addColorStop(0, `${col} ${auroraAlpha})`);
        grad.addColorStop(0.55, `${col} ${auroraAlpha * 0.45})`);
        grad.addColorStop(1, `${col} 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, rx, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    // Santa's glowing reindeer sleigh gliding across the night sky
    if (this.sleighProg >= 0) {
      const sx = (win.left - 0.02 + this.sleighProg * 0.19) * W;
      const sy = (0.31 - Math.sin(Math.min(1, this.sleighProg) * Math.PI) * 0.055) * H;
      ctx.save();
      ctx.shadowColor = '#ffe49e';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#fff1c4';
      ctx.font = 'bold 20px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
      ctx.fillText('🦌🦌🛷', sx, sy);
      // Golden stardust trail
      const trail = ctx.createLinearGradient(sx - 56, sy, sx, sy);
      trail.addColorStop(0, 'rgba(255, 224, 142, 0)');
      trail.addColorStop(1, 'rgba(255, 232, 168, 0.8)');
      ctx.strokeStyle = trail;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx - 56, sy + 4);
      ctx.lineTo(sx - 2, sy - 4);
      ctx.stroke();
      ctx.restore();
    }

    // Falling crisp snowflakes inside window
    const snowOpacity = this.weatherMode === 'blizzard' ? 0.92 : 0.68;
    ctx.fillStyle = `rgba(235, 246, 255, ${snowOpacity})`;
    for (const s of this.snowflakes) {
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawFireplaceFx(ctx: CanvasRenderingContext2D, W: number, H: number, elapsed: number): void {
    const fx = SCENE_LANDMARKS.fireplaceCore.x * W;
    const fy = SCENE_LANDMARKS.fireplaceCore.y * H;

    // If slider turned below 55%, gently dim the painted firebox
    if (this.fireIntensity < 0.55) {
      const dimAlpha = (0.55 - this.fireIntensity) * 1.45;
      ctx.save();
      const dim = ctx.createRadialGradient(fx, fy, 10, fx, fy, 0.075 * W);
      dim.addColorStop(0, `rgba(20, 10, 6, ${Math.min(0.88, dimAlpha)})`);
      dim.addColorStop(1, 'rgba(20, 10, 6, 0)');
      ctx.fillStyle = dim;
      ctx.fillRect(0.43 * W, 0.57 * H, 0.14 * W, 0.18 * H);
      ctx.restore();
    }

    // Live flickering warm golden-orange flame glow & hearth radiance
    const flicker = 0.86 + Math.sin(elapsed * 10.5) * 0.08 + Math.cos(elapsed * 16.3) * 0.06;
    const power = this.fireIntensity * flicker;
    if (power > 0.04) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Dynamic hearth warmth spilling across cat & Persian rug
      const hearthGlow = ctx.createRadialGradient(fx, fy + 25, 16, fx, fy + 45, 0.25 * W);
      hearthGlow.addColorStop(0, `rgba(255, 156, 56, ${0.26 * power})`);
      hearthGlow.addColorStop(0.5, `rgba(255, 112, 34, ${0.1 * power})`);
      hearthGlow.addColorStop(1, 'rgba(255, 100, 20, 0)');
      ctx.fillStyle = hearthGlow;
      ctx.fillRect(0.24 * W, 0.45 * H, 0.52 * W, 0.48 * H);

      // Animated inner flame tongues
      for (let t = 0; t < 3; t++) {
        const sway = Math.sin(elapsed * (9 + t * 3) + t * 2) * 8;
        const tongueH = (42 + t * 14) * (0.55 + power * 0.72);
        const tx = fx + (t - 1) * 16 + sway * 0.5;
        const flameGrad = ctx.createRadialGradient(tx, fy + 16, 4, tx + sway * 0.4, fy - tongueH * 0.35, tongueH);
        flameGrad.addColorStop(0, `rgba(255, 245, 195, ${0.52 * power})`);
        flameGrad.addColorStop(0.45, `rgba(255, 152, 38, ${0.38 * power})`);
        flameGrad.addColorStop(1, 'rgba(255, 64, 0, 0)');
        ctx.fillStyle = flameGrad;
        ctx.beginPath();
        ctx.ellipse(tx + sway * 0.25, fy - tongueH * 0.2, 22 + t * 4, tongueH * 0.72, sway * 0.015, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rising glowing embers
      for (const e of this.embers) {
        const a = Math.sin(e.life * Math.PI) * 0.85 * power;
        ctx.fillStyle = `rgba(255, 202, 104, ${a})`;
        ctx.beginPath();
        ctx.arc(e.x * W, e.y * H, e.size, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private drawMantelDetails(ctx: CanvasRenderingContext2D, W: number, H: number, elapsed: number): void {
    // 1. Live real-time hands overlaid cleanly on the antique round mantel clock
    const clk = SCENE_LANDMARKS.clockCenter;
    const now = new Date();
    const min = now.getMinutes();
    if (min !== this.lastClockMinute) this.lastClockMinute = min;
    const hr = (now.getHours() % 12) + min / 60;
    const cx = clk.x * W;
    const cy = clk.y * H;
    const r = clk.radius * W;

    ctx.save();
    ctx.fillStyle = 'rgba(232, 214, 184, 0.86)';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#2d1c10';
    ctx.lineCap = 'round';
    // Hour hand
    const hAng = (hr / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(hAng) * r * 0.48, cy + Math.sin(hAng) * r * 0.48);
    ctx.stroke();
    // Minute hand
    const mAng = (min / 60) * Math.PI * 2 - Math.PI / 2;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(mAng) * r * 0.68, cy + Math.sin(mAng) * r * 0.68);
    ctx.stroke();
    ctx.restore();

    // 2. Mantel candlesticks (flicker when lit; soft backdrop mask when blown out)
    MANTEL_CANDLES.forEach((mc, idx) => {
      const lit = this.mantelCandlesLit[idx];
      const mx = mc.x * W;
      const my = mc.y * H;
      if (lit) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const fl = 0.82 + Math.sin(elapsed * 12 + idx * 2) * 0.18;
        const g = ctx.createRadialGradient(mx, my, 1, mx, my, 24 * fl);
        g.addColorStop(0, 'rgba(255, 248, 210, 0.65)');
        g.addColorStop(0.5, 'rgba(255, 196, 94, 0.22)');
        g.addColorStop(1, 'rgba(255, 160, 40, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(mx, my, 24 * fl, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        const [r0, g0, b0] = mc.backdropRgb;
        ctx.save();
        const mask = ctx.createRadialGradient(mx, my, 4, mx, my, 18);
        mask.addColorStop(0, `rgba(${r0}, ${g0}, ${b0}, 0.98)`);
        mask.addColorStop(0.65, `rgba(${r0}, ${g0}, ${b0}, 0.78)`);
        mask.addColorStop(1, `rgba(${r0}, ${g0}, ${b0}, 0)`);
        ctx.fillStyle = mask;
        ctx.beginPath();
        ctx.ellipse(mx, my, 12, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });

    // 3. Snow globe internal swirling snow when shaken
    if (this.snowGlobeTimer > 0) {
      const sg = SCENE_LANDMARKS.snowGlobe;
      const gx = sg.x * W;
      const gy = sg.y * H;
      const gr = sg.radius * W;
      ctx.save();
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.clip();
      const alpha = Math.min(1, this.snowGlobeTimer);
      ctx.fillStyle = `rgba(255, 255, 255, ${0.9 * alpha})`;
      for (let i = 0; i < 18; i++) {
        const a = elapsed * (5 + (i % 4)) + i * 1.3;
        const rad = (0.2 + ((i * 19) % 10) * 0.075) * gr;
        ctx.beginPath();
        ctx.arc(gx + Math.cos(a) * rad, gy + Math.sin(a * 1.1) * rad, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawTreeAndExplosion(ctx: CanvasRenderingContext2D, W: number, H: number, elapsed: number): void {
    const b = this.burstEngine.burstProgress;

    // When Christmas tree is clicked to explode: visually pop/expand the painted tree silhouette + glowing pink-gold shockwave!
    if (b > 0.005 && this.bgReady) {
      const pop = Math.sin(b * Math.PI);
      const scale = 1 + pop * 0.14;
      const shakeX = Math.sin(b * 34) * pop * 12;
      const cx = SCENE_LANDMARKS.treeCenter.x * W;
      const cy = SCENE_LANDMARKS.treeCenter.y * H;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0.29 * W, 0.21 * H);
      ctx.lineTo(0.195 * W, 0.725 * H);
      ctx.lineTo(0.388 * W, 0.725 * H);
      ctx.closePath();
      ctx.clip();

      ctx.translate(cx + shakeX, cy);
      ctx.scale(scale, scale);
      ctx.translate(-cx, -cy);
      ctx.drawImage(this.bgImg, 0, 0, W, H);
      ctx.restore();

      // Radiant pink-gold magical burst flash over the tree
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const flash = ctx.createRadialGradient(cx, cy, 10, cx, cy, 0.22 * W * (0.7 + pop * 0.6));
      flash.addColorStop(0, `rgba(255, 224, 240, ${0.65 * pop})`);
      flash.addColorStop(0.42, `rgba(255, 152, 202, ${0.42 * pop})`);
      flash.addColorStop(1, 'rgba(255, 140, 190, 0)');
      ctx.fillStyle = flash;
      ctx.beginPath();
      ctx.arc(cx, cy, 0.26 * W, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Twinkling tree fairy lights + crown molding string lights
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    for (const bulb of this.treeBulbs) {
      const tw = 0.38 + 0.62 * (0.5 + 0.5 * Math.sin(elapsed * 3.4 + bulb.phase));
      const bx = bulb.x * W;
      const by = bulb.y * H;
      const col =
        this.treeLightMode === 'pink-dream'
          ? bulb.phase > 3.1
            ? '#ffaad4'
            : '#ffe8b6'
          : this.treeLightMode === 'vintage-color'
            ? bulb.vintageColor
            : '#ffe49e';

      const rad = bulb.size * (1.8 + tw * 1.4 + b * 2.2);
      const grad = ctx.createRadialGradient(bx, by, 0.5, bx, by, rad);
      grad.addColorStop(0, `rgba(255, 255, 245, ${0.75 * tw})`);
      grad.addColorStop(0.45, col);
      grad.addColorStop(1, 'rgba(255, 220, 150, 0)');
      ctx.globalAlpha = 0.52 * tw + b * 0.35;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bx, by, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crown string lights subtle twinkle
    for (const cb of this.crownBulbs) {
      const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(elapsed * 2.4 + cb.phase));
      const bx = cb.x * W;
      const by = cb.y * H;
      const g = ctx.createRadialGradient(bx, by, 1, bx, by, 14 * tw);
      g.addColorStop(0, `rgba(255, 246, 205, ${0.55 * tw})`);
      g.addColorStop(1, 'rgba(255, 205, 110, 0)');
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, 14 * tw, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tree topper star pulse
    const sx = SCENE_LANDMARKS.treeStar.x * W;
    const sy = SCENE_LANDMARKS.treeStar.y * H;
    const starGlow = 0.5 + 0.25 * Math.sin(elapsed * 3.8) + this.starMagicGlow * 0.8 + b * 0.6;
    const starRad = 46 * (0.85 + starGlow * 0.55);
    const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, starRad);
    sg.addColorStop(0, `rgba(255, 252, 225, ${Math.min(0.95, 0.45 * starGlow)})`);
    sg.addColorStop(0.5, `rgba(255, 214, 120, ${0.24 * starGlow})`);
    sg.addColorStop(1, 'rgba(255, 195, 80, 0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sx, sy, starRad, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawCinnamorollAndSpeakerFx(
    ctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    elapsed: number,
  ): void {
    // 1. Cinnamoroll joyful elastic squish-hop + rosy blush glow when tapped!
    if (this.cinnaBounce > 0.01 && this.bgReady) {
      const c = SCENE_LANDMARKS.cinnamoroll;
      const hop = Math.sin(this.cinnaBounce * Math.PI * 3) * this.cinnaBounce;
      const scaleX = 1 + hop * 0.055;
      const scaleY = 1 - hop * 0.045 + Math.abs(hop) * 0.05;
      const liftY = -Math.abs(hop) * 14;
      const cx = c.cx * W;
      const cy = c.cy * H;

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, (c.x2 - c.x1) * W * 0.52, (c.y2 - c.y1) * H * 0.52, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.translate(cx, cy + liftY);
      ctx.scale(scaleX, scaleY);
      ctx.rotate(Math.sin(this.cinnaBounce * Math.PI * 4) * 0.045);
      ctx.translate(-cx, -cy);
      ctx.drawImage(this.bgImg, 0, 0, W, H);
      ctx.restore();

      // Rosy glowing cheek blush highlight
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const cheek of [c.leftCheek, c.rightCheek]) {
        const chx = cheek.x * W;
        const chy = cheek.y * H + liftY;
        const cg = ctx.createRadialGradient(chx, chy, 1, chx, chy, 16);
        cg.addColorStop(0, `rgba(255, 146, 188, ${0.65 * this.cinnaBounce})`);
        cg.addColorStop(1, 'rgba(255, 146, 188, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(chx, chy, 16, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Brass gramophone warm pulsing glow when music is playing
    if (this.speakerPlaying) {
      const horn = SCENE_LANDMARKS.speakerHorn;
      const beat = 0.55 + 0.45 * Math.sin(elapsed * 8.5);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const g = ctx.createRadialGradient(
        horn.x * W,
        horn.y * H,
        4,
        horn.x * W,
        horn.y * H,
        42 + beat * 16,
      );
      g.addColorStop(0, `rgba(255, 224, 138, ${0.42 * beat})`);
      g.addColorStop(1, 'rgba(255, 190, 90, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(horn.x * W, horn.y * H, 58, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawCakeCandles(ctx: CanvasRenderingContext2D, W: number, H: number, elapsed: number): void {
    CAKE_CANDLES.forEach((c, idx) => {
      const x = c.x * W;
      const y = c.y * H;
      const lit = this.cakeCandlesLit[idx];

      if (!lit) {
        // Seamlessly mask out the painted flame tip using its sampled exact backdrop color + tiny dark wick!
        const [r, g, b] = c.backdropRgb;
        ctx.save();
        const mask = ctx.createRadialGradient(x, y - 2, 3, x, y - 2, 16);
        mask.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.99)`);
        mask.addColorStop(0.62, `rgba(${r}, ${g}, ${b}, 0.9)`);
        mask.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        ctx.fillStyle = mask;
        ctx.beginPath();
        ctx.ellipse(x, y - 2, 11, 20, 0, 0, Math.PI * 2);
        ctx.fill();

        // Crisp tiny extinguished dark wick dot right at candle top
        ctx.fillStyle = '#251814';
        ctx.fillRect(x - 1, y + 6, 2, 5);
        ctx.restore();
        return;
      }

      // Live animated flickering golden flame responding dramatically to breath blowing!
      const tilt = this.blowForce * 16 + Math.sin(elapsed * (13 + idx * 2.1) + idx) * (1.8 + this.blowForce * 5);
      const shrink = 1 - this.blowForce * 0.36;

      // When blowing strongly, partially mask static painted upright flame so tilted animated flame shines!
      if (this.blowForce > 0.15) {
        const [r, g, b] = c.backdropRgb;
        ctx.save();
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${Math.min(0.82, this.blowForce * 0.85)})`;
        ctx.beginPath();
        ctx.ellipse(x, y - 2, 7, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Soft warm candlelight halo
      const haloR = (18 + Math.sin(elapsed * 11 + idx) * 2.5) * shrink;
      const halo = ctx.createRadialGradient(x + tilt * 0.4, y, 1, x + tilt * 0.4, y, haloR);
      halo.addColorStop(0, 'rgba(255, 245, 198, 0.72)');
      halo.addColorStop(0.45, 'rgba(255, 178, 64, 0.35)');
      halo.addColorStop(1, 'rgba(255, 120, 20, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x + tilt * 0.4, y, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Dynamic teardrop flame bending with wind
      ctx.beginPath();
      ctx.moveTo(x, y + 7);
      ctx.quadraticCurveTo(x - 4.5 * shrink + tilt * 0.3, y, x + tilt * 0.65, y - 13 * shrink);
      ctx.quadraticCurveTo(x + 4.5 * shrink + tilt * 0.3, y, x, y + 7);
      ctx.fillStyle = 'rgba(255, 232, 138, 0.88)';
      ctx.fill();
      ctx.restore();
    });
  }

  private drawAnimeBoyElf(ctx: CanvasRenderingContext2D, W: number, H: number, elapsed: number): void {
    if (this.fairyState === 'hidden' || !this.fairyReady) return;

    const anchor = SCENE_LANDMARKS.fairyAnchor;
    const ease =
      this.fairyState === 'entering' ? 1 - Math.pow(1 - this.fairyEnterProg, 3) : 1;

    const hoverY = Math.sin(elapsed * 2.8) * 9;
    const speakBob = this.fairySpeaking ? Math.sin(elapsed * 14) * (2 + this.fairySmoothAmp * 4) : 0;
    const fx = anchor.x * W;
    const fy = anchor.y * H + (1 - ease) * 70 + hoverY + speakBob;

    const baseHeight = 0.255 * H * (0.2 + ease * 0.8);
    const aspect = this.fairyImg.width / Math.max(1, this.fairyImg.height);
    const drawH = baseHeight * (1 + this.fairySmoothAmp * 0.045);
    const drawW = drawH * aspect;

    // 1. Soft golden-ice fairy aura behind our anime-boy elf (keeps his face crisp!)
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const auraR = drawH * (0.58 + this.fairySmoothAmp * 0.18);
    const aura = ctx.createRadialGradient(fx, fy, 10, fx, fy, auraR);
    aura.addColorStop(0, `rgba(255, 240, 198, ${(0.32 + this.fairySmoothAmp * 0.2) * ease})`);
    aura.addColorStop(0.55, `rgba(176, 224, 255, ${(0.18 + this.fairySmoothAmp * 0.12) * ease})`);
    aura.addColorStop(1, 'rgba(255, 200, 230, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(fx, fy, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Pulsing magic speech wave ring when he speaks!
    if (this.fairySpeaking) {
      const waveR = drawH * (0.38 + ((elapsed * 1.1) % 0.42));
      const waveA = (1 - ((elapsed * 1.1) % 0.42) / 0.42) * (0.28 + this.fairySmoothAmp * 0.35);
      ctx.strokeStyle = `rgba(255, 234, 174, ${waveA})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(fx, fy - drawH * 0.06, waveR, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Crisp transparent Anime-Boy Christmas Elf sprite with subtle lively speech tilt
    ctx.save();
    ctx.globalAlpha = ease;
    ctx.translate(fx, fy);
    const tilt = Math.sin(elapsed * 1.9) * 0.045 + (this.fairySpeaking ? Math.sin(elapsed * 9) * 0.03 * this.fairySmoothAmp : 0);
    ctx.rotate(tilt);
    ctx.shadowColor = 'rgba(255, 228, 165, 0.55)';
    ctx.shadowBlur = 18;
    ctx.drawImage(this.fairyImg, -drawW * 0.5, -drawH * 0.5, drawW, drawH);

    // Subtle animated glowing star sparkle at his wand tip (right-lower side of sprite)
    const wandX = drawW * 0.35;
    const wandY = drawH * 0.04;
    const sparkleR = 10 + Math.sin(elapsed * 8) * 4 + this.fairySmoothAmp * 10;
    const wg = ctx.createRadialGradient(wandX, wandY, 1, wandX, wandY, sparkleR);
    wg.addColorStop(0, 'rgba(255, 255, 228, 0.95)');
    wg.addColorStop(0.5, 'rgba(255, 214, 110, 0.48)');
    wg.addColorStop(1, 'rgba(255, 200, 90, 0)');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.arc(wandX, wandY, sparkleR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Orbiting tiny golden stardust dots around him
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 10; i++) {
      const a = elapsed * (1.5 + (i % 3) * 0.3) + (i / 10) * Math.PI * 2;
      const rx = drawW * (0.55 + (i % 2) * 0.15);
      const ry = drawH * 0.42;
      const px = fx + Math.cos(a) * rx;
      const py = fy + Math.sin(a) * ry * 0.65;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 238, 178, 0.85)' : 'rgba(186, 232, 255, 0.8)';
      ctx.beginPath();
      ctx.arc(px, py, 2.2 + (i % 2) * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawScatteredPinkBows(ctx: CanvasRenderingContext2D, W: number, H: number): void {
    if (!this.bowReady) return;

    // Sort by depth so foreground silk bows gracefully pass over background bows
    const active = this.burstEngine.particles.filter((p) => p.active);
    active.sort((a, b) => a.depth - b.depth);

    for (const p of active) {
      const fade = p.age > p.maxAge - 1.4 ? Math.max(0, (p.maxAge - p.age) / 1.4) : 1;
      const size = 54 * p.depth;
      const aspect = this.bowImg.width / Math.max(1, this.bowImg.height);
      const w = size * aspect;
      const h = size;
      // 3D tumbling perspective foreshortening as the satin ribbon bow spins in air!
      const flipScale = p.settled ? 1 : Math.max(0.22, Math.abs(Math.cos(p.flipPhase)));

      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(p.x * W, p.y * H);
      ctx.rotate(p.rot);
      ctx.scale(flipScale, 1);
      ctx.shadowColor = 'rgba(20, 8, 14, 0.38)';
      ctx.shadowBlur = p.settled ? 6 : 12;
      ctx.shadowOffsetY = p.settled ? 3 : 6;
      ctx.drawImage(this.bowImg, -w * 0.5, -h * 0.5, w, h);
      ctx.restore();
    }
  }

  private drawForegroundParticles(
    ctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    elapsed: number,
  ): void {
    // 1. Curling translucent candle smoke wisps
    for (const sm of this.smokeWisps) {
      const t = sm.life / sm.maxLife;
      const alpha = Math.sin(t * Math.PI) * 0.42;
      const g = ctx.createRadialGradient(sm.x * W, sm.y * H, 1, sm.x * W, sm.y * H, sm.radius);
      g.addColorStop(0, `rgba(236, 242, 248, ${alpha})`);
      g.addColorStop(1, 'rgba(236, 242, 248, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sm.x * W, sm.y * H, sm.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Expanding golden sound/magic shockwave rings
    for (const ring of this.soundRings) {
      ctx.save();
      ctx.strokeStyle = ring.color;
      ctx.globalAlpha = Math.max(0, ring.alpha);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(ring.x * W, ring.y * H, ring.radius * W, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Burst sparks, floating hearts & musical notes
    for (const sp of this.sparks) {
      const t = sp.life / sp.maxLife;
      const alpha = Math.sin(t * Math.PI);
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      if (sp.symbol) {
        ctx.font = `bold ${Math.round(sp.size)}px "Segoe UI", "PingFang SC", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = sp.color;
        ctx.shadowBlur = 10;
        ctx.fillStyle = sp.color;
        ctx.fillText(sp.symbol, sp.x * W, sp.y * H);
      } else {
        ctx.globalCompositeOperation = 'screen';
        const g = ctx.createRadialGradient(sp.x * W, sp.y * H, 0.5, sp.x * W, sp.y * H, sp.size * 2.2);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.45, sp.color);
        g.addColorStop(1, 'rgba(255, 220, 180, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sp.x * W, sp.y * H, sp.size * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. Warm indoor atmospheric dust motes
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const m of this.dustMotes) {
      const tw = 0.25 + 0.35 * Math.sin(elapsed * 1.5 + m.drift);
      ctx.fillStyle = `rgba(255, 232, 178, ${tw})`;
      ctx.beginPath();
      ctx.arc(m.x * W, m.y * H, m.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
