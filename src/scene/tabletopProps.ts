import * as THREE from 'three';
import type { InteractiveRegistration } from './roomBuilder';
import { createCandleFlameShaderMaterial } from './shaders';
import {
  createCinnamorollFaceTexture,
  createSoftCircleTexture,
  createSpriteIconTexture,
  createStripedScarfTexture,
  createWoodTexture,
} from './textures';

export interface TabletopController {
  group: THREE.Group;
  cakeWorldPos: THREE.Vector3;
  setBlowForce: (force: number) => void;
  extinguishNextCandle: () => number;
  extinguishAllCandles: () => void;
  relightCandles: () => void;
  getLitCandleCount: () => number;
  pokeCinnamoroll: () => void;
  setSpeakerPlaying: (playing: boolean) => void;
  toggleStorybook: () => boolean;
  pulseHeartBox: () => void;
  update: (elapsed: number, dt: number) => void;
}

export function buildTabletopProps(
  registerInteractive: (reg: InteractiveRegistration) => void,
  onAllCandlesExtinguished: () => void,
): TabletopController {
  const group = new THREE.Group();
  const tableCenter = new THREE.Vector3(2.42, 0, 0.72);
  const tableTopY = 0.86;

  const tableGroup = new THREE.Group();
  tableGroup.position.copy(tableCenter);
  group.add(tableGroup);

  const woodTex = createWoodTexture('#4c2d1c', '#2e190e');
  const softCircleTex = createSoftCircleTexture();
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.54, metalness: 0.08 });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe3b85d,
    roughness: 0.22,
    metalness: 0.86,
  });

  // ============== WALNUT COFFEE TABLE ==============
  const topSlab = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.08, 1.3), woodMat);
  topSlab.position.y = tableTopY - 0.04;
  tableGroup.add(topSlab);

  const lowerShelf = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.05, 1.06), woodMat);
  lowerShelf.position.y = 0.26;
  tableGroup.add(lowerShelf);

  const legPositions: [number, number][] = [
    [-1.22, -0.52],
    [1.22, -0.52],
    [-1.22, 0.52],
    [1.22, 0.52],
  ];
  for (const [lx, lz] of legPositions) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, tableTopY - 0.06, 12), woodMat);
    leg.position.set(lx, (tableTopY - 0.06) * 0.5, lz);
    tableGroup.add(leg);
  }

  // ============== HERO #2: STRAWBERRY CREAM CANDLE CAKE ==============
  const cakeGroup = new THREE.Group();
  cakeGroup.position.set(-0.78, tableTopY, 0.02);
  tableGroup.add(cakeGroup);

  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.3, 0.04, 24),
    new THREE.MeshStandardMaterial({ color: 0xfbf7f2, roughness: 0.22, metalness: 0.08 }),
  );
  plate.position.y = 0.02;
  cakeGroup.add(plate);

  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfff7ee, roughness: 0.62 });
  const pinkCreamMat = new THREE.MeshStandardMaterial({ color: 0xf8b6cc, roughness: 0.48 });
  const strawberryMat = new THREE.MeshStandardMaterial({ color: 0xd62438, roughness: 0.28 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2c6b3a, roughness: 0.65 });

  // Lower & upper cake tiers
  const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.3, 0.2, 24), creamMat);
  tier1.position.y = 0.14;
  cakeGroup.add(tier1);

  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 0.14, 24), creamMat);
  tier2.position.y = 0.3;
  cakeGroup.add(tier2);

  // Pink frosting garland & rosette dots around tiers
  const trimRing = new THREE.Mesh(new THREE.TorusGeometry(0.295, 0.024, 8, 28), pinkCreamMat);
  trimRing.rotation.x = Math.PI / 2;
  trimRing.position.y = 0.06;
  cakeGroup.add(trimRing);

  const upperRing = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.02, 8, 24), pinkCreamMat);
  upperRing.rotation.x = Math.PI / 2;
  upperRing.position.y = 0.24;
  cakeGroup.add(upperRing);

  // Strawberries around top edge
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const berry = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.068, 10), strawberryMat);
    berry.position.set(Math.cos(a) * 0.17, 0.39, Math.sin(a) * 0.17);
    berry.rotation.z = Math.sin(a) * 0.18;
    const calyx = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.008, 0.012, 6), leafMat);
    calyx.position.set(Math.cos(a) * 0.17, 0.36, Math.sin(a) * 0.17);
    cakeGroup.add(berry, calyx);
  }

  // 5 Interactive Blowable Birthday Candles
  interface CakeCandle {
    flameMat: THREE.ShaderMaterial;
    lit: boolean;
    life: number;
    smokeMesh: THREE.Points;
    smokeAlpha: number;
  }
  const candles: CakeCandle[] = [];
  const candleColors = [0xffa9c8, 0x9bd7f5, 0xffe092, 0xffa9c8, 0xb7e8c9];
  const candleOffsets: [number, number][] = [
    [-0.09, -0.04],
    [-0.045, 0.05],
    [0.0, -0.055],
    [0.048, 0.05],
    [0.09, -0.04],
  ];

  candleOffsets.forEach(([cx, cz], idx) => {
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.015, 0.16, 10),
      new THREE.MeshStandardMaterial({ color: candleColors[idx], roughness: 0.45 }),
    );
    stick.position.set(cx, 0.45, cz);
    cakeGroup.add(stick);

    const flameMat = createCandleFlameShaderMaterial();
    const flame = new THREE.Mesh(new THREE.PlaneGeometry(0.072, 0.135), flameMat);
    flame.position.set(cx, 0.585, cz);
    cakeGroup.add(flame);

    // Wispy white smoke puff emitted when blown out
    const smCount = 12;
    const smPos = new Float32Array(smCount * 3);
    for (let s = 0; s < smCount; s++) {
      smPos[s * 3] = cx + (Math.random() - 0.5) * 0.025;
      smPos[s * 3 + 1] = 0.54 + s * 0.022;
      smPos[s * 3 + 2] = cz + (Math.random() - 0.5) * 0.025;
    }
    const smGeo = new THREE.BufferGeometry();
    smGeo.setAttribute('position', new THREE.BufferAttribute(smPos, 3));
    const smPoints = new THREE.Points(
      smGeo,
      new THREE.PointsMaterial({
        color: 0xeef3f8,
        map: softCircleTex,
        size: 0.068,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    cakeGroup.add(smPoints);

    candles.push({
      flameMat,
      lit: true,
      life: 1,
      smokeMesh: smPoints,
      smokeAlpha: 0,
    });
  });

  const cakeLight = new THREE.PointLight(0xffca72, 1.4, 3.2, 1.7);
  cakeLight.position.set(0, 0.68, 0.06);
  cakeGroup.add(cakeLight);

  // Generous invisible hitbox for mobile touch
  const cakeHitbox = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.38, 0.72, 14),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  cakeHitbox.position.y = 0.36;
  cakeGroup.add(cakeHitbox);
  registerInteractive({ object: cakeHitbox, id: 'cake' });

  // ============== HERO #3: 1:1 SANRIO CINNAMOROLL PLUSHIE ==============
  // Faithful sculpt matching uploaded reference: wide smooth white mochi head, NO black nose,
  // wide-set sky-blue oval eyes, rosy pink oval blush cheeks, tiny `ω` mouth, super-long floppy
  // outward ears, baby-blue & white striped scarf, plump seated body, curled cinnamon-roll tail!
  const cinnaGroup = new THREE.Group();
  cinnaGroup.position.set(0.05, tableTopY, -0.05);
  cinnaGroup.rotation.y = -0.14;
  tableGroup.add(cinnaGroup);

  const cinnaBodyMat = new THREE.MeshStandardMaterial({
    color: 0xfffdf9,
    roughness: 0.78,
    metalness: 0.02,
  });
  const cinnaFaceTex = createCinnamorollFaceTexture();
  const cinnaHeadMat = new THREE.MeshStandardMaterial({
    map: cinnaFaceTex,
    roughness: 0.74,
    metalness: 0.02,
  });
  const scarfTex = createStripedScarfTexture();
  const scarfMat = new THREE.MeshStandardMaterial({ map: scarfTex, roughness: 0.85 });

  // Plump seated white body
  const cinnaBody = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 16), cinnaBodyMat);
  cinnaBody.scale.set(0.96, 1.02, 0.9);
  cinnaBody.position.set(0, 0.16, 0);
  cinnaGroup.add(cinnaBody);

  // Tucked stubby front paws & seated hind paws
  const pawGeo = new THREE.SphereGeometry(0.055, 12, 10);
  const leftArm = new THREE.Mesh(pawGeo, cinnaBodyMat);
  leftArm.scale.set(0.85, 0.78, 1.15);
  leftArm.position.set(-0.085, 0.17, 0.13);
  const rightArm = leftArm.clone();
  rightArm.position.x = 0.085;

  const leftFoot = new THREE.Mesh(pawGeo, cinnaBodyMat);
  leftFoot.scale.set(0.95, 0.75, 1.25);
  leftFoot.position.set(-0.09, 0.05, 0.14);
  const rightFoot = leftFoot.clone();
  rightFoot.position.x = 0.09;
  cinnaGroup.add(leftArm, rightArm, leftFoot, rightFoot);

  // Iconic curled cinnamon-roll spiral tail peeking out on the left-back
  const tailGroup = new THREE.Group();
  tailGroup.position.set(-0.15, 0.13, -0.11);
  const tailRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.036, 10, 18), cinnaBodyMat);
  const tailSwirl = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 10), cinnaBodyMat);
  tailGroup.add(tailRing, tailSwirl);
  tailGroup.rotation.y = 0.35;
  cinnaGroup.add(tailGroup);

  // Baby-blue & white striped knit winter scarf wrapped snugly around neck
  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.046, 12, 24), scarfMat);
  scarfRing.rotation.x = Math.PI / 2;
  scarfRing.scale.set(1.12, 0.96, 1.0);
  scarfRing.position.set(0, 0.275, 0.01);
  cinnaGroup.add(scarfRing);

  // Dangling scarf tail on left side (matching reference photo!)
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.15, 0.025), scarfMat);
  scarfTail.position.set(-0.18, 0.21, 0.02);
  scarfTail.rotation.z = -0.58;
  cinnaGroup.add(scarfTail);

  // Wide chubby smooth white mochi head (SphereGeometry rotated so UV 0.5 faces +Z)
  const cinnaHeadGroup = new THREE.Group();
  cinnaHeadGroup.position.set(0, 0.44, 0.02);
  cinnaGroup.add(cinnaHeadGroup);

  const cinnaHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 28, 22), cinnaHeadMat);
  cinnaHead.scale.set(1.24, 0.88, 0.94);
  cinnaHead.rotation.y = -Math.PI / 2; // Align texture U=0.5 directly forward (+Z)
  cinnaHeadGroup.add(cinnaHead);

  // Super-long, wide paddle-shaped floppy white ears (articulated pivots!)
  const createCinnaEar = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.22, 0.075, -0.02);

    // Smooth tapered paddle ear built from two overlapping rounded capsules/ellipsoids
    const upperEar = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 14), cinnaBodyMat);
    upperEar.scale.set(1.75, 0.72, 0.44);
    upperEar.position.set(side * 0.14, -0.03, 0);
    upperEar.rotation.z = side * -0.35;

    const tipEar = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), cinnaBodyMat);
    tipEar.scale.set(1.65, 0.85, 0.42);
    tipEar.position.set(side * 0.31, -0.14, 0.02);
    tipEar.rotation.z = side * -0.52;

    pivot.add(upperEar, tipEar);
    return pivot;
  };
  const leftEarPivot = createCinnaEar(-1);
  const rightEarPivot = createCinnaEar(1);
  cinnaHeadGroup.add(leftEarPivot, rightEarPivot);

  // Floating pastel hearts spawned when Cinnamoroll is tapped
  const heartTex = createSpriteIconTexture('♥', '#ff9ec4', '#ffd6e8');
  const blueHeartTex = createSpriteIconTexture('♥', '#7ccdf7', '#cdeeff');
  const cinnaHearts: { sprite: THREE.Sprite; life: number; vx: number; vy: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: i % 2 === 0 ? heartTex : blueHeartTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    sp.scale.setScalar(0.11);
    cinnaGroup.add(sp);
    cinnaHearts.push({ sprite: sp, life: 0, vx: 0, vy: 0 });
  }

  const cinnaHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 0.68, 0.56),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  cinnaHitbox.position.set(0, 0.34, 0.02);
  cinnaGroup.add(cinnaHitbox);
  registerInteractive({ object: cinnaHitbox, id: 'cinnamoroll' });

  let cinnaHappyTimer = 0;

  // ============== HERO #4: VINTAGE BRASS HORN GRAMOPHONE SPEAKER ==============
  const speakerGroup = new THREE.Group();
  speakerGroup.position.set(0.88, tableTopY, -0.1);
  speakerGroup.rotation.y = -0.36;
  tableGroup.add(speakerGroup);

  const gramBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.44), woodMat);
  gramBox.position.y = 0.11;
  speakerGroup.add(gramBox);

  // Decorative brass trim & front speaker grille
  const grille = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x2a180d, roughness: 0.9 }),
  );
  grille.position.set(0, 0.11, 0.222);
  speakerGroup.add(grille);

  const crank = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), brassMat);
  crank.rotation.z = Math.PI / 2;
  crank.position.set(0.28, 0.11, 0.04);
  speakerGroup.add(crank);

  // Spinning vinyl turntable
  const vinylGroup = new THREE.Group();
  vinylGroup.position.set(0, 0.23, 0);
  const vinylDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.185, 0.185, 0.016, 24),
    new THREE.MeshStandardMaterial({ color: 0x151518, roughness: 0.28, metalness: 0.35 }),
  );
  const vinylLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.065, 0.019, 18),
    new THREE.MeshStandardMaterial({ color: 0xb22834, roughness: 0.4 }),
  );
  const vinylStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.02, 0.012),
    new THREE.MeshBasicMaterial({ color: 0x45454e }),
  );
  vinylGroup.add(vinylDisc, vinylLabel, vinylStripe);
  speakerGroup.add(vinylGroup);

  // Gleaming curved flared brass gramophone horn
  const hornGroup = new THREE.Group();
  hornGroup.position.set(0.02, 0.24, -0.15);
  const hornNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.24, 12), brassMat);
  hornNeck.position.set(0, 0.12, 0);
  hornNeck.rotation.x = 0.22;

  // Flared horn bell built via LatheGeometry
  const hornPoints: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const r = 0.024 + Math.pow(t, 2.3) * 0.24;
    const y = t * 0.42;
    hornPoints.push(new THREE.Vector2(r, y));
  }
  const hornBell = new THREE.Mesh(
    new THREE.LatheGeometry(hornPoints, 22),
    new THREE.MeshStandardMaterial({
      color: 0xe9bf63,
      roughness: 0.22,
      metalness: 0.85,
      side: THREE.DoubleSide,
    }),
  );
  hornBell.position.set(0, 0.22, 0.02);
  hornBell.rotation.x = Math.PI / 2 - 0.38;
  hornGroup.add(hornNeck, hornBell);
  speakerGroup.add(hornGroup);

  // Floating glowing musical note sprites rising from the horn
  const noteTexA = createSpriteIconTexture('♪', '#ffe494', '#ffaa3b');
  const noteTexB = createSpriteIconTexture('♫', '#ffb8d4', '#ff74ad');
  const musicNotes: { sprite: THREE.Sprite; phase: number }[] = [];
  for (let i = 0; i < 5; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: i % 2 === 0 ? noteTexA : noteTexB,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    sp.scale.setScalar(0.13);
    speakerGroup.add(sp);
    musicNotes.push({ sprite: sp, phase: i * 0.2 });
  }

  const speakerHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.84, 0.62),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  speakerHitbox.position.set(0, 0.42, 0);
  speakerGroup.add(speakerHitbox);
  registerInteractive({ object: speakerHitbox, id: 'speaker' });
  let speakerPlaying = false;

  // ============== HEART KEEPSAKE BOX (FRONT-LEFT OF TABLETOP) ==============
  const heartBoxGroup = new THREE.Group();
  heartBoxGroup.position.set(-0.36, tableTopY, 0.39);
  heartBoxGroup.rotation.y = 0.24;
  tableGroup.add(heartBoxGroup);

  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, -0.09);
  heartShape.bezierCurveTo(0.14, -0.02, 0.16, 0.11, 0.07, 0.13);
  heartShape.bezierCurveTo(0.02, 0.14, 0, 0.09, 0, 0.07);
  heartShape.bezierCurveTo(0, 0.09, -0.02, 0.14, -0.07, 0.13);
  heartShape.bezierCurveTo(-0.16, 0.11, -0.14, -0.02, 0, -0.09);

  const heartGeo = new THREE.ExtrudeGeometry(heartShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 3,
  });
  heartGeo.rotateX(-Math.PI / 2);
  const heartMat = new THREE.MeshStandardMaterial({
    color: 0xa81f31,
    emissive: 0x3a0710,
    emissiveIntensity: 0.25,
    roughness: 0.35,
    metalness: 0.15,
  });
  const heartMesh = new THREE.Mesh(heartGeo, heartMat);
  heartMesh.position.y = 0.015;
  const heartClasp = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), brassMat);
  heartClasp.position.set(0, 0.095, 0.085);
  heartBoxGroup.add(heartMesh, heartClasp);

  const heartHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.24, 0.36),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  heartHitbox.position.y = 0.1;
  heartBoxGroup.add(heartHitbox);
  registerInteractive({ object: heartHitbox, id: 'heartbox' });
  let heartPulse = 0;

  // ============== POP-UP CHRISTMAS STORYBOOK (FRONT-RIGHT OF TABLETOP) ==============
  const bookGroup = new THREE.Group();
  bookGroup.position.set(0.42, tableTopY, 0.39);
  bookGroup.rotation.y = -0.22;
  tableGroup.add(bookGroup);

  const bookCoverMat = new THREE.MeshStandardMaterial({ color: 0x7a1b24, roughness: 0.55 });
  const pageMat = new THREE.MeshStandardMaterial({ color: 0xf6ebd6, roughness: 0.85 });

  const bookBase = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.032, 0.28), bookCoverMat);
  bookBase.position.y = 0.016;
  const bookPages = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.034, 0.25), pageMat);
  bookPages.position.y = 0.04;
  bookGroup.add(bookBase, bookPages);

  // Hinged front cover
  const bookLidPivot = new THREE.Group();
  bookLidPivot.position.set(-0.185, 0.06, 0);
  const bookLid = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.018, 0.28), bookCoverMat);
  bookLid.position.set(0.185, 0, 0);
  const bookGoldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, 0.18), brassMat);
  bookGoldTrim.position.set(0.185, 0.002, 0);
  bookLidPivot.add(bookLid, bookGoldTrim);
  bookGroup.add(bookLidPivot);

  // Pop-up snowy miniature town inside book
  const popUpGroup = new THREE.Group();
  popUpGroup.position.set(0.02, 0.058, 0);
  popUpGroup.scale.set(1, 0.001, 1);
  const popPineMat = new THREE.MeshStandardMaterial({ color: 0x225c3a, roughness: 0.7 });
  for (let p = 0; p < 3; p++) {
    const miniPine = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.13, 7), popPineMat);
    miniPine.position.set(-0.08 + p * 0.08, 0.065, (p - 1) * 0.04);
    popUpGroup.add(miniPine);
  }
  const miniHouse = new THREE.Mesh(
    new THREE.BoxGeometry(0.065, 0.06, 0.055),
    new THREE.MeshStandardMaterial({ color: 0xffefc9, emissive: 0xffb347, emissiveIntensity: 0.55 }),
  );
  miniHouse.position.set(0.04, 0.03, 0.05);
  popUpGroup.add(miniHouse);
  bookGroup.add(popUpGroup);

  const bookHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.24, 0.36),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  bookHitbox.position.y = 0.1;
  bookGroup.add(bookHitbox);
  registerInteractive({ object: bookHitbox, id: 'storybook' });

  let bookOpen = false;
  let bookProgress = 0;

  // Blow state
  let blowForce = 0;
  let notifiedAllOut = false;

  const getLitCandleCount = () => candles.filter((c) => c.lit).length;

  const extinguishCandle = (c: CakeCandle) => {
    if (!c.lit) return;
    c.lit = false;
    c.smokeAlpha = 1.0;
    const pos = c.smokeMesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let s = 0; s < pos.count; s++) {
      pos.setY(s, 0.54 + s * 0.02);
    }
    pos.needsUpdate = true;
  };

  const checkAllOut = () => {
    if (!notifiedAllOut && getLitCandleCount() === 0) {
      notifiedAllOut = true;
      onAllCandlesExtinguished();
    }
  };

  const cakeWorldPos = new THREE.Vector3(
    tableCenter.x + cakeGroup.position.x,
    tableTopY + 0.45,
    tableCenter.z + cakeGroup.position.z,
  );

  return {
    group,
    cakeWorldPos,
    setBlowForce: (force: number) => {
      blowForce = THREE.MathUtils.clamp(force, 0, 1);
    },
    extinguishNextCandle: () => {
      const next = candles.find((c) => c.lit);
      if (next) extinguishCandle(next);
      checkAllOut();
      return getLitCandleCount();
    },
    extinguishAllCandles: () => {
      for (const c of candles) extinguishCandle(c);
      checkAllOut();
    },
    relightCandles: () => {
      notifiedAllOut = false;
      blowForce = 0;
      for (const c of candles) {
        c.lit = true;
        c.smokeAlpha = 0;
      }
    },
    getLitCandleCount,
    pokeCinnamoroll: () => {
      cinnaHappyTimer = 2.6;
      cinnaHearts.forEach((h, idx) => {
        h.life = 1.0;
        h.sprite.position.set((idx - 2.5) * 0.08, 0.52, 0.14);
        h.vx = (idx - 2.5) * 0.09;
        h.vy = 0.24 + (idx % 3) * 0.08;
      });
    },
    setSpeakerPlaying: (playing: boolean) => {
      speakerPlaying = playing;
    },
    toggleStorybook: () => {
      bookOpen = !bookOpen;
      return bookOpen;
    },
    pulseHeartBox: () => {
      heartPulse = 1.0;
    },
    update: (elapsed: number, dt: number) => {
      // Cake candles & smoke
      let litSum = 0;
      for (const c of candles) {
        c.flameMat.uniforms.uTime.value = elapsed;
        c.flameMat.uniforms.uTilt.value = blowForce * 1.15;
        const target = c.lit ? Math.max(0.35, 1 - blowForce * 0.55) : 0;
        c.life += (target - c.life) * Math.min(1, dt * 11);
        c.flameMat.uniforms.uLife.value = c.life;
        litSum += c.life;

        if (c.smokeAlpha > 0.01) {
          c.smokeAlpha = Math.max(0, c.smokeAlpha - dt * 0.32);
          (c.smokeMesh.material as THREE.PointsMaterial).opacity = c.smokeAlpha * 0.72;
          const pos = c.smokeMesh.geometry.attributes.position as THREE.BufferAttribute;
          for (let s = 0; s < pos.count; s++) {
            pos.setY(s, pos.getY(s) + dt * (0.16 + s * 0.01));
            pos.setX(s, pos.getX(s) + Math.sin(elapsed * 3 + s) * 0.025 * dt);
          }
          pos.needsUpdate = true;
        } else {
          (c.smokeMesh.material as THREE.PointsMaterial).opacity = 0;
        }
      }
      cakeLight.intensity = (litSum / candles.length) * (1.45 + Math.sin(elapsed * 14) * 0.1);

      // Cinnamoroll idle breathing + joyous ear-flapping hop!
      if (cinnaHappyTimer > 0) {
        cinnaHappyTimer = Math.max(0, cinnaHappyTimer - dt);
        const flap = Math.sin(elapsed * 16) * 0.42 + 0.24;
        leftEarPivot.rotation.z = -flap;
        rightEarPivot.rotation.z = flap;
        cinnaGroup.position.y = tableTopY + Math.abs(Math.sin(elapsed * 8.5)) * 0.065;
        cinnaHeadGroup.rotation.z = Math.sin(elapsed * 7) * 0.08;
      } else {
        const gentle = Math.sin(elapsed * 1.9) * 0.05;
        leftEarPivot.rotation.z += (gentle - leftEarPivot.rotation.z) * Math.min(1, dt * 6);
        rightEarPivot.rotation.z += (-gentle - rightEarPivot.rotation.z) * Math.min(1, dt * 6);
        cinnaGroup.position.y += (tableTopY - cinnaGroup.position.y) * Math.min(1, dt * 8);
        cinnaHeadGroup.rotation.z +=
          (Math.sin(elapsed * 1.2) * 0.025 - cinnaHeadGroup.rotation.z) * Math.min(1, dt * 5);
      }

      // Cinnamoroll hearts
      for (const h of cinnaHearts) {
        if (h.life > 0) {
          h.life = Math.max(0, h.life - dt * 0.52);
          h.sprite.position.x += h.vx * dt;
          h.sprite.position.y += h.vy * dt;
          (h.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(h.life * Math.PI) * 0.95;
        } else {
          (h.sprite.material as THREE.SpriteMaterial).opacity = 0;
        }
      }

      // Gramophone speaker vinyl spin + pulsing brass horn + floating music notes
      if (speakerPlaying) {
        vinylGroup.rotation.y -= dt * 2.4;
        const beat = 1 + Math.sin(elapsed * 8.5) * 0.032;
        hornGroup.scale.set(beat, beat, beat);
        for (const n of musicNotes) {
          n.phase = (n.phase + dt * 0.42) % 1;
          const t = n.phase;
          n.sprite.position.set(
            0.05 + Math.sin(t * Math.PI * 2 + elapsed) * 0.12,
            0.52 + t * 0.62,
            0.16 + t * 0.18,
          );
          (n.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(t * Math.PI) * 0.95;
        }
      } else {
        hornGroup.scale.lerp(new THREE.Vector3(1, 1, 1), Math.min(1, dt * 6));
        for (const n of musicNotes) {
          (n.sprite.material as THREE.SpriteMaterial).opacity *= 0.88;
        }
      }

      // Storybook open/close animation
      const targetBook = bookOpen ? 1 : 0;
      bookProgress += (targetBook - bookProgress) * Math.min(1, dt * 6);
      bookLidPivot.rotation.z = bookProgress * 2.55;
      popUpGroup.scale.y = Math.max(0.001, bookProgress);

      // Heart keepsake gentle glow pulse
      if (heartPulse > 0) {
        heartPulse = Math.max(0, heartPulse - dt * 1.1);
        heartMat.emissiveIntensity = 0.25 + heartPulse * 0.9;
        heartBoxGroup.scale.setScalar(1 + Math.sin(heartPulse * Math.PI) * 0.12);
      }
    },
  };
}
