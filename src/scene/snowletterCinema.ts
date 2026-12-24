/**
 * Cinematic Snowletter Dynamic Silver-Fir Christmas Tree overlay
 * Faithful to https://shrimp19.github.io/snowletter/ :
 *   1. Screen gently fades to deep midnight twilight black
 *   2. Poetic code scrolls softly on left margin launching starlight couriers
 *   3. 26 tiers of frosted moon-silver fir branches sprout stroke-by-stroke
 *   4. 71 metallic gold/ice/pearl/steel/violet baubles bloom across the tree
 *   5. Dual ice-blue & pale-gold silk light ribbons spiral upward with depth occlusion
 *   6. Radiant 5-pointed pale-gold star topper ignites at apex with flare streak
 *   7. After admiring the completed tree, screen smoothly fades back to the original scene
 */

export interface SnowletterPhaseState {
  phase: 'idle' | 'fade-in' | 'playing' | 'hold' | 'fade-out' | 'done';
  /** Overall overlay opacity [0, 1] */
  overlayOpacity: number;
  /** Internal Snowletter choreography timestamp in seconds */
  animTime: number;
  /** Greeting text opacity [0, 1] */
  greetingOpacity: number;
  /** True when the overlay fully covers the screen (safe to pause 3D background rendering) */
  fullyOpaque: boolean;
}

export const SNOWLETTER_TIMELINE = {
  fadeInDuration: 1.05,
  animLeadOffset: 0.45,
  treePeakAnimTime: 10.2,
  holdDuration: 3.1,
  fadeOutDuration: 1.55,
} as const;

export function computeSnowletterPhase(elapsedSec: number): SnowletterPhaseState {
  if (elapsedSec < 0) {
    return {
      phase: 'idle',
      overlayOpacity: 0,
      animTime: 0,
      greetingOpacity: 0,
      fullyOpaque: false,
    };
  }

  const { fadeInDuration, animLeadOffset, treePeakAnimTime, holdDuration, fadeOutDuration } =
    SNOWLETTER_TIMELINE;
  const playEnd = animLeadOffset + treePeakAnimTime; // 10.65s
  const holdEnd = playEnd + holdDuration; // 13.75s
  const totalEnd = holdEnd + fadeOutDuration; // 15.30s

  const animTime = Math.max(0, elapsedSec - animLeadOffset);
  const greetingSmooth = Math.max(0, Math.min(1, (animTime - 8.2) / 1.4));
  const greetingOpacity = greetingSmooth * greetingSmooth * (3 - 2 * greetingSmooth);

  if (elapsedSec < fadeInDuration) {
    const p = elapsedSec / fadeInDuration;
    const ease = p * p * (3 - 2 * p);
    return {
      phase: 'fade-in',
      overlayOpacity: ease,
      animTime,
      greetingOpacity,
      fullyOpaque: false,
    };
  }

  if (elapsedSec < playEnd) {
    return {
      phase: 'playing',
      overlayOpacity: 1,
      animTime,
      greetingOpacity,
      fullyOpaque: true,
    };
  }

  if (elapsedSec < holdEnd) {
    return {
      phase: 'hold',
      overlayOpacity: 1,
      animTime,
      greetingOpacity,
      fullyOpaque: true,
    };
  }

  if (elapsedSec < totalEnd) {
    const p = (elapsedSec - holdEnd) / fadeOutDuration;
    const ease = 1 - p * p * (3 - 2 * p);
    return {
      phase: 'fade-out',
      overlayOpacity: ease,
      animTime,
      greetingOpacity: greetingOpacity * ease,
      fullyOpaque: false,
    };
  }

  return {
    phase: 'done',
    overlayOpacity: 0,
    animTime,
    greetingOpacity: 0,
    fullyOpaque: false,
  };
}

export interface SnowletterCinemaApi {
  start: () => boolean;
  isPlaying: () => boolean;
  isBackgroundPaused: () => boolean;
  stop: () => void;
  dispose: () => void;
}

const TAU = Math.PI * 2;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const sm = (x: number) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};

function createRng(seedInit: number) {
  let state = seedInit >>> 0;
  const random = (): number => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const between = (a: number, b: number) => a + random() * (b - a);
  const pick = <T,>(arr: ReadonlyArray<T>): T => arr[Math.floor(random() * arr.length)];
  const gauss = () => random() + random() + random() - 1.5;
  return { random, between, pick, gauss };
}

function rgba(r: number, g: number, b: number, a: number): string {
  return `rgba(${r},${g},${b},${Math.max(0, a)})`;
}

function makeSurface(w: number, h: number): HTMLCanvasElement {
  const e = document.createElement('canvas');
  e.width = Math.max(1, Math.ceil(w));
  e.height = Math.max(1, Math.ceil(h));
  return e;
}

function wash(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  stops: ReadonlyArray<[number, string]>,
  rx = 1,
  ry = 1,
): void {
  c.save();
  c.translate(x, y);
  c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
  for (const [k, col] of stops) g.addColorStop(k, col);
  c.fillStyle = g;
  c.fillRect(-r, -r, 2 * r, 2 * r);
  c.restore();
}

function drawPath(
  c: CanvasRenderingContext2D,
  pts: ReadonlyArray<[number, number]>,
  col: string | null,
  width = 1,
  close = false,
): void {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (close) c.closePath();
  if (col) {
    c.strokeStyle = col;
    c.lineWidth = width;
    c.stroke();
  }
}

function polygon(c: CanvasRenderingContext2D, pts: ReadonlyArray<[number, number]>, col: string): void {
  drawPath(c, pts, null, 1, true);
  c.fillStyle = col;
  c.fill();
}

function flare(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string): void {
  c.save();
  c.translate(x, y);
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(0, -r);
  c.quadraticCurveTo(r * 0.06, -r * 0.08, r * 0.72, 0);
  c.quadraticCurveTo(r * 0.07, r * 0.06, 0, r);
  c.quadraticCurveTo(-r * 0.05, r * 0.08, -r * 0.72, 0);
  c.quadraticCurveTo(-r * 0.06, -r * 0.07, 0, -r);
  c.fill();
  c.restore();
}

const SCORE_LINES = [
  'function growFir(seed) {',
  '  const fir = root(seed);',
  '  for (const bud of fir) {',
  '    branch(bud).open();',
  '  }',
  '  return fir;',
  '}',
  '',
  '',
  'const frost = new Frost();',
  'for (const tip of needles) {',
  '  frost.settle(tip, {',
  '    tint: "moon silver",',
  '    weight: 0.08',
  '  });',
  '}',
  '',
  '',
  'function windLights(fir) {',
  '  const silk = spiral(fir);',
  '  silk.wind("ice blue");',
  '  silk.wind("pale gold");',
  '  silk.follow(starlight);',
  '}',
  '',
  '',
  'const snow = field("night");',
  'snow.drift({',
  '  wind: 0.12,',
  '  depth: "far to near"',
  '});',
  'snow.reflect(theStar);',
  '',
  '',
];

const METAL_TONES: Record<string, [string, string, string, string]> = {
  gold: ['#fff9cb', '#efcd83', '#ad8046', '#5f4f41'],
  ice: ['#fff', '#d6e9fb', '#7799bd', '#354966'],
  pearl: ['#fff9ef', '#f3e7d5', '#a7a8ad', '#5a6372'],
  steel: ['#dedffb', '#7498c2', '#334c75', '#182539'],
  violet: ['#ffefff', '#c6a6cf', '#846b98', '#383a58'],
};

const PRESENTS: ReadonlyArray<[number, number, number, number, number, 'navy' | 'white' | 'pale']> = [
  [-188, 541, 25, 30, 12, 'navy'],
  [-166, 537, 18, 23, 10, 'white'],
  [-144, 550, 32, 24, 13, 'pale'],
  [-136, 563, 24, 33, 11, 'navy'],
  [-61, 566, 37, 17, 13, 'white'],
  [-21, 577, 19, 15, 10, 'pale'],
  [30, 566, 34, 28, 14, 'navy'],
  [31, 531, 20, 13, 9, 'white'],
  [92, 557, 18, 15, 7, 'pale'],
];

interface BranchNeedle {
  f: number;
  px: number;
  py: number;
  dx: number;
  dy: number;
  h: number;
  w: number;
  col: string;
}

interface BranchEntry {
  z: number;
  x: number;
  y: number;
  radius: number;
  drop: number;
  shade: number;
  birth: number;
  duration: number;
  pts: BranchNeedle[];
}

interface StrokeEvent {
  time: number;
  kind: 'line' | 'dot' | 'star';
  p: any[];
}

interface WirePoint {
  x: number;
  y: number;
  front: boolean;
  u: number;
}

interface TreeGeometryCache {
  branches: BranchEntry[];
  baubles: Array<{ x: number; y: number; r: number; tone: string; z: number; appear: number }>;
  glints: Array<{ arm: BranchEntry; f: number; x: number; y: number; r: number; phase: number; spd: number }>;
  jets: Array<{ branch: BranchEntry; row: number; lane: number; travel: number }>;
  snowflakes: Array<{ x: number; y: number; d: number; p: number }>;
  bursts: Array<Array<[number, number, number]>>;
  wire: WirePoint[][];
  strokes: StrokeEvent[];
}

const CROWN_Y = 104;
const FOOT_Y = 545;

function projectTree(x: number, y: number, z: number): [number, number] {
  return [x, y + z * 0.16];
}

function onBranch(b: BranchEntry, f: number): [number, number] {
  return projectTree(b.x * f, b.y + b.drop * Math.pow(f, 0.83) - 11 * f * f * f, b.z * f);
}

function buildTreeGeometryCache(): TreeGeometryCache {
  const rng = createRng(82361);
  const branches: BranchEntry[] = [];
  const baubles: TreeGeometryCache['baubles'] = [];
  const glints: TreeGeometryCache['glints'] = [];
  const jets: TreeGeometryCache['jets'] = [];
  const snowflakes: TreeGeometryCache['snowflakes'] = [];
  const bursts: TreeGeometryCache['bursts'] = [];
  const needles = ['#edf7ff', '#b9d6f2', '#e0e5fb', '#a7b9db', '#fff8ed', '#c9e0eb', '#a0c1dc'];

  for (let tier = 0; tier < 26; tier++) {
    const u = (tier + 0.3) / 26;
    const half = 8 + 171 * Math.pow(u, 0.94);
    const y = CROWN_Y + u * (FOOT_Y - CROWN_Y - 28);
    const n = 12 + Math.floor(u * 8);
    for (let j = 0; j < n; j++) {
      const a = (j / n) * TAU + tier * 2.399 + rng.between(-0.1, 0.1);
      const radius = half * rng.between(0.72, 1.08);
      const z = Math.sin(a) * radius;
      const x = Math.cos(a) * radius;
      const arm: BranchEntry = {
        z,
        x,
        y,
        radius,
        drop: rng.between(11, 27) + u * 17,
        shade: Math.sin(a) * 0.5 + 0.5,
        birth: 0,
        duration: 1,
        pts: [],
      };
      const num = Math.ceil(12 + radius * 0.37);
      for (let k = 0; k < num; k++) {
        const f = rng.between(0.09, 1);
        const len = rng.between(3, 9) * (1.2 - 0.44 * f) * (1 + 0.28 * u);
        const s = rng.random() < 0.5 ? -1 : 1;
        const px = x * f + rng.gauss() * 3.2;
        const py = y + arm.drop * Math.pow(f, 0.83) - 11 * f * f * f + z * f * 0.16 + rng.gauss() * 2.9;
        const dx = Math.cos(a) * len * (0.2 + rng.random() * 0.6) + s * len * 0.5;
        const dy = -len * rng.between(0.48, 1.15);
        arm.pts.push({ f, px, py, dx, dy, h: rng.random(), w: rng.between(0.35, 0.9), col: rng.pick(needles) });
        if (rng.random() < 0.008) {
          glints.push({
            arm,
            f,
            x: px,
            y: py,
            r: rng.between(0.9, 3.1),
            phase: rng.between(0, TAU),
            spd: rng.between(0.75, 1.8),
          });
        }
      }
      branches.push(arm);
    }
  }
  branches.sort((a, b) => a.z - b.z);

  for (let j = 0; j < 71; j++) {
    const u = Math.sqrt(rng.between(0.005, 0.97));
    const a = rng.between(-0.23, Math.PI + 0.23);
    const rad = (9 + 164 * u) * rng.between(0.75, 1.01);
    const z = Math.sin(a) * rad;
    baubles.push({
      x: Math.cos(a) * rad,
      y: CROWN_Y + u * (FOOT_Y - CROWN_Y - 30) + z * 0.16,
      r: rng.between(2.4, 5.4) * (0.68 + 0.68 * u),
      tone: rng.pick(['gold', 'gold', 'ice', 'ice', 'pearl', 'steel', 'violet']),
      z,
      appear: 4.3 + rng.between(0, 1.85),
    });
  }
  baubles.sort((a, b) => a.z - b.z);

  const wire: WirePoint[][] = [];
  for (const strand of [0, 1]) {
    const points: WirePoint[] = [];
    for (let i = 0; i <= 690; i++) {
      const u = i / 690;
      const a = u * TAU * (strand ? 4.8 : 4.15) + (strand ? 1.95 : -0.62);
      const r = (5 + 186 * Math.pow(u, 0.9)) * (strand ? 1.04 : 1);
      const z = r * Math.sin(a);
      points.push({ x: Math.cos(a) * r, y: CROWN_Y - 6 + u * 426 + z * 0.14, front: z >= 0, u });
    }
    wire.push(points);
  }

  const strokes: StrokeEvent[] = [];
  for (const b of branches) {
    const height = (FOOT_Y - b.y) / (FOOT_Y - CROWN_Y);
    b.birth = 0.85 + height * 1.95 + rng.between(0, 2.25) + 0.54 * Math.sin(b.y * 0.04 + b.x * 0.016);
    b.duration = rng.between(0.83, 1.63);
    const spine = rgba(162, 190, 211, 0.29 + 0.34 * b.shade);
    let previous = onBranch(b, 0);
    for (let i = 1; i <= 20; i++) {
      const f = i / 20;
      const next = onBranch(b, f);
      strokes.push({
        time: b.birth + b.duration * f,
        kind: 'line',
        p: [previous[0], previous[1], next[0], next[1], spine, 0.72, 1],
      });
      previous = next;
    }
    for (const n of b.pts) {
      const reach = b.birth + b.duration * n.f;
      const bud = reach + 0.09 + n.h * 0.2;
      const midX = n.px + n.dx * 0.46;
      const midY = n.py + n.dy * 0.46;
      const tipX = n.px + n.dx;
      const tipY = n.py + n.dy;
      const alpha = (0.28 + 0.57 * b.shade) * (0.57 + 0.43 * n.h);
      strokes.push({ time: bud, kind: 'line', p: [n.px, n.py, midX, midY, n.col, n.w, alpha] });
      strokes.push({ time: bud + 0.13, kind: 'line', p: [midX, midY, tipX, tipY, n.col, n.w, alpha] });
      if (n.h > 0.39) {
        strokes.push({
          time: bud + 0.31 + n.h * 0.16,
          kind: 'dot',
          p: [tipX, tipY, n.w * (b.z > 0 ? 1.17 : 0.78), n.col, alpha],
        });
      }
      if (n.h > 0.83) {
        strokes.push({ time: bud + 0.54, kind: 'dot', p: [n.px, n.py, n.w * 1.2, n.col, 0.92] });
      }
      if (b.z > 0 && n.h > 0.946) {
        strokes.push({ time: bud + 0.6, kind: 'star', p: [tipX, tipY, 2 + n.w * 2.4, '#f8fcff', 0.65] });
      }
    }
  }
  strokes.sort((a, b) => a.time - b.time);

  const chosen = branches.filter((b, i) => i % 19 === 0 && Math.abs(b.x) > 6);
  for (const [i, branch] of chosen.entries()) {
    jets.push({ branch, row: i * 5, lane: rng.between(0, 1), travel: rng.between(0.68, 1.1) });
  }
  for (let i = 0; i < 160; i++) {
    snowflakes.push({ x: rng.random(), y: rng.random(), d: rng.random(), p: rng.between(0, TAU) });
  }
  for (let i = 0; i < 3; i++) {
    const sparks: Array<[number, number, number]> = [];
    for (let n = 0; n < 90; n++) {
      const a = rng.between(0, TAU);
      const z = rng.between(-1, 1);
      const r = Math.sqrt(1 - z * z);
      sparks.push([Math.cos(a) * r, Math.sin(a) * r, rng.random()]);
    }
    bursts.push(sparks);
  }

  return { branches, baubles, glints, jets, snowflakes, bursts, wire, strokes };
}

function drawBauble(
  c: CanvasRenderingContext2D,
  b: { x: number; y: number; r: number; tone: string },
): void {
  const { x, y, r } = b;
  const p = METAL_TONES[b.tone] ?? METAL_TONES.gold;
  drawPath(c, [[x, y - r * 2], [x, y - r]], '#97a9bc', 0.55);
  c.fillStyle = '#bdad88';
  c.fillRect(x - r * 0.25, y - r - 1.3, r * 0.5, 1.7);
  const g = c.createRadialGradient(x - r * 0.39, y - r * 0.43, 0.12, x + r * 0.12, y + r * 0.15, r * 1.15);
  const stops = [0, 0.25, 0.73, 0.92, 1];
  const cols = [p[0], p[1], p[2], p[3], p[2]];
  for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i], cols[i]);
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
  c.fillStyle = '#ffffffdf';
  c.beginPath();
  c.ellipse(x - r * 0.31, y - r * 0.46, r * 0.22, r * 0.12, -0.5, 0, TAU);
  c.fill();
}

function drawGift(
  c: CanvasRenderingContext2D,
  [x, y, w, h, k, mat]: [number, number, number, number, number, 'navy' | 'white' | 'pale'],
): void {
  const palette = {
    navy: ['#22395c', '#132942', '#496484', '#dac99e'],
    white: ['#cbd0d4', '#828c9d', '#ebedf1', '#b59966'],
    pale: ['#63809c', '#405a78', '#a5b8c8', '#e3d6af'],
  }[mat];
  const v = k * 0.45;
  wash(c, x + w * 0.5, y + 1, w, [[0, '#050d2080'], [1, '#07132a00']], 1.3, 0.18);
  polygon(c, [[x, y - h], [x + w, y - h + 2], [x + w, y + 2], [x, y]], palette[0]);
  polygon(c, [[x + w, y - h + 2], [x + w + k, y - h - v], [x + w + k, y - v], [x + w, y + 2]], palette[1]);
  polygon(c, [[x, y - h], [x + k, y - h - v - 2], [x + w + k, y - h - v], [x + w, y - h + 2]], palette[2]);
  drawPath(c, [[x, y - h], [x + w, y - h + 2], [x + w + k, y - h - v]], '#c5d0e590', 0.55);
  for (let i = 2; i < w; i += 3) {
    drawPath(c, [[x + i, y - h + (i / w) * 2], [x + i, y + (i / w) * 2]], '#a9bbd01c', 0.5);
  }
  const a = x + w * 0.42;
  const r = w * 0.15;
  polygon(c, [[a, y - h + 0.8], [a + r, y - h + 1], [a + r, y + 1], [a, y + 0.7]], palette[3]);
  polygon(
    c,
    [[a, y - h + 0.8], [a + k, y - h - v - 1], [a + k + r, y - h - v - 1], [a + r, y - h + 1]],
    palette[3],
  );
  const knot: [number, number] = [a + k * 0.5 + r * 0.5, y - h - v * 0.5];
  for (const dir of [-1, 1]) {
    c.beginPath();
    c.moveTo(knot[0], knot[1]);
    c.bezierCurveTo(knot[0] + dir * 9, knot[1] - 9, knot[0] + dir * 11, knot[1] - 1, knot[0], knot[1]);
    c.strokeStyle = palette[3];
    c.lineWidth = 1.2;
    c.stroke();
  }
}

function drawTopperStar(c: CanvasRenderingContext2D, x: number, y: number): void {
  const r = 17;
  wash(c, x, y, 66, [[0, '#fffae6f5'], [0.16, '#ffe3a8bd'], [0.48, '#eabf7b42'], [1, '#edbf6f00']]);
  const verts: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const k = i % 2 ? 0.48 : 1;
    verts.push([x + Math.cos(a) * r * k, y + Math.sin(a) * r * k]);
  }
  for (let i = 0; i < 10; i++) {
    polygon(c, [[x, y], verts[i], verts[(i + 1) % 10]], i % 2 ? '#ffe8a8' : '#fff8da');
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 0.72 + 0.13;
    const len = 26 + (i % 3) * 15;
    drawPath(
      c,
      [[x + Math.cos(a) * 14, y + Math.sin(a) * 14], [x + Math.cos(a) * len, y + Math.sin(a) * len]],
      '#fff0be64',
      0.65,
    );
  }
  const g = c.createLinearGradient(x - 220, y, x + 220, y);
  g.addColorStop(0, '#d7edff00');
  g.addColorStop(0.47, '#ddefff44');
  g.addColorStop(0.5, '#fff8d7be');
  g.addColorStop(1, '#d7edff00');
  c.fillStyle = g;
  c.fillRect(x - 220, y, 440, 0.8);
}

export function createSnowletterCinema(options: {
  recipientName: string;
  onStarIgnite?: () => void;
  onBackgroundPauseChange?: (paused: boolean) => void;
  onComplete?: () => void;
}): SnowletterCinemaApi {
  const overlay = document.createElement('div');
  overlay.id = 'yunyun-snowletter-overlay';
  overlay.className = 'hidden';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.innerHTML = `
    <canvas id="yunyun-snowletter-canvas"></canvas>
    <div id="yunyun-snowletter-greeting" class="yunyun-snowletter-greeting">
      <h1>Merry Christmas</h1>
      <p>圣诞快乐 · ${options.recipientName}</p>
    </div>
  `;
  document.body.appendChild(overlay);

  const canvas = overlay.querySelector('#yunyun-snowletter-canvas') as HTMLCanvasElement;
  const greetingEl = overlay.querySelector('#yunyun-snowletter-greeting') as HTMLElement;
  const ctx = canvas.getContext('2d', { alpha: false })!;

  // Lazily build procedural geometry on first play so page startup pays ZERO cost!
  let geo: TreeGeometryCache | null = null;
  let plate: HTMLCanvasElement | null = null;
  let pc: CanvasRenderingContext2D | null = null;

  let back: HTMLCanvasElement | null = null;
  let codeSheet: HTMLCanvasElement | null = null;
  let W = 1;
  let H = 1;
  let S = 1;
  let X = 0;
  let Y = 0;
  let compact = false;
  let codeLeft = 0;
  let codeTop = 0;
  let codeWidth = 0;
  let codeHeight = 0;
  let leading = 18;
  let cycle = 400;

  let playing = false;
  let bgPaused = false;
  let startMs = 0;
  let rafId: number | null = null;
  let cursor = 0;
  let paintTime = -1;
  let starIgniteNotified = false;

  const ensureGeometry = (): TreeGeometryCache => {
    if (!geo) {
      geo = buildTreeGeometryCache();
      plate = makeSurface(1040, 1240);
      pc = plate.getContext('2d')!;
      pc.scale(2, 2);
      pc.translate(260, 0);
      pc.lineCap = 'round';
    }
    return geo;
  };

  const setupSurfaces = (): void => {
    W = Math.max(1, window.innerWidth);
    H = Math.max(1, window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    compact = W / H < 0.8;
    S = compact ? Math.min(W / 450, H / 742) : Math.min(W / 950, H / 640);
    X = W * (compact ? 0.5 : 0.55);
    Y = (H - S * 640) * (compact ? 0.39 : 0.5) + (compact ? -8 : 0);

    // Pre-render starry twilight backdrop + snow ground
    back = makeSurface(canvas.width, canvas.height);
    const c = back.getContext('2d')!;
    c.scale(canvas.width / W, canvas.height / H);
    const rng = createRng(90212);

    const sky = c.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#02050d');
    sky.addColorStop(0.42, '#050c19');
    sky.addColorStop(0.8, '#0a1526');
    sky.addColorStop(1, '#060d19');
    c.fillStyle = sky;
    c.fillRect(0, 0, W, H);

    wash(
      c,
      X,
      Y + S * 510,
      360 * S,
      [[0, '#50729a99'], [0.38, '#354f726e'], [0.75, '#1c314838'], [1, '#192d4400']],
      1.52,
      0.74,
    );

    for (let i = 0; i < 1600; i++) {
      const x = rng.random() * W;
      const y = rng.random() * H;
      c.fillStyle = rgba(184, 216, 255, rng.between(0.055, 0.39));
      const r = rng.between(0.3, 1.6) * S;
      c.fillRect(x, y, r, r);
    }
    for (let i = 0; i < 44; i++) {
      const x = rng.random() * W;
      const y = rng.random() * H;
      const rad = rng.between(1, 9) * S;
      wash(c, x, y, rad, [[0, '#bdcffe0e'], [0.8, '#cfdef015'], [0.94, '#c8d7f01b'], [1, '#bcd3ff00']]);
    }

    c.save();
    c.translate(X, Y);
    c.scale(S, S);
    wash(
      c,
      0,
      552,
      265,
      [[0, '#cbdbea94'], [0.34, '#8eaac36c'], [0.69, '#7189a52a'], [1, '#698db100']],
      1,
      0.25,
    );
    for (let i = 0; i < 2800; i++) {
      const x = rng.gauss() * 180;
      const y = 554 + rng.gauss() * (24 + Math.abs(x) * 0.03);
      const r = rng.between(0.25, 1.4);
      c.fillStyle = rgba(202, 221, 243, rng.between(0.04, 0.4) * Math.exp(-Math.abs(x) / 200));
      c.fillRect(x, y, r * 1.8, r * 0.75);
    }
    c.restore();

    // Pre-render poetic left-margin code sheet
    codeLeft = W * (compact ? 0.037 : 0.065);
    codeTop = H * (compact ? 0.12 : 0.165);
    codeWidth = W * (compact ? 0.43 : 0.365);
    codeHeight = H * (compact ? 0.37 : 0.59);
    const font = compact ? 9.2 : Math.max(11, Math.min(15, W * 0.0115));
    leading = Math.round(font * 1.55);
    cycle = SCORE_LINES.length * leading;
    const dpi = canvas.width / W;
    codeSheet = makeSurface(codeWidth * dpi, cycle * dpi);
    const cc = codeSheet.getContext('2d')!;
    cc.scale(dpi, dpi);
    cc.font = `${font}px Consolas, monospace`;
    cc.textBaseline = 'top';
    for (const [i, line] of SCORE_LINES.entries()) {
      let lx = 0;
      for (const token of line.match(/"[^"]*"|[a-zA-Z]+|[^a-zA-Z"]+/g) || []) {
        cc.fillStyle =
          token[0] === '"'
            ? '#d0bd9c'
            : /^(const|for|function|return|of|new)$/.test(token)
              ? '#d9a9ce'
              : '#a0b4d0';
        cc.fillText(token, lx, i * leading);
        lx += cc.measureText(token).width;
      }
    }
    cc.globalCompositeOperation = 'destination-in';
    const fade = cc.createLinearGradient(codeWidth * 0.72, 0, codeWidth, 0);
    fade.addColorStop(0, 'white');
    fade.addColorStop(1, 'transparent');
    cc.fillStyle = fade;
    cc.fillRect(0, 0, codeWidth, cycle);
  };

  const drawRibbon = (
    g: TreeGeometryCache,
    strand: number,
    front: boolean,
    progress: number,
  ): void => {
    const points = g.wire[strand];
    let chain: WirePoint[] = [];
    const flush = () => {
      if (chain.length > 1) {
        const pts = chain.map((p): [number, number] => [p.x, p.y]);
        const gold = strand === 1;
        const op = front ? 1 : 0.35;
        const layers: ReadonlyArray<[number, string]> = gold
          ? [[3, 'rgba(240,195,132,.15)'], [1, 'rgba(249,216,163,.74)'], [0.4, '#fff1c5']]
          : [
              [12, 'rgba(128,187,255,.048)'],
              [7, 'rgba(149,201,255,.12)'],
              [3.3, 'rgba(179,225,255,.64)'],
              [1.4, '#efffff'],
            ];
        for (const [w, col] of layers) {
          ctx.globalAlpha = op;
          drawPath(ctx, pts, col, w);
        }
        ctx.globalAlpha = 1;
        for (let j = 2; j < chain.length; j += 7) {
          const p = chain[j];
          ctx.fillStyle = gold ? '#ffeabc' : '#f2ffff';
          ctx.fillRect(p.x - 0.5, p.y - 0.6, 1.15, 1.2);
        }
      }
      chain = [];
    };

    for (const p of points) {
      if (p.u < 1 - progress || p.front !== front) {
        if (chain.length) flush();
      } else {
        chain.push(p);
      }
    }
    if (chain.length) flush();
  };

  const growBranches = (g: TreeGeometryCache, t: number): void => {
    if (!pc) return;
    if (t < paintTime) {
      pc.clearRect(-260, 0, 520, 620);
      cursor = 0;
    }
    while (cursor < g.strokes.length && g.strokes[cursor].time <= t) {
      const { kind, p } = g.strokes[cursor++];
      if (kind === 'line') {
        pc.globalAlpha = p[6] ?? 1;
        pc.strokeStyle = p[4];
        pc.lineWidth = p[5];
        pc.beginPath();
        pc.moveTo(p[0], p[1]);
        pc.lineTo(p[2], p[3]);
        pc.stroke();
      } else {
        pc.globalAlpha = p[4];
        pc.fillStyle = p[3];
        if (kind === 'dot') {
          pc.beginPath();
          pc.arc(p[0], p[1], p[2], 0, TAU);
          pc.fill();
        } else {
          flare(pc, p[0], p[1], p[2], p[3]);
        }
      }
    }
    pc.globalAlpha = 1;
    paintTime = t;
  };

  const drawCode = (t: number): void => {
    if (!codeSheet) return;
    const offset = (leading * 2 + (t * leading) / 4.6) % cycle;
    ctx.save();
    ctx.translate(codeLeft, codeTop);
    for (let y = 0; y < codeHeight; ) {
      const src = (offset + y) % cycle;
      const row = src % leading;
      const span = Math.min(leading - row, codeHeight - y, cycle - src);
      if (span < 0.00001) {
        y += 0.001;
        continue;
      }
      const mid = y + span / 2;
      ctx.globalAlpha = 0.28 * sm(mid / (leading * 2.5)) * sm((codeHeight - mid) / (leading * 2.5));
      ctx.drawImage(
        codeSheet,
        0,
        (src / cycle) * codeSheet.height,
        codeSheet.width,
        (span / cycle) * codeSheet.height,
        0,
        y,
        codeWidth,
        span,
      );
      y += span;
    }
    ctx.restore();
  };

  const drawCouriers = (g: TreeGeometryCache, t: number): void => {
    for (const j of g.jets) {
      const b = j.branch;
      const age = t - b.birth;
      if (age < -j.travel || age > b.duration + 0.22) continue;
      let x: number;
      let y: number;
      let alpha: number;
      if (age < 0) {
        const f = sm(1 + age / j.travel);
        const row = Math.max(1, Math.floor(codeHeight / leading) - 4);
        const sourceX = (codeLeft + codeWidth * (0.1 + 0.43 * j.lane) - X) / S;
        const sourceY =
          (codeTop +
            (2 + (j.row % row)) * leading -
            ((leading * 2 + ((b.birth - j.travel) * leading) / 4.6) % leading) -
            Y) /
          S;
        x = sourceX * (1 - f);
        y = sourceY + (b.y - sourceY) * f - 30 * Math.sin(Math.PI * f);
        alpha = sm((age + j.travel) / 0.22);
      } else {
        [x, y] = onBranch(b, clamp01(age / b.duration));
        alpha = 1 - sm((age - b.duration) / 0.22);
      }
      ctx.globalAlpha = 0.85 * alpha;
      flare(ctx, x, y, 2.1, '#e6f3ff');
    }
    ctx.globalAlpha = 1;
  };

  const onResize = (): void => {
    if (playing) setupSurfaces();
  };
  window.addEventListener('resize', onResize);

  const setBgPaused = (next: boolean): void => {
    if (bgPaused === next) return;
    bgPaused = next;
    options.onBackgroundPauseChange?.(next);
  };

  const stop = (): void => {
    playing = false;
    setBgPaused(false);
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    overlay.style.opacity = '0';
    overlay.classList.add('hidden');
  };

  const renderFrame = (nowMs: number): void => {
    if (!playing) return;
    const elapsedSec = (nowMs - startMs) / 1000;
    const phase = computeSnowletterPhase(elapsedSec);

    if (phase.phase === 'done') {
      stop();
      options.onComplete?.();
      return;
    }

    setBgPaused(phase.fullyOpaque);
    overlay.style.opacity = phase.overlayOpacity.toFixed(4);
    greetingEl.style.opacity = phase.greetingOpacity.toFixed(4);

    const g = ensureGeometry();
    const t = phase.animTime;

    if (!starIgniteNotified && t >= 9.2) {
      starIgniteNotified = true;
      options.onStarIgnite?.();
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    if (back) ctx.drawImage(back, 0, 0);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);

    drawCode(t);

    ctx.save();
    ctx.translate(X, Y);
    ctx.scale(S, S);

    // Subtle background starlight bursts
    const fireworks = compact
      ? [[-150, 166, 29], [160, 270, 36], [-132, 364, 21]]
      : [[-257, 96, 41], [Math.min(447, (W - X) / S - 58), 191, 51], [-368, 280, 33]];
    for (let k = 0; k < 3; k++) {
      const [fx, fy, fr] = fireworks[k];
      const u = (t * 0.12 + k * 0.37 + 0.15) % 1;
      if (u > 0.88) continue;
      for (const [dx, dy, h] of g.bursts[k]) {
        const rad = fr * (0.22 + 0.9 * Math.sin(u * 1.3)) * (0.94 + 0.09 * h);
        const px = fx + dx * rad;
        const py = fy + dy * rad + 12 * u * u;
        ctx.fillStyle = rgba(204, 219, 255, Math.sin((u / 0.88) * Math.PI) * (0.2 + 0.6 * h));
        ctx.fillRect(px, py, 0.65 + h, 0.7 + h);
        if (h > 0.65) {
          drawPath(ctx, [[px - dx * 2, py - dy * 2], [px, py]], '#d9e7ff48', 0.55);
        }
      }
    }

    const progress = [sm((t - 6.05) / 3.2), sm((t - 6.57) / 3.2)];
    for (let i = 0; i < 2; i++) {
      if (progress[i] > 0) drawRibbon(g, i, false, progress[i]);
    }

    growBranches(g, t);
    if (plate) ctx.drawImage(plate, -260, 0, 520, 620);

    for (const b of g.baubles) {
      const opacity = sm((t - b.appear) / 0.78);
      if (opacity > 0.005) {
        ctx.globalAlpha = opacity;
        drawBauble(ctx, b);
      }
    }
    ctx.globalAlpha = 1;

    for (const gl of g.glints) {
      if (t < gl.arm.birth + gl.arm.duration * gl.f + 0.7) continue;
      const tw = Math.pow(Math.max(0, Math.sin(t * gl.spd + gl.phase)), 9);
      if (tw > 0.24) {
        ctx.globalAlpha = tw * 0.85;
        flare(ctx, gl.x, gl.y, gl.r * 1.4, '#f5fcff');
      }
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < 2; i++) {
      if (!progress[i]) continue;
      drawRibbon(g, i, true, progress[i]);
      if (progress[i] < 1) {
        const list = g.wire[i];
        const tip = list[Math.round((1 - progress[i]) * (list.length - 1))];
        if (tip && tip.front) {
          wash(ctx, tip.x, tip.y, 8, [[0, '#fff9e6df'], [1, '#daedff00']]);
          flare(ctx, tip.x, tip.y, 4, '#ffffff');
        }
      }
    }

    if (t < 8) drawCouriers(g, t);

    const starAlpha = sm((t - 9.2) / 0.87);
    if (starAlpha > 0.005) {
      ctx.globalAlpha = starAlpha;
      drawTopperStar(ctx, 0, 88);
      ctx.globalAlpha = 1;
    }

    for (const p of PRESENTS) drawGift(ctx, [...p]);
    ctx.restore();

    // Two-layer gentle winter snowfall
    for (let i = 0; i < 110; i++) {
      const s = g.snowflakes[i];
      const f = (s.y + t * (0.014 + s.d * 0.035)) % 1;
      const sx = s.x * W + Math.sin(t * 0.34 + s.p + f * 3) * 9 * S;
      const sy = f * H;
      const r = (0.4 + Math.pow(s.d, 3) * 3.1) * S;
      ctx.globalAlpha = (0.21 + s.d * 0.42) * clamp01(f * 16) * clamp01((1 - f) * 17);
      if (s.d > 0.9) {
        wash(ctx, sx, sy, r * 2.5, [
          [0, '#e4edfa88'],
          [0.63, '#b5c9e75b'],
          [0.88, '#dae6ff4a'],
          [1, '#b3cef000'],
        ]);
        continue;
      }
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(0.3, r), 0, TAU);
      ctx.fillStyle = s.d > 0.84 ? '#c5d8fa' : '#e0ecfc';
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    rafId = window.requestAnimationFrame(renderFrame);
  };

  return {
    start() {
      if (playing) return false;
      ensureGeometry();
      setupSurfaces();
      if (pc) pc.clearRect(-260, 0, 520, 620);
      cursor = 0;
      paintTime = -1;
      starIgniteNotified = false;
      playing = true;
      bgPaused = false;
      startMs = performance.now();
      overlay.style.opacity = '0';
      greetingEl.style.opacity = '0';
      overlay.classList.remove('hidden');
      rafId = window.requestAnimationFrame(renderFrame);
      return true;
    },
    isPlaying() {
      return playing;
    },
    isBackgroundPaused() {
      return bgPaused;
    },
    stop,
    dispose() {
      stop();
      window.removeEventListener('resize', onResize);
      overlay.remove();
    },
  };
}
