import * as THREE from 'three';
import type { InteractiveId, WallThemeConfig, WeatherMode } from '../types';
import {
  createAuroraShaderMaterial,
  createCandleFlameShaderMaterial,
  createFireplaceShaderMaterial,
  createSnowPointsMaterial,
} from './shaders';
import {
  createBrickTexture,
  createClockFaceTexture,
  createKnitStockingTexture,
  createPersianRugTexture,
  createSoftCircleTexture,
  createWinterDeerPaintingTexture,
  createWoodTexture,
} from './textures';

export interface InteractiveRegistration {
  object: THREE.Object3D;
  id: InteractiveId;
  subId?: string;
}

export interface RoomController {
  group: THREE.Group;
  fireLight: THREE.PointLight;
  ambientLight: THREE.AmbientLight;
  applyTheme: (theme: WallThemeConfig) => void;
  setFireIntensity: (value: number) => void;
  getFireIntensity: () => number;
  stokeFire: () => number;
  setWeatherMode: (mode: WeatherMode) => void;
  cycleWeatherMode: () => WeatherMode;
  getWeatherMode: () => WeatherMode;
  summonSleigh: () => void;
  ringBells: () => void;
  pokeStocking: (index: number) => void;
  toggleMantelCandle: (index: number) => boolean;
  shakeSnowGlobe: () => void;
  update: (elapsed: number, dt: number) => void;
}

export function buildRoom(
  registerInteractive: (reg: InteractiveRegistration) => void,
  initialTheme: WallThemeConfig,
  pixelRatio: number,
): RoomController {
  const group = new THREE.Group();

  const woodTex = createWoodTexture('#46291a', '#2b180e');
  const floorTex = createWoodTexture('#51311e', '#321c10');
  floorTex.repeat.set(6, 4);
  const brickTex = createBrickTexture();
  const rugTex = createPersianRugTexture();
  const paintingTex = createWinterDeerPaintingTexture();
  const clockTex = createClockFaceTexture();
  const softCircleTex = createSoftCircleTexture();

  // Shared themed materials
  const wallMat = new THREE.MeshStandardMaterial({
    color: initialTheme.wallColor,
    roughness: 0.86,
    metalness: 0.04,
  });
  const wallAccentMat = new THREE.MeshStandardMaterial({
    color: initialTheme.wallAccent,
    roughness: 0.82,
    metalness: 0.05,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: initialTheme.trimColor,
    map: woodTex,
    roughness: 0.62,
    metalness: 0.08,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: initialTheme.woodColor,
    map: woodTex,
    roughness: 0.58,
    metalness: 0.08,
  });
  const curtainMat = new THREE.MeshStandardMaterial({
    color: initialTheme.curtainColor,
    roughness: 0.88,
    metalness: 0.03,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd9ad5b,
    roughness: 0.3,
    metalness: 0.82,
  });
  const pineMat = new THREE.MeshStandardMaterial({
    color: 0x1e4a31,
    roughness: 0.86,
  });

  // Ambient + fireplace lighting
  const ambientLight = new THREE.AmbientLight(initialTheme.ambientColor, 0.55);
  group.add(ambientLight);

  const warmTopFill = new THREE.DirectionalLight(0xffdfb8, 0.58);
  warmTopFill.position.set(-1.5, 5.2, 4.5);
  group.add(warmTopFill);

  const windowCoolLight = new THREE.DirectionalLight(0x88d4e8, 0.32);
  windowCoolLight.position.set(4.5, 3.6, -2.0);
  group.add(windowCoolLight);

  const fireLight = new THREE.PointLight(0xff8e36, 3.4, 11.5, 1.55);
  fireLight.position.set(0, 0.95, -1.6);
  group.add(fireLight);

  const floorLampLight = new THREE.PointLight(0xffcb82, 1.85, 6.5, 1.7);
  floorLampLight.position.set(-4.52, 2.25, -0.82);
  group.add(floorLampLight);

  // Floor & ceiling
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(13.2, 7.6),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.65, metalness: 0.06 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 0.4);
  group.add(floor);

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(13.2, 7.6),
    new THREE.MeshStandardMaterial({ color: 0x2a1c15, roughness: 0.92 }),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 5.35, 0.4);
  group.add(ceiling);

  // Back wall sections around arched window opening (window centered at x=3.15, width=2.2)
  const backLeftWall = new THREE.Mesh(new THREE.BoxGeometry(8.5, 5.4, 0.2), wallMat);
  backLeftWall.position.set(-2.15, 2.7, -2.85);
  group.add(backLeftWall);

  const backRightWall = new THREE.Mesh(new THREE.BoxGeometry(2.4, 5.4, 0.2), wallMat);
  backRightWall.position.set(5.45, 2.7, -2.85);
  group.add(backRightWall);

  const backBelowWindow = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.25, 0.2), wallMat);
  backBelowWindow.position.set(3.15, 0.62, -2.85);
  group.add(backBelowWindow);

  const backAboveWindow = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.15, 0.2), wallMat);
  backAboveWindow.position.set(3.15, 4.82, -2.85);
  group.add(backAboveWindow);

  // Side angled cozy walls
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 5.4, 7.2), wallMat);
  leftWall.position.set(-5.75, 2.7, 0.5);
  group.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 5.4, 7.2), wallMat);
  rightWall.position.set(5.75, 2.7, 0.5);
  group.add(rightWall);

  // Decorative wainscotting + crown molding
  const crownBack = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.24, 0.28), trimMat);
  crownBack.position.set(0, 5.18, -2.72);
  group.add(crownBack);

  const baseboardBack = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.85, 0.14), trimMat);
  baseboardBack.position.set(0, 0.42, -2.74);
  group.add(baseboardBack);

  // Decorative wall panels on left section
  for (const px of [-4.4, -2.7]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.32, 3.05, 0.06), wallAccentMat);
    frame.position.set(px, 2.95, -2.73);
    group.add(frame);
  }

  // Crown string fairy lights across upper room edge (matching Style 1)
  const stringBulbGeo = new THREE.SphereGeometry(0.032, 8, 8);
  const stringBulbMat = new THREE.MeshBasicMaterial({ color: 0xffe7a8 });
  const bulbCount = 34;
  for (let i = 0; i < bulbCount; i++) {
    const t = i / (bulbCount - 1);
    const x = -5.4 + t * 10.8;
    const sag = Math.sin(t * Math.PI * 5) * 0.14;
    const bulb = new THREE.Mesh(stringBulbGeo, stringBulbMat);
    bulb.position.set(x, 4.86 - Math.abs(sag), -2.55);
    group.add(bulb);
  }

  // Persian rug
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 3.15),
    new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.94 }),
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-0.05, 0.012, 0.42);
  group.add(rug);

  // ============== LEFT: BOOKSHELF & FLOOR LAMP ==============
  const bookshelf = new THREE.Group();
  bookshelf.position.set(-4.35, 0, -2.25);
  const shelfBody = new THREE.Mesh(new THREE.BoxGeometry(1.38, 3.85, 0.56), woodMat);
  shelfBody.position.y = 1.925;
  bookshelf.add(shelfBody);

  const shelfRecessMat = new THREE.MeshStandardMaterial({ color: 0x1d110a, roughness: 0.9 });
  const bookColors = [0x8b2824, 0x264b3b, 0xb5863d, 0x5c3658, 0x3b4d70, 0x9b5a34];
  for (let s = 0; s < 5; s++) {
    const sy = 0.65 + s * 0.66;
    const recess = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.54, 0.08), shelfRecessMat);
    recess.position.set(0, sy + 0.18, 0.25);
    bookshelf.add(recess);

    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.06, 0.58), trimMat);
    plank.position.set(0, sy - 0.1, 0.02);
    bookshelf.add(plank);

    // Books on shelf
    for (let b = 0; b < 9; b++) {
      const bh = 0.34 + ((s * 7 + b * 3) % 4) * 0.04;
      const bw = 0.085 + (b % 2) * 0.025;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, 0.28),
        new THREE.MeshStandardMaterial({
          color: bookColors[(s * 5 + b) % bookColors.length],
          roughness: 0.78,
        }),
      );
      book.position.set(-0.48 + b * 0.118, sy - 0.07 + bh * 0.5, 0.16);
      book.rotation.z = b === 8 ? -0.18 : 0;
      bookshelf.add(book);
    }
  }
  group.add(bookshelf);

  // Vintage pleated floor lamp
  const floorLamp = new THREE.Group();
  floorLamp.position.set(-4.52, 0, -0.85);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.06, 20), goldMat);
  lampBase.position.y = 0.03;
  floorLamp.add(lampBase);
  const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.038, 2.2, 12), goldMat);
  lampPole.position.y = 1.12;
  floorLamp.add(lampPole);
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.42, 0.48, 24, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xfff0cf,
      emissive: 0xffb95a,
      emissiveIntensity: 0.75,
      roughness: 0.7,
      side: THREE.DoubleSide,
    }),
  );
  lampShade.position.y = 2.28;
  floorLamp.add(lampShade);
  group.add(floorLamp);

  // ============== CENTER: CHIMNEY BREAST & FIREPLACE ==============
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(2.75, 5.4, 0.68), wallMat);
  chimney.position.set(0, 2.7, -2.48);
  group.add(chimney);

  // Fireplace surround
  const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.78, 0.36), trimMat);
  leftPillar.position.set(-0.98, 0.89, -2.06);
  group.add(leftPillar);

  const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.78, 0.36), trimMat);
  rightPillar.position.set(0.98, 0.89, -2.06);
  group.add(rightPillar);

  const mantelHeader = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.28, 0.42), trimMat);
  mantelHeader.position.set(0, 1.72, -2.02);
  group.add(mantelHeader);

  const mantelShelf = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.12, 0.56), woodMat);
  mantelShelf.position.set(0, 1.9, -1.98);
  group.add(mantelShelf);

  const hearthSlab = new THREE.Mesh(
    new THREE.BoxGeometry(2.48, 0.08, 0.66),
    new THREE.MeshStandardMaterial({ color: 0x3b2c25, roughness: 0.78 }),
  );
  hearthSlab.position.set(0, 0.04, -1.85);
  group.add(hearthSlab);

  // Recessed brick firebox
  const fireboxBack = new THREE.Mesh(
    new THREE.PlaneGeometry(1.52, 1.5),
    new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.9 }),
  );
  fireboxBack.position.set(0, 0.82, -2.13);
  group.add(fireboxBack);

  const brickSideMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.92 });
  const fireboxLeft = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 1.5), brickSideMat);
  fireboxLeft.rotation.y = Math.PI / 2;
  fireboxLeft.position.set(-0.75, 0.82, -1.95);
  group.add(fireboxLeft);
  const fireboxRight = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 1.5), brickSideMat);
  fireboxRight.rotation.y = -Math.PI / 2;
  fireboxRight.position.set(0.75, 0.82, -1.95);
  group.add(fireboxRight);

  // Burning logs
  const logMat = new THREE.MeshStandardMaterial({
    color: 0x382012,
    emissive: 0x6b2204,
    emissiveIntensity: 0.7,
    roughness: 0.92,
  });
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 0.78, 10), logMat);
    log.rotation.z = Math.PI / 2 + (i - 1) * 0.22;
    log.rotation.y = (i - 1) * 0.35;
    log.position.set((i - 1) * 0.08, 0.22 + i * 0.05, -1.95);
    group.add(log);
  }

  // Animated fireplace flames (2 crossed planes)
  const fireMat = createFireplaceShaderMaterial();
  const firePlaneA = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.16), fireMat);
  firePlaneA.position.set(0, 0.76, -1.94);
  group.add(firePlaneA);

  const firePlaneB = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.04), fireMat);
  firePlaneB.position.set(0.05, 0.72, -1.89);
  firePlaneB.rotation.y = 0.24;
  group.add(firePlaneB);

  // Rising fireplace embers
  const emberCount = 26;
  const emberPos = new Float32Array(emberCount * 3);
  const emberVel = new Float32Array(emberCount * 3);
  for (let i = 0; i < emberCount; i++) {
    emberPos[i * 3] = (Math.random() - 0.5) * 0.8;
    emberPos[i * 3 + 1] = 0.2 + Math.random() * 1.1;
    emberPos[i * 3 + 2] = -1.95 + (Math.random() - 0.5) * 0.22;
    emberVel[i * 3] = (Math.random() - 0.5) * 0.14;
    emberVel[i * 3 + 1] = 0.35 + Math.random() * 0.55;
    emberVel[i * 3 + 2] = (Math.random() - 0.5) * 0.08;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const emberMat = new THREE.PointsMaterial({
    color: 0xffb84d,
    map: softCircleTex,
    size: 0.08,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const embers = new THREE.Points(emberGeo, emberMat);
  group.add(embers);

  // Invisible fireplace hitbox
  const fireHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(1.56, 1.48, 0.6),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  fireHitbox.position.set(0, 0.82, -1.86);
  group.add(fireHitbox);
  registerInteractive({ object: fireHitbox, id: 'fireplace' });

  // ============== MANTEL GARLAND, 4 STOCKINGS, CANDLES, SNOW GLOBE, CLOCK, PAINTING ==============
  // Pine garland across mantel
  const garlandGroup = new THREE.Group();
  for (let i = 0; i < 18; i++) {
    const t = i / 17;
    const gx = -1.24 + t * 2.48;
    const gy = 1.88 - Math.sin(t * Math.PI) * 0.08 + (i % 2) * 0.02;
    const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), pineMat);
    tuft.position.set(gx, gy, -1.72);
    tuft.scale.set(1.2, 0.82, 0.78);
    garlandGroup.add(tuft);
    if (i % 3 === 0) {
      const berry = new THREE.Mesh(
        new THREE.SphereGeometry(0.025, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffde8a }),
      );
      berry.position.set(gx, gy - 0.02, -1.62);
      garlandGroup.add(berry);
    }
  }
  // Center pastel pink bow on mantel garland (echoing Style 1)
  const pinkRibbonMat = new THREE.MeshStandardMaterial({
    color: 0xf4a6bf,
    roughness: 0.42,
    metalness: 0.06,
  });
  const mantelBow = new THREE.Group();
  mantelBow.position.set(0, 1.84, -1.58);
  const mbLeft = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), pinkRibbonMat);
  mbLeft.scale.set(1.2, 0.65, 0.35);
  mbLeft.position.x = -0.085;
  mbLeft.rotation.z = 0.28;
  const mbRight = mbLeft.clone();
  mbRight.position.x = 0.085;
  mbRight.rotation.z = -0.28;
  const mbKnot = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), pinkRibbonMat);
  mantelBow.add(mbLeft, mbRight, mbKnot);
  garlandGroup.add(mantelBow);
  group.add(garlandGroup);

  // 4 Interactive Knit Stockings
  interface StockingState {
    pivot: THREE.Group;
    angle: number;
    vel: number;
  }
  const stockings: StockingState[] = [];
  const stockingColors: [string, string][] = [
    ['#a41f2a', '#f2e6d0'],
    ['#d9cbb0', '#a41f2a'],
    ['#9c222a', '#e8c47a'],
    ['#e5d9c3', '#9e212a'],
  ];
  const stockingXs = [-0.78, -0.26, 0.26, 0.78];
  stockingXs.forEach((sx, idx) => {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 1.82, -1.66);

    const tex = createKnitStockingTexture(stockingColors[idx][0], stockingColors[idx][1]);
    const stMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88 });
    const cuffMat = new THREE.MeshStandardMaterial({ color: 0xf7efe0, roughness: 0.92 });

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.11, 14), cuffMat);
    cuff.position.y = -0.07;
    pivot.add(cuff);

    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.088, 0.44, 14), stMat);
    leg.position.y = -0.33;
    pivot.add(leg);

    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.14, 6, 12), stMat);
    foot.rotation.z = Math.PI / 2 - 0.15;
    foot.position.set(0.06, -0.55, 0.02);
    pivot.add(foot);

    group.add(pivot);
    stockings.push({ pivot, angle: 0, vel: 0 });
    registerInteractive({ object: pivot, id: 'stocking', subId: `stocking-${idx}` });
  });

  // Two brass candlesticks on mantel (clickable to toggle flame!)
  interface MantelCandleState {
    flameMat: THREE.ShaderMaterial;
    light: THREE.PointLight;
    lit: boolean;
    life: number;
  }
  const mantelCandles: MantelCandleState[] = [];
  [-0.96, 0.96].forEach((cx, idx) => {
    const cGroup = new THREE.Group();
    cGroup.position.set(cx, 1.96, -1.9);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.05, 14), goldMat);
    base.position.y = 0.025;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.24, 10), goldMat);
    stem.position.y = 0.16;
    const wax = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.03, 0.38, 12),
      new THREE.MeshStandardMaterial({ color: 0xfdf5e6, roughness: 0.65 }),
    );
    wax.position.y = 0.45;
    const flameMat = createCandleFlameShaderMaterial();
    const flame = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.19), flameMat);
    flame.position.y = 0.72;

    const cLight = new THREE.PointLight(0xffcb74, 0.85, 3.2, 1.8);
    cLight.position.y = 0.75;

    cGroup.add(base, stem, wax, flame, cLight);
    group.add(cGroup);
    mantelCandles.push({ flameMat, light: cLight, lit: true, life: 1 });
    registerInteractive({ object: cGroup, id: 'mantelCandle', subId: `candle-${idx}` });
  });

  // Glass snow globe on mantel
  const snowGlobeGroup = new THREE.Group();
  snowGlobeGroup.position.set(-0.46, 1.96, -1.86);
  const sgBase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.09, 16), woodMat);
  sgBase.position.y = 0.045;
  const sgGlass = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 20, 16),
    new THREE.MeshPhysicalMaterial({
      color: 0xdff6ff,
      transparent: true,
      opacity: 0.42,
      roughness: 0.08,
      metalness: 0.05,
    }),
  );
  sgGlass.position.y = 0.23;
  const sgMiniTree = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.15, 8), pineMat);
  sgMiniTree.position.y = 0.19;
  const sgSnowCount = 32;
  const sgSnowPos = new Float32Array(sgSnowCount * 3);
  for (let i = 0; i < sgSnowCount; i++) {
    const r = Math.random() * 0.11;
    const a = Math.random() * Math.PI * 2;
    sgSnowPos[i * 3] = Math.cos(a) * r;
    sgSnowPos[i * 3 + 1] = 0.12 + Math.random() * 0.2;
    sgSnowPos[i * 3 + 2] = Math.sin(a) * r;
  }
  const sgSnowGeo = new THREE.BufferGeometry();
  sgSnowGeo.setAttribute('position', new THREE.BufferAttribute(sgSnowPos, 3));
  const sgSnow = new THREE.Points(
    sgSnowGeo,
    new THREE.PointsMaterial({
      color: 0xffffff,
      map: softCircleTex,
      size: 0.032,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  );
  snowGlobeGroup.add(sgBase, sgMiniTree, sgSnow, sgGlass);
  group.add(snowGlobeGroup);
  registerInteractive({ object: snowGlobeGroup, id: 'snowglobe' });
  let snowGlobeSwirl = 0;

  // Real-time analog mantel clock
  const clockGroup = new THREE.Group();
  clockGroup.position.set(0.48, 1.96, -1.88);
  const clockBody = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.11, 22), woodMat);
  clockBody.rotation.x = Math.PI / 2;
  clockBody.position.y = 0.18;
  const clockRim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.018, 10, 24), goldMat);
  clockRim.position.set(0, 0.18, 0.056);
  const clockDial = new THREE.Mesh(
    new THREE.CircleGeometry(0.155, 24),
    new THREE.MeshStandardMaterial({ map: clockTex, roughness: 0.55 }),
  );
  clockDial.position.set(0, 0.18, 0.058);
  const hourHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.014, 0.08, 0.008),
    new THREE.MeshBasicMaterial({ color: 0x1e130b }),
  );
  hourHand.geometry.translate(0, 0.032, 0);
  hourHand.position.set(0, 0.18, 0.064);
  const minuteHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.01, 0.115, 0.008),
    new THREE.MeshBasicMaterial({ color: 0x1e130b }),
  );
  minuteHand.geometry.translate(0, 0.048, 0);
  minuteHand.position.set(0, 0.18, 0.068);
  clockGroup.add(clockBody, clockRim, clockDial, hourHand, minuteHand);
  group.add(clockGroup);

  // Framed winter deer oil painting above mantel
  const paintingGroup = new THREE.Group();
  paintingGroup.position.set(0, 3.36, -2.11);
  const outerFrame = new THREE.Mesh(new THREE.BoxGeometry(1.78, 1.38, 0.08), goldMat);
  const canvasMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.56, 1.16),
    new THREE.MeshStandardMaterial({ map: paintingTex, roughness: 0.6 }),
  );
  canvasMesh.position.z = 0.045;
  paintingGroup.add(outerFrame, canvasMesh);
  group.add(paintingGroup);

  // ============== RIGHT BACKGROUND: ARCHED WINDOW, AURORA, SNOW, SLEIGH, BELLS ==============
  const windowX = 3.15;
  const windowY = 2.74;

  // Exterior night sky backdrop behind window
  const skyMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 3.4),
    new THREE.MeshBasicMaterial({ color: 0x0b162c }),
  );
  skyMesh.position.set(windowX, windowY, -3.55);
  group.add(skyMesh);

  // Distant snowy pines silhouette outside window
  const extPineMat = new THREE.MeshBasicMaterial({ color: 0x102138 });
  for (let i = 0; i < 6; i++) {
    const px = windowX - 1.1 + i * 0.44;
    const ph = 0.72 + (i % 3) * 0.22;
    const pCone = new THREE.Mesh(new THREE.ConeGeometry(0.28, ph, 6), extPineMat);
    pCone.position.set(px, 1.55 + ph * 0.4, -3.38);
    group.add(pCone);
  }

  // Stars outside window
  const starCount = 70;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = windowX + (Math.random() - 0.5) * 2.5;
    starPos[i * 3 + 1] = 2.1 + Math.random() * 2.1;
    starPos[i * 3 + 2] = -3.48;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      color: 0xeaf4ff,
      map: softCircleTex,
      size: 0.055,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    }),
  );
  group.add(stars);

  // Aurora curtain shader
  const auroraMat = createAuroraShaderMaterial(initialTheme.auroraPrimary, initialTheme.auroraSecondary);
  const auroraPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.7), auroraMat);
  auroraPlane.position.set(windowX, windowY + 0.15, -3.42);
  group.add(auroraPlane);

  // Exterior snowfall particles (crisp delicate snowflakes so aurora & wreath shine clearly!)
  const snowCount = 115;
  const snowPos = new Float32Array(snowCount * 3);
  const snowScale = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = windowX + (Math.random() - 0.5) * 2.5;
    snowPos[i * 3 + 1] = 1.3 + Math.random() * 3.0;
    snowPos[i * 3 + 2] = -3.28 + Math.random() * 0.22;
    snowScale[i] = 0.45 + Math.random() * 0.85;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  snowGeo.setAttribute('aScale', new THREE.BufferAttribute(snowScale, 1));
  const snowMat = createSnowPointsMaterial(pixelRatio, 6.2);
  snowMat.uniforms.uColor.value = new THREE.Color(0xdbeeff);
  snowMat.uniforms.uOpacity.value = 0.65;
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  group.add(snowPoints);

  // Santa's glowing reindeer sleigh flying across the window sky
  const sleighGroup = new THREE.Group();
  sleighGroup.visible = false;
  const sleighGold = new THREE.MeshBasicMaterial({ color: 0xffe4a1 });
  const sleighBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.08), sleighGold);
  const sleighRunner = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.06), sleighGold);
  sleighRunner.position.y = -0.06;
  sleighGroup.add(sleighBody, sleighRunner);
  for (let r = 0; r < 2; r++) {
    const deer = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), sleighGold);
    deer.scale.set(1.5, 0.9, 0.7);
    deer.position.set(0.24 + r * 0.2, 0.03 + r * 0.02, 0);
    sleighGroup.add(deer);
  }
  sleighGroup.position.set(windowX - 1.5, 3.35, -3.2);
  group.add(sleighGroup);
  let sleighProgress = -1;

  // Window muntins & arch frame
  const muntinMat = new THREE.MeshStandardMaterial({ color: 0xdfd3bf, roughness: 0.55 });
  const winFrameLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.05, 0.16), muntinMat);
  winFrameLeft.position.set(windowX - 1.05, windowY, -2.76);
  const winFrameRight = winFrameLeft.clone();
  winFrameRight.position.x = windowX + 1.05;
  const winSill = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.14, 0.28), muntinMat);
  winSill.position.set(windowX, 1.24, -2.72);
  const winArch = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.08, 10, 28, Math.PI), muntinMat);
  winArch.position.set(windowX, 3.32, -2.76);
  group.add(winFrameLeft, winFrameRight, winSill, winArch);

  // Grid mullions
  for (const mx of [-0.35, 0.35]) {
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 3.05, 0.07), muntinMat);
    vBar.position.set(windowX + mx, windowY + 0.05, -2.76);
    group.add(vBar);
  }
  for (const my of [1.82, 2.46, 3.12, 3.68]) {
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.045, 0.07), muntinMat);
    hBar.position.set(windowX, my, -2.76);
    group.add(hBar);
  }

  // Clickable window pane hitbox
  const windowHitbox = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 2.9),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  windowHitbox.position.set(windowX, windowY, -2.68);
  group.add(windowHitbox);
  registerInteractive({ object: windowHitbox, id: 'window' });

  // Velvet curtains flanking the window
  const curtainRod = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.86, 12), goldMat);
  curtainRod.rotation.z = Math.PI / 2;
  curtainRod.position.set(windowX, 4.44, -2.55);
  group.add(curtainRod);

  for (const side of [-1, 1]) {
    const curtain = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 3.45, 14), curtainMat);
    curtain.scale.set(1.0, 1.0, 0.46);
    curtain.position.set(windowX + side * 1.12, 2.74, -2.54);
    group.add(curtain);
  }

  // Hanging evergreen wreath inside window
  const wreath = new THREE.Group();
  wreath.position.set(windowX, 3.04, -2.66);
  const wreathRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 10, 22), pineMat);
  const wreathBow = mantelBow.clone();
  wreathBow.position.set(0, 0.32, 0.06);
  wreathBow.scale.setScalar(0.9);
  wreath.add(wreathRing, wreathBow);
  group.add(wreath);

  // Two interactive brass Christmas bells at top of arch
  const bellPivot = new THREE.Group();
  bellPivot.position.set(windowX, 4.18, -2.52);
  const bellL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.18, 0.28, 16), goldMat);
  bellL.position.set(-0.15, -0.22, 0);
  bellL.rotation.z = 0.22;
  const bellR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.18, 0.28, 16), goldMat);
  bellR.position.set(0.15, -0.22, 0);
  bellR.rotation.z = -0.22;
  const bellBow = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x8f1d28, roughness: 0.45 }),
  );
  bellBow.scale.set(1.6, 0.7, 0.5);
  bellPivot.add(bellL, bellR, bellBow);
  group.add(bellPivot);
  registerInteractive({ object: bellPivot, id: 'bell' });
  let bellAngle = 0;
  let bellVel = 0;

  // Ambient indoor dust/magic floating motes
  const moteCount = 55;
  const motePos = new Float32Array(moteCount * 3);
  const moteScale = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 9.5;
    motePos[i * 3 + 1] = 0.5 + Math.random() * 4.2;
    motePos[i * 3 + 2] = -2.0 + Math.random() * 3.4;
    moteScale[i] = 0.3 + Math.random() * 0.55;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aScale', new THREE.BufferAttribute(moteScale, 1));
  const moteMat = createSnowPointsMaterial(pixelRatio, 5.2);
  moteMat.uniforms.uColor.value = new THREE.Color(0xffe7b3);
  moteMat.uniforms.uOpacity.value = 0.36;
  group.add(new THREE.Points(moteGeo, moteMat));

  // State
  let fireIntensity = 0.72;
  let weatherMode: WeatherMode = 'aurora';

  const setFireIntensity = (value: number) => {
    fireIntensity = THREE.MathUtils.clamp(value, 0, 1);
    fireMat.uniforms.uIntensity.value = fireIntensity;
  };

  const setWeatherMode = (mode: WeatherMode) => {
    weatherMode = mode;
    auroraMat.uniforms.uOpacity.value = mode === 'aurora' ? 0.95 : mode === 'gentle-snow' ? 0.25 : 0.1;
    snowMat.uniforms.uOpacity.value = mode === 'blizzard' ? 0.98 : 0.78;
  };

  const applyTheme = (theme: WallThemeConfig) => {
    wallMat.color.setHex(theme.wallColor);
    wallAccentMat.color.setHex(theme.wallAccent);
    trimMat.color.setHex(theme.trimColor);
    woodMat.color.setHex(theme.woodColor);
    curtainMat.color.setHex(theme.curtainColor);
    ambientLight.color.setHex(theme.ambientColor);
    auroraMat.uniforms.uColorA.value.set(...theme.auroraPrimary);
    auroraMat.uniforms.uColorB.value.set(...theme.auroraSecondary);
  };

  const updateClockHands = () => {
    const now = new Date();
    const mins = now.getMinutes() + now.getSeconds() / 60;
    const hrs = (now.getHours() % 12) + mins / 60;
    minuteHand.rotation.z = -(mins / 60) * Math.PI * 2;
    hourHand.rotation.z = -(hrs / 12) * Math.PI * 2;
  };
  updateClockHands();

  return {
    group,
    fireLight,
    ambientLight,
    applyTheme,
    setFireIntensity,
    getFireIntensity: () => fireIntensity,
    stokeFire: () => {
      const next = fireIntensity >= 0.88 ? 0.34 : Math.min(1, fireIntensity + 0.16);
      setFireIntensity(next);
      return next;
    },
    setWeatherMode,
    cycleWeatherMode: () => {
      const order: WeatherMode[] = ['gentle-snow', 'blizzard', 'aurora'];
      const next = order[(order.indexOf(weatherMode) + 1) % order.length];
      setWeatherMode(next);
      return next;
    },
    getWeatherMode: () => weatherMode,
    summonSleigh: () => {
      sleighProgress = 0;
      sleighGroup.visible = true;
    },
    ringBells: () => {
      bellVel = 4.2;
    },
    pokeStocking: (index: number) => {
      const s = stockings[index];
      if (s) s.vel = (Math.random() > 0.5 ? 1 : -1) * (4.5 + Math.random() * 1.5);
    },
    toggleMantelCandle: (index: number) => {
      const c = mantelCandles[index];
      if (!c) return false;
      c.lit = !c.lit;
      return c.lit;
    },
    shakeSnowGlobe: () => {
      snowGlobeSwirl = 1.0;
    },
    update: (elapsed: number, dt: number) => {
      fireMat.uniforms.uTime.value = elapsed;
      auroraMat.uniforms.uTime.value = elapsed;

      // Flickering fireplace point light
      const flicker =
        0.88 + Math.sin(elapsed * 9.3) * 0.07 + Math.cos(elapsed * 15.7) * 0.05;
      fireLight.intensity = (0.4 + fireIntensity * 3.8) * flicker;

      // Embers rising
      const ePos = emberGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < emberCount; i++) {
        let y = ePos.getY(i) + emberVel[i * 3 + 1] * dt * (0.4 + fireIntensity);
        let x = ePos.getX(i) + Math.sin(elapsed * 3 + i) * 0.08 * dt;
        if (y > 1.38 || fireIntensity < 0.05) {
          y = 0.22;
          x = (Math.random() - 0.5) * 0.72;
        }
        ePos.setXYZ(i, x, y, ePos.getZ(i));
      }
      ePos.needsUpdate = true;
      emberMat.opacity = fireIntensity * 0.85;

      // Snowfall outside window
      const speedY = weatherMode === 'blizzard' ? 1.55 : 0.52;
      const driftX = weatherMode === 'blizzard' ? -0.95 : -0.14;
      const sAttr = snowGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < snowCount; i++) {
        let x = sAttr.getX(i) + (driftX + Math.sin(elapsed + i) * 0.1) * dt;
        let y = sAttr.getY(i) - speedY * dt;
        if (y < 1.3) {
          y = 4.3;
          x = windowX + (Math.random() - 0.5) * 2.5;
        }
        if (x < windowX - 1.35) x += 2.6;
        sAttr.setXY(i, x, y);
      }
      sAttr.needsUpdate = true;

      // Floating warm dust motes
      const mAttr = moteGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        const y = mAttr.getY(i) + Math.sin(elapsed * 0.7 + i) * 0.03 * dt;
        const x = mAttr.getX(i) + Math.cos(elapsed * 0.5 + i * 1.3) * 0.025 * dt;
        mAttr.setXY(i, x, y);
      }
      mAttr.needsUpdate = true;

      // Santa sleigh arc across window
      if (sleighProgress >= 0) {
        sleighProgress += dt * 0.24;
        if (sleighProgress >= 1) {
          sleighProgress = -1;
          sleighGroup.visible = false;
        } else {
          sleighGroup.position.x = windowX - 1.45 + sleighProgress * 2.9;
          sleighGroup.position.y = 3.1 + Math.sin(sleighProgress * Math.PI) * 0.55;
          sleighGroup.rotation.z = Math.cos(sleighProgress * Math.PI) * 0.14;
        }
      }

      // Bell spring physics
      bellVel += -26 * bellAngle * dt;
      bellVel *= Math.exp(-2.8 * dt);
      bellAngle += bellVel * dt;
      bellPivot.rotation.z = bellAngle;

      // Stockings spring physics
      for (const s of stockings) {
        s.vel += -22 * s.angle * dt;
        s.vel *= Math.exp(-3.1 * dt);
        s.angle += s.vel * dt;
        s.pivot.rotation.z = s.angle;
      }

      // Mantel candles smooth ignite/extinguish
      for (const c of mantelCandles) {
        c.flameMat.uniforms.uTime.value = elapsed;
        const target = c.lit ? 1 : 0;
        c.life += (target - c.life) * Math.min(1, dt * 8);
        c.flameMat.uniforms.uLife.value = c.life;
        c.light.intensity = c.life * (0.78 + Math.sin(elapsed * 12) * 0.08);
      }

      // Snow globe swirl
      if (snowGlobeSwirl > 0.01) {
        snowGlobeSwirl *= Math.exp(-0.9 * dt);
        sgSnow.rotation.y += dt * (1.2 + snowGlobeSwirl * 7.5);
        snowGlobeGroup.rotation.z = Math.sin(elapsed * 26) * snowGlobeSwirl * 0.12;
      } else {
        snowGlobeGroup.rotation.z *= 0.9;
        sgSnow.rotation.y += dt * 0.15;
      }

      // Update clock every ~second
      if (Math.floor(elapsed) !== Math.floor(elapsed - dt)) {
        updateClockHands();
      }
    },
  };
}
