import type { ParlourThreeApi } from '../glbLoader';

export interface SleighArcPose {
  x: number;
  y: number;
  z: number;
  rotY: number;
  rotZ: number;
  visible: boolean;
}

/**
 * Computes Santa's sweeping 3D flight trajectory right across the open aurora sky
 * (framed cleanly in the upper-middle sky, never hidden behind top UI chrome).
 */
export function computeOutdoorSleighPose(progress: number): SleighArcPose {
  const p = ((progress % 1) + 1) % 1;
  // Brief 10% pause off-screen before the next magical pass
  if (p > 0.9) {
    return { x: -14, y: 4.5, z: -8, rotY: 0, rotZ: 0, visible: false };
  }
  const t = p / 0.9; // 0 -> 1 active pass
  const x = -10.5 + t * 21.0;
  const arc = Math.sin(t * Math.PI);
  const wave = Math.sin(t * Math.PI * 3.0) * 0.22;
  const y = 3.75 + arc * 1.25 + wave;
  const z = -7.6 + arc * 1.9;
  const dy =
    Math.cos(t * Math.PI) * 1.25 * Math.PI +
    Math.cos(t * Math.PI * 3.0) * 0.22 * 3.0 * Math.PI;
  const dx = 21.0;
  const rotZ = Math.atan2(dy, dx) * 0.48;
  const rotY = -0.14 + Math.cos(t * Math.PI) * 0.16;
  return { x, y, z, rotY, rotZ, visible: true };
}

/**
 * Pure double-click / double-tap gesture detector (desktop mouse & mobile touch).
 */
export class DoubleTapDetector {
  private lastTime = 0;
  private lastX = 0;
  private lastY = 0;
  private lastKey = '';

  constructor(
    private readonly maxIntervalMs = 380,
    private readonly maxDistancePx = 36,
  ) {}

  recordTap(key: string, x: number, y: number, nowMs: number): boolean {
    const dt = nowMs - this.lastTime;
    const dist = Math.hypot(x - this.lastX, y - this.lastY);
    const isDouble =
      key.length > 0 &&
      key === this.lastKey &&
      dt > 20 &&
      dt <= this.maxIntervalMs &&
      dist <= this.maxDistancePx;

    if (isDouble) {
      this.reset();
      return true;
    }

    this.lastTime = nowMs;
    this.lastX = x;
    this.lastY = y;
    this.lastKey = key;
    return false;
  }

  reset(): void {
    this.lastTime = 0;
    this.lastKey = '';
  }
}

export interface OutdoorWorldApi {
  group: any;
  cabinHitbox: any;
  skyHitbox: any;
  setActive: (active: boolean) => void;
  setCabinWallColor: (hexColor: number) => void;
  summonSleighNow: () => void;
  update: (
    elapsed: number,
    dt: number,
    camera: any,
    pointerNDC: { x: number; y: number },
    orbitYaw: number,
    orbitPitch: number,
  ) => void;
}

function createGlowTexture(THREE: ParlourThreeApi, stops: Array<[number, string]>): any {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  for (const [s, c] of stops) grad.addColorStop(s, c);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Paints a feathered, snow-dusted pine mountain ridge matching christmas-parlour's
 * indoor arched window forest (C5) 1:1 in style and palette.
 */
function createPainterlyForestRidgeTexture(THREE: ParlourThreeApi): any {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 420;
  const ctx = canvas.getContext('2d')!;

  let seed = 9263;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

  // Subtle distant snowy alpine mountains
  ctx.fillStyle = '#152538';
  ctx.beginPath();
  ctx.moveTo(0, 420);
  ctx.lineTo(0, 290);
  ctx.quadraticCurveTo(180, 170, 390, 255);
  ctx.quadraticCurveTo(640, 120, 920, 240);
  ctx.quadraticCurveTo(1110, 165, 1280, 260);
  ctx.lineTo(1280, 420);
  ctx.closePath();
  ctx.fill();

  const drawSpruce = (cx: number, baseY: number, h: number, bodyCol: string, snowCol: string) => {
    ctx.fillStyle = bodyCol;
    ctx.fillRect(cx - 0.008 * h, baseY - h, 0.016 * h, h);
    for (let tier = 1; tier < 26; tier++) {
      const p = tier / 27;
      for (const side of [-1, 1]) {
        const tipX = cx + side * h * (0.016 + 0.215 * p) * (0.76 + rnd() * 0.28);
        const y0 = baseY - h + p * h;
        const y1 = y0 + (0.018 + rnd() * 0.036) * h;
        ctx.fillStyle = bodyCol;
        ctx.beginPath();
        ctx.moveTo(cx, y0 - h * 0.03);
        ctx.quadraticCurveTo((cx + tipX) * 0.5, y1 + h * 0.02, tipX, y1);
        ctx.lineTo(cx, y0 + h * 0.055);
        ctx.fill();

        ctx.strokeStyle = snowCol;
        ctx.lineWidth = Math.max(0.7, 0.0045 * h);
        ctx.beginPath();
        ctx.moveTo(cx + (tipX - cx) * 0.22, y0);
        ctx.quadraticCurveTo((cx + tipX) * 0.5, y1 + h * 0.012, tipX, y1);
        ctx.stroke();
      }
    }
  };

  // Far misty moonlit spruce row
  for (let i = 0; i < 64; i++) {
    drawSpruce(i * 21 - 12, 372 + rnd() * 18, 72 + rnd() * 78, '#23364b', '#6d839b');
  }
  // Closer rich winter spruce silhouettes framing the horizon
  for (let i = 0; i < 34; i++) {
    drawSpruce(i * 39 - 10, 418 + rnd() * 8, 98 + rnd() * 135, '#112230', '#7e9bb0');
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Paints the warm glowing arched parlour window seen from outside:
 * crimson velvet curtains, glowing hearth bokeh, mini Christmas tree & mullions.
 */
function createGlowingWindowTexture(THREE: ParlourThreeApi): any {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  // Warm interior golden-amber parlour gradient
  const bg = ctx.createRadialGradient(128, 175, 16, 128, 165, 155);
  bg.addColorStop(0, '#fff4cf');
  bg.addColorStop(0.42, '#ffbe66');
  bg.addColorStop(0.85, '#c86a2e');
  bg.addColorStop(1, '#582515');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 320);

  // Subtle Christmas tree silhouette inside the glowing room
  ctx.fillStyle = 'rgba(32, 60, 42, 0.42)';
  ctx.beginPath();
  ctx.moveTo(94, 118);
  ctx.lineTo(148, 285);
  ctx.lineTo(40, 285);
  ctx.closePath();
  ctx.fill();

  // Twinkling warm tree fairy lights inside
  ctx.fillStyle = '#fff9d8';
  for (const [lx, ly] of [
    [94, 120], [82, 165], [108, 178], [72, 210], [116, 224], [88, 245], [122, 260], [64, 255],
  ]) {
    ctx.beginPath();
    ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crimson velvet drapes on left and right edges (matching indoor curtains!)
  ctx.fillStyle = '#741720';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(54, 0);
  ctx.quadraticCurveTo(38, 160, 18, 320);
  ctx.lineTo(0, 320);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(202, 0);
  ctx.quadraticCurveTo(218, 160, 238, 320);
  ctx.lineTo(256, 320);
  ctx.closePath();
  ctx.fill();

  // Fine dark Victorian windowpanes
  ctx.strokeStyle = '#382014';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 320);
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.moveTo(0, 224);
  ctx.lineTo(256, 224);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Paints subtle horizontal Victorian timber siding lines so the cabin walls feel tactile and rich.
 */
function createWoodClapboardTexture(THREE: ParlourThreeApi): any {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 22) {
    const grad = ctx.createLinearGradient(0, y, 0, y + 22);
    grad.addColorStop(0, '#c8c8c8');
    grad.addColorStop(0.14, '#ffffff');
    grad.addColorStop(0.86, '#ececec');
    grad.addColorStop(1, '#989898');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, 256, 22);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the 3D Outdoor Winter Aurora World directly behind the Christmas parlour:
 * - Same dynamic GLSL aurora sky shader (v5) as the indoor arched window
 * - Painterly snow-frosted pine mountain ridge + 3D side framing spruces
 * - Storybook snow-covered Victorian Christmas cabin with glowing arched parlour window,
 *   roofline fairy lights, stone chimney smoke & wrought-iron lamppost (double-click to return!)
 * - Dynamic animated 3D Santa Claus & 4-reindeer mail sleigh (n8) with golden stardust trail
 */
export function createOutdoorWinterWorld(
  THREE: ParlourThreeApi,
  scene: any,
  createWinterSkyMat: () => any,
  createSleigh: (parent: any) => { sleighGroup: any; animateSleigh: (phase: number) => void },
): OutdoorWorldApi {
  const root = new THREE.Group();
  root.name = 'yunyun_outdoor_winter_world';
  root.visible = false;
  scene.add(root);

  // 1. Dynamic Aurora Night Sky Backdrop — EXACT SAME GLSL shader as indoor window!
  const skyMat = createWinterSkyMat();
  skyMat.uniforms.uAurora.value = 1.0;
  skyMat.side = THREE.DoubleSide;
  skyMat.depthWrite = false;

  const skyGeo = new THREE.PlaneGeometry(58, 28, 28, 1);
  const skyPos = skyGeo.attributes.position;
  for (let i = 0; i < skyPos.count; i++) {
    const x = skyPos.getX(i);
    skyPos.setZ(i, x * x * 0.01);
  }
  skyPos.needsUpdate = true;
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.position.set(0, 8.6, -21.0);
  root.add(skyMesh);

  // Painterly curved snow-frosted pine forest mountain ridge (matching indoor C5 window forest!)
  const ridgeTex = createPainterlyForestRidgeTexture(THREE);
  const ridgeGeo = new THREE.PlaneGeometry(44, 11.5, 24, 1);
  const rPos = ridgeGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i);
    rPos.setZ(i, x * x * 0.014);
  }
  rPos.needsUpdate = true;
  const ridgeMesh = new THREE.Mesh(
    ridgeGeo,
    new THREE.MeshBasicMaterial({
      map: ridgeTex,
      transparent: true,
      depthWrite: false,
      alphaTest: 0.04,
    }),
  );
  ridgeMesh.position.set(0, 4.1, -15.6);
  root.add(ridgeMesh);

  // Luminous full winter moon & soft silver-blue halo
  const moonGlowTex = createGlowTexture(THREE, [
    [0, 'rgba(248, 252, 255, 0.98)'],
    [0.24, 'rgba(210, 234, 255, 0.52)'],
    [0.56, 'rgba(110, 185, 238, 0.14)'],
    [1, 'rgba(40, 80, 140, 0.0)'],
  ]);
  const moonSprite = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 3.4),
    new THREE.MeshBasicMaterial({
      map: moonGlowTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  moonSprite.position.set(6.4, 7.6, -18.2);
  root.add(moonSprite);

  // 2. Crisp Winter Lighting (moonlight + emerald aurora ambient bounce)
  const hemiLight = new THREE.HemisphereLight(0x7ad9d4, 0x1a2c44, 1.05);
  root.add(hemiLight);

  const moonDir = new THREE.DirectionalLight(0xbbe0ff, 0.95);
  moonDir.position.set(7, 12, 4);
  root.add(moonDir);

  // 3. Moonlit Rolling Snowfield Clearing
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xdcebf7,
    roughness: 0.8,
    metalness: 0.04,
  });
  const groundGeo = new THREE.PlaneGeometry(54, 34, 32, 20);
  groundGeo.rotateX(-Math.PI / 2);
  const gPos = groundGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i);
    const z = gPos.getZ(i);
    const hill =
      Math.sin(x * 0.22) * 0.3 +
      Math.cos(z * 0.24) * 0.24 +
      Math.max(0, -z - 7.5) * 0.11;
    const distCabin = Math.hypot(x + 2.75, z + 2.65);
    const padBlend = Math.min(1, Math.max(0, (distCabin - 2.3) / 2.2));
    gPos.setY(i, hill * padBlend);
  }
  groundGeo.computeVertexNormals();
  const groundMesh = new THREE.Mesh(groundGeo, snowMat);
  groundMesh.position.set(0, -0.02, -6);
  root.add(groundMesh);

  // 4. Layered 3D Snow-Fringed Foreground/Side Framing Pines (InstancedMesh: only 6 draw calls!)
  const sidePines: Array<[number, number, number, number]> = [
    [-8.6, 0.05, -4.5, 1.25], [-7.2, 0.0, -1.6, 1.05], [-6.6, 0.1, -7.8, 1.38],
    [4.4, 0.08, -7.2, 1.25], [6.2, 0.05, -5.2, 1.18], [7.8, 0.0, -2.8, 1.12],
    [9.4, 0.08, -6.5, 1.35], [2.6, 0.12, -9.8, 1.28], [-1.2, 0.15, -10.5, 1.32],
    [-4.8, 0.14, -10.2, 1.28], [6.6, 0.14, -9.8, 1.36], [-9.4, 0.12, -8.2, 1.32],
  ];

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.92 });
  const pineDarkMat = new THREE.MeshStandardMaterial({ color: 0x16332b, roughness: 0.86 });
  const pineSnowMat = new THREE.MeshStandardMaterial({ color: 0xd9e9f7, roughness: 0.74 });

  const instTrunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.16, 0.9, 7), trunkMat, sidePines.length);
  const instT1 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.12, 1.45, 9), pineDarkMat, sidePines.length);
  const instT2 = new THREE.InstancedMesh(new THREE.ConeGeometry(0.88, 1.32, 9), pineDarkMat, sidePines.length);
  const instT3 = new THREE.InstancedMesh(new THREE.ConeGeometry(0.64, 1.15, 9), pineDarkMat, sidePines.length);
  const instS1 = new THREE.InstancedMesh(new THREE.ConeGeometry(0.82, 0.34, 9), pineSnowMat, sidePines.length);
  const instS2 = new THREE.InstancedMesh(new THREE.ConeGeometry(0.56, 0.42, 9), pineSnowMat, sidePines.length);

  const dummy = new THREE.Group();
  sidePines.forEach(([tx, ty, tz, s], i) => {
    const place = (inst: any, yOff: number) => {
      dummy.position.set(tx, ty + yOff * s, tz);
      dummy.rotation.set(0, i * 1.37, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    };
    place(instTrunk, 0.45);
    place(instT1, 1.35);
    place(instT2, 2.22);
    place(instT3, 3.0);
    place(instS1, 2.68);
    place(instS2, 3.38);
  });
  for (const inst of [instTrunk, instT1, instT2, instT3, instS1, instS2]) {
    inst.instanceMatrix.needsUpdate = true;
    root.add(inst);
  }

  // 5. Storybook Victorian Snow-Covered Christmas Cabin (Double-Click to Return Indoors!)
  const cabinGroup = new THREE.Group();
  cabinGroup.name = 'yunyun_outdoor_cabin';
  cabinGroup.position.set(-2.75, 0.0, -2.65);
  cabinGroup.rotation.y = 0.38;
  cabinGroup.scale.setScalar(0.92);
  root.add(cabinGroup);

  const clapboardTex = createWoodClapboardTexture(THREE);
  const cabinWallMat = new THREE.MeshStandardMaterial({
    color: 0x24463b,
    map: clapboardTex,
    roughness: 0.75,
    metalness: 0.04,
  });
  const cabinTrimMat = new THREE.MeshStandardMaterial({ color: 0x4e2d1b, roughness: 0.62 });
  const cabinStoneMat = new THREE.MeshStandardMaterial({ color: 0x625a54, roughness: 0.9 });
  const cabinRoofMat = new THREE.MeshStandardMaterial({ color: 0x301d16, roughness: 0.85 });
  const roofSnowMat = new THREE.MeshStandardMaterial({ color: 0xeef5fc, roughness: 0.7 });
  const glowingWindowTex = createGlowingWindowTexture(THREE);
  const warmWindowMat = new THREE.MeshBasicMaterial({ map: glowingWindowTex });

  // Stone base + textured Victorian holly-green clapboard walls
  const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.36, 2.88), cabinStoneMat);
  baseMesh.position.y = 0.18;
  cabinGroup.add(baseMesh);

  const wallsMesh = new THREE.Mesh(new THREE.BoxGeometry(3.32, 2.16, 2.72), cabinWallMat);
  wallsMesh.position.y = 1.42;
  cabinGroup.add(wallsMesh);

  // Corner timber posts & snow-dusted trim
  for (const [bx, bz] of [[-1.66, -1.36], [1.66, -1.36], [-1.66, 1.36], [1.66, 1.36]]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.24, 0.16), cabinTrimMat);
    post.position.set(bx, 1.42, bz);
    cabinGroup.add(post);
  }

  // Steep pitched roof blanketed with fresh snow
  const gableGeo = new THREE.ConeGeometry(2.68, 1.65, 4);
  gableGeo.rotateY(Math.PI / 4);
  const roofMesh = new THREE.Mesh(gableGeo, cabinRoofMat);
  roofMesh.position.y = 3.24;
  roofMesh.scale.set(1.06, 1.0, 0.92);
  cabinGroup.add(roofMesh);

  const roofSnow = new THREE.Mesh(gableGeo, roofSnowMat);
  roofSnow.position.y = 3.35;
  roofSnow.scale.set(1.09, 0.98, 0.95);
  cabinGroup.add(roofSnow);

  // Warm glowing fairy-light garland hanging along the front snowy eaves!
  const fairyBulbGeo = new THREE.SphereGeometry(0.045, 7, 7);
  const fairyBulbMat = new THREE.MeshBasicMaterial({ color: 0xffe49e });
  for (let i = 0; i < 11; i++) {
    const u = i / 10;
    const fx = -1.72 + u * 3.44;
    const swag = Math.sin(u * Math.PI * 3) * 0.06;
    const bulb = new THREE.Mesh(fairyBulbGeo, fairyBulbMat);
    bulb.position.set(fx, 2.48 - Math.abs(swag), 1.56);
    cabinGroup.add(bulb);
  }

  // Stone chimney with snow cap
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.45, 0.54), cabinStoneMat);
  chimney.position.set(-0.78, 3.62, -0.35);
  cabinGroup.add(chimney);
  const chimneySnow = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.62), roofSnowMat);
  chimneySnow.position.set(-0.78, 4.36, -0.35);
  cabinGroup.add(chimneySnow);

  // Signature glowing arched window (showing warm Christmas tree & red drapes inside!)
  const archFrame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.24, 0.12), cabinTrimMat);
  archFrame.position.set(0.58, 1.48, 1.36);
  cabinGroup.add(archFrame);

  const archGlowRect = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 1.12), warmWindowMat);
  archGlowRect.position.set(0.58, 1.48, 1.43);
  cabinGroup.add(archGlowRect);

  const windowSillSnow = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.1, 0.22), roofSnowMat);
  windowSillSnow.position.set(0.58, 0.88, 1.45);
  cabinGroup.add(windowSillSnow);

  // Warm front door + spruce wreath + red bow + snowy awning
  const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.48, 0.08), cabinTrimMat);
  doorMesh.position.set(-0.68, 1.08, 1.36);
  cabinGroup.add(doorMesh);

  const doorWreath = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.21, 0.06, 14),
    new THREE.MeshStandardMaterial({ color: 0x1e6036, roughness: 0.85 }),
  );
  doorWreath.rotation.x = Math.PI / 2;
  doorWreath.position.set(-0.68, 1.28, 1.42);
  cabinGroup.add(doorWreath);

  const wreathBow = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.09, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xb8222e, roughness: 0.5 }),
  );
  wreathBow.position.set(-0.68, 1.48, 1.44);
  cabinGroup.add(wreathBow);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.14, 0.64), roofSnowMat);
  awning.position.set(-0.68, 1.98, 1.62);
  awning.rotation.x = 0.22;
  cabinGroup.add(awning);

  const lanternBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xffe49e }),
  );
  lanternBulb.position.set(-0.14, 1.74, 1.56);
  cabinGroup.add(lanternBulb);

  // Classic Victorian snowy garden lamppost beside the cabin yard!
  const lampGroup = new THREE.Group();
  lampGroup.position.set(2.35, 0, 1.45);
  cabinGroup.add(lampGroup);
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.5, metalness: 0.65 });
  const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 2.25, 8), ironMat);
  lampPost.position.y = 1.12;
  lampGroup.add(lampPost);
  const lampHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xffe096 }),
  );
  lampHead.position.y = 2.34;
  lampGroup.add(lampHead);
  const lampCap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.16, 6), roofSnowMat);
  lampCap.position.y = 2.52;
  lampGroup.add(lampCap);

  // Warm golden spill lights onto the snowy clearing
  const cabinLight = new THREE.PointLight(0xffb454, 4.8, 11.0, 1.65);
  cabinLight.position.set(0.55, 1.6, 2.4);
  cabinGroup.add(cabinLight);

  const lampLight = new THREE.PointLight(0xffcb78, 3.2, 8.0, 1.7);
  lampLight.position.set(2.35, 2.3, 1.55);
  cabinGroup.add(lampLight);

  // Chimney rising warm smoke puffs
  const smokeTex = createGlowTexture(THREE, [
    [0, 'rgba(235, 240, 248, 0.52)'],
    [0.5, 'rgba(205, 215, 230, 0.22)'],
    [1, 'rgba(180, 195, 215, 0.0)'],
  ]);
  const chimneyPuffs = Array.from({ length: 8 }, (_, idx) => {
    const mat = new THREE.MeshBasicMaterial({
      map: smokeTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.65), mat);
    cabinGroup.add(mesh);
    return { mesh, mat, phase: idx / 8 };
  });

  // Cabin double-click hitbox (returns indoors!)
  const cabinHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(3.95, 4.4, 3.45),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
  );
  cabinHitbox.position.set(0, 2.1, 0.1);
  cabinHitbox.userData.interact = {
    type: 'cabin_return',
    label: '🏠 双击圣诞小屋返回温暖室内',
  };
  cabinGroup.add(cabinHitbox);

  // Sky hitbox (single-click outdoors summons Santa!)
  const skyHitbox = new THREE.Mesh(
    new THREE.PlaneGeometry(50, 22),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
  );
  skyHitbox.position.set(0, 8.0, -16.5);
  skyHitbox.userData.interact = {
    type: 'outdoor_sky',
    label: '✨ 单击极光夜空呼唤圣诞老人 · 双击小屋回家',
  };
  root.add(skyHitbox);

  // 6. Dynamic Animated 3D Santa Claus & 4-Reindeer Sleigh (EXACT same n8 model as indoor!)
  const { sleighGroup, animateSleigh } = createSleigh(root);
  sleighGroup.scale.setScalar(2.85);
  sleighGroup.visible = true;

  const sleighLight = new THREE.PointLight(0xffd68c, 5.2, 12.0, 1.4);
  sleighLight.position.set(0.15, 0.35, 1.1);
  sleighGroup.add(sleighLight);

  // Golden stardust ribbon trail behind Santa's sleigh
  const trailCount = 52;
  const trailPos = new Float32Array(trailCount * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  const trailStarTex = createGlowTexture(THREE, [
    [0, 'rgba(255, 248, 215, 1.0)'],
    [0.35, 'rgba(255, 212, 128, 0.76)'],
    [1, 'rgba(255, 170, 90, 0.0)'],
  ]);
  const trailPoints = new THREE.Points(
    trailGeo,
    new THREE.PointsMaterial({
      map: trailStarTex,
      size: 0.36,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  root.add(trailPoints);

  const trailRing: Array<{ x: number; y: number; z: number; vy: number }> = Array.from(
    { length: trailCount },
    () => ({ x: 0, y: -30, z: -10, vy: 0 }),
  );
  let trailCursor = 0;
  let trailAccum = 0;

  // 7. Gentle 3D Falling Snowflakes across the Outdoor Clearing
  const snowCount = 320;
  const snowArr = new Float32Array(snowCount * 3);
  const snowMeta = Array.from({ length: snowCount }, (_, idx) => {
    const x = (Math.random() - 0.5) * 26;
    const y = Math.random() * 12;
    const z = -14 + Math.random() * 21;
    snowArr[idx * 3] = x;
    snowArr[idx * 3 + 1] = y;
    snowArr[idx * 3 + 2] = z;
    return {
      x,
      y,
      z,
      vy: 0.6 + Math.random() * 0.9,
      vx: -0.22 + (Math.random() - 0.5) * 0.3,
      phase: Math.random() * Math.PI * 2,
    };
  });
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowArr, 3));
  const snowFlakeTex = createGlowTexture(THREE, [
    [0, 'rgba(255, 255, 255, 0.95)'],
    [0.5, 'rgba(220, 238, 255, 0.55)'],
    [1, 'rgba(200, 225, 255, 0.0)'],
  ]);
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({
      map: snowFlakeTex,
      size: 0.16,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  root.add(snowPoints);

  let sleighCycle = 0.22;
  let active = false;

  return {
    group: root,
    cabinHitbox,
    skyHitbox,
    setActive(on: boolean) {
      active = on;
      root.visible = on;
      if (on) {
        sleighCycle = 0.42; // Santa glides right across the wide-open right-center aurora sky!
      }
    },
    setCabinWallColor(hexColor: number) {
      cabinWallMat.color.setHex(hexColor);
    },
    summonSleighNow() {
      sleighCycle = 0.12;
    },
    update(elapsed, dt, camera, pointerNDC, orbitYaw, orbitPitch) {
      if (!active) return;

      skyMat.uniforms.uTime.value = elapsed;
      skyMat.uniforms.uAurora.value = 1.0;

      // Balanced postcard framing: cozy glowing cabin on lower-left, sweeping aurora & Santa overhead!
      const camX = 0.65 + pointerNDC.x * 0.42 + orbitYaw * 3.0 + Math.sin(elapsed * 0.25) * 0.1;
      const camY = 2.65 + pointerNDC.y * 0.22 + orbitPitch * 1.5 + Math.cos(elapsed * 0.3) * 0.05;
      const camZ = 8.2;
      camera.position.set(camX, camY, camZ);
      camera.lookAt(-0.4 + orbitYaw * 1.3, 2.7 + orbitPitch * 1.1, -5.2);

      // Dynamic animated Santa & 4 galloping reindeer gliding unobstructed across the aurora sky
      sleighCycle = (sleighCycle + dt / 12.0) % 1;
      const pose = computeOutdoorSleighPose(sleighCycle);
      sleighGroup.visible = pose.visible;
      if (pose.visible) {
        sleighGroup.position.set(pose.x, pose.y, pose.z);
        sleighGroup.rotation.set(0, pose.rotY, pose.rotZ);
        animateSleigh(elapsed * 1.2);

        trailAccum += dt;
        if (trailAccum >= 0.04) {
          trailAccum = 0;
          const pt = trailRing[trailCursor];
          trailCursor = (trailCursor + 1) % trailCount;
          pt.x = pose.x - 0.72 + (Math.random() - 0.5) * 0.32;
          pt.y = pose.y - 0.12 + (Math.random() - 0.5) * 0.24;
          pt.z = pose.z + (Math.random() - 0.5) * 0.24;
          pt.vy = -0.16 - Math.random() * 0.2;
        }
      }

      for (let i = 0; i < trailCount; i++) {
        const pt = trailRing[i];
        pt.y += pt.vy * dt;
        trailPos[i * 3] = pt.x;
        trailPos[i * 3 + 1] = pt.y;
        trailPos[i * 3 + 2] = pt.z;
      }
      trailGeo.attributes.position.needsUpdate = true;

      // Drifting 3D outdoor snowflakes
      const sArr = snowGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < snowCount; i++) {
        const d = snowMeta[i];
        d.y -= d.vy * dt;
        d.x += (d.vx + Math.sin(elapsed * 1.2 + d.phase) * 0.22) * dt;
        if (d.y < 0) {
          d.y = 12.0;
          d.x = (Math.random() - 0.5) * 26;
        }
        if (d.x < -13) d.x = 13;
        if (d.x > 13) d.x = -13;
        sArr[i * 3] = d.x;
        sArr[i * 3 + 1] = d.y;
        sArr[i * 3 + 2] = d.z;
      }
      snowGeo.attributes.position.needsUpdate = true;

      // Chimney wood-smoke puffs rising softly into the aurora
      for (const puff of chimneyPuffs) {
        const t = (elapsed * 0.24 + puff.phase) % 1;
        puff.mesh.position.set(
          -0.78 + Math.sin(elapsed * 1.4 + puff.phase * 6.2) * 0.22 * t + t * 0.45,
          4.45 + t * 2.15,
          -0.35 + Math.cos(elapsed * 1.1 + puff.phase * 5) * 0.15 * t,
        );
        puff.mesh.scale.setScalar(0.55 + t * 1.55);
        puff.mat.opacity = Math.sin(t * Math.PI) * 0.45;
        puff.mesh.lookAt(camera.position);
      }

      cabinLight.intensity = 4.5 + Math.sin(elapsed * 5.2) * 0.35 + Math.cos(elapsed * 9.1) * 0.18;
    },
  };
}
