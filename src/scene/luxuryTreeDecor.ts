import { createInstancedGlbPool, type ParlourThreeApi } from '../glbLoader';

export interface TreePoint3D {
  x: number;
  y: number;
  z: number;
  angle: number;
  u: number;
}

const TREE_BASE_Y = 0.54;
const TREE_HEIGHT = 3.44;

/**
 * Approximates christmas-parlour's outer spruce foliage radius at normalized height u in [0..1]
 * so garlands, baubles, crystal icicles, and couture pink bows hug the outer boughs cleanly.
 */
export function treeOuterRadius(u: number): number {
  const clamped = Math.max(0, Math.min(1, u));
  return 1.07 * Math.pow(1 - clamped, 0.85) + 0.035;
}

/**
 * Generates scalloped catenary pearl garland coordinates spiraling smoothly around the tree.
 */
export function generateGarlandSpiral(
  beadCount: number,
  turns: number,
  phaseOffset: number,
  uStart = 0.09,
  uEnd = 0.9,
  radiusOffset = 0.045,
): TreePoint3D[] {
  const pts: TreePoint3D[] = [];
  for (let i = 0; i < beadCount; i++) {
    const t = i / Math.max(1, beadCount - 1);
    const baseU = uStart + t * (uEnd - uStart);
    // Scalloped swag dip between boughs for authentic draped luxury garland look
    const swagDip = Math.abs(Math.sin(t * turns * Math.PI * 3.0)) * 0.022 * (1 - t * 0.55);
    const u = Math.max(0.05, Math.min(0.96, baseU - swagDip));
    const angle = phaseOffset + t * turns * Math.PI * 2;
    const r = treeOuterRadius(u) + radiusOffset;
    pts.push({
      x: Math.cos(angle) * r,
      y: TREE_BASE_Y + u * TREE_HEIGHT,
      z: Math.sin(angle) * r,
      angle,
      u,
    });
  }
  return pts;
}

/**
 * Generates 24 well-distributed front-and-side couture pink satin bow slots + 1 crown topper bow.
 */
export function generateCoutureBowSlots(): Array<{
  x: number;
  y: number;
  z: number;
  rotY: number;
  tiltZ: number;
  scale: number;
}> {
  const slots: Array<{ x: number; y: number; z: number; rotY: number; tiltZ: number; scale: number }> = [];
  const tiers: Array<{ u: number; angles: number[]; scale: number }> = [
    { u: 0.13, angles: [0.32, 0.96, 1.58, 2.22, 2.86], scale: 0.48 },
    { u: 0.27, angles: [0.58, 1.24, 1.88, 2.52], scale: 0.45 },
    { u: 0.41, angles: [0.38, 1.02, 1.66, 2.3], scale: 0.42 },
    { u: 0.55, angles: [0.68, 1.32, 1.96, 2.58], scale: 0.39 },
    { u: 0.69, angles: [0.54, 1.24, 1.94], scale: 0.35 },
    { u: 0.81, angles: [0.85, 1.56, 2.22], scale: 0.31 },
  ];

  let idx = 0;
  for (const tier of tiers) {
    for (const angle of tier.angles) {
      const r = treeOuterRadius(tier.u) + 0.015;
      const x = Math.cos(angle) * r;
      const y = TREE_BASE_Y + tier.u * TREE_HEIGHT;
      const z = Math.sin(angle) * r;
      slots.push({
        x,
        y,
        z,
        rotY: Math.atan2(x, z),
        tiltZ: (idx % 2 === 0 ? -1 : 1) * 0.065,
        scale: tier.scale,
      });
      idx++;
    }
  }

  // Signature large couture pink satin collar bow right beneath the 8-pointed golden star!
  const topR = treeOuterRadius(0.93) + 0.02;
  const topAng = 1.44;
  const tx = Math.cos(topAng) * topR;
  const tz = Math.sin(topAng) * topR;
  slots.push({
    x: tx,
    y: TREE_BASE_Y + 0.935 * TREE_HEIGHT,
    z: tz,
    rotY: Math.atan2(tx, tz),
    tiltZ: 0,
    scale: 0.44,
  });

  return slots;
}

function createStarFlareTexture(THREE: ParlourThreeApi, innerCol: string, outerCol: string): any {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  // Soft golden aura disc
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 60);
  grad.addColorStop(0, innerCol);
  grad.addColorStop(0.28, outerCol);
  grad.addColorStop(1, 'rgba(255, 200, 120, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // Crisp 8-ray royal star flare
  ctx.save();
  ctx.translate(64, 64);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 4);
    const rayLen = i % 2 === 0 ? 58 : 40;
    const rayW = i % 2 === 0 ? 3.2 : 2.0;
    const rg = ctx.createLinearGradient(-rayLen, 0, rayLen, 0);
    rg.addColorStop(0, 'rgba(255, 230, 170, 0)');
    rg.addColorStop(0.5, 'rgba(255, 248, 224, 0.92)');
    rg.addColorStop(1, 'rgba(255, 230, 170, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(-rayLen, -rayW * 0.5, rayLen * 2, rayW);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface LuxuryTreeDecorApi {
  update: (elapsed: number, dt: number, treeLit: boolean, starburst: number) => void;
}

/**
 * Adds opulent, GPU-lightweight couture decorations directly onto christmas-parlour's treeGroup:
 * - 24 instanced 3D satin pink bows + crown topper bow
 * - Dual scalloped champagne-gold & rose-pearl beaded garlands (190 instanced beads)
 * - 48 mirror-polished champagne-gold & pearl-rose ornaments + 22 hanging crystal icicle drops
 * - Rotating golden-rose starlight crown halo behind the 8-pointed tree topper star
 * - 72 orbiting magical rose-gold stardust motes rising gracefully around the tree
 * - Gilded gold trim band around the tree's base skirt
 * Zero extra lights, zero shadow overhead, only ~9 GPU draw calls total!
 */
export function attachLuxuryTreeDecor(
  THREE: ParlourThreeApi,
  treeGroup: any,
  starGroup: any,
  bowRoot: any,
): LuxuryTreeDecorApi {
  const decorRoot = new THREE.Group();
  decorRoot.name = 'yunyun_luxury_tree_decor';
  treeGroup.add(decorRoot);

  // 1. 24 Couture 3D Pink Satin Bows (InstancedMesh -> 7 tiny draw calls total!)
  const bowSlots = generateCoutureBowSlots();
  const treeBowPool = createInstancedGlbPool(bowRoot, THREE, bowSlots.length);
  bowSlots.forEach((slot, idx) => {
    treeBowPool.setInstanceTransform(idx, slot.x, slot.y, slot.z, 0.14, slot.rotY, slot.tiltZ, slot.scale);
  });
  treeBowPool.commit();
  decorRoot.add(treeBowPool.group);

  const dummy = new THREE.Group();

  // 2. Dual Scalloped Champagne-Gold & Rose-Pearl Garlands (2 InstancedMesh draw calls!)
  const goldGarlandPts = generateGarlandSpiral(112, 4.6, 0.25, 0.08, 0.9, 0.048);
  const goldPearlMat = new THREE.MeshStandardMaterial({
    color: 0xf7d78c,
    metalness: 0.88,
    roughness: 0.18,
    emissive: 0x6b4712,
    emissiveIntensity: 0.42,
  });
  const goldPearlGeo = new THREE.SphereGeometry(0.027, 8, 8);
  const goldGarlandInst = new THREE.InstancedMesh(goldPearlGeo, goldPearlMat, goldGarlandPts.length);
  goldGarlandInst.castShadow = false;
  goldGarlandInst.receiveShadow = false;
  goldGarlandPts.forEach((pt, idx) => {
    dummy.position.set(pt.x, pt.y, pt.z);
    dummy.rotation.set(0, 0, 0);
    const s = 1.05 - pt.u * 0.35 + (idx % 3 === 0 ? 0.16 : 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    goldGarlandInst.setMatrixAt(idx, dummy.matrix);
  });
  goldGarlandInst.instanceMatrix.needsUpdate = true;
  decorRoot.add(goldGarlandInst);

  const roseGarlandPts = generateGarlandSpiral(84, 3.8, 2.25, 0.12, 0.86, 0.055);
  const rosePearlMat = new THREE.MeshStandardMaterial({
    color: 0xffcce0,
    metalness: 0.42,
    roughness: 0.22,
    emissive: 0x5c1a34,
    emissiveIntensity: 0.38,
  });
  const rosePearlGeo = new THREE.SphereGeometry(0.024, 8, 8);
  const roseGarlandInst = new THREE.InstancedMesh(rosePearlGeo, rosePearlMat, roseGarlandPts.length);
  roseGarlandInst.castShadow = false;
  roseGarlandInst.receiveShadow = false;
  roseGarlandPts.forEach((pt, idx) => {
    dummy.position.set(pt.x, pt.y, pt.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1.0 - pt.u * 0.3);
    dummy.updateMatrix();
    roseGarlandInst.setMatrixAt(idx, dummy.matrix);
  });
  roseGarlandInst.instanceMatrix.needsUpdate = true;
  decorRoot.add(roseGarlandInst);

  // 3. Mirror-Polished Champagne-Gold & Pearl-Rose Baubles + Crystal Icicle Drops (3 InstancedMesh draw calls!)
  const champagneMat = new THREE.MeshStandardMaterial({
    color: 0xf9dfb0,
    metalness: 0.94,
    roughness: 0.12,
    emissive: 0x52340b,
    emissiveIntensity: 0.32,
  });
  const blushBaubleMat = new THREE.MeshStandardMaterial({
    color: 0xfba9c9,
    metalness: 0.68,
    roughness: 0.16,
    emissive: 0x4d152a,
    emissiveIntensity: 0.34,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xf4f9ff,
    metalness: 0.22,
    roughness: 0.06,
    emissive: 0x8cc8ff,
    emissiveIntensity: 0.48,
    transparent: true,
    opacity: 0.84,
  });

  const baubleGeo = new THREE.SphereGeometry(0.068, 12, 10);
  const icicleGeo = new THREE.ConeGeometry(0.022, 0.17, 6);
  icicleGeo.rotateX(Math.PI); // Point downward like dangling crystal icicles!

  const goldBaubleCount = 26;
  const roseBaubleCount = 22;
  const icicleCount = 24;

  const goldBaubles = new THREE.InstancedMesh(baubleGeo, champagneMat, goldBaubleCount);
  const roseBaubles = new THREE.InstancedMesh(baubleGeo, blushBaubleMat, roseBaubleCount);
  const icicles = new THREE.InstancedMesh(icicleGeo, crystalMat, icicleCount);
  for (const m of [goldBaubles, roseBaubles, icicles]) {
    m.castShadow = false;
    m.receiveShadow = false;
  }

  for (let i = 0; i < goldBaubleCount; i++) {
    const u = 0.1 + (i / goldBaubleCount) * 0.78;
    const angle = 0.2 + ((i * 2.39996) % (Math.PI * 1.15)) * 2.2;
    const r = treeOuterRadius(u) + 0.015;
    dummy.position.set(Math.cos(angle) * r, TREE_BASE_Y + u * TREE_HEIGHT, Math.sin(angle) * r);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1.12 - u * 0.42);
    dummy.updateMatrix();
    goldBaubles.setMatrixAt(i, dummy.matrix);
  }
  goldBaubles.instanceMatrix.needsUpdate = true;
  decorRoot.add(goldBaubles);

  for (let i = 0; i < roseBaubleCount; i++) {
    const u = 0.14 + (i / roseBaubleCount) * 0.74;
    const angle = 0.45 + ((i * 1.61803) % 1) * 2.55;
    const r = treeOuterRadius(u) + 0.025;
    dummy.position.set(Math.cos(angle) * r, TREE_BASE_Y + u * TREE_HEIGHT, Math.sin(angle) * r);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1.04 - u * 0.36);
    dummy.updateMatrix();
    roseBaubles.setMatrixAt(i, dummy.matrix);
  }
  roseBaubles.instanceMatrix.needsUpdate = true;
  decorRoot.add(roseBaubles);

  for (let i = 0; i < icicleCount; i++) {
    const u = 0.12 + (i / icicleCount) * 0.74;
    const angle = 0.38 + ((i * 0.6180339) % 1) * 2.45;
    const r = treeOuterRadius(u) + 0.06;
    dummy.position.set(Math.cos(angle) * r, TREE_BASE_Y + u * TREE_HEIGHT - 0.08, Math.sin(angle) * r);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.scale.setScalar(1.08 - u * 0.38);
    dummy.updateMatrix();
    icicles.setMatrixAt(i, dummy.matrix);
  }
  icicles.instanceMatrix.needsUpdate = true;
  decorRoot.add(icicles);

  // 4. Gilded Champagne-Gold Skirt Trim Ring at Tree Base
  const skirtRingMat = new THREE.MeshStandardMaterial({
    color: 0xf2cd7c,
    metalness: 0.85,
    roughness: 0.24,
    emissive: 0x452d0a,
    emissiveIntensity: 0.28,
  });
  const skirtBeadCount = 32;
  const skirtTrim = new THREE.InstancedMesh(new THREE.SphereGeometry(0.032, 7, 7), skirtRingMat, skirtBeadCount);
  skirtTrim.castShadow = false;
  skirtTrim.receiveShadow = false;
  for (let i = 0; i < skirtBeadCount; i++) {
    const a = (i / skirtBeadCount) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 1.44, 0.068, Math.sin(a) * 1.44);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1.1, 0.65, 1.1);
    dummy.updateMatrix();
    skirtTrim.setMatrixAt(i, dummy.matrix);
  }
  skirtTrim.instanceMatrix.needsUpdate = true;
  decorRoot.add(skirtTrim);

  // 5. Royal Rotating Starlight Halo behind the 8-Pointed Tree Topper Star
  const haloTexGold = createStarFlareTexture(THREE, 'rgba(255, 250, 224, 0.92)', 'rgba(255, 206, 118, 0.42)');
  const haloTexRose = createStarFlareTexture(THREE, 'rgba(255, 232, 242, 0.75)', 'rgba(248, 168, 204, 0.3)');

  const haloMat1 = new THREE.MeshBasicMaterial({
    map: haloTexGold,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const haloMat2 = new THREE.MeshBasicMaterial({
    map: haloTexRose,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const starHalo1 = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), haloMat1);
  starHalo1.position.set(0, 0.02, -0.02);
  const starHalo2 = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.68), haloMat2);
  starHalo2.position.set(0, 0.02, -0.015);
  if (starGroup) {
    starGroup.add(starHalo1);
    starGroup.add(starHalo2);
  }

  // 6. Enchanted Ascending Rose-Gold Stardust Spiral Orbiting the Tree (1 Points draw call!)
  const moteCount = 68;
  const moteArr = new Float32Array(moteCount * 3);
  const moteData = Array.from({ length: moteCount }, (_, idx) => ({
    u: idx / moteCount,
    angle: idx * 2.39996,
    speed: 0.032 + (idx % 5) * 0.006,
    rotSpeed: 0.28 + (idx % 4) * 0.08,
    radBoost: 0.14 + (idx % 6) * 0.045,
  }));
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(moteArr, 3));
  const moteMat = new THREE.PointsMaterial({
    map: haloTexGold,
    color: 0xffe4b8,
    size: 0.15,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  decorRoot.add(motePoints);

  return {
    update(elapsed, dt, treeLit, starburst) {
      const litFactor = treeLit ? 1.0 : 0.16;
      const boost = 1.0 + starburst * 0.65;

      // Subtle living shimmer on garlands, baubles & crystal icicles
      goldPearlMat.emissiveIntensity = (0.38 + Math.sin(elapsed * 2.2) * 0.08) * litFactor * boost;
      rosePearlMat.emissiveIntensity = (0.34 + Math.cos(elapsed * 2.6) * 0.08) * litFactor * boost;
      crystalMat.emissiveIntensity = (0.42 + Math.sin(elapsed * 3.8) * 0.16) * litFactor * boost;

      // Royal star topper halo breathes & counter-rotates smoothly
      starHalo1.rotation.z = elapsed * 0.22;
      starHalo2.rotation.z = -elapsed * 0.34;
      const pulse = 1.0 + Math.sin(elapsed * 2.8) * 0.08 + starburst * 0.35;
      starHalo1.scale.setScalar(pulse);
      starHalo2.scale.setScalar(pulse * 0.92);
      haloMat1.opacity = 0.72 * litFactor;
      haloMat2.opacity = 0.52 * litFactor;

      // Ascending spiral of enchanted golden-rose fairy dust around the tree
      const posArr = moteGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < moteCount; i++) {
        const m = moteData[i];
        m.u = (m.u + m.speed * dt) % 1;
        m.angle += m.rotSpeed * dt;
        const r = treeOuterRadius(m.u) + m.radBoost;
        posArr[i * 3] = Math.cos(m.angle) * r;
        posArr[i * 3 + 1] = TREE_BASE_Y + m.u * (TREE_HEIGHT + 0.25);
        posArr[i * 3 + 2] = Math.sin(m.angle) * r;
      }
      moteGeo.attributes.position.needsUpdate = true;
      moteMat.opacity = (0.72 + Math.sin(elapsed * 2.4) * 0.14) * litFactor;
    },
  };
}
