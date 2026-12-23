import * as THREE from 'three';
import type { WallThemeConfig } from '../types';
import type { InteractiveRegistration } from './roomBuilder';
import { createPlaidTexture, createSpriteIconTexture, createWoodTexture } from './textures';

export interface CompanionsController {
  group: THREE.Group;
  applyTheme: (theme: WallThemeConfig) => void;
  petCat: () => void;
  rockChair: () => void;
  pokePlush: (which: 'teddy' | 'lion' | 'mouse') => void;
  wobbleCandyCane: (index: number) => void;
  update: (elapsed: number, dt: number) => void;
}

export function buildCompanions(
  registerInteractive: (reg: InteractiveRegistration) => void,
  initialTheme: WallThemeConfig,
): CompanionsController {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: createWoodTexture('#4c2d1c', '#2c180d'),
    roughness: 0.6,
  });

  // ============== SLEEPING TABBY CAT IN SANTA CAPE ==============
  const catGroup = new THREE.Group();
  catGroup.position.set(-0.56, 0.02, 0.52);
  group.add(catGroup);

  const cushionMat = new THREE.MeshStandardMaterial({
    color: initialTheme.cushionColor,
    roughness: 0.88,
  });
  const cushion = new THREE.Mesh(new THREE.SphereGeometry(0.46, 22, 14), cushionMat);
  cushion.scale.set(1.18, 0.32, 1.0);
  cushion.position.y = 0.12;
  catGroup.add(cushion);

  const catFurMat = new THREE.MeshStandardMaterial({ color: 0xd9873d, roughness: 0.86 });
  const catBellyMat = new THREE.MeshStandardMaterial({ color: 0xf6dcc0, roughness: 0.88 });
  const capeMat = new THREE.MeshStandardMaterial({ color: 0xa41c28, roughness: 0.82 });
  const whiteTrimMat = new THREE.MeshStandardMaterial({ color: 0xfaf5ef, roughness: 0.9 });

  const catBody = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), catFurMat);
  catBody.scale.set(1.38, 0.78, 0.92);
  catBody.position.set(0.05, 0.34, 0);
  catGroup.add(catBody);

  // Tiny Santa cape draped over sleeping cat's back
  const cape = new THREE.Mesh(
    new THREE.SphereGeometry(0.245, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    capeMat,
  );
  cape.scale.set(1.22, 0.78, 0.94);
  cape.position.set(0.08, 0.36, 0);
  const capeTrim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.028, 8, 22), whiteTrimMat);
  capeTrim.rotation.x = Math.PI / 2;
  capeTrim.scale.set(1.2, 0.95, 1);
  capeTrim.position.set(0.08, 0.36, 0);
  catGroup.add(cape, capeTrim);

  // Cat head (lifts up happily when petted!)
  const catHead = new THREE.Group();
  catHead.position.set(-0.24, 0.39, 0.06);
  const cSkull = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 14), catFurMat);
  cSkull.scale.set(1.06, 0.92, 0.96);
  const cMuzzle = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), catBellyMat);
  cMuzzle.position.set(-0.08, -0.035, 0.08);
  const cNose = new THREE.Mesh(
    new THREE.SphereGeometry(0.018, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xe68496 }),
  );
  cNose.position.set(-0.11, -0.018, 0.125);
  const earGeo = new THREE.ConeGeometry(0.052, 0.1, 6);
  const cEarL = new THREE.Mesh(earGeo, catFurMat);
  cEarL.position.set(-0.04, 0.13, 0.05);
  cEarL.rotation.z = 0.25;
  const cEarR = new THREE.Mesh(earGeo, catFurMat);
  cEarR.position.set(0.05, 0.13, -0.04);
  cEarR.rotation.z = -0.2;
  catHead.add(cSkull, cMuzzle, cNose, cEarL, cEarR);
  catGroup.add(catHead);

  // Curled tail
  const catTail = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.038, 8, 16, Math.PI * 1.1), catFurMat);
  catTail.rotation.x = Math.PI / 2;
  catTail.position.set(0.24, 0.26, 0.14);
  catGroup.add(catTail);

  // Warm purr hearts
  const purrHeart = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createSpriteIconTexture('♥', '#ffba82', '#ff8c42'),
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  purrHeart.scale.setScalar(0.18);
  catGroup.add(purrHeart);

  const catHitbox = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 12, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  catHitbox.position.y = 0.34;
  catGroup.add(catHitbox);
  registerInteractive({ object: catHitbox, id: 'cat' });
  let catPetTimer = 0;

  // ============== PLAID ROCKING CHAIR + SNOWMAN ==============
  const rockerGroup = new THREE.Group();
  rockerGroup.position.set(-3.62, 0.02, 0.34);
  rockerGroup.rotation.y = 0.48;
  group.add(rockerGroup);

  const plaidMat = new THREE.MeshStandardMaterial({ map: createPlaidTexture(), roughness: 0.88 });
  const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.16, 0.78), plaidMat);
  chairSeat.position.y = 0.48;
  const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.92, 0.16), plaidMat);
  chairBack.position.set(0, 0.94, -0.34);
  chairBack.rotation.x = -0.14;
  rockerGroup.add(chairSeat, chairBack);

  for (const sx of [-0.42, 0.42]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.76), plaidMat);
    arm.position.set(sx, 0.66, 0);
    const runner = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.032, 8, 20, Math.PI * 0.55), woodMat);
    runner.rotation.y = Math.PI / 2;
    runner.rotation.z = -Math.PI * 0.78;
    runner.position.set(sx * 0.85, 0.76, 0);
    const legF = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8), woodMat);
    legF.position.set(sx * 0.85, 0.26, 0.28);
    const legB = legF.clone();
    legB.position.z = -0.28;
    rockerGroup.add(arm, runner, legF, legB);
  }

  // Needle-felt snowman in top hat & scarf sitting on rocking chair
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf7f2ea, roughness: 0.92 });
  const snowBottom = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), snowMat);
  snowBottom.position.set(0, 0.76, 0.04);
  const snowHead = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 14), snowMat);
  snowHead.position.set(0, 1.08, 0.04);
  const carrot = new THREE.Mesh(
    new THREE.ConeGeometry(0.026, 0.1, 8),
    new THREE.MeshStandardMaterial({ color: 0xe66f24, roughness: 0.5 }),
  );
  carrot.rotation.x = Math.PI / 2;
  carrot.position.set(0, 1.07, 0.22);
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x262220, roughness: 0.75 });
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.025, 16), hatMat);
  hatBrim.position.set(0, 1.23, 0.04);
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.18, 16), hatMat);
  hatTop.position.set(0, 1.33, 0.04);
  const snowScarf = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.034, 8, 18), capeMat);
  snowScarf.rotation.x = Math.PI / 2;
  snowScarf.position.set(0, 0.93, 0.04);
  rockerGroup.add(snowBottom, snowHead, carrot, hatBrim, hatTop, snowScarf);

  registerInteractive({ object: rockerGroup, id: 'rocker' });
  let rockerAngle = 0;
  let rockerVel = 0;

  // ============== TEDDY BEAR (BESIDE COFFEE TABLE) ==============
  const teddyGroup = new THREE.Group();
  teddyGroup.position.set(0.96, 0.02, 0.92);
  teddyGroup.rotation.y = -0.35;
  group.add(teddyGroup);

  const bearMat = new THREE.MeshStandardMaterial({ color: 0x8e5934, roughness: 0.92 });
  const bearSnoutMat = new THREE.MeshStandardMaterial({ color: 0xd6b189, roughness: 0.88 });
  const tBody = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), bearMat);
  tBody.scale.set(1, 1.15, 0.92);
  tBody.position.y = 0.28;
  const tHead = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 14), bearMat);
  tHead.position.y = 0.62;
  const tSnout = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), bearSnoutMat);
  tSnout.position.set(0, 0.59, 0.16);
  const tNose = new THREE.Mesh(
    new THREE.SphereGeometry(0.024, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x26150d }),
  );
  tNose.position.set(0, 0.615, 0.22);
  const tEarL = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), bearMat);
  tEarL.position.set(-0.14, 0.76, 0);
  const tEarR = tEarL.clone();
  tEarR.position.x = 0.14;

  const teddyArmL = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.16, 6, 8), bearMat);
  teddyArmL.position.set(-0.24, 0.36, 0.06);
  teddyArmL.rotation.z = 0.45;
  const teddyArmR = teddyArmL.clone();
  teddyArmR.position.x = 0.24;
  teddyArmR.rotation.z = -0.45;

  const tLegL = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.14, 6, 8), bearMat);
  tLegL.rotation.x = Math.PI / 2;
  tLegL.position.set(-0.14, 0.09, 0.18);
  const tLegR = tLegL.clone();
  tLegR.position.x = 0.14;
  teddyGroup.add(tBody, tHead, tSnout, tNose, tEarL, tEarR, teddyArmL, teddyArmR, tLegL, tLegR);
  registerInteractive({ object: teddyGroup, id: 'plush', subId: 'teddy' });
  let teddyHugTimer = 0;

  // ============== PLUSH LION (FAR LEFT FLOOR) ==============
  const lionGroup = new THREE.Group();
  lionGroup.position.set(-4.58, 0.02, 0.94);
  lionGroup.rotation.y = 0.42;
  group.add(lionGroup);

  const lionFur = new THREE.MeshStandardMaterial({ color: 0xd69a47, roughness: 0.9 });
  const maneMat = new THREE.MeshStandardMaterial({ color: 0x7c431b, roughness: 0.92 });
  const lBody = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), lionFur);
  lBody.scale.set(1, 1.1, 0.95);
  lBody.position.y = 0.22;
  const lHead = new THREE.Group();
  lHead.position.y = 0.48;
  const lMane = new THREE.Mesh(new THREE.DodecahedronGeometry(0.21, 1), maneMat);
  lMane.scale.set(1, 1, 0.65);
  const lFace = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), lionFur);
  lFace.position.z = 0.05;
  lHead.add(lMane, lFace);
  lionGroup.add(lBody, lHead);
  registerInteractive({ object: lionGroup, id: 'plush', subId: 'lion' });
  let lionShakeTimer = 0;

  // ============== TINY PLUSH MOUSE (UNDER TREE) ==============
  const mouseGroup = new THREE.Group();
  mouseGroup.position.set(-1.58, 0.02, 0.42);
  mouseGroup.rotation.y = 0.22;
  group.add(mouseGroup);

  const mouseMat = new THREE.MeshStandardMaterial({ color: 0x9b928b, roughness: 0.88 });
  const mBody = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), mouseMat);
  mBody.scale.set(0.95, 1.15, 0.9);
  mBody.position.y = 0.14;
  const mHead = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), mouseMat);
  mHead.position.y = 0.31;
  const mEarL = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), mouseMat);
  mEarL.scale.set(1, 1, 0.35);
  mEarL.position.set(-0.095, 0.39, 0);
  const mEarR = mEarL.clone();
  mEarR.position.x = 0.095;
  mouseGroup.add(mBody, mHead, mEarL, mEarR);
  registerInteractive({ object: mouseGroup, id: 'plush', subId: 'mouse' });
  let mouseHopTimer = 0;

  // ============== GIANT PEPPERMINT CANDY CANES ==============
  interface CandyState {
    mesh: THREE.Group;
    angle: number;
    vel: number;
  }
  const canes: CandyState[] = [];
  const canePositions: [number, number, number][] = [
    [-1.24, 0.02, 0.72],
    [0.14, 0.02, 0.76],
  ];
  const caneWhite = new THREE.MeshStandardMaterial({ color: 0xfbf8f4, roughness: 0.3 });
  const caneRed = new THREE.MeshStandardMaterial({ color: 0xc21e2e, roughness: 0.3 });
  canePositions.forEach(([x, y, z], idx) => {
    const cane = new THREE.Group();
    cane.position.set(x, y, z);
    cane.rotation.z = idx === 0 ? 0.18 : -0.18;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.62, 12), caneWhite);
    shaft.position.y = 0.31;
    cane.add(shaft);
    for (let s = 0; s < 5; s++) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.011, 6, 12), caneRed);
      band.rotation.x = Math.PI / 2 + 0.3;
      band.position.y = 0.1 + s * 0.11;
      cane.add(band);
    }
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 10, 18, Math.PI), caneRed);
    hook.position.set(0.11, 0.62, 0);
    cane.add(hook);
    group.add(cane);
    canes.push({ mesh: cane, angle: cane.rotation.z, vel: 0 });
    registerInteractive({ object: cane, id: 'candycane', subId: `cane-${idx}` });
  });

  return {
    group,
    applyTheme: (theme: WallThemeConfig) => {
      cushionMat.color.setHex(theme.cushionColor);
    },
    petCat: () => {
      catPetTimer = 2.8;
    },
    rockChair: () => {
      rockerVel = 1.65;
    },
    pokePlush: (which) => {
      if (which === 'teddy') teddyHugTimer = 2.2;
      if (which === 'lion') lionShakeTimer = 2.0;
      if (which === 'mouse') mouseHopTimer = 1.8;
    },
    wobbleCandyCane: (index) => {
      const c = canes[index];
      if (c) c.vel = (index === 0 ? 1 : -1) * 4.5;
    },
    update: (elapsed: number, dt: number) => {
      // Cat gentle breathing + pet chin lift & purr heart
      catBody.scale.y = 0.78 + Math.sin(elapsed * 2.1) * 0.025;
      if (catPetTimer > 0) {
        catPetTimer = Math.max(0, catPetTimer - dt);
        catHead.rotation.z = -0.22 + Math.sin(elapsed * 8) * 0.06;
        catHead.position.y = 0.44;
        purrHeart.position.set(-0.22, 0.64 + (2.8 - catPetTimer) * 0.16, 0.08);
        (purrHeart.material as THREE.SpriteMaterial).opacity = Math.sin((catPetTimer / 2.8) * Math.PI) * 0.95;
      } else {
        catHead.rotation.z *= 0.9;
        catHead.position.y += (0.39 - catHead.position.y) * Math.min(1, dt * 6);
        (purrHeart.material as THREE.SpriteMaterial).opacity = 0;
      }

      // Rocking chair spring
      rockerVel += -10 * rockerAngle * dt;
      rockerVel *= Math.exp(-1.5 * dt);
      rockerAngle += rockerVel * dt;
      rockerGroup.rotation.x = rockerAngle * 0.28;

      // Teddy hug arms
      if (teddyHugTimer > 0) {
        teddyHugTimer = Math.max(0, teddyHugTimer - dt);
        const hug = Math.sin((teddyHugTimer / 2.2) * Math.PI);
        teddyArmL.rotation.z = 0.45 + hug * 0.85;
        teddyArmR.rotation.z = -0.45 - hug * 0.85;
      } else {
        teddyArmL.rotation.z = 0.45;
        teddyArmR.rotation.z = -0.45;
      }

      // Lion mane shake
      if (lionShakeTimer > 0) {
        lionShakeTimer = Math.max(0, lionShakeTimer - dt);
        lHead.rotation.y = Math.sin(elapsed * 16) * 0.35;
      } else {
        lHead.rotation.y *= 0.9;
      }

      // Mouse hop
      if (mouseHopTimer > 0) {
        mouseHopTimer = Math.max(0, mouseHopTimer - dt);
        mouseGroup.position.y = 0.02 + Math.abs(Math.sin(elapsed * 12)) * 0.14;
      } else {
        mouseGroup.position.y = 0.02;
      }

      // Candy canes spring wobble
      canes.forEach((c, idx) => {
        const rest = idx === 0 ? 0.18 : -0.18;
        c.vel += -26 * (c.angle - rest) * dt;
        c.vel *= Math.exp(-3.0 * dt);
        c.angle += c.vel * dt;
        c.mesh.rotation.z = c.angle;
      });
    },
  };
}
