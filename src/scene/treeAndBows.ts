import * as THREE from 'three';
import type { TreeLightMode } from '../types';
import type { InteractiveRegistration } from './roomBuilder';
import { createTreeLightsShaderMaterial } from './shaders';
import { createSoftCircleTexture } from './textures';

export interface BowParticleState {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  age: number;
  maxAge: number;
  settled: boolean;
}

/**
 * Pure testable state/physics controller for the Christmas tree explosion & pink bow scatter pool.
 */
export class PinkBowBurstEngine {
  readonly capacity: number;
  readonly particles: BowParticleState[];
  burstProgress = 0; // 1 right at explosion -> decays smoothly to 0 as tree reassembles
  burstCount = 0;
  private cursor = 0;

  constructor(capacity = 64) {
    this.capacity = capacity;
    this.particles = Array.from({ length: capacity }, () => ({
      active: false,
      x: 0,
      y: -10,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      vrx: 0,
      vry: 0,
      vrz: 0,
      age: 0,
      maxAge: 8,
      settled: false,
    }));
  }

  triggerBurst(
    originX: number,
    originY: number,
    originZ: number,
    spawnCount = 44,
    rng: () => number = Math.random,
  ): number {
    this.burstProgress = 1.0;
    this.burstCount += 1;
    const count = Math.min(spawnCount, this.capacity);
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % this.capacity;

      const angle = rng() * Math.PI * 2;
      const spread = 1.6 + rng() * 3.4;
      const yOffset = (rng() - 0.4) * 2.1;

      p.active = true;
      p.settled = false;
      p.age = 0;
      p.maxAge = 7.5 + rng() * 4.5;
      p.x = originX + Math.cos(angle) * (0.15 + rng() * 0.55);
      p.y = originY + yOffset;
      p.z = originZ + Math.sin(angle) * (0.15 + rng() * 0.55);

      p.vx = Math.cos(angle) * spread + (rng() - 0.35) * 1.1; // Slight rightward bias toward room center
      p.vy = 2.0 + rng() * 3.1;
      p.vz = Math.sin(angle) * spread * 0.85 + 0.8 + rng() * 1.4;

      p.rx = rng() * Math.PI * 2;
      p.ry = rng() * Math.PI * 2;
      p.rz = rng() * Math.PI * 2;
      p.vrx = (rng() - 0.5) * 6.0;
      p.vry = (rng() - 0.5) * 6.5;
      p.vrz = (rng() - 0.5) * 5.0;
    }
    return count;
  }

  step(dt: number): void {
    const safeDt = Math.min(dt, 0.05);
    if (this.burstProgress > 0) {
      this.burstProgress = Math.max(0, this.burstProgress - safeDt * 0.78);
    }

    for (const p of this.particles) {
      if (!p.active) continue;
      p.age += safeDt;
      if (p.age >= p.maxAge) {
        p.active = false;
        continue;
      }

      if (!p.settled) {
        // Gentle ribbon flutter air drag + gravity
        p.vy -= 4.2 * safeDt;
        const flutter = Math.sin(p.age * 5.5 + p.ry) * 0.65;
        p.vx = p.vx * Math.exp(-0.95 * safeDt) + flutter * safeDt;
        p.vz = p.vz * Math.exp(-0.95 * safeDt);
        p.vy = Math.max(p.vy, -1.65); // Terminal ribbon glide speed

        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.z += p.vz * safeDt;

        p.rx += p.vrx * safeDt;
        p.ry += p.vry * safeDt;
        p.rz += p.vrz * safeDt;

        // Room bounds bounce
        if (p.x < -5.2) {
          p.x = -5.2;
          p.vx *= -0.4;
        } else if (p.x > 5.2) {
          p.x = 5.2;
          p.vx *= -0.4;
        }
        if (p.z < -2.3) {
          p.z = -2.3;
          p.vz *= -0.4;
        } else if (p.z > 2.4) {
          p.z = 2.4;
          p.vz *= -0.3;
        }

        // Settle softly onto floor or coffee table surface
        const overTable = p.x > 1.25 && p.x < 3.85 && p.z > 0.1 && p.z < 1.35;
        const landingY = overTable ? 0.9 : 0.06;
        if (p.y <= landingY) {
          p.y = landingY;
          p.settled = true;
          p.vx = 0;
          p.vy = 0;
          p.vz = 0;
          p.rx = -Math.PI / 2 + (Math.sin(p.ry) * 0.12);
          p.vrx = 0;
          p.vry = 0;
          p.vrz = 0;
        }
      }
    }
  }

  activeCount(): number {
    let n = 0;
    for (const p of this.particles) {
      if (p.active) n++;
    }
    return n;
  }
}

export function createSculptedPinkBowMesh(scale = 1): THREE.Group {
  const bow = new THREE.Group();
  const satinMat = new THREE.MeshStandardMaterial({
    color: 0xffa8c8,
    emissive: 0x6e1f3d,
    emissiveIntensity: 0.22,
    roughness: 0.34,
    metalness: 0.08,
  });
  const highlightMat = new THREE.MeshStandardMaterial({
    color: 0xffcce0,
    emissive: 0x702544,
    emissiveIntensity: 0.18,
    roughness: 0.28,
    metalness: 0.1,
  });

  // Twin plump satin ribbon loops
  const loopGeo = new THREE.TorusGeometry(0.082, 0.036, 8, 16);
  const leftLoop = new THREE.Mesh(loopGeo, satinMat);
  leftLoop.position.set(-0.082, 0.012, 0);
  leftLoop.scale.set(1.25, 0.82, 0.55);
  leftLoop.rotation.z = 0.24;

  const rightLoop = new THREE.Mesh(loopGeo, satinMat);
  rightLoop.position.set(0.082, 0.012, 0);
  rightLoop.scale.set(1.25, 0.82, 0.55);
  rightLoop.rotation.z = -0.24;

  // Center ribbon knot
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), highlightMat);
  knot.scale.set(1.0, 0.9, 0.72);

  // Twin trailing tails
  const tailGeo = new THREE.BoxGeometry(0.048, 0.16, 0.014);
  const leftTail = new THREE.Mesh(tailGeo, satinMat);
  leftTail.position.set(-0.048, -0.095, -0.006);
  leftTail.rotation.z = -0.34;

  const rightTail = new THREE.Mesh(tailGeo, satinMat);
  rightTail.position.set(0.048, -0.095, -0.006);
  rightTail.rotation.z = 0.34;

  bow.add(leftLoop, rightLoop, knot, leftTail, rightTail);
  bow.scale.setScalar(scale);
  return bow;
}

export interface TreeAndBowsController {
  group: THREE.Group;
  burstEngine: PinkBowBurstEngine;
  explodeTree: () => void;
  cycleLightMode: () => TreeLightMode;
  getLightMode: () => TreeLightMode;
  toggleLights: () => boolean;
  triggerStarMagic: () => void;
  toggleGift: (index: number) => boolean;
  update: (elapsed: number, dt: number) => void;
}

export function buildTreeAndBows(
  registerInteractive: (reg: InteractiveRegistration) => void,
  pixelRatio: number,
): TreeAndBowsController {
  const group = new THREE.Group();
  const treeOrigin = new THREE.Vector3(-2.32, 0, -1.24);

  const treeGroup = new THREE.Group();
  treeGroup.position.copy(treeOrigin);
  group.add(treeGroup);

  // Trunk & wooden tree stand
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2214, roughness: 0.9 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.65, 12), trunkMat);
  trunk.position.y = 0.32;
  treeGroup.add(trunk);

  const stand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.48, 0.12, 16),
    new THREE.MeshStandardMaterial({ color: 0x7b1d24, roughness: 0.55 }),
  );
  stand.position.y = 0.06;
  treeGroup.add(stand);

  // Multi-tiered lush pine boughs (each tier expands outward during explosion!)
  interface TierEntry {
    mesh: THREE.Group;
    baseY: number;
    explodeDir: THREE.Vector3;
    explodeSpin: number;
  }
  const tiers: TierEntry[] = [];
  const pineMatA = new THREE.MeshStandardMaterial({ color: 0x163d28, roughness: 0.88 });
  const pineMatB = new THREE.MeshStandardMaterial({ color: 0x1e4f33, roughness: 0.84 });
  const ornamentRed = new THREE.MeshStandardMaterial({
    color: 0xb61d29,
    roughness: 0.22,
    metalness: 0.45,
  });
  const ornamentGold = new THREE.MeshStandardMaterial({
    color: 0xe6be68,
    roughness: 0.2,
    metalness: 0.78,
  });
  const ornamentPink = new THREE.MeshStandardMaterial({
    color: 0xf7b2cc,
    roughness: 0.25,
    metalness: 0.32,
  });

  const tierSpecs = [
    { y: 0.95, r: 1.28, h: 1.18 },
    { y: 1.56, r: 1.08, h: 1.08 },
    { y: 2.12, r: 0.88, h: 0.98 },
    { y: 2.64, r: 0.68, h: 0.88 },
    { y: 3.12, r: 0.5, h: 0.78 },
    { y: 3.55, r: 0.32, h: 0.68 },
  ];

  tierSpecs.forEach((spec, idx) => {
    const tierGroup = new THREE.Group();
    tierGroup.position.y = spec.y;

    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(spec.r, spec.h, 11, 1),
      idx % 2 === 0 ? pineMatA : pineMatB,
    );
    cone.rotation.y = idx * 0.45;
    tierGroup.add(cone);

    // Secondary scalloped sub-cone for richer lush foliage silhouette
    const subCone = new THREE.Mesh(
      new THREE.ConeGeometry(spec.r * 0.92, spec.h * 0.78, 9, 1),
      idx % 2 === 0 ? pineMatB : pineMatA,
    );
    subCone.position.y = -0.1;
    subCone.rotation.y = idx * 0.45 + 0.35;
    tierGroup.add(subCone);

    // Glossy ornaments + decorative pink bows nestled on every tier
    const ornCount = Math.max(4, 10 - idx);
    for (let o = 0; o < ornCount; o++) {
      const a = (o / ornCount) * Math.PI * 2 + idx * 0.55;
      const rr = spec.r * 0.82;
      const oy = -spec.h * 0.24 + (o % 2) * 0.14;
      const mat = o % 3 === 0 ? ornamentGold : o % 3 === 1 ? ornamentRed : ornamentPink;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), mat);
      ball.position.set(Math.cos(a) * rr, oy, Math.sin(a) * rr);
      tierGroup.add(ball);
    }

    // 2-3 signature pastel pink satin bows perched on front-facing branches
    const bowCount = idx < 4 ? 3 : 2;
    for (let b = 0; b < bowCount; b++) {
      const ba = -0.9 + (b / Math.max(1, bowCount - 1)) * 1.8 + (idx % 2) * 0.22;
      const br = spec.r * 0.86;
      const bow = createSculptedPinkBowMesh(0.75 - idx * 0.04);
      bow.position.set(Math.sin(ba) * br, -spec.h * 0.12, Math.cos(ba) * br);
      bow.rotation.y = ba;
      tierGroup.add(bow);
    }

    treeGroup.add(tierGroup);
    const angle = idx * 1.45;
    tiers.push({
      mesh: tierGroup,
      baseY: spec.y,
      explodeDir: new THREE.Vector3(Math.cos(angle) * 0.55, 0.28 + idx * 0.14, Math.sin(angle) * 0.45),
      explodeSpin: (idx % 2 === 0 ? 1 : -1) * (1.2 + idx * 0.25),
    });
  });

  // Glowing spiral fairy lights around tree (delicate warm starlight pinpoints)
  const lightCount = 420;
  const lightPos = new Float32Array(lightCount * 3);
  const lightPhase = new Float32Array(lightCount);
  const lightSize = new Float32Array(lightCount);
  const lightAltColor = new Float32Array(lightCount * 3);
  const vintagePalette = [
    [1.0, 0.35, 0.35],
    [1.0, 0.85, 0.32],
    [0.36, 0.92, 0.65],
    [0.45, 0.72, 1.0],
    [1.0, 0.62, 0.84],
  ];
  for (let i = 0; i < lightCount; i++) {
    const t = i / lightCount;
    const y = 0.52 + t * 3.25;
    const radius = (1 - t) * 1.18 + 0.08;
    const theta = t * Math.PI * 22 + (i % 3) * 0.18;
    lightPos[i * 3] = Math.cos(theta) * radius;
    lightPos[i * 3 + 1] = y;
    lightPos[i * 3 + 2] = Math.sin(theta) * radius;
    lightPhase[i] = Math.random();
    lightSize[i] = 0.14 + Math.random() * 0.14;
    const c = vintagePalette[i % vintagePalette.length];
    lightAltColor[i * 3] = c[0];
    lightAltColor[i * 3 + 1] = c[1];
    lightAltColor[i * 3 + 2] = c[2];
  }
  const lightsGeo = new THREE.BufferGeometry();
  lightsGeo.setAttribute('position', new THREE.BufferAttribute(lightPos, 3));
  lightsGeo.setAttribute('aPhase', new THREE.BufferAttribute(lightPhase, 1));
  lightsGeo.setAttribute('aSize', new THREE.BufferAttribute(lightSize, 1));
  lightsGeo.setAttribute('aAltColor', new THREE.BufferAttribute(lightAltColor, 3));
  const lightsMat = createTreeLightsShaderMaterial();
  lightsMat.uniforms.uPixelRatio.value = pixelRatio;
  const treeLights = new THREE.Points(lightsGeo, lightsMat);
  treeGroup.add(treeLights);

  // Warm point light radiating from the Christmas tree
  const treePointLight = new THREE.PointLight(0xffd28a, 2.25, 7.5, 1.65);
  treePointLight.position.set(0.2, 2.1, 0.95);
  treeGroup.add(treePointLight);

  // Generous invisible cone hitbox for easy mobile taps on the tree
  const treeHitbox = new THREE.Mesh(
    new THREE.ConeGeometry(1.38, 3.5, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  treeHitbox.position.y = 2.08;
  treeGroup.add(treeHitbox);
  registerInteractive({ object: treeHitbox, id: 'tree' });

  // Radiant 8-pointed golden topper star
  const starGroup = new THREE.Group();
  starGroup.position.set(0, 4.02, 0);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xfff0b2 });
  const starCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), starMat);
  const spikeV = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), starMat);
  spikeV.scale.set(0.85, 3.8, 0.65);
  const spikeH = spikeV.clone();
  spikeH.rotation.z = Math.PI / 2;
  const spikeD1 = spikeV.clone();
  spikeD1.rotation.z = Math.PI / 4;
  spikeD1.scale.set(0.65, 2.5, 0.5);
  const spikeD2 = spikeD1.clone();
  spikeD2.rotation.z = -Math.PI / 4;
  starGroup.add(starCore, spikeV, spikeH, spikeD1, spikeD2);
  treeGroup.add(starGroup);
  registerInteractive({ object: starGroup, id: 'treestar' });

  // ============== PINK BOW EXPLOSION POOL (64 3D SCULPTED BOWS) ==============
  const burstEngine = new PinkBowBurstEngine(64);
  const bowMeshes: THREE.Group[] = [];
  for (let i = 0; i < burstEngine.capacity; i++) {
    const m = createSculptedPinkBowMesh(0.82 + (i % 4) * 0.14);
    m.visible = false;
    group.add(m);
    bowMeshes.push(m);
  }

  // Pink-gold shockwave sparkle particles for tree explosion & star magic
  const sparkCount = 96;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkVel = new Float32Array(sparkCount * 3);
  const sparkColors = new Float32Array(sparkCount * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkColors, 3));
  const sparkMat = new THREE.PointsMaterial({
    size: 0.14,
    map: createSoftCircleTexture(),
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  group.add(sparkPoints);
  let sparkLife = 0;

  const spawnSparkBurst = (origin: THREE.Vector3, pinkWeighted: boolean) => {
    sparkLife = 1.0;
    const pAttr = sparkGeo.attributes.position as THREE.BufferAttribute;
    const cAttr = sparkGeo.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < sparkCount; i++) {
      pAttr.setXYZ(i, origin.x, origin.y, origin.z);
      const a = Math.random() * Math.PI * 2;
      const sp = 1.2 + Math.random() * 4.2;
      sparkVel[i * 3] = Math.cos(a) * sp;
      sparkVel[i * 3 + 1] = (Math.random() - 0.15) * 4.2;
      sparkVel[i * 3 + 2] = Math.sin(a) * sp;
      if (pinkWeighted && i % 2 === 0) {
        cAttr.setXYZ(i, 1.0, 0.65, 0.84);
      } else {
        cAttr.setXYZ(i, 1.0, 0.88, 0.54);
      }
    }
    pAttr.needsUpdate = true;
    cAttr.needsUpdate = true;
  };

  // ============== 4 WRAPPED GIFT BOXES UNDER THE TREE ==============
  interface GiftState {
    lid: THREE.Group;
    toy: THREE.Mesh;
    open: boolean;
    progress: number;
  }
  const gifts: GiftState[] = [];
  const giftSpecs = [
    { pos: [-2.95, 0, -0.35], size: [0.46, 0.36, 0.44], col: 0xa42430, rib: 0xf4c47a },
    { pos: [-2.35, 0, -0.15], size: [0.38, 0.3, 0.38], col: 0xf0b2c8, rib: 0x9b2434 },
    { pos: [-1.88, 0, -0.45], size: [0.42, 0.42, 0.4], col: 0x26523c, rib: 0xe8c474 },
    { pos: [-2.68, 0, 0.14], size: [0.32, 0.25, 0.32], col: 0xd9a75a, rib: 0xa42430 },
  ];
  giftSpecs.forEach((gs, idx) => {
    const gGroup = new THREE.Group();
    gGroup.position.set(gs.pos[0], gs.pos[1], gs.pos[2]);
    gGroup.rotation.y = (idx - 1.5) * 0.25;

    const [w, h, d] = gs.size;
    const boxMat = new THREE.MeshStandardMaterial({ color: gs.col, roughness: 0.55 });
    const ribMat = new THREE.MeshStandardMaterial({ color: gs.rib, roughness: 0.35, metalness: 0.2 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.8, d), boxMat);
    base.position.y = h * 0.4;
    const ribA = new THREE.Mesh(new THREE.BoxGeometry(w + 0.014, h * 0.81, 0.06), ribMat);
    ribA.position.y = h * 0.4;
    const ribB = new THREE.Mesh(new THREE.BoxGeometry(0.06, h * 0.81, d + 0.014), ribMat);
    ribB.position.y = h * 0.4;

    const lid = new THREE.Group();
    lid.position.set(0, h * 0.82, -d * 0.5);
    const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, h * 0.22, d + 0.04), boxMat);
    lidMesh.position.set(0, 0.04, d * 0.5);
    const lidBow = createSculptedPinkBowMesh(0.55);
    lidBow.position.set(0, h * 0.16, d * 0.5);
    lid.add(lidMesh, lidBow);

    // Surprise mini glowing star/heart toy inside box
    const toy = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.09, 0),
      new THREE.MeshStandardMaterial({
        color: idx % 2 === 0 ? 0xffb3cf : 0xffe28a,
        emissive: idx % 2 === 0 ? 0xaa3060 : 0xa87620,
        emissiveIntensity: 0.6,
        roughness: 0.25,
      }),
    );
    toy.position.y = h * 0.45;
    toy.visible = false;

    gGroup.add(base, ribA, ribB, lid, toy);
    group.add(gGroup);
    gifts.push({ lid, toy, open: false, progress: 0 });
    registerInteractive({ object: gGroup, id: 'gift', subId: `gift-${idx}` });
  });

  // State
  let lightsOn = true;
  let lightMode: TreeLightMode = 'warm-gold';
  const lightModeMap: Record<TreeLightMode, number> = {
    'warm-gold': 0,
    'pink-dream': 1,
    'vintage-color': 2,
  };

  const applyLightMode = (mode: TreeLightMode) => {
    lightMode = mode;
    lightsMat.uniforms.uMode.value = lightModeMap[mode];
    if (mode === 'pink-dream') {
      treePointLight.color.setHex(0xffb8d4);
    } else if (mode === 'vintage-color') {
      treePointLight.color.setHex(0xffe1a8);
    } else {
      treePointLight.color.setHex(0xffd28a);
    }
  };

  return {
    group,
    burstEngine,
    explodeTree: () => {
      burstEngine.triggerBurst(treeOrigin.x, 2.25, treeOrigin.z, 48);
      spawnSparkBurst(new THREE.Vector3(treeOrigin.x, 2.2, treeOrigin.z + 0.3), true);
      lightsOn = true;
      // Switch to dreamy pink-gold shimmer on burst for extra magic!
      if (lightMode === 'warm-gold') {
        applyLightMode('pink-dream');
      }
    },
    cycleLightMode: () => {
      const modes: TreeLightMode[] = ['warm-gold', 'pink-dream', 'vintage-color'];
      const next = modes[(modes.indexOf(lightMode) + 1) % modes.length];
      lightsOn = true;
      applyLightMode(next);
      return next;
    },
    getLightMode: () => lightMode,
    toggleLights: () => {
      lightsOn = !lightsOn;
      return lightsOn;
    },
    triggerStarMagic: () => {
      spawnSparkBurst(new THREE.Vector3(treeOrigin.x, 4.02, treeOrigin.z), false);
    },
    toggleGift: (index: number) => {
      const g = gifts[index];
      if (!g) return false;
      g.open = !g.open;
      if (g.open) {
        const gs = giftSpecs[index];
        spawnSparkBurst(new THREE.Vector3(gs.pos[0], 0.45, gs.pos[2]), true);
      }
      return g.open;
    },
    update: (elapsed: number, dt: number) => {
      lightsMat.uniforms.uTime.value = elapsed;
      const targetIntensity = lightsOn ? 1.0 + burstEngine.burstProgress * 0.65 : 0.08;
      lightsMat.uniforms.uIntensity.value +=
        (targetIntensity - lightsMat.uniforms.uIntensity.value) * Math.min(1, dt * 6);
      treePointLight.intensity =
        (lightsOn ? 2.25 : 0.25) + burstEngine.burstProgress * 2.2 + Math.sin(elapsed * 4) * 0.12;

      // Topper star gentle shimmer spin
      starGroup.rotation.y = Math.sin(elapsed * 1.1) * 0.25;
      const starPulse = 1 + Math.sin(elapsed * 3.6) * 0.08 + burstEngine.burstProgress * 0.35;
      starGroup.scale.setScalar(starPulse);

      // Step pink bow burst physics & tree elastic explosion/rebound
      burstEngine.step(dt);
      const b = burstEngine.burstProgress;
      // Juicy elastic pop-out curve: explodes sharply then springs smoothly back
      const pop = b > 0 ? Math.sin(b * Math.PI) * 1.25 : 0;
      tiers.forEach((t, idx) => {
        t.mesh.position.x = t.explodeDir.x * pop;
        t.mesh.position.y = t.baseY + t.explodeDir.y * pop;
        t.mesh.position.z = t.explodeDir.z * pop;
        t.mesh.rotation.y = idx * 0.45 + pop * t.explodeSpin;
        const s = 1 + pop * 0.16;
        t.mesh.scale.set(s, Math.max(0.78, 1 - pop * 0.12), s);
      });
      treeLights.scale.setScalar(1 + pop * 0.32);

      // Sync 3D pink bow meshes with physics pool
      for (let i = 0; i < burstEngine.capacity; i++) {
        const p = burstEngine.particles[i];
        const mesh = bowMeshes[i];
        mesh.visible = p.active;
        if (!p.active) continue;
        mesh.position.set(p.x, p.y, p.z);
        mesh.rotation.set(p.rx, p.ry, p.rz);
        // Gentle fade-out scale in final 1.2s
        const fade = p.age > p.maxAge - 1.2 ? Math.max(0.01, (p.maxAge - p.age) / 1.2) : 1;
        const baseScale = 0.82 + (i % 4) * 0.14;
        mesh.scale.setScalar(baseScale * fade);
      }

      // Spark shockwave update
      if (sparkLife > 0) {
        sparkLife = Math.max(0, sparkLife - dt * 0.72);
        sparkMat.opacity = sparkLife;
        const pAttr = sparkGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < sparkCount; i++) {
          sparkVel[i * 3 + 1] -= 2.4 * dt;
          pAttr.setXYZ(
            i,
            pAttr.getX(i) + sparkVel[i * 3] * dt,
            pAttr.getY(i) + sparkVel[i * 3 + 1] * dt,
            pAttr.getZ(i) + sparkVel[i * 3 + 2] * dt,
          );
        }
        pAttr.needsUpdate = true;
      }

      // Gift boxes lid & jumping surprise toy
      for (const g of gifts) {
        const target = g.open ? 1 : 0;
        g.progress += (target - g.progress) * Math.min(1, dt * 7);
        g.lid.rotation.x = -g.progress * 1.9;
        g.toy.visible = g.progress > 0.18;
        g.toy.position.y = 0.25 + g.progress * 0.36 + Math.sin(elapsed * 4.5) * 0.04 * g.progress;
        g.toy.rotation.y = elapsed * 2.2;
      }
    },
  };
}
