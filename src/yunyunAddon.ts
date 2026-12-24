import './styles/yunyun-addon.css';
import { MicrophoneBlowDetector, advanceBlowProgress } from './audio/blowDetector';
import { RealisticFireAudio } from './audio/fireAudio';
import { ChristmasSoundEngine } from './audio/soundEngine';
import { GIFT_CONFIG } from './config/themes';
import {
  createInstancedGlbPool,
  loadGlbModel,
  type InstancedGlbPool,
  type ParlourThreeApi,
} from './glbLoader';
import {
  attachLuxuryTreeDecor,
  type LuxuryTreeDecorApi,
} from './scene/luxuryTreeDecor';
import {
  createOutdoorFireworksLayer,
  type OutdoorFireworksLayer,
} from './scene/outdoorFireworks';
import {
  DoubleTapDetector,
  createOutdoorWinterWorld,
  type OutdoorWorldApi,
} from './scene/outdoorWorld';
import {
  createSnowletterCinema,
  type SnowletterCinemaApi,
} from './scene/snowletterCinema';
import { PinkBowBurst3D } from './scene/treeBowBurst3D';
import { GyroParallaxController, needsIosMotionPermission } from './ui/gyroParallax';
import { shouldShowPortraitHint } from './ui/viewport';

interface ParlourBridge {
  THREE: ParlourThreeApi;
  scene: any;
  camera: any;
  renderer: any;
  composer: any;
  bloomPass: any;
  canvasWrap: HTMLElement;
  Hd: (clientX: number, clientY: number) => any;
  createWinterSkyMat: () => any;
  createSleigh: (parent: any) => { sleighGroup: any; animateSleigh: (phase: number) => void };
  Pt: any;
  Pd: any;
  hr: Record<string, { group: any; [k: string]: any }>;
  R0: Record<
    string,
    {
      x: number;
      y: number;
      z: number;
      front: [number, number, number];
      span: number;
      width: number;
    }
  >;
  ct: any;
  Ai: (view: string | null) => void;
  He: (msg: string, duration?: number) => void;
  rn: (egg: string) => void;
  ge: any;
  q0: HTMLElement | null;
  Op: () => void;
}

declare global {
  interface Window {
    __PARLOUR__?: ParlourBridge;
    __YUNYUN_FIRE_AUDIO__?: RealisticFireAudio;
    __YUNYUN_OUTDOOR_ACTIVE__?: boolean;
    __YUNYUN_PAUSE_3D__?: boolean;
    __YUNYUN_TREE_BURST__?: () => void;
    __YUNYUN_CLICK__?: (interact: { type: string; isTableProp?: boolean }, point: any) => void;
    __YUNYUN_TICK__?: (elapsed: number, dt: number) => void;
    __YUNYUN_DEBUG__?: {
      triggerTreeBurst: () => void;
      blowOutAllCandles: () => void;
      relightCandles: () => void;
      enterOutdoorWorld: () => void;
      exitOutdoorWorld: () => void;
      launchOutdoorFirework: (x?: number, y?: number) => void;
      triggerSnowletterCinema: () => boolean;
      stopSnowletterCinema: () => void;
      getState: () => Record<string, unknown>;
    };
  }
}

const CANDLE_WICKS: ReadonlyArray<[number, number, number]> = [
  [-0.082, 0.568, 0.025],
  [-0.042, 0.561, -0.038],
  [0.0, 0.585, 0.045],
  [0.042, 0.561, -0.038],
  [0.082, 0.568, 0.025],
];

const FLAME_VERT = `
uniform float uTime;
uniform float uWind;
uniform float uPhase;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 pos = position;
  float h = clamp(uv.y, 0.0, 1.0);
  float flicker = sin(uTime * 11.5 + uPhase + h * 4.5) * 0.0055 * h
                + cos(uTime * 19.0 + uPhase * 1.7) * 0.003 * h;
  pos.x += flicker + uWind * 0.045 * h * h;
  pos.z += sin(uTime * 8.2 + uPhase) * 0.0035 * h + uWind * 0.018 * h * h;
  pos.y *= (1.0 - uWind * 0.32 * h);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const FLAME_FRAG = `
uniform float uTime;
uniform float uLit;
uniform float uPhase;
varying vec2 vUv;
void main() {
  if (uLit <= 0.01) discard;
  vec2 p = vUv * 2.0 - 1.0;
  p.x *= 1.55;
  float taper = mix(0.75, 2.25, vUv.y);
  p.x *= taper;
  float r = length(vec2(p.x, (vUv.y - 0.34) * 1.65));
  float mask = smoothstep(0.95, 0.12, r) * smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.68, vUv.y);
  float core = smoothstep(0.45, 0.05, length(vec2(p.x * 1.3, (vUv.y - 0.28) * 2.2)));
  vec3 outerCol = vec3(1.0, 0.48, 0.08);
  vec3 midCol   = vec3(1.0, 0.82, 0.28);
  vec3 coreCol  = vec3(1.0, 0.98, 0.88);
  vec3 col = mix(outerCol, midCol, smoothstep(0.15, 0.65, mask));
  col = mix(col, coreCol, core);
  float pulse = 0.92 + 0.08 * sin(uTime * 14.0 + uPhase);
  gl_FragColor = vec4(col * pulse * 1.35, mask * uLit);
}
`;

const nextAnimFrame = (): Promise<void> =>
  new Promise((resolve) => window.requestAnimationFrame(() => resolve()));

function createSoftCircleTexture(THREE: ParlourThreeApi, colorStops: Array<[number, string]>): any {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  for (const [stop, color] of colorStops) {
    grad.addColorStop(stop, color);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMusicNoteTexture(THREE: ParlourThreeApi, glyph: string): any {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);
  ctx.font = 'bold 42px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(255, 200, 120, 0.9)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#ffe9b8';
  ctx.fillText(glyph, 32, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHitboxMesh(
  THREE: ParlourThreeApi,
  w: number,
  h: number,
  d: number,
  yCenter: number,
  interact: { type: string; isTableProp: boolean; label: string },
): any {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, yCenter, 0);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.userData.interact = interact;
  return mesh;
}

function createContactShadowDecal(THREE: ParlourThreeApi, shadowTex: any, rx: number, rz: number): any {
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.0025;
  return mesh;
}

function recenterPivotFromFirstChild(group: any): void {
  if (!group || !group.children || group.children.length === 0) return;
  const first = group.children[0];
  const px = first.position.x;
  const py = first.position.y;
  const pz = first.position.z;
  if (Math.abs(px) < 1e-5 && Math.abs(py) < 1e-5 && Math.abs(pz) < 1e-5) return;
  group.position.set(px, py, pz);
  for (const child of group.children) {
    child.position.x -= px;
    child.position.y -= py;
    child.position.z -= pz;
  }
}

async function initYunyunAddon(bridge: ParlourBridge): Promise<void> {
  const {
    THREE,
    scene,
    camera,
    renderer,
    bloomPass,
    canvasWrap,
    Hd,
    createWinterSkyMat,
    createSleigh,
    Pt,
    Pd,
    hr,
    R0,
    ct,
    Ai,
    He,
    rn,
    ge,
    q0,
  } = bridge;

  // 1. Realistic multi-layer sizzling & crackling wood-burning fireplace audio
  const fireAudio = new RealisticFireAudio();
  fireAudio.setIntensity(ct.flameTarget ?? 0.68);
  window.__YUNYUN_FIRE_AUDIO__ = fireAudio;

  const soundEngine = new ChristmasSoundEngine();
  const blowDetector = new MicrophoneBlowDetector();
  const bowBurst = new PinkBowBurst3D(44);
  const doubleTap = new DoubleTapDetector(390, 42);
  const gyro = new GyroParallaxController();
  gyro.start();

  // Add dedicated gift subtitle under clock
  const clockEl = document.getElementById('wallpaper-clock');
  if (clockEl && !clockEl.querySelector('.yunyun-badge')) {
    const badge = document.createElement('div');
    badge.className = 'yunyun-badge';
    badge.textContent = `🎀 ${GIFT_CONFIG.pageTitle}`;
    clockEl.appendChild(badge);
  }

  // Mount overlays, portrait guide, starry world veil, long-press ring & non-blocking audio/gyro pills
  const overlayHost = document.createElement('div');
  overlayHost.innerHTML = `
    <div id="yunyun-world-veil" aria-hidden="true"></div>
    <div id="yunyun-longpress-ring" aria-hidden="true"></div>
    <button id="yunyun-audio-hint" class="hidden" type="button" title="开启圣诞留声机音乐">🎵 轻点开启圣诞音乐</button>
    <button id="yunyun-ios-gyro-pill" class="hidden" type="button" title="开启手机陀螺仪视角">🧭 体感视角</button>

    <div id="yunyun-wish-banner" role="status" aria-live="polite">
      ✨ 愿望成真 · 专属圣诞祝福送给 ${GIFT_CONFIG.recipientName} ✨
    </div>

    <div id="yunyun-cake-panel" class="yunyun-panel hidden" role="dialog" aria-label="许愿吹蜡烛">
      <div class="yunyun-panel-head">
        <span>🎂 草莓许愿蛋糕</span>
        <span id="yunyun-candle-count">剩余 5 根蜡烛</span>
      </div>
      <div id="yunyun-mic-live" class="yunyun-mic-live">
        <span id="yunyun-mic-dot" class="yunyun-mic-dot idle"></span>
        <span id="yunyun-mic-label">准备开启麦克风，对着手机轻吹即可吹灭蜡烛</span>
      </div>
      <div id="yunyun-blow-hint" class="yunyun-panel-sub">
        对着手机轻轻吹气，或直接点击蛋糕 / 长按下方按钮吹灭 5 根蜡烛，解锁专属圣诞祝福～
      </div>
      <div class="yunyun-meter-track">
        <div id="yunyun-blow-fill" class="yunyun-meter-fill"></div>
      </div>
      <div class="yunyun-btn-row">
        <button id="btn-yunyun-mic" class="yunyun-chip" type="button">🎤 开启麦克风吹气</button>
        <button id="btn-yunyun-manual-blow" class="yunyun-chip pink" type="button">💨 长按/轻点吹灭</button>
      </div>
    </div>

    <div id="yunyun-fairy-panel" class="yunyun-panel hidden" role="status" aria-live="polite">
      <div class="yunyun-panel-head">
        <span>🎄 致 ${GIFT_CONFIG.recipientName} 的圣诞祝福</span>
        <span id="yunyun-fairy-status">1 / ${GIFT_CONFIG.fairyBlessings.length} ✨</span>
      </div>
      <div id="yunyun-fairy-text" class="yunyun-fairy-text">${GIFT_CONFIG.fairyDefaultMessage}</div>
      <div class="yunyun-btn-row compact">
        <button id="btn-yunyun-next-blessing" class="yunyun-chip pink" type="button">💌 换一句</button>
        <button id="btn-yunyun-replay" class="yunyun-chip" type="button">🔊 再听一遍</button>
        <button id="btn-yunyun-relight" class="yunyun-chip" type="button">🕯️ 再许愿</button>
      </div>
    </div>

    <div id="yunyun-portrait-guide" class="yunyun-portrait-guide hidden" role="dialog" aria-modal="true">
      <div class="yunyun-phone-icon" aria-hidden="true"></div>
      <h2>横屏打开圣诞小屋更惊艳 ✨</h2>
      <p>把手机横过来，就能完整欣赏圣诞树、壁炉、草莓蛋糕、玉桂狗和黄铜留声机哦～</p>
      <button id="btn-yunyun-dismiss-portrait" class="yunyun-chip pink" type="button">竖屏也能先看看</button>
    </div>
  `;
  document.body.appendChild(overlayHost);

  const worldVeil = document.getElementById('yunyun-world-veil')!;
  const longPressRing = document.getElementById('yunyun-longpress-ring')!;
  const audioHintPill = document.getElementById('yunyun-audio-hint') as HTMLButtonElement;
  const iosGyroPill = document.getElementById('yunyun-ios-gyro-pill') as HTMLButtonElement;

  const wishBanner = document.getElementById('yunyun-wish-banner')!;
  const cakePanel = document.getElementById('yunyun-cake-panel')!;
  const candleCountEl = document.getElementById('yunyun-candle-count')!;
  const micDotEl = document.getElementById('yunyun-mic-dot')!;
  const micLabelEl = document.getElementById('yunyun-mic-label')!;
  const blowHintEl = document.getElementById('yunyun-blow-hint')!;
  const blowFillEl = document.getElementById('yunyun-blow-fill')!;
  const btnMic = document.getElementById('btn-yunyun-mic') as HTMLButtonElement;
  const btnManualBlow = document.getElementById('btn-yunyun-manual-blow') as HTMLButtonElement;

  const fairyPanel = document.getElementById('yunyun-fairy-panel')!;
  const fairyStatusEl = document.getElementById('yunyun-fairy-status')!;
  const fairyTextEl = document.getElementById('yunyun-fairy-text')!;
  const btnNextBlessing = document.getElementById('btn-yunyun-next-blessing') as HTMLButtonElement;
  const btnReplay = document.getElementById('btn-yunyun-replay') as HTMLButtonElement;
  const btnRelight = document.getElementById('btn-yunyun-relight') as HTMLButtonElement;

  const portraitGuide = document.getElementById('yunyun-portrait-guide')!;
  const btnDismissPortrait = document.getElementById('btn-yunyun-dismiss-portrait') as HTMLButtonElement;

  let portraitDismissed = false;
  const updatePortraitOverlay = (): void => {
    const show = !portraitDismissed && shouldShowPortraitHint(window.innerWidth, window.innerHeight);
    portraitGuide.classList.toggle('hidden', !show);
  };
  btnDismissPortrait.addEventListener('click', () => {
    portraitDismissed = true;
    updatePortraitOverlay();
  });
  window.addEventListener('resize', updatePortraitOverlay);
  window.addEventListener('orientationchange', updatePortraitOverlay);
  updatePortraitOverlay();

  // =========================================================================
  // 2. OUTDOOR DYNAMIC AURORA WORLD (HIDDEN WHILE INDOORS -> 0 GPU COST!)
  // =========================================================================
  // Snapshot indoor root children BEFORE adding our outdoor world group
  const indoorSceneChildren: any[] = [...scene.children];
  let outdoorActive = false;
  let worldTransitionLock = false;
  let savedIndoorWeather = 2;

  const outdoorWorld: OutdoorWorldApi = createOutdoorWinterWorld(
    THREE,
    scene,
    createWinterSkyMat,
    createSleigh,
  );
  Pt.interactables.push(outdoorWorld.cabinHitbox);

  const fireworksLayer: OutdoorFireworksLayer = createOutdoorFireworksLayer(() => {
    soundEngine.playFireworkBurstSfx();
  });

  const snowletterCinema: SnowletterCinemaApi = createSnowletterCinema({
    recipientName: GIFT_CONFIG.recipientName,
    onStarIgnite: () => {
      soundEngine.playSnowletterStarChime();
    },
    onBackgroundPauseChange: (paused) => {
      window.__YUNYUN_PAUSE_3D__ = paused;
    },
    onComplete: () => {
      window.__YUNYUN_PAUSE_3D__ = false;
    },
  });

  // Sync outdoor cabin wall color whenever user switches wall palette swatch!
  const WALL_CABIN_HEX: Record<string, number> = {
    holly: 0x203c33,
    rose: 0x9b6e6a,
    oat: 0x9e8f76,
  };
  document.getElementById('wall-palette')?.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement | null)?.closest('button[data-wall]') as HTMLElement | null;
    if (!btn) return;
    const hex = WALL_CABIN_HEX[btn.dataset.wall || ''];
    if (hex) outdoorWorld.setCabinWallColor(hex);
  });

  const controlDock = document.getElementById('control-dock');
  const restoreMenuBtn = document.getElementById('btn-restore-ui');
  const wallPalette = document.getElementById('wall-palette');

  const setWorldMode = (goOutdoor: boolean): void => {
    if (worldTransitionLock || outdoorActive === goOutdoor) return;
    worldTransitionLock = true;
    soundEngine.unlock();
    document.getElementById('hover-tip')?.classList.add('hidden');
    document.getElementById('toast')?.classList.add('hidden');
    worldVeil.classList.add('active');

    window.setTimeout(() => {
      outdoorActive = goOutdoor;
      window.__YUNYUN_OUTDOOR_ACTIVE__ = goOutdoor;

      if (goOutdoor) {
        savedIndoorWeather = ct.weatherMode ?? 2;
        if (ct.detailView) Ai(null);
        // Hide indoor scene children & burst pool so GPU dedicates 100% power to 60fps outdoor aurora
        for (const ch of indoorSceneChildren) {
          ch.userData.__prevVis = ch.visible;
          ch.visible = false;
        }
        if (burstPool) burstPool.group.visible = false;
        outdoorWorld.setActive(true);
        fireAudio.setOutdoorMode(true);
        cakePanel.classList.add('hidden');
        fairyPanel.classList.add('hidden');
        document.getElementById('toast')?.classList.add('hidden');
        document.getElementById('hover-tip')?.classList.add('hidden');
        if (controlDock) controlDock.style.display = 'none';
        if (restoreMenuBtn) restoreMenuBtn.style.display = 'none';
        if (wallPalette) wallPalette.style.display = 'none';
        audioHintPill.style.display = 'none';
        iosGyroPill.style.display = 'none';
        ge?.playBellJingle?.();
        rn('window');
      } else {
        cancelOutdoorLongPress();
        fireworksLayer.clear();
        snowletterCinema.stop();
        window.__YUNYUN_PAUSE_3D__ = false;
        outdoorWorld.setActive(false);
        for (const ch of indoorSceneChildren) {
          if (ch.userData.__prevVis !== undefined) {
            ch.visible = ch.userData.__prevVis;
          } else {
            ch.visible = true;
          }
        }
        // Keep indoor aurora strictly consistent with the outdoor aurora night sky!
        ct.weatherMode = savedIndoorWeather === 1 ? 2 : 2;
        fireAudio.setOutdoorMode(false);
        if (controlDock) controlDock.style.display = '';
        if (restoreMenuBtn) restoreMenuBtn.style.display = '';
        if (wallPalette) wallPalette.style.display = '';
        audioHintPill.style.display = '';
        iosGyroPill.style.display = '';
        ge?.playSparkleChime?.(true);
        He('🏠 回到温暖的圣诞小屋啦～', 2000);
      }

      window.requestAnimationFrame(() => {
        worldVeil.classList.remove('active');
        worldTransitionLock = false;
      });
    }, 280);
  };

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && outdoorActive) {
      if (snowletterCinema.isPlaying()) {
        snowletterCinema.stop();
        window.__YUNYUN_PAUSE_3D__ = false;
      } else {
        setWorldMode(false);
      }
    }
  });

  // Outdoor gesture state:
  // - Double-click / double-tap cabin -> return indoors
  // - Short tap anywhere outdoors (not cabin double-tap) -> launch fireworks (Santa never resets!)
  // - Long-press outdoors (>= 560ms stillness) -> fade to dark twilight + Snowletter dynamic silver fir tree -> fade back
  let longPressChargeTimer: number | null = null;
  let longPressTriggerTimer: number | null = null;
  let longPressActivePointerId: number | null = null;
  let longPressStartX = 0;
  let longPressStartY = 0;
  let longPressStartAt = 0;
  let longPressMoved = false;
  let longPressFired = false;

  const cancelOutdoorLongPress = (): void => {
    if (longPressChargeTimer !== null) {
      window.clearTimeout(longPressChargeTimer);
      longPressChargeTimer = null;
    }
    if (longPressTriggerTimer !== null) {
      window.clearTimeout(longPressTriggerTimer);
      longPressTriggerTimer = null;
    }
    longPressActivePointerId = null;
    longPressRing.classList.remove('charging');
  };

  const launchOutdoorFireworkAt = (clientX: number, clientY: number): void => {
    if (!outdoorActive || snowletterCinema.isPlaying()) return;
    soundEngine.unlock();
    soundEngine.playFireworkLaunchSfx();
    fireworksLayer.launchAt(clientX, clientY);
  };

  const triggerSnowletterFromOutdoor = (): boolean => {
    if (!outdoorActive || snowletterCinema.isPlaying()) return false;
    soundEngine.unlock();
    fireworksLayer.clear();
    return snowletterCinema.start();
  };

  // Double-click (desktop) & double-tap (mobile touch) on arched window -> outdoor; on cabin -> indoor
  const handleCanvasDoubleGesture = (clientX: number, clientY: number): void => {
    if (snowletterCinema.isPlaying()) return;
    const hit = Hd(clientX, clientY);
    const type = hit?.object?.userData?.interact?.type as string | undefined;
    if (!outdoorActive && type === 'window') {
      setWorldMode(true);
    } else if (outdoorActive && type === 'cabin_return') {
      cancelOutdoorLongPress();
      setWorldMode(false);
    }
  };

  canvasWrap.addEventListener('dblclick', (ev) => {
    ev.preventDefault();
    handleCanvasDoubleGesture(ev.clientX, ev.clientY);
  });

  canvasWrap.addEventListener('pointerdown', (ev) => {
    if (!outdoorActive || snowletterCinema.isPlaying()) return;
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    cancelOutdoorLongPress();
    longPressActivePointerId = ev.pointerId;
    longPressStartX = ev.clientX;
    longPressStartY = ev.clientY;
    longPressStartAt = performance.now();
    longPressMoved = false;
    longPressFired = false;

    longPressChargeTimer = window.setTimeout(() => {
      if (longPressActivePointerId !== ev.pointerId || longPressMoved || !outdoorActive) return;
      longPressRing.style.left = `${longPressStartX}px`;
      longPressRing.style.top = `${longPressStartY}px`;
      longPressRing.classList.remove('charging');
      void longPressRing.offsetWidth;
      longPressRing.classList.add('charging');
    }, 150);

    longPressTriggerTimer = window.setTimeout(() => {
      if (longPressActivePointerId !== ev.pointerId || longPressMoved || !outdoorActive) return;
      longPressFired = true;
      cancelOutdoorLongPress();
      triggerSnowletterFromOutdoor();
    }, 580);
  });

  window.addEventListener('pointermove', (ev) => {
    if (longPressActivePointerId !== ev.pointerId) return;
    if (Math.hypot(ev.clientX - longPressStartX, ev.clientY - longPressStartY) > 16) {
      longPressMoved = true;
      cancelOutdoorLongPress();
    }
  });

  window.addEventListener('pointercancel', (ev) => {
    if (longPressActivePointerId === ev.pointerId) {
      cancelOutdoorLongPress();
    }
  });

  canvasWrap.addEventListener('pointerup', (ev) => {
    const wasLongPress = longPressFired;
    const heldMs = performance.now() - longPressStartAt;
    const movedDist = Math.hypot(ev.clientX - longPressStartX, ev.clientY - longPressStartY);
    if (longPressActivePointerId === ev.pointerId) {
      cancelOutdoorLongPress();
    }
    if (wasLongPress || snowletterCinema.isPlaying()) return;

    const hit = Hd(ev.clientX, ev.clientY);
    const type = hit?.object?.userData?.interact?.type as string | undefined;

    // Touch double-tap detection for indoor window -> outdoor & outdoor cabin -> indoor
    if (ev.pointerType !== 'mouse' && type) {
      if ((type === 'window' && !outdoorActive) || (type === 'cabin_return' && outdoorActive)) {
        if (doubleTap.recordTap(type, ev.clientX, ev.clientY, performance.now())) {
          handleCanvasDoubleGesture(ev.clientX, ev.clientY);
          return;
        }
      }
    }

    // Outdoor short tap anywhere outside the cabin (not a drag or long-press) -> bloom fireworks!
    if (outdoorActive && !longPressMoved && movedDist <= 14 && heldMs < 540 && type !== 'cabin_return') {
      launchOutdoorFireworkAt(ev.clientX, ev.clientY);
    }
  });

  // =========================================================================
  // 3. STAGGERED, SHADOW-OPTIMIZED 3D MODEL LOADING (SMOOTH ZERO-FREEZE ENTRY)
  // =========================================================================
  const TABLE_Y = 0.655;
  const contactShadowTex = createSoftCircleTexture(THREE, [
    [0, 'rgba(18, 9, 4, 0.72)'],
    [0.58, 'rgba(18, 9, 4, 0.28)'],
    [1, 'rgba(18, 9, 4, 0.0)'],
  ]);

  // Fetch the 4 visible hero GLBs in parallel (network only), then mount staggered across frames!
  // Defer anime_elf_boy.glb (343KB, 39 meshes) until idle or cake click to slash startup hitch!
  const [bowGlb, cakeGlb, cinnaGlb, gramGlb] = await Promise.all([
    loadGlbModel('./models/pink_bow.glb', THREE, { castShadow: false, receiveShadow: false }),
    loadGlbModel('./models/cake.glb', THREE, { castShadow: false, receiveShadow: false }),
    loadGlbModel('./models/cinnamoroll.glb', THREE, { castShadow: false, receiveShadow: false }),
    loadGlbModel('./models/gramophone.glb', THREE, { castShadow: false, receiveShadow: false }),
  ]);

  // --- 3A. INSTANCED 3D PINK SATIN BOWS (7 draw calls total instead of 256!) ---
  bowGlb.root.traverse((obj: any) => {
    if (obj.isMesh && obj.material && obj.material.emissive) {
      obj.material.emissive.setHex(0x4a162c);
      obj.material.emissiveIntensity = 0.42;
    }
  });

  const treeGroup = Pt.treeGroup;
  const treeBaseScale = treeGroup ? treeGroup.scale.x : 1.04;
  const treeBaseRotY = treeGroup ? treeGroup.rotation.y : -0.19;

  // Attach opulent couture Christmas tree decor (24 satin bows + dual pearl garlands + crystal drops + star halo + stardust!)
  const luxuryTreeDecor: LuxuryTreeDecorApi | null = treeGroup
    ? attachLuxuryTreeDecor(THREE, treeGroup, Pt.starGroup, bowGlb.root)
    : null;

  let burstPool: InstancedGlbPool | null = createInstancedGlbPool(bowGlb.root, THREE, bowBurst.capacity);
  burstPool.group.name = 'yunyun_pink_bow_burst_instanced';
  burstPool.group.visible = false;
  scene.add(burstPool.group);

  const triggerTreePinkBurst = (): void => {
    soundEngine.unlock();
    bowBurst.triggerBurst(-1.91, 2.42, -0.58, bowBurst.capacity);
    if (burstPool && !outdoorActive) burstPool.group.visible = true;
    soundEngine.playBowBurstSfx();
    Pt.spawnMagicBurst(new THREE.Vector3(-1.91, 2.38, -0.45), 84, 0xffa8cc, 2.35);
    rn('tree');
    He('🎀 圣诞树嘭地炸开，漫天粉色蝴蝶结落满小屋～', 2600);
  };
  window.__YUNYUN_TREE_BURST__ = triggerTreePinkBurst;

  await nextAnimFrame();

  // --- 3B. STRAWBERRY CREAM CAKE + 5 WIND-REACTIVE GLSL CANDLES + SMOKE ---
  const cakeWrap = new THREE.Group();
  cakeWrap.name = 'yunyun_cake_group';
  cakeWrap.position.set(-0.26, TABLE_Y, 0.16);
  Pd.add(cakeWrap);

  cakeWrap.add(createContactShadowDecal(THREE, contactShadowTex, 0.21, 0.21));
  cakeGlb.root.scale.setScalar(0.52);
  cakeWrap.add(cakeGlb.root);

  const cakeHitbox = createHitboxMesh(THREE, 0.48, 0.44, 0.48, 0.21, {
    type: 'cake',
    isTableProp: true,
    label: '🎂 点击草莓蛋糕，用嘴吹灭蜡烛并收获圣诞祝福',
  });
  cakeWrap.add(cakeHitbox);
  Pt.interactables.push(cakeHitbox);

  interface CandleFlameEntry {
    lit: boolean;
    litVal: number;
    mat: any;
    smokeMesh: any;
    smokeMat: any;
    smokeTimer: number;
    basePos: [number, number, number];
  }

  const smokeTex = createSoftCircleTexture(THREE, [
    [0, 'rgba(245, 240, 236, 0.68)'],
    [0.45, 'rgba(220, 215, 215, 0.28)'],
    [1, 'rgba(200, 200, 205, 0.0)'],
  ]);

  const candleFlames: CandleFlameEntry[] = CANDLE_WICKS.map(([wx, wy, wz], idx) => {
    const sx = wx * 0.52;
    const sy = wy * 0.52;
    const sz = wz * 0.52;

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uWind: { value: 0 },
        uLit: { value: 1 },
        uPhase: { value: idx * 1.37 },
      },
      vertexShader: FLAME_VERT,
      fragmentShader: FLAME_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.072), mat);
    p1.position.set(sx, sy + 0.026, sz);
    const p2 = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.072), mat);
    p2.position.set(sx, sy + 0.026, sz);
    p2.rotation.y = Math.PI * 0.5;
    cakeWrap.add(p1);
    cakeWrap.add(p2);

    const smokeMat = new THREE.MeshBasicMaterial({
      map: smokeTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const smokeMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.055, 0.055), smokeMat);
    smokeMesh.position.set(sx, sy + 0.02, sz);
    cakeWrap.add(smokeMesh);

    return {
      lit: true,
      litVal: 1,
      mat,
      smokeMesh,
      smokeMat,
      smokeTimer: 0,
      basePos: [sx, sy + 0.02, sz],
    };
  });

  const cakeCandleLight = new THREE.PointLight(0xffb85c, 0.92, 1.45, 2);
  cakeCandleLight.position.set(0, 0.36, 0.03);
  cakeWrap.add(cakeCandleLight);

  hr.cake = { group: cakeWrap };
  R0.cake = {
    x: 0.02,
    y: 0.24,
    z: 0.0,
    front: [0.1, 0.36, 1.0],
    span: 0.54,
    width: 0.62,
  };

  await nextAnimFrame();

  // --- 3C. 1:1 SANRIO CINNAMOROLL PLUSHIE ---
  const cinnaWrap = new THREE.Group();
  cinnaWrap.name = 'yunyun_cinnamoroll';
  cinnaWrap.position.set(0.26, TABLE_Y + 0.002, -0.05);
  cinnaWrap.rotation.y = -0.08;
  Pd.add(cinnaWrap);

  cinnaWrap.add(createContactShadowDecal(THREE, contactShadowTex, 0.16, 0.12));
  cinnaGlb.root.scale.setScalar(0.46);
  cinnaWrap.add(cinnaGlb.root);

  const cinnaEarLeft = cinnaGlb.nodesByName.get('ear_left');
  const cinnaEarRight = cinnaGlb.nodesByName.get('ear_right');

  const cinnaHitbox = createHitboxMesh(THREE, 0.54, 0.3, 0.26, 0.14, {
    type: 'cinnamoroll',
    isTableProp: true,
    label: '🐶 点击玉桂狗小玩偶，看它扑扇大耳朵',
  });
  cinnaWrap.add(cinnaHitbox);
  Pt.interactables.push(cinnaHitbox);

  hr.cinnamoroll = { group: cinnaWrap };
  R0.cinnamoroll = {
    x: 0.0,
    y: 0.14,
    z: 0.0,
    front: [0.06, 0.26, 1.0],
    span: 0.44,
    width: 0.64,
  };

  await nextAnimFrame();

  // --- 3D. VINTAGE BRASS HORN GRAMOPHONE SPEAKER ---
  const speakerWrap = new THREE.Group();
  speakerWrap.name = 'yunyun_gramophone';
  speakerWrap.position.set(0.66, TABLE_Y, 0.14);
  speakerWrap.rotation.y = -0.42;
  Pd.add(speakerWrap);

  speakerWrap.add(createContactShadowDecal(THREE, contactShadowTex, 0.17, 0.17));
  gramGlb.root.scale.setScalar(0.52);
  speakerWrap.add(gramGlb.root);

  const gramVinyl = gramGlb.nodesByName.get('vinyl');
  const gramHorn = gramGlb.nodesByName.get('horn');
  recenterPivotFromFirstChild(gramHorn);

  const speakerHitbox = createHitboxMesh(THREE, 0.42, 0.48, 0.42, 0.24, {
    type: 'speaker',
    isTableProp: true,
    label: '📻 点击复古黄铜留声机，播放/切换圣诞歌',
  });
  speakerWrap.add(speakerHitbox);
  Pt.interactables.push(speakerHitbox);

  const noteTextures = [
    createMusicNoteTexture(THREE, '♪'),
    createMusicNoteTexture(THREE, '♫'),
  ];
  interface MusicNoteParticle {
    mesh: any;
    mat: any;
    age: number;
    life: number;
    vx: number;
    vy: number;
    vz: number;
    phase: number;
  }
  const musicNotes: MusicNoteParticle[] = Array.from({ length: 10 }, (_, idx) => {
    const mat = new THREE.MeshBasicMaterial({
      map: noteTextures[idx % 2],
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.085), mat);
    mesh.visible = false;
    speakerWrap.add(mesh);
    return {
      mesh,
      mat,
      age: idx * 0.28,
      life: 2.3,
      vx: 0,
      vy: 0.16,
      vz: 0.08,
      phase: idx * 1.1,
    };
  });

  hr.speaker = { group: speakerWrap };
  R0.speaker = {
    x: 0.02,
    y: 0.24,
    z: 0.02,
    front: [0.1, 0.24, 1.0],
    span: 0.56,
    width: 0.62,
  };

  // --- 3E. PRE-COMPILED ANIME-BOY CHRISTMAS ELF (ZERO SHADER RECOMPILE / ZERO FREEZE!) ---
  // Keep fairyWrap permanently visible (NO PointLight toggling!) so NUM_POINT_LIGHTS never changes
  // and Three.js never recompiles all scene PBR shaders when the 5th candle blows out!
  const fairyWrap = new THREE.Group();
  fairyWrap.name = 'yunyun_anime_elf_boy';
  fairyWrap.position.set(-0.26, TABLE_Y + 0.31, 0.16);
  fairyWrap.visible = true;
  Pd.add(fairyWrap);

  const elfSpinGroup = new THREE.Group();
  elfSpinGroup.name = 'yunyun_elf_spin_inner';
  elfSpinGroup.scale.setScalar(0.0001);
  fairyWrap.add(elfSpinGroup);

  const fairyHitbox = createHitboxMesh(THREE, 0.36, 0.44, 0.32, 0.21, {
    type: 'fairy',
    isTableProp: true,
    label: '🧚 点击专属圣诞小精灵，再听一遍悄悄话',
  });
  fairyHitbox.visible = false;
  fairyWrap.add(fairyHitbox);
  Pt.interactables.push(fairyHitbox);

  hr.fairy = { group: fairyWrap };
  R0.fairy = {
    x: -0.02,
    y: 0.2,
    z: 0.0,
    front: [0.08, 0.16, 1.0],
    span: 0.66,
    width: 0.82,
  };

  let elfVisible = false;
  let elfWingLeft: any = null;
  let elfWingRight: any = null;
  let elfMouth: any = null;
  let elfWandArm: any = null;
  let elfLoadPromise: Promise<void> | null = null;

  const ensureElfLoaded = (): Promise<void> => {
    if (!elfLoadPromise) {
      elfLoadPromise = loadGlbModel('./models/anime_elf_boy.glb', THREE, {
        castShadow: false,
        receiveShadow: false,
        emissiveScale: 0.16,
      }).then(async (elfGlb) => {
        elfGlb.root.traverse((obj: any) => {
          if (obj.isMesh && obj.material) {
            const m = obj.material;
            if (m.color && !m.transparent) m.color.multiplyScalar(0.76);
            if (typeof m.roughness === 'number' && m.metalness < 0.3) {
              m.roughness = Math.max(m.roughness, 0.68);
            }
            if (m.transparent) m.opacity = Math.min(m.opacity ?? 0.6, 0.55);
          }
        });
        elfGlb.root.scale.setScalar(0.41);
        elfSpinGroup.add(elfGlb.root);
        elfWingLeft = elfGlb.nodesByName.get('wing_left');
        elfWingRight = elfGlb.nodesByName.get('wing_right');
        elfMouth = elfGlb.nodesByName.get('mouth');
        elfWandArm = elfGlb.nodesByName.get('wand_arm');
        recenterPivotFromFirstChild(elfWandArm);
        // Pre-compile elf shaders asynchronously in background so blowout entrance has 0ms GPU hitch!
        if (typeof renderer.compileAsync === 'function') {
          try {
            await renderer.compileAsync(fairyWrap, camera, scene);
          } catch {
            // Safe fallback if driver doesn't support async parallel shader compile
          }
        }
        // Hide elfSpinGroup ONLY after pre-compilation (zero lights inside -> zero shader recompile!)
        if (!elfVisible) {
          elfSpinGroup.visible = false;
        }
      });
    }
    return elfLoadPromise;
  };

  // Pre-load & pre-compile elf quietly in background right after initial frames settle
  window.setTimeout(() => {
    void ensureElfLoaded();
  }, 850);

  // Fade out startup loader cleanly once initial visible props are mounted
  await nextAnimFrame();
  const loaderEl = document.getElementById('yunyun-loader');
  if (loaderEl) {
    loaderEl.classList.add('fade-out');
    window.setTimeout(() => loaderEl.remove(), 460);
  }

  // =========================================================================
  // 4. INTERACTIVE CONTROLLERS
  // =========================================================================
  let blowProgress = 0;
  let blowWind = 0;
  let manualBlowing = false;
  let allCandlesOut = false;
  let fairyAppearProgress = 0;
  let cinnaExcitedTimer = 0;
  let noteSpawnAccum = 0;
  let nextNoteCursor = 0;
  let blessingIndex = 0;
  let wishBannerTimer: number | null = null;

  // Lightweight Adaptive FPS Governor: prevents frame drops on lower-power mobile GPUs
  let fpsFrameAccum = 0;
  let fpsTimeAccum = 0;
  let perfTier = 0; // 0 = default, 1 = dpr 1.0, 2 = dpr 0.85 + bloom off

  const updateMicUI = (): void => {
    const st = blowDetector.status;
    if (st === 'listening') {
      micDotEl.classList.remove('idle');
      micLabelEl.textContent = '麦克风聆听中 · 对着手机轻轻吹气吧！';
      btnMic.textContent = '🎤 关闭麦克风';
    } else if (st === 'denied') {
      micDotEl.classList.add('idle');
      micLabelEl.textContent = '未开启麦克风权限 · 可点蛋糕或下方按钮吹灭';
      btnMic.textContent = '🎤 重试麦克风';
    } else if (st === 'unsupported') {
      micDotEl.classList.add('idle');
      micLabelEl.textContent = '当前环境未启用麦克风 · 直接点蛋糕或按钮吹灭';
      btnMic.textContent = '🎤 需 HTTPS 麦克风';
    } else {
      micDotEl.classList.add('idle');
      micLabelEl.textContent = '点击左侧开启麦克风吹气，或直接轻点吹灭蜡烛';
      btnMic.textContent = '🎤 开启麦克风吹气';
    }
  };

  const requestMicListening = async (silentIfFailed = false): Promise<void> => {
    if (allCandlesOut || blowDetector.status === 'listening') return;
    if (!silentIfFailed) {
      btnMic.textContent = '🎤 正在请求权限…';
    }
    const status = await blowDetector.start();
    updateMicUI();
    if (status === 'listening') {
      blowHintEl.textContent = '麦克风已就绪！对着手机底部麦克风轻轻吹一口气，看烛火摇曳熄灭～';
    } else if (status === 'denied') {
      blowHintEl.textContent = '未开启麦克风也没关系，直接点击蛋糕或长按「长按/轻点吹灭」即可吹灭蜡烛～';
    } else if (status === 'unsupported') {
      blowHintEl.textContent = '当前环境不支持麦克风，直接点击蛋糕或右侧按钮即可吹灭蜡烛许愿～';
    }
  };

  const showWishBanner = (): void => {
    document.getElementById('toast')?.classList.add('hidden');
    wishBanner.classList.add('show');
    if (wishBannerTimer !== null) window.clearTimeout(wishBannerTimer);
    wishBannerTimer = window.setTimeout(() => {
      wishBanner.classList.remove('show');
    }, 3800);
  };

  const renderBlessingCard = (idx: number): void => {
    const list = GIFT_CONFIG.fairyBlessings;
    blessingIndex = ((idx % list.length) + list.length) % list.length;
    fairyTextEl.textContent = list[blessingIndex];
    fairyStatusEl.textContent = `${blessingIndex + 1} / ${list.length} ✨`;
  };

  const updateCandlePanelUI = (): void => {
    const litCount = candleFlames.filter((c) => c.lit).length;
    candleCountEl.textContent = litCount > 0 ? `剩余 ${litCount} 根蜡烛` : '全部吹灭啦 ✨';
    blowFillEl.style.width = `${Math.round(blowProgress * 100)}%`;
  };

  const triggerFairyEntrance = async (): Promise<void> => {
    allCandlesOut = true;
    cakePanel.classList.add('hidden');
    // Defer hardware mic teardown out of this animation frame so WASAPI/CoreAudio never stalls!
    window.setTimeout(() => {
      blowDetector.stop();
      updateMicUI();
    }, 240);

    await ensureElfLoaded();

    elfVisible = true;
    elfSpinGroup.visible = true;
    fairyHitbox.visible = true;
    fairyAppearProgress = 0.01;
    rn('cake');
    rn('fairy');

    // Celebratory rose-gold stardust burst + smooth camera focus + single unified blessing audio
    const worldPos = new THREE.Vector3();
    fairyWrap.getWorldPosition(worldPos);
    Pt.spawnMagicBurst(worldPos.add(new THREE.Vector3(0, 0.14, 0)), 64, 0xffd38c, 1.65);
    showWishBanner();

    Ai('fairy');

    renderBlessingCard(0);
    fairyPanel.classList.remove('hidden');
    void soundEngine.playFairyVoice(() => {
      fairyStatusEl.textContent = `${blessingIndex + 1} / ${GIFT_CONFIG.fairyBlessings.length} ✨`;
    }).then((mode) => {
      if (mode === 'recording') {
        fairyStatusEl.textContent = '🎙️ 专属语音中';
      }
    });
  };

  const syncExtinguishedCount = (extinguishedCount: number): void => {
    let newlyBlownIndex = -1;
    for (let i = 0; i < candleFlames.length; i++) {
      const shouldBeLit = i >= extinguishedCount;
      if (candleFlames[i].lit && !shouldBeLit) {
        candleFlames[i].lit = false;
        candleFlames[i].smokeTimer = 2.6;
        soundEngine.playPuffSfx();
        newlyBlownIndex = i;
      }
    }
    updateCandlePanelUI();
    if (extinguishedCount >= candleFlames.length && !allCandlesOut) {
      void triggerFairyEntrance();
    } else if (newlyBlownIndex >= 0) {
      const prompt = GIFT_CONFIG.candleBlowPrompts[newlyBlownIndex];
      if (prompt) He(prompt, 1800);
    }
  };

  const relightAllCandles = (): void => {
    soundEngine.stopFairyVoice();
    wishBanner.classList.remove('show');
    allCandlesOut = false;
    blowProgress = 0;
    blowWind = 0;
    blowDetector.resetProgress();
    elfVisible = false;
    elfSpinGroup.visible = false;
    fairyHitbox.visible = false;
    elfSpinGroup.scale.setScalar(0.0001);
    fairyAppearProgress = 0;
    fairyPanel.classList.add('hidden');

    for (const c of candleFlames) {
      c.lit = true;
      c.litVal = 1;
      c.smokeTimer = 0;
      c.smokeMat.opacity = 0;
    }
    updateCandlePanelUI();
    updateMicUI();
    soundEngine.playCuteChime(86);
    Ai('cake');
    void requestMicListening(true);
    He('🕯️ 5 根许愿蜡烛重新点亮啦，再吹一次许个新愿望吧！', 2200);
  };

  const interactCinnamoroll = (): void => {
    soundEngine.unlock();
    cinnaExcitedTimer = 3.0;
    soundEngine.playCuteChime(91);
    const wp = new THREE.Vector3();
    cinnaWrap.getWorldPosition(wp);
    Pt.spawnMagicBurst(wp.add(new THREE.Vector3(0, 0.2, 0.04)), 30, 0x9ce2ff, 0.88);
    Pt.spawnMagicBurst(wp, 16, 0xffb3d1, 0.65);
    rn('cinnamoroll');
    He('🐶 玉桂狗开心得扑扇着大耳朵，向 Yunyun 挥挥小手～', 2200);
  };

  const btnSpeakerDock = document.getElementById('btn-yunyun-speaker');
  const speakerLabelEl = document.getElementById('yunyun-speaker-text');

  const syncSpeakerDockUI = (): void => {
    const playing = soundEngine.isMusicPlaying();
    if (btnSpeakerDock) btnSpeakerDock.classList.toggle('active', playing);
    if (speakerLabelEl) {
      speakerLabelEl.textContent = playing ? soundEngine.getCurrentSong().title.split(' ')[0] : '圣诞歌';
    }
  };

  const toggleGramophone = (): void => {
    soundEngine.unlock();
    const playing = soundEngine.toggleSpeakerMusic();
    if (playing && ge && ge.musicEnabled) {
      ge.setMusicEnabled(false);
      q0?.classList.remove('active');
    }
    syncSpeakerDockUI();
    rn('speaker');
    const wp = new THREE.Vector3();
    speakerWrap.getWorldPosition(wp);
    if (playing) {
      const song = soundEngine.getCurrentSong();
      Pt.spawnMagicBurst(wp.add(new THREE.Vector3(0, 0.34, 0.05)), 24, 0xffd78c, 0.82);
      He(`📻 复古留声机响起：《${song.title}》（${song.subtitle}）`, 2600);
    } else {
      He('📻 留声机轻轻停下了黑胶唱盘', 1800);
    }
  };

  const nextGramophoneSong = (): void => {
    soundEngine.unlock();
    if (ge && ge.musicEnabled) {
      ge.setMusicEnabled(false);
      q0?.classList.remove('active');
    }
    const song = soundEngine.nextSong();
    syncSpeakerDockUI();
    rn('speaker');
    const wp = new THREE.Vector3();
    speakerWrap.getWorldPosition(wp);
    Pt.spawnMagicBurst(wp.add(new THREE.Vector3(0, 0.34, 0.05)), 20, 0xffd78c, 0.78);
    He(`🎵 切歌成功：《${song.title}》（${song.subtitle}）`, 2400);
  };

  // Wire UI buttons
  btnMic.addEventListener('click', async () => {
    soundEngine.unlock();
    void ensureElfLoaded();
    if (blowDetector.status === 'listening') {
      blowDetector.stop();
      updateMicUI();
      blowHintEl.textContent = '已暂停麦克风，随时可以重新开启，或直接点蛋糕/按钮吹灭～';
      return;
    }
    await requestMicListening(false);
  });

  let lastManualPuffAt = 0;
  const triggerManualPuff = (): void => {
    const now = performance.now();
    if (now - lastManualPuffAt < 110) return;
    lastManualPuffAt = now;
    soundEngine.unlock();
    void ensureElfLoaded();
    if (!allCandlesOut) {
      const next = advanceBlowProgress(blowProgress, 1.0, 0.24, candleFlames.length);
      blowProgress = next.progress;
      blowDetector.syncProgress(blowProgress);
      blowWind = Math.max(blowWind, 0.92);
      syncExtinguishedCount(next.candlesExtinguished);
    }
  };
  const startManualBlow = (): void => {
    manualBlowing = true;
    triggerManualPuff();
  };
  const stopManualBlow = (): void => {
    manualBlowing = false;
  };
  btnManualBlow.addEventListener('pointerdown', startManualBlow);
  btnManualBlow.addEventListener('click', triggerManualPuff);
  window.addEventListener('pointerup', stopManualBlow);
  window.addEventListener('pointercancel', stopManualBlow);

  btnNextBlessing.addEventListener('click', () => {
    soundEngine.unlock();
    renderBlessingCard(blessingIndex + 1);
    soundEngine.playCuteChime(88);
    const wp = new THREE.Vector3();
    fairyWrap.getWorldPosition(wp);
    Pt.spawnMagicBurst(wp.add(new THREE.Vector3(0, 0.22, 0.06)), 32, 0xffd794, 1.05);
    Pt.spawnMagicBurst(wp, 18, 0xffa8cc, 0.85);
  });

  btnReplay.addEventListener('click', () => {
    soundEngine.unlock();
    fairyStatusEl.textContent = '正在重播祝福…';
    void soundEngine.playFairyVoice(() => {
      fairyStatusEl.textContent = `${blessingIndex + 1} / ${GIFT_CONFIG.fairyBlessings.length} ✨`;
    }).then((mode) => {
      fairyStatusEl.textContent =
        mode === 'recording'
          ? '🎙️ 专属语音中'
          : `${blessingIndex + 1} / ${GIFT_CONFIG.fairyBlessings.length} ✨`;
    });
  });

  btnRelight.addEventListener('click', relightAllCandles);

  document.getElementById('btn-pink-burst')?.addEventListener('click', () => {
    if (outdoorActive) setWorldMode(false);
    triggerTreePinkBurst();
  });
  document.getElementById('btn-yunyun-cake')?.addEventListener('click', () => {
    soundEngine.unlock();
    void ensureElfLoaded();
    if (outdoorActive) {
      setWorldMode(false);
      return;
    }
    if (allCandlesOut) {
      Ai('fairy');
      fairyPanel.classList.remove('hidden');
    } else {
      Ai('cake');
      if (blowDetector.status === 'idle') {
        void requestMicListening(true);
      }
      He('🎂 凑近草莓许愿蛋糕啦！对着手机轻轻吹气，或点蛋糕吹灭蜡烛许愿～', 2600);
    }
  });
  btnSpeakerDock?.addEventListener('click', toggleGramophone);
  document.getElementById('btn-yunyun-next')?.addEventListener('click', nextGramophoneSong);

  q0?.addEventListener('click', () => {
    if (ge?.musicEnabled && soundEngine.isMusicPlaying()) {
      soundEngine.stopSpeakerMusic();
      syncSpeakerDockUI();
    }
  });

  document.getElementById('table-shelf')?.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement | null)?.closest('button[data-view]') as HTMLElement | null;
    if (!btn) return;
    const view = btn.dataset.view;
    if (view === 'cinnamoroll') {
      interactCinnamoroll();
    } else if (view === 'speaker') {
      if (!soundEngine.isMusicPlaying()) toggleGramophone();
    } else if (view === 'cake') {
      if (allCandlesOut) {
        fairyPanel.classList.remove('hidden');
      } else if (blowDetector.status === 'idle') {
        void requestMicListening(true);
      }
    }
  });

  // Track previous detailView so clicking cake while ALREADY zoomed in blows a candle puff,
  // and leaving cake view cleanly releases the microphone!
  let prevDetailView: string | null = null;

  // Custom 3D raycast click dispatch
  window.__YUNYUN_CLICK__ = (interact) => {
    if (!interact) return;
    if (interact.type === 'cabin_return') {
      // Single-tapping cabin stays silent outdoors (no prompt box); double-tap returns indoors cleanly
      return;
    }
    if (interact.type === 'cake') {
      soundEngine.unlock();
      void ensureElfLoaded();
      if (allCandlesOut) {
        Ai('fairy');
        fairyPanel.classList.remove('hidden');
      } else if (prevDetailView === 'cake') {
        // Already zoomed onto cake: direct tap/click on cake blows a crisp puff of wind!
        triggerManualPuff();
      } else {
        if (blowDetector.status === 'idle') {
          void requestMicListening(true);
        }
        He('🎂 凑近草莓许愿蛋糕！对着手机轻轻吹气，把 5 根蜡烛都吹灭收获祝福吧～', 2800);
      }
    } else if (interact.type === 'fairy') {
      soundEngine.unlock();
      fairyPanel.classList.remove('hidden');
      void soundEngine.playFairyVoice(() => {
        fairyStatusEl.textContent = `${blessingIndex + 1} / ${GIFT_CONFIG.fairyBlessings.length} ✨`;
      });
    } else if (interact.type === 'cinnamoroll') {
      interactCinnamoroll();
    } else if (interact.type === 'speaker') {
      toggleGramophone();
    }
  };

  // Additive gyro delta tracker so manual drag and phone gyroscope work harmoniously together
  let prevGyroYaw = 0;
  let prevGyroPitch = 0;

  // =========================================================================
  // 5. PER-FRAME TICK + ADAPTIVE FPS GOVERNOR + OUTDOOR/INDOOR DISPATCH
  // =========================================================================
  window.__YUNYUN_TICK__ = (elapsed: number, dt: number) => {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

    // Pause hidden 3D pass completely while Snowletter cinema covers viewport at opacity 1
    window.__YUNYUN_PAUSE_3D__ = snowletterCinema.isBackgroundPaused();

    // Adaptive FPS governor: monitors real frame pacing and steps down pixelRatio smoothly if lagging
    if (perfTier < 2 && elapsed > 1.2) {
      fpsFrameAccum += 1;
      fpsTimeAccum += safeDt;
      if (fpsTimeAccum >= 2.2) {
        const avgFps = fpsFrameAccum / fpsTimeAccum;
        if (avgFps < 32 && perfTier === 0) {
          perfTier = 1;
          renderer.setPixelRatio(1);
          if (bloomPass) {
            bloomPass.setSize(
              Math.max(1, Math.floor(window.innerWidth * 0.4)),
              Math.max(1, Math.floor(window.innerHeight * 0.4)),
            );
          }
        } else if (avgFps < 20 && perfTier === 1) {
          perfTier = 2;
          renderer.setPixelRatio(0.85);
        }
        fpsFrameAccum = 0;
        fpsTimeAccum = 0;
      }
    }

    // Smooth gimbal-lock-free mobile gyroscope 3D parallax (moves camera unmistakably both indoors & outdoors!)
    if (gyro.isActive()) {
      const gTilt = gyro.step(safeDt);
      ct.pointerNDC.x = gTilt.x;
      ct.pointerNDC.y = gTilt.y;

      const targetGyroYaw = THREE.MathUtils.clamp(gTilt.x * 0.22, -0.22, 0.22);
      const targetGyroPitch = THREE.MathUtils.clamp(gTilt.y * 0.1, -0.1, 0.1);
      if (!ct.detailView) {
        ct.targetYaw = THREE.MathUtils.clamp(
          ct.targetYaw + (targetGyroYaw - prevGyroYaw),
          -0.24,
          0.24,
        );
        ct.targetPitch = THREE.MathUtils.clamp(
          ct.targetPitch + (targetGyroPitch - prevGyroPitch),
          -0.1,
          0.12,
        );
        prevGyroYaw = targetGyroYaw;
        prevGyroPitch = targetGyroPitch;
      }
    }

    // Outdoor Aurora Winter World update path (indoor meshes hidden -> blazing 60fps!)
    if (outdoorActive) {
      outdoorWorld.update(elapsed, safeDt, camera, ct.pointerNDC, ct.orbitYaw, ct.orbitPitch);
      return;
    }

    // Sync cake & fairy overlay visibility with active detailView (works even while bottom menu is closed!)
    if (prevDetailView === 'cake' && ct.detailView !== 'cake' && blowDetector.status === 'listening') {
      blowDetector.stop();
      updateMicUI();
    }
    prevDetailView = ct.detailView ?? null;

    const showCakePanel = ct.detailView === 'cake' && !allCandlesOut;
    cakePanel.classList.toggle('hidden', !showCakePanel);
    if (allCandlesOut && (ct.detailView === 'fairy' || ct.detailView === 'cake')) {
      fairyPanel.classList.remove('hidden');
    } else if (ct.detailView !== 'fairy' && ct.detailView !== 'cake') {
      fairyPanel.classList.add('hidden');
    }

    // 1. Opulent Christmas tree shimmer/halo/stardust + elastic burst & instanced 3D pink bows
    luxuryTreeDecor?.update(elapsed, safeDt, Boolean(ct.treeLit), Number(ct.starburst || 0));
    const hadActiveBows = bowBurst.activeCount() > 0 || bowBurst.burstProgress > 0;
    if (hadActiveBows) {
      bowBurst.step(safeDt);
      if (treeGroup) {
        const bp = bowBurst.burstProgress;
        if (bp > 0.001) {
          const elastic = Math.sin(bp * Math.PI * 3.5) * bp;
          const radialScale = treeBaseScale * (1 + elastic * 0.095);
          const yScale = treeBaseScale * (1 - elastic * 0.055);
          treeGroup.scale.set(radialScale, yScale, radialScale);
          treeGroup.rotation.y = treeBaseRotY + Math.sin(bp * Math.PI * 5.0) * bp * 0.12;
        } else {
          treeGroup.scale.setScalar(treeBaseScale);
          treeGroup.rotation.y = treeBaseRotY;
        }
      }

      if (burstPool) {
        let visibleCount = 0;
        for (let i = 0; i < bowBurst.capacity; i++) {
          const p = bowBurst.particles[i];
          if (!p.active) {
            burstPool.hideInstance(i);
            continue;
          }
          visibleCount++;
          const fadeOut = p.age > p.maxAge - 1.2 ? Math.max(0.01, (p.maxAge - p.age) / 1.2) : 1;
          const popIn = Math.min(1, p.age * 5.5);
          burstPool.setInstanceTransform(i, p.x, p.y, p.z, p.rx, p.ry, p.rz, p.scale * popIn * fadeOut);
        }
        burstPool.commit();
        burstPool.group.visible = visibleCount > 0;
      }
    }

    // 2. Cake candle blowing & GLSL flames + smoke
    let activeBlowIntensity = 0;
    if (!allCandlesOut) {
      if (blowDetector.status === 'listening') {
        const sampled = blowDetector.sample(safeDt, candleFlames.length);
        activeBlowIntensity = Math.max(activeBlowIntensity, sampled.intensity);
        if (sampled.intensity > 0.08) {
          blowProgress = Math.max(blowProgress, sampled.state.progress);
          syncExtinguishedCount(sampled.state.candlesExtinguished);
        }
      }
      if (manualBlowing) {
        activeBlowIntensity = Math.max(activeBlowIntensity, 0.92);
        const next = advanceBlowProgress(blowProgress, 0.92, safeDt, candleFlames.length);
        blowProgress = next.progress;
        blowDetector.syncProgress(blowProgress);
        syncExtinguishedCount(next.candlesExtinguished);
      } else if (blowDetector.status !== 'listening' && blowProgress > 0 && !allCandlesOut) {
        const next = advanceBlowProgress(blowProgress, 0, safeDt, candleFlames.length);
        blowProgress = next.progress;
        updateCandlePanelUI();
      }
    }

    blowWind = THREE.MathUtils.damp(blowWind, activeBlowIntensity, 8.5, safeDt);

    let litSum = 0;
    for (let i = 0; i < candleFlames.length; i++) {
      const c = candleFlames[i];
      c.litVal = THREE.MathUtils.damp(c.litVal, c.lit ? 1 : 0, 12, safeDt);
      c.mat.uniforms.uTime.value = elapsed;
      c.mat.uniforms.uWind.value = blowWind;
      c.mat.uniforms.uLit.value = c.litVal;
      litSum += c.litVal;

      if (c.smokeTimer > 0) {
        c.smokeTimer = Math.max(0, c.smokeTimer - safeDt);
        const tSmoke = 1 - c.smokeTimer / 2.4;
        c.smokeMesh.position.set(
          c.basePos[0] + Math.sin(elapsed * 3.2 + i) * 0.018 * tSmoke,
          c.basePos[1] + 0.02 + tSmoke * 0.22,
          c.basePos[2] + Math.cos(elapsed * 2.7 + i) * 0.012 * tSmoke,
        );
        c.smokeMesh.scale.setScalar(0.65 + tSmoke * 1.4);
        c.smokeMat.opacity = Math.sin(tSmoke * Math.PI) * 0.55;
        c.smokeMesh.lookAt(camera.position);
      } else if (c.smokeMat.opacity > 0) {
        c.smokeMat.opacity = 0;
      }
    }
    const flicker = 0.92 + Math.sin(elapsed * 13.0) * 0.05 + Math.cos(elapsed * 21.0) * 0.03;
    const candleGlow = (litSum / candleFlames.length) * 0.92 * flicker;
    // Reuse cakeCandleLight softly as the elf's warm halo when candles are out (zero PointLight count change!)
    const elfGlow = elfVisible ? (1 - Math.pow(1 - fairyAppearProgress, 3)) * 0.22 : 0;
    cakeCandleLight.intensity = Math.max(candleGlow, elfGlow);

    // 3. Anime-boy Christmas Elf hover, wings, wand wave & voice-synced mouth
    if (elfVisible) {
      fairyAppearProgress = Math.min(1, fairyAppearProgress + safeDt * 2.4);
      const easeOut = 1 - Math.pow(1 - fairyAppearProgress, 3);
      const hoverY = Math.sin(elapsed * 2.8) * 0.018;
      elfSpinGroup.position.y = -0.08 + easeOut * 0.08 + hoverY;
      elfSpinGroup.scale.setScalar(0.01 + easeOut * 0.99);
      elfSpinGroup.rotation.y = (1 - easeOut) * Math.PI + Math.sin(elapsed * 1.4) * 0.08;

      const flapSpeed = soundEngine.isFairySpeaking() ? 19.0 : 12.5;
      const flapAngle = Math.sin(elapsed * flapSpeed) * 0.42;
      if (elfWingLeft) elfWingLeft.rotation.y = -0.18 + flapAngle;
      if (elfWingRight) elfWingRight.rotation.y = 0.18 - flapAngle;

      if (elfWandArm) {
        elfWandArm.rotation.z =
          Math.sin(elapsed * (soundEngine.isFairySpeaking() ? 6.2 : 2.6)) * 0.24 + 0.08;
        elfWandArm.rotation.x = Math.cos(elapsed * 3.1) * 0.1;
      }

      if (elfMouth) {
        let amp = soundEngine.getVoiceAmplitude();
        if (soundEngine.isFairySpeaking() && amp < 0.05) {
          amp = 0.25 + 0.45 * Math.abs(Math.sin(elapsed * 9.5) * Math.cos(elapsed * 4.2));
        }
        elfMouth.scale.set(1 + amp * 0.15, 0.85 + amp * 1.45, 1);
      }
    }

    // 4. 1:1 Sanrio Cinnamoroll idle breath + joyful ear-flapping hop
    if (cinnaExcitedTimer > 0) {
      cinnaExcitedTimer = Math.max(0, cinnaExcitedTimer - safeDt);
      const env = Math.min(1, cinnaExcitedTimer / 0.6);
      const hop = Math.abs(Math.sin(elapsed * 9.5)) * 0.036 * env;
      cinnaWrap.position.y = TABLE_Y + 0.002 + hop;
      cinnaWrap.rotation.z = Math.sin(elapsed * 9.5) * 0.06 * env;
      const earFlap = Math.sin(elapsed * 18.0) * 0.36 * env;
      if (cinnaEarLeft) cinnaEarLeft.rotation.z = -earFlap;
      if (cinnaEarRight) cinnaEarRight.rotation.z = earFlap;
    } else {
      cinnaWrap.position.y = TABLE_Y + 0.002;
      cinnaWrap.rotation.z = Math.sin(elapsed * 1.5) * 0.014;
      const idleTwitch = Math.pow(Math.max(0, Math.sin(elapsed * 1.15)), 14) * 0.14;
      if (cinnaEarLeft) cinnaEarLeft.rotation.z = -idleTwitch;
      if (cinnaEarRight) cinnaEarRight.rotation.z = idleTwitch;
    }

    // 5. Vintage Brass Horn Gramophone spinning vinyl, pulsing horn & floating ♪ ♫
    const musicOn = soundEngine.isMusicPlaying();
    if (musicOn) {
      if (gramVinyl) gramVinyl.rotation.y -= safeDt * 1.85;
      if (gramHorn) {
        const beat = 1 + Math.sin(elapsed * 7.8) * 0.028;
        gramHorn.scale.set(beat, beat, beat);
      }
      noteSpawnAccum += safeDt;
      if (noteSpawnAccum >= 0.34) {
        noteSpawnAccum = 0;
        const note = musicNotes[nextNoteCursor];
        nextNoteCursor = (nextNoteCursor + 1) % musicNotes.length;
        note.age = 0;
        note.life = 2.2;
        note.vx = (Math.random() - 0.4) * 0.08;
        note.vy = 0.18 + Math.random() * 0.06;
        note.vz = 0.08 + Math.random() * 0.05;
        note.mesh.position.set(0.06, 0.37, 0.04);
        note.mesh.visible = true;
      }
    } else if (gramHorn) {
      gramHorn.scale.setScalar(1);
    }

    for (const note of musicNotes) {
      if (!note.mesh.visible) continue;
      note.age += safeDt;
      if (note.age >= note.life) {
        note.mesh.visible = false;
        note.mat.opacity = 0;
        continue;
      }
      const p = note.age / note.life;
      note.mesh.position.x += (note.vx + Math.sin(elapsed * 4 + note.phase) * 0.03) * safeDt;
      note.mesh.position.y += note.vy * safeDt;
      note.mesh.position.z += note.vz * safeDt;
      note.mesh.scale.setScalar(0.65 + p * 0.55);
      note.mat.opacity = Math.sin(p * Math.PI) * 0.92;
      note.mesh.lookAt(camera.position);
    }
  };

  window.__YUNYUN_DEBUG__ = {
    triggerTreeBurst: triggerTreePinkBurst,
    blowOutAllCandles: () => {
      blowProgress = 1;
      syncExtinguishedCount(candleFlames.length);
    },
    relightCandles: relightAllCandles,
    enterOutdoorWorld: () => setWorldMode(true),
    exitOutdoorWorld: () => setWorldMode(false),
    launchOutdoorFirework: (x = window.innerWidth * 0.52, y = window.innerHeight * 0.34) => {
      launchOutdoorFireworkAt(x, y);
    },
    triggerSnowletterCinema: () => triggerSnowletterFromOutdoor(),
    stopSnowletterCinema: () => {
      snowletterCinema.stop();
      window.__YUNYUN_PAUSE_3D__ = false;
    },
    getState: () => ({
      outdoorActive,
      sleighProgress: outdoorWorld.getSleighProgress(),
      activeFireworks: fireworksLayer.activeCount(),
      snowletterPlaying: snowletterCinema.isPlaying(),
      gyroActive: gyro.isActive(),
      gyroListening: gyro.isListening(),
      gyroPermission: gyro.getPermissionState(),
      orbitYaw: ct.orbitYaw,
      orbitPitch: ct.orbitPitch,
      fireAudioEnabled: fireAudio.isEnabled(),
      detailView: ct.detailView,
      allCandlesOut,
      litCandles: candleFlames.filter((c) => c.lit).length,
      fairyVisible: elfVisible,
      musicPlaying: soundEngine.isMusicPlaying(),
      currentSong: soundEngine.getCurrentSong().title,
      activeBows: bowBurst.activeCount(),
      burstCount: bowBurst.burstCount,
      perfTier,
      pixelRatio: renderer.getPixelRatio(),
      discoveredEggs: Array.from(ct.discoveredEggs),
    }),
  };

  updateCandlePanelUI();
  updateMicUI();

  // Autoplay vintage brass gramophone Christmas music on page entry!
  // Plays immediately where allowed; on iOS Safari / WeChat (which block unmuted audio before first touch),
  // shows a minimal floating pill that unlocks BOTH music & iOS gyroscope immediately on the very first touch!
  soundEngine.startSpeakerMusic();
  syncSpeakerDockUI();

  const syncFloatingUnlockPills = (): void => {
    const audioBlocked = soundEngine.isMusicPlaying() && !soundEngine.isAudioUnlocked();
    const iosGyroNeeded = needsIosMotionPermission() && gyro.getPermissionState() === 'prompt-needed';
    if (audioBlocked) {
      audioHintPill.textContent = iosGyroNeeded ? '🎵 轻点开启音乐与体感' : '🎵 轻点开启圣诞音乐';
      audioHintPill.classList.remove('hidden');
      iosGyroPill.classList.add('hidden');
    } else {
      audioHintPill.classList.add('hidden');
      iosGyroPill.classList.toggle('hidden', !iosGyroNeeded);
    }
  };

  // Give desktop browsers a brief tick to transition AudioContext to 'running' before showing any unlock pill
  window.setTimeout(syncFloatingUnlockPills, 360);

  // Audio unlocks immediately on any first touch/tap/click
  const audioUnlockEvents = ['touchstart', 'pointerdown', 'touchend', 'click', 'keydown'] as const;
  const onAudioUnlock = (): void => {
    soundEngine.unlock();
    window.setTimeout(() => {
      syncFloatingUnlockPills();
      if (soundEngine.isAudioUnlocked()) {
        for (const evt of audioUnlockEvents) {
          window.removeEventListener(evt, onAudioUnlock, true);
        }
      }
    }, 60);
  };
  for (const evt of audioUnlockEvents) {
    window.addEventListener(evt, onAudioUnlock, { capture: true, passive: true });
  }

  audioHintPill.addEventListener('click', (ev) => {
    ev.stopPropagation();
    soundEngine.unlock();
    if (needsIosMotionPermission() && gyro.getPermissionState() === 'prompt-needed') {
      void gyro.requestPermissionOnClick().then(() => syncFloatingUnlockPills());
    } else {
      window.setTimeout(syncFloatingUnlockPills, 60);
    }
  });

  // iOS Safari 13+ requires DeviceOrientationEvent.requestPermission() synchronously inside a real `click`
  const requestIosGyroFromClick = (ev: Event): void => {
    if (ev.target === iosGyroPill || ev.target === audioHintPill) return;
    if (!needsIosMotionPermission()) return;
    if (gyro.isListening() || gyro.getPermissionState() === 'denied') {
      syncFloatingUnlockPills();
      window.removeEventListener('click', requestIosGyroFromClick, true);
      canvasWrap.removeEventListener('click', requestIosGyroFromClick);
      return;
    }
    void gyro.requestPermissionOnClick().then((granted) => {
      syncFloatingUnlockPills();
      if (granted || gyro.getPermissionState() === 'denied') {
        window.removeEventListener('click', requestIosGyroFromClick, true);
        canvasWrap.removeEventListener('click', requestIosGyroFromClick);
      }
    });
  };

  if (needsIosMotionPermission()) {
    window.addEventListener('click', requestIosGyroFromClick, { capture: true });
    canvasWrap.addEventListener('click', requestIosGyroFromClick);
    iosGyroPill.addEventListener('click', (ev) => {
      ev.stopPropagation();
      soundEngine.unlock();
      void gyro.requestPermissionOnClick().then((granted) => {
        syncFloatingUnlockPills();
        if (granted) {
          He('🧭 已开启手机体感视角，轻轻转动手机试试看吧～', 2200);
        }
      });
    });
  }
}

/**
 * Locks mobile viewport scale so rapid taps, double-tapping the arched window/cabin,
 * or accidental two-finger touches NEVER trigger browser zoom on iOS Safari / WeChat / Android.
 */
function installViewportZoomLock(): void {
  const prevent = (ev: Event): void => {
    ev.preventDefault();
  };

  // Block iOS Safari / WKWebView pinch-zoom gesture events
  document.addEventListener('gesturestart', prevent, { passive: false });
  document.addEventListener('gesturechange', prevent, { passive: false });
  document.addEventListener('gestureend', prevent, { passive: false });

  // Block multi-finger pinch zoom while preserving single-finger drag/tap
  document.addEventListener(
    'touchstart',
    (ev: TouchEvent) => {
      if (ev.touches.length > 1) ev.preventDefault();
    },
    { passive: false },
  );
  document.addEventListener(
    'touchmove',
    (ev: TouchEvent) => {
      if (ev.touches.length > 1) ev.preventDefault();
    },
    { passive: false },
  );

  // Fallback double-tap zoom guard for legacy mobile/WeChat WebViews on non-button/canvas touches
  let lastTouchEndAt = 0;
  document.addEventListener(
    'touchend',
    (ev: TouchEvent) => {
      const target = ev.target as HTMLElement | null;
      if (target?.closest('button, input, textarea, select, a, label')) {
        lastTouchEndAt = 0;
        return;
      }
      const now = performance.now();
      if (now - lastTouchEndAt <= 360) {
        ev.preventDefault();
      }
      lastTouchEndAt = now;
    },
    { passive: false },
  );
}

function bootstrap(): void {
  installViewportZoomLock();
  if (window.__PARLOUR__) {
    void initYunyunAddon(window.__PARLOUR__);
    return;
  }
  window.addEventListener(
    'parlour:ready',
    () => {
      if (window.__PARLOUR__) {
        void initYunyunAddon(window.__PARLOUR__);
      }
    },
    { once: true },
  );
}

bootstrap();
