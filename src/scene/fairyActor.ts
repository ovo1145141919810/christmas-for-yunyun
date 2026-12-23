import * as THREE from 'three';
import type { InteractiveRegistration } from './roomBuilder';
import { createSoftCircleTexture } from './textures';

export type FairyState = 'hidden' | 'entering' | 'speaking' | 'idle';

export interface FairyController {
  group: THREE.Group;
  summon: () => void;
  dismiss: () => void;
  setSpeaking: (speaking: boolean, amplitude?: number) => void;
  getState: () => FairyState;
  update: (elapsed: number, dt: number) => void;
}

/**
 * Cute glowing 3D Christmas Fairy (圣诞发光小仙女) who emerges above the cake
 * when all candles are blown out and speaks the user's voice recording with live lip-sync.
 */
export function buildFairyActor(
  anchorPosition: THREE.Vector3,
  registerInteractive: (reg: InteractiveRegistration) => void,
): FairyController {
  const group = new THREE.Group();
  group.position.copy(anchorPosition).add(new THREE.Vector3(0.06, 0.24, 0.06));
  group.visible = false;

  const fairyRoot = new THREE.Group();
  group.add(fairyRoot);

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xffe4d0,
    roughness: 0.65,
    emissive: 0x381c12,
    emissiveIntensity: 0.06,
  });
  const dressMat = new THREE.MeshStandardMaterial({
    color: 0xe85d87,
    emissive: 0x4a1026,
    emissiveIntensity: 0.14,
    roughness: 0.48,
  });
  const furTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf7efe8,
    emissive: 0x221a1c,
    emissiveIntensity: 0.04,
    roughness: 0.88,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x7d492e,
    roughness: 0.6,
  });
  const goldGlowMat = new THREE.MeshStandardMaterial({
    color: 0xf5d27a,
    emissive: 0xc28f2e,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.65,
  });
  const wingMat = new THREE.MeshPhysicalMaterial({
    color: 0xffc6e6,
    emissive: 0xd97bb2,
    emissiveIntensity: 0.26,
    transparent: true,
    opacity: 0.68,
    roughness: 0.18,
    side: THREE.DoubleSide,
  });

  // Cute flared Christmas fairy dress
  const dress = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.21, 18), dressMat);
  dress.position.y = -0.02;
  fairyRoot.add(dress);

  const hemTrim = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.022, 8, 22), furTrimMat);
  hemTrim.rotation.x = Math.PI / 2;
  hemTrim.position.y = -0.12;
  fairyRoot.add(hemTrim);

  const collarTrim = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.016, 8, 16), furTrimMat);
  collarTrim.rotation.x = Math.PI / 2;
  collarTrim.position.y = 0.075;
  fairyRoot.add(collarTrim);

  // Tiny legs
  const legGeo = new THREE.CapsuleGeometry(0.018, 0.055, 6, 8);
  const leftLeg = new THREE.Mesh(legGeo, skinMat);
  leftLeg.position.set(-0.032, -0.16, 0);
  const rightLeg = new THREE.Mesh(legGeo, skinMat);
  rightLeg.position.set(0.032, -0.16, 0);
  fairyRoot.add(leftLeg, rightLeg);

  // Cute arms + glowing star magic wand in right hand
  const armGeo = new THREE.CapsuleGeometry(0.017, 0.07, 6, 8);
  const leftArm = new THREE.Mesh(armGeo, skinMat);
  leftArm.position.set(-0.088, 0.03, 0.02);
  leftArm.rotation.z = 0.55;
  fairyRoot.add(leftArm);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.068, 0.055, 0.01);
  const rightArm = new THREE.Mesh(armGeo, skinMat);
  rightArm.position.set(0.032, -0.01, 0.025);
  rightArm.rotation.z = -0.78;
  const wandStick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.006, 0.16, 8),
    goldGlowMat,
  );
  wandStick.position.set(0.09, 0.04, 0.06);
  wandStick.rotation.z = -0.45;
  const wandStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), goldGlowMat);
  wandStar.position.set(0.125, 0.11, 0.06);
  rightArmPivot.add(rightArm, wandStick, wandStar);
  fairyRoot.add(rightArmPivot);

  // Chibi head + hair + sparkly eyes + rosy cheeks + animated speaking mouth!
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.175, 0);
  fairyRoot.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 22, 18), skinMat);
  head.scale.set(1.04, 0.96, 0.96);
  headGroup.add(head);

  // Hair cap & cute twin side buns
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.106, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat,
  );
  hairCap.position.set(0, 0.012, -0.012);
  const bunL = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), hairMat);
  bunL.position.set(-0.095, 0.055, -0.015);
  const bunR = bunL.clone();
  bunR.position.x = 0.095;
  headGroup.add(hairCap, bunL, bunR);

  // Tiny pink bow hairclip + floating golden fairy halo
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.008, 8, 22), goldGlowMat);
  halo.rotation.x = Math.PI / 2 - 0.15;
  halo.position.set(0, 0.138, -0.01);
  headGroup.add(halo);

  // Sparkling big chibi eyes
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x261714 });
  const eyeShineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 10), eyeMat);
    eye.scale.set(0.85, 1.15, 0.55);
    eye.position.set(sx * 0.036, 0.004, 0.088);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), eyeShineMat);
    shine.position.set(sx * 0.032, 0.011, 0.098);
    const cheek = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffa6c2, transparent: true, opacity: 0.72 }),
    );
    cheek.scale.set(1.2, 0.68, 0.35);
    cheek.position.set(sx * 0.056, -0.018, 0.082);
    headGroup.add(eye, shine, cheek);
  }

  // Animated speaking mouth (opens & closes smoothly synced to voice amplitude!)
  const mouth = new THREE.Mesh(
    new THREE.SphereGeometry(0.018, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xd94b6b }),
  );
  mouth.scale.set(1.05, 0.25, 0.4);
  mouth.position.set(0, -0.032, 0.092);
  headGroup.add(mouth);

  // Translucent fluttering butterfly wings (upper & lower lobes)
  const createWingPivot = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.03, 0.045, -0.06);

    const upperShape = new THREE.Shape();
    upperShape.moveTo(0, 0);
    upperShape.bezierCurveTo(side * 0.09, 0.14, side * 0.24, 0.15, side * 0.22, 0.02);
    upperShape.bezierCurveTo(side * 0.2, -0.05, side * 0.08, -0.04, 0, -0.02);

    const lowerShape = new THREE.Shape();
    lowerShape.moveTo(0, -0.02);
    lowerShape.bezierCurveTo(side * 0.12, -0.03, side * 0.17, -0.13, side * 0.09, -0.16);
    lowerShape.bezierCurveTo(side * 0.03, -0.17, side * 0.01, -0.08, 0, -0.04);

    const upperWing = new THREE.Mesh(new THREE.ShapeGeometry(upperShape), wingMat);
    const lowerWing = new THREE.Mesh(new THREE.ShapeGeometry(lowerShape), wingMat);
    pivot.add(upperWing, lowerWing);
    return pivot;
  };
  const leftWingPivot = createWingPivot(-1);
  const rightWingPivot = createWingPivot(1);
  fairyRoot.add(leftWingPivot, rightWingPivot);

  // Warm magical fairy aura light
  const fairyLight = new THREE.PointLight(0xffc2df, 0, 2.8, 1.8);
  fairyLight.position.set(0, 0.08, 0.15);
  fairyRoot.add(fairyLight);

  // Orbiting fairy stardust particles
  const dustCount = 28;
  const dustPos = new Float32Array(dustCount * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xffe4f2,
    map: createSoftCircleTexture(),
    size: 0.055,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fairyDust = new THREE.Points(dustGeo, dustMat);
  fairyRoot.add(fairyDust);

  // Tap hitbox on fairy (clicking replays voice!)
  const fairyHitbox = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  fairyHitbox.position.y = 0.04;
  fairyRoot.add(fairyHitbox);
  registerInteractive({ object: fairyHitbox, id: 'fairy' });

  // State
  let state: FairyState = 'hidden';
  let appearProgress = 0;
  let speaking = false;
  let smoothAmp = 0;
  let targetAmp = 0;

  return {
    group,
    summon: () => {
      group.visible = true;
      state = 'entering';
      appearProgress = 0;
    },
    dismiss: () => {
      state = 'hidden';
      speaking = false;
      targetAmp = 0;
      group.visible = false;
      fairyLight.intensity = 0;
    },
    setSpeaking: (isSpeaking: boolean, amplitude = 0) => {
      speaking = isSpeaking;
      targetAmp = isSpeaking ? THREE.MathUtils.clamp(amplitude, 0, 1) : 0;
      if (state !== 'hidden' && state !== 'entering') {
        state = isSpeaking ? 'speaking' : 'idle';
      }
    },
    getState: () => state,
    update: (elapsed: number, dt: number) => {
      if (state === 'hidden') return;

      if (state === 'entering') {
        appearProgress = Math.min(1, appearProgress + dt * 1.15);
        const eased = 1 - Math.pow(1 - appearProgress, 3);
        fairyRoot.scale.setScalar(0.05 + eased * 0.95);
        fairyRoot.position.y = (1 - eased) * -0.26;
        fairyRoot.rotation.y = (1 - eased) * Math.PI * 2;
        if (appearProgress >= 1) {
          state = speaking ? 'speaking' : 'idle';
          fairyRoot.rotation.y = 0;
        }
      } else {
        fairyRoot.scale.setScalar(1);
        fairyRoot.position.y = Math.sin(elapsed * 2.8) * 0.045;
        fairyRoot.rotation.y = Math.sin(elapsed * 1.3) * 0.14;
      }

      // Smooth audio amplitude for expressive lip-sync & wand wave!
      const synthLip = speaking && targetAmp < 0.05 ? 0.35 + Math.abs(Math.sin(elapsed * 13.5)) * 0.55 : targetAmp;
      smoothAmp += (synthLip - smoothAmp) * Math.min(1, dt * 18);

      // Mouth opens & closes cleanly to the voice envelope
      mouth.scale.y = 0.22 + smoothAmp * 1.15;
      mouth.scale.x = 1.02 - smoothAmp * 0.15;

      // Wings flutter faster and glow brighter when speaking
      const wingSpeed = speaking ? 24 : 15;
      const wingAngle = 0.25 + Math.sin(elapsed * wingSpeed) * (speaking ? 0.42 : 0.3);
      leftWingPivot.rotation.y = wingAngle;
      rightWingPivot.rotation.y = -wingAngle;
      wingMat.emissiveIntensity = 0.24 + smoothAmp * 0.24;

      // Gentle wand gesture when speaking
      rightArmPivot.rotation.z = speaking ? Math.sin(elapsed * 6.5) * 0.25 : Math.sin(elapsed * 2) * 0.08;
      fairyLight.intensity = (state === 'entering' ? appearProgress : 1) * (0.48 + smoothAmp * 0.32);

      // Orbiting fairy stardust
      const dAttr = dustGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < dustCount; i++) {
        const a = elapsed * (1.2 + (i % 3) * 0.35) + (i / dustCount) * Math.PI * 2;
        const r = 0.18 + (i % 5) * 0.045 + smoothAmp * 0.05;
        dAttr.setXYZ(
          i,
          Math.cos(a) * r,
          -0.12 + ((i / dustCount) * 0.46 + Math.sin(elapsed * 2 + i) * 0.04),
          Math.sin(a) * r,
        );
      }
      dAttr.needsUpdate = true;
    },
  };
}
