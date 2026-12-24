export interface FireworkRocket {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  age: number;
  duration: number;
  paletteIndex: number;
  pattern: 'peony' | 'double-ring' | 'willow' | 'heart';
}

export interface FireworkSpark {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  color: string;
  twinklePhase: number;
  gravity: number;
  drag: number;
}

export interface FireworkFlash {
  x: number;
  y: number;
  age: number;
  life: number;
  radius: number;
  color: string;
}

const FIREWORK_PALETTES: ReadonlyArray<ReadonlyArray<string>> = [
  ['#ff9ec4', '#ffd8a8', '#fff4e6', '#ff6fa5'], // Rose pink & champagne gold
  ['#7cf5d4', '#9be4ff', '#e8fcff', '#ffe29a'], // Aurora mint & ice blue
  ['#ffd97d', '#ffae66', '#fff7dc', '#ff8fb8'], // Warm Christmas gold & blush
  ['#c9b6ff', '#ff9fd0', '#eef2ff', '#9be0ff'], // Starlight lavender & sakura
  ['#ff7d8a', '#ffd384', '#fff5de', '#ffa9c6'], // Festive crimson-rose & pearl
];

const PATTERNS: ReadonlyArray<FireworkRocket['pattern']> = [
  'peony',
  'double-ring',
  'willow',
  'heart',
];

/**
 * Pure simulation engine for outdoor winter aurora fireworks:
 * - Rising luminous comet trails to the tapped sky coordinate
 * - Multi-pattern bursts (peony, double-ring, golden willow, romantic heart)
 * - Auto-idles cleanly when no rockets or sparks remain
 */
export class OutdoorFireworksEngine {
  readonly rockets: FireworkRocket[] = [];
  readonly sparks: FireworkSpark[] = [];
  readonly flashes: FireworkFlash[] = [];
  private launchCursor = 0;

  constructor(private readonly onBurst?: () => void) {}

  launch(targetX: number, targetY: number, viewWidth: number, viewHeight: number): void {
    const w = Math.max(1, viewWidth);
    const h = Math.max(1, viewHeight);
    const clampedX = Math.max(w * 0.06, Math.min(w * 0.94, targetX));
    const clampedY = Math.max(h * 0.08, Math.min(h * 0.72, targetY));

    // Launch gracefully from near the horizon directly below the tapped spot
    const drift = (Math.random() - 0.5) * Math.min(90, w * 0.12);
    const startX = Math.max(w * 0.08, Math.min(w * 0.92, clampedX + drift));
    const startY = h * 0.96;

    const paletteIndex = this.launchCursor % FIREWORK_PALETTES.length;
    const pattern = PATTERNS[this.launchCursor % PATTERNS.length];
    this.launchCursor += 1;

    // Cap simultaneous rockets so rapid tapping stays locked at 60fps
    if (this.rockets.length >= 7) {
      this.rockets.shift();
    }

    this.rockets.push({
      x: startX,
      y: startY,
      prevX: startX,
      prevY: startY,
      startX,
      startY,
      targetX: clampedX,
      targetY: clampedY,
      age: 0,
      duration: 0.34 + Math.random() * 0.12,
      paletteIndex,
      pattern,
    });
  }

  private spawnBurst(rocket: FireworkRocket, viewScale: number): void {
    const palette = FIREWORK_PALETTES[rocket.paletteIndex % FIREWORK_PALETTES.length];
    const scale = Math.max(0.65, Math.min(1.4, viewScale));

    this.flashes.push({
      x: rocket.targetX,
      y: rocket.targetY,
      age: 0,
      life: 0.34,
      radius: 78 * scale,
      color: palette[0],
    });

    const pushSpark = (
      vx: number,
      vy: number,
      life: number,
      size: number,
      color: string,
      gravity: number,
      drag: number,
    ) => {
      if (this.sparks.length >= 460) {
        this.sparks.shift();
      }
      this.sparks.push({
        x: rocket.targetX,
        y: rocket.targetY,
        prevX: rocket.targetX,
        prevY: rocket.targetY,
        vx,
        vy,
        age: 0,
        life,
        size,
        color,
        twinklePhase: Math.random() * Math.PI * 2,
        gravity,
        drag,
      });
    };

    if (rocket.pattern === 'heart') {
      const count = 48;
      for (let i = 0; i < count; i++) {
        const t = (i / count) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        const speed = (6.8 + Math.random() * 1.4) * scale;
        const col = palette[i % palette.length];
        pushSpark(
          hx * speed,
          hy * speed,
          1.15 + Math.random() * 0.4,
          2.0 + Math.random() * 1.1,
          col,
          62 * scale,
          0.955,
        );
      }
      // Inner glittering gold dust inside the heart
      for (let i = 0; i < 18; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (24 + Math.random() * 64) * scale;
        pushSpark(
          Math.cos(ang) * spd,
          Math.sin(ang) * spd,
          0.85 + Math.random() * 0.35,
          1.5 + Math.random() * 0.8,
          '#fff6dc',
          74 * scale,
          0.95,
        );
      }
    } else if (rocket.pattern === 'double-ring') {
      for (let ring = 0; ring < 2; ring++) {
        const count = ring === 0 ? 40 : 24;
        const baseSpd = (ring === 0 ? 158 : 88) * scale;
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
          const spd = baseSpd * (0.88 + Math.random() * 0.24);
          const col = ring === 0 ? palette[i % palette.length] : '#fff6df';
          pushSpark(
            Math.cos(ang) * spd,
            Math.sin(ang) * spd,
            (ring === 0 ? 1.15 : 0.9) + Math.random() * 0.35,
            (ring === 0 ? 2.1 : 1.7) + Math.random() * 0.9,
            col,
            78 * scale,
            0.952,
          );
        }
      }
    } else if (rocket.pattern === 'willow') {
      const count = 58;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
        const spd = (65 + Math.random() * 125) * scale;
        const col = i % 3 === 0 ? '#fff5d6' : palette[i % palette.length];
        pushSpark(
          Math.cos(ang) * spd,
          Math.sin(ang) * spd - 18 * scale,
          1.45 + Math.random() * 0.55,
          1.8 + Math.random() * 1.0,
          col,
          112 * scale,
          0.962,
        );
      }
    } else {
      // Classic lush chrysanthemum peony burst
      const count = 62;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (55 + Math.random() * 145) * scale;
        const col = palette[i % palette.length];
        pushSpark(
          Math.cos(ang) * spd,
          Math.sin(ang) * spd,
          1.05 + Math.random() * 0.5,
          1.8 + Math.random() * 1.2,
          col,
          82 * scale,
          0.954,
        );
      }
    }

    this.onBurst?.();
  }

  step(dt: number, viewScale = 1): void {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

    // Advance ascending rockets
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.prevX = r.x;
      r.prevY = r.y;
      r.age += safeDt;
      const t = Math.min(1, r.age / r.duration);
      const easeOut = 1 - Math.pow(1 - t, 2.2);
      const arcLift = Math.sin(t * Math.PI) * 14;
      r.x = r.startX + (r.targetX - r.startX) * easeOut;
      r.y = r.startY + (r.targetY - r.startY) * easeOut - arcLift;
      if (t >= 1) {
        this.spawnBurst(r, viewScale);
        this.rockets.splice(i, 1);
      }
    }

    // Advance burst sparks
    const dragPow = safeDt * 60;
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.prevX = s.x;
      s.prevY = s.y;
      s.age += safeDt;
      if (s.age >= s.life) {
        this.sparks.splice(i, 1);
        continue;
      }
      const d = Math.pow(s.drag, dragPow);
      s.vx *= d;
      s.vy = s.vy * d + s.gravity * safeDt;
      s.x += s.vx * safeDt;
      s.y += s.vy * safeDt;
    }

    // Advance sky flash halos
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.age += safeDt;
      if (f.age >= f.life) {
        this.flashes.splice(i, 1);
      }
    }
  }

  activeCount(): number {
    return this.rockets.length + this.sparks.length + this.flashes.length;
  }

  clear(): void {
    this.rockets.length = 0;
    this.sparks.length = 0;
    this.flashes.length = 0;
  }
}

export interface OutdoorFireworksLayer {
  launchAt: (clientX: number, clientY: number) => void;
  clear: () => void;
  activeCount: () => number;
  dispose: () => void;
}

/**
 * Full-viewport transparent additive canvas layer rendering crisp night-sky fireworks
 * directly over the outdoor aurora world. Sleeps at 0% CPU whenever idle.
 */
export function createOutdoorFireworksLayer(onBurst?: () => void): OutdoorFireworksLayer {
  const canvas = document.createElement('canvas');
  canvas.id = 'yunyun-fireworks-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d')!;
  const engine = new OutdoorFireworksEngine(onBurst);

  let width = 1;
  let height = 1;
  let dpr = 1;
  let rafId: number | null = null;
  let lastTs = 0;

  const resize = (): void => {
    width = Math.max(1, window.innerWidth);
    height = Math.max(1, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  };
  resize();
  window.addEventListener('resize', resize);

  const renderFrame = (ts: number): void => {
    const dt = lastTs ? Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000)) : 0.016;
    lastTs = ts;

    const viewScale = Math.min(width, height) / 480;
    engine.step(dt, viewScale);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (engine.activeCount() === 0) {
      rafId = null;
      lastTs = 0;
      return;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'lighter';

    // 1. Soft sky bloom flashes at burst epicenters
    for (const f of engine.flashes) {
      const p = f.age / f.life;
      const alpha = Math.pow(1 - p, 1.8) * 0.52;
      const rad = f.radius * (0.45 + p * 0.9);
      const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, rad);
      grad.addColorStop(0, `rgba(255, 250, 232, ${alpha})`);
      grad.addColorStop(0.45, f.color);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalAlpha = alpha;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(f.x, f.y, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Ascending golden comet trails
    ctx.lineCap = 'round';
    for (const r of engine.rockets) {
      const dx = r.x - r.prevX;
      const dy = r.y - r.prevY;
      ctx.globalAlpha = 0.92;
      ctx.strokeStyle = '#ffe9b8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(r.x - dx * 3.4, r.y - dy * 3.4);
      ctx.lineTo(r.x, r.y);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(r.x, r.y, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Bursting colorful sparks with luminous motion trails & late-life twinkle
    for (const s of engine.sparks) {
      const p = s.age / s.life;
      const fade = Math.pow(Math.max(0, 1 - p), 1.35);
      const twinkle = p > 0.55 ? 0.55 + 0.45 * Math.sin(s.age * 28 + s.twinklePhase) : 1;
      const alpha = fade * twinkle;
      if (alpha <= 0.015) continue;

      const tx = s.prevX - (s.x - s.prevX) * 2.1;
      const ty = s.prevY - (s.y - s.prevY) * 2.1;

      ctx.globalAlpha = alpha * 0.82;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = Math.max(0.8, s.size * 0.82);
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();

      ctx.globalAlpha = alpha;
      ctx.fillStyle = p < 0.25 ? '#ffffff' : s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, Math.max(0.7, s.size * (1 - p * 0.42)), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    rafId = window.requestAnimationFrame(renderFrame);
  };

  const ensureRunning = (): void => {
    if (rafId === null) {
      lastTs = 0;
      rafId = window.requestAnimationFrame(renderFrame);
    }
  };

  return {
    launchAt(clientX: number, clientY: number) {
      engine.launch(clientX, clientY, width, height);
      ensureRunning();
    },
    clear() {
      engine.clear();
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
    activeCount() {
      return engine.activeCount();
    },
    dispose() {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      window.removeEventListener('resize', resize);
      canvas.remove();
    },
  };
}
