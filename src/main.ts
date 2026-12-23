import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { advanceBlowProgress, MicrophoneBlowDetector } from './audio/blowDetector';
import { ChristmasSoundEngine } from './audio/soundEngine';
import { GIFT_CONFIG, WALL_THEMES } from './config/themes';
import { KeepsakeModalController } from './keepsake/modal';
import { buildCompanions } from './scene/companions';
import { buildFairyActor } from './scene/fairyActor';
import { buildRoom, type InteractiveRegistration } from './scene/roomBuilder';
import { buildTabletopProps } from './scene/tabletopProps';
import { buildTreeAndBows } from './scene/treeAndBows';
import './styles/main.css';
import type { FocusTargetId, InteractiveId, WallThemeId } from './types';
import { HudController } from './ui/hud';
import { computeResponsiveCamera, FOCUS_CAMERA_PRESETS } from './ui/viewport';

const canvas = document.getElementById('scene-canvas') as HTMLCanvasElement;
const hudRoot = document.getElementById('hud-root') as HTMLDivElement;

// Cap pixel ratio <= 1.75 for crisp yet cool 60fps mobile GPU performance
const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true, // Enables clean snapshot export
});
renderer.setPixelRatio(pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const scene = new THREE.Scene();
const initialTheme = WALL_THEMES['holly-green'];
scene.background = new THREE.Color(initialTheme.fogColor);
scene.fog = new THREE.FogExp2(initialTheme.fogColor, 0.032);

const initialCam = computeResponsiveCamera(window.innerWidth, window.innerHeight);
const camera = new THREE.PerspectiveCamera(
  initialCam.fov,
  window.innerWidth / Math.max(1, window.innerHeight),
  0.1,
  35,
);
camera.position.set(...initialCam.position);

// Lightweight post-processing bloom matching christmas-parlour's warm glow
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.42,
  0.62,
  0.74,
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// Interactive raycast registry
interface InteractiveEntry {
  object: THREE.Object3D;
  id: InteractiveId;
  subId?: string;
}
const interactiveEntries: InteractiveEntry[] = [];
const registerInteractive = (reg: InteractiveRegistration) => {
  interactiveEntries.push(reg);
};

// Audio & Blow engines
const soundEngine = new ChristmasSoundEngine();
const blowDetector = new MicrophoneBlowDetector();

// Build all scene modules
const room = buildRoom(registerInteractive, initialTheme, pixelRatio);
scene.add(room.group);

const treeAndBows = buildTreeAndBows(registerInteractive, pixelRatio);
scene.add(treeAndBows.group);

let hud!: HudController;
let fairy!: ReturnType<typeof buildFairyActor>;

const onAllCandlesOut = () => {
  soundEngine.playPuffSfx();
  hud.markEggFound('cake');
  hud.updateCakePanel(0, 1, blowDetector.status);
  hud.showToast('✨ 愿望收到啦！看，小精灵从星光里飞出来了～');

  window.setTimeout(() => {
    fairy.summon();
    hud.markEggFound('fairy');
    hud.showFairySubtitle(true, GIFT_CONFIG.fairyDefaultMessage);
    void soundEngine.playFairyVoice(() => {
      fairy.setSpeaking(false, 0);
    }).then((mode) => {
      fairy.setSpeaking(true, 0.35);
      if (mode === 'recording') {
        hud.showToast('🧚 正在播放专属语音悄悄话...');
      }
    });
  }, 550);
};

const tabletop = buildTabletopProps(registerInteractive, onAllCandlesOut);
scene.add(tabletop.group);

fairy = buildFairyActor(tabletop.cakeWorldPos, registerInteractive);
scene.add(fairy.group);

const companions = buildCompanions(registerInteractive, initialTheme);
scene.add(companions.group);

// Camera focus & subtle 2.5D parallax state
let focusTarget: FocusTargetId = 'overview';
const camCurrentPos = new THREE.Vector3(...initialCam.position);
const camCurrentLook = new THREE.Vector3(...initialCam.target);
const camDesiredPos = new THREE.Vector3(...initialCam.position);
const camDesiredLook = new THREE.Vector3(...initialCam.target);
let desiredFov = initialCam.fov;

let parallaxYaw = 0;
let parallaxPitch = 0;
let targetYaw = 0;
let targetPitch = 0;

// Manual fallback blow state (when user holds or taps the blow button)
let manualBlowHolding = false;
let manualBlowProgress = 0;

const setFocus = (target: FocusTargetId) => {
  focusTarget = target;
  if (target === 'overview') {
    const resp = computeResponsiveCamera(window.innerWidth, window.innerHeight);
    camDesiredPos.set(...resp.position);
    camDesiredLook.set(...resp.target);
    desiredFov = resp.fov;
    blowDetector.stop();
    manualBlowHolding = false;
  } else {
    const preset = FOCUS_CAMERA_PRESETS[target];
    camDesiredPos.set(...preset.position);
    camDesiredLook.set(...preset.target);
    desiredFov = preset.fov;
  }
  hud.setFocusTarget(target);
  if (target === 'cake') {
    const lit = tabletop.getLitCandleCount();
    hud.updateCakePanel(lit, lit === 0 ? 1 : manualBlowProgress, blowDetector.status);
    if (lit === 0 && fairy.getState() !== 'hidden') {
      hud.showFairySubtitle(true);
    }
  }
};

// Keepsake modal mounted on document.body so HUD re-renders never detach it
const keepsakeModal = new KeepsakeModalController(document.body, () => {
  if (focusTarget === 'heartbox') setFocus('overview');
});

const triggerReplayFairy = () => {
  soundEngine.unlock();
  if (fairy.getState() === 'hidden') fairy.summon();
  hud.showFairySubtitle(true, GIFT_CONFIG.fairyDefaultMessage);
  fairy.setSpeaking(true, 0.35);
  void soundEngine.playFairyVoice(() => {
    fairy.setSpeaking(false, 0);
  });
};

const handleRelightCandles = () => {
  soundEngine.unlock();
  soundEngine.stopFairyVoice();
  fairy.dismiss();
  tabletop.relightCandles();
  blowDetector.resetProgress();
  manualBlowProgress = 0;
  hud.showFairySubtitle(false);
  hud.setFocusTarget('cake');
  hud.updateCakePanel(5, 0, blowDetector.status);
  soundEngine.playCuteChime(86);
  hud.showToast('🕯️ 5 支许愿蜡烛重新点亮啦，再许一个愿吧～');
};

const handleThemeChange = (id: WallThemeId) => {
  const theme = WALL_THEMES[id];
  room.applyTheme(theme);
  companions.applyTheme(theme);
  scene.background = new THREE.Color(theme.fogColor);
  if (scene.fog instanceof THREE.FogExp2) {
    scene.fog.color.setHex(theme.fogColor);
  }
  hud.showToast(`🎨 已切换墙色：${theme.name}`);
};

const handleTreeBurst = () => {
  soundEngine.unlock();
  treeAndBows.explodeTree();
  soundEngine.playBowBurstSfx();
  hud.markEggFound('tree');
  hud.showToast('🎀 圣诞树炸开啦！漫天粉色蝴蝶结送给 Yunyun ✨');
};

// Initialize HUD
hud = new HudController(hudRoot, {
  onSelectTheme: handleThemeChange,
  onTreeBurst: handleTreeBurst,
  onCycleTreeMode: () => {
    soundEngine.unlock();
    const mode = treeAndBows.cycleLightMode();
    soundEngine.playCuteChime(88);
    const label =
      mode === 'warm-gold' ? '暖金星芒' : mode === 'pink-dream' ? '粉金甜梦' : '复古彩灯';
    hud.showToast(`✨ 树灯已切换：${label}`);
  },
  onFireSlider: (val) => {
    soundEngine.unlock();
    room.setFireIntensity(val);
    soundEngine.setFireLevel(val);
    hud.markEggFound('fireplace');
  },
  onToggleFireSound: () => {
    soundEngine.unlock();
    const playing = soundEngine.toggleFireSound();
    soundEngine.setFireLevel(room.getFireIntensity());
    hud.updateFireUi(room.getFireIntensity(), playing);
    hud.showToast(playing ? '🔥 炉火劈啪声已开启' : '🔇 炉火声已静音');
  },
  onToggleSpeaker: () => {
    soundEngine.unlock();
    const playing = soundEngine.toggleSpeakerMusic();
    tabletop.setSpeakerPlaying(playing);
    hud.updateSpeakerUi(playing, soundEngine.getCurrentSong());
    hud.markEggFound('speaker');
    hud.showToast(
      playing
        ? `📻 正在播放：${soundEngine.getCurrentSong().subtitle}`
        : '📻 复古喇叭已暂停',
    );
  },
  onNextSong: () => {
    soundEngine.unlock();
    const song = soundEngine.nextSong();
    tabletop.setSpeakerPlaying(true);
    hud.updateSpeakerUi(true, song);
    hud.markEggFound('speaker');
    hud.showToast(`🎵 切歌：${song.subtitle}`);
  },
  onFocusCake: () => {
    soundEngine.unlock();
    setFocus('cake');
    hud.showToast('🎂 凑近蛋糕啦！对着手机吹气或点按钮吹灭蜡烛吧');
  },
  onStartMicBlow: () => {
    soundEngine.unlock();
    void blowDetector.start().then((status) => {
      hud.updateCakePanel(tabletop.getLitCandleCount(), manualBlowProgress, status);
      if (status === 'listening') {
        hud.showToast('🎤 对着手机麦克风轻轻吹气吧！');
      } else {
        hud.showToast('✨ 可直接长按或轻点「吹灭」按钮哦～');
      }
    });
  },
  onManualBlowStart: () => {
    soundEngine.unlock();
    manualBlowHolding = true;
  },
  onManualBlowEnd: () => {
    manualBlowHolding = false;
    tabletop.setBlowForce(0);
  },
  onManualBlowTap: () => {
    soundEngine.unlock();
    if (tabletop.getLitCandleCount() <= 0) return;
    soundEngine.playPuffSfx();
    const rem = tabletop.extinguishNextCandle();
    manualBlowProgress = (5 - rem) / 5;
    hud.updateCakePanel(rem, manualBlowProgress, blowDetector.status);
    if (rem > 0) {
      hud.showToast(`💨 吹灭了一支蜡烛！还剩 ${rem} 支～`);
    }
  },
  onRelightCandles: handleRelightCandles,
  onReplayFairyVoice: triggerReplayFairy,
  onCycleWeather: () => {
    soundEngine.unlock();
    const mode = room.cycleWeatherMode();
    soundEngine.playCuteChime(82);
    hud.markEggFound('window');
    const names = {
      'gentle-snow': '静谧小雪',
      blizzard: '浪漫暴风雪',
      aurora: '梦幻圣诞极光',
    };
    hud.showToast(`🌌 窗外天气：${names[mode]}`);
  },
  onSummonSleigh: () => {
    soundEngine.unlock();
    room.summonSleigh();
    soundEngine.playBellSfx();
    hud.markEggFound('sleigh');
    hud.showToast('🦌 圣诞老人的驯鹿雪橇正掠过窗外夜空！');
  },
  onOpenKeepsake: () => {
    soundEngine.unlock();
    tabletop.pulseHeartBox();
    hud.markEggFound('heartbox');
    setFocus('heartbox');
    keepsakeModal.open();
  },
  onReturnOverview: () => setFocus('overview'),
  onTakeSnapshot: () => {
    composer.render();
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `christmas-parlour-${GIFT_CONFIG.recipientName}.png`;
    a.click();
    hud.showToast('📷 圣诞小屋留念照已保存！');
  },
});

// Object tap dispatch
const handleObjectInteraction = (id: InteractiveId, subId?: string) => {
  soundEngine.unlock();
  hud.markEggFound(id);

  switch (id) {
    case 'tree':
      handleTreeBurst();
      break;
    case 'treestar':
      treeAndBows.triggerStarMagic();
      soundEngine.playFairySparkleChime();
      hud.showToast('⭐ 树顶八角星洒下整屋星光魔法！');
      break;
    case 'cake':
      setFocus('cake');
      hud.showToast('🎂 对着手机吹气，或者点按钮吹灭蜡烛许愿吧～');
      break;
    case 'fairy':
      triggerReplayFairy();
      break;
    case 'cinnamoroll':
      tabletop.pokeCinnamoroll();
      soundEngine.playCuteChime(91);
      setFocus('cinnamoroll');
      hud.showToast('🐶 玉桂狗扑扇着大耳朵对 Yunyun 说圣诞快乐！');
      break;
    case 'speaker': {
      const playing = soundEngine.isMusicPlaying()
        ? (soundEngine.nextSong(), true)
        : soundEngine.toggleSpeakerMusic();
      tabletop.setSpeakerPlaying(playing);
      hud.updateSpeakerUi(playing, soundEngine.getCurrentSong());
      setFocus('speaker');
      hud.showToast(`📻 复古喇叭：${soundEngine.getCurrentSong().subtitle}`);
      break;
    }
    case 'fireplace': {
      const next = room.stokeFire();
      soundEngine.setFireLevel(next);
      hud.updateFireUi(next, soundEngine.isFireSoundPlaying());
      soundEngine.playCuteChime(74);
      hud.showToast(`🔥 拨旺了壁炉炉火（${Math.round(next * 100)}%）`);
      break;
    }
    case 'cat':
      companions.petCat();
      soundEngine.playPurrSfx();
      setFocus('cat');
      hud.showToast('🐈 小橘猫舒服地呼噜呼噜抬起下巴～');
      break;
    case 'stocking': {
      const idx = Number(subId?.split('-')[1] ?? 0);
      room.pokeStocking(idx);
      soundEngine.playCuteChime(84 + idx * 2);
      hud.showToast('🧦 圣诞袜晃呀晃，藏着甜甜的糖果惊喜！');
      break;
    }
    case 'gift': {
      const idx = Number(subId?.split('-')[1] ?? 0);
      const open = treeAndBows.toggleGift(idx);
      soundEngine.playCuteChime(open ? 88 : 79);
      const blessings = [
        '🎁 礼物里藏着：岁岁常欢愉！',
        '🎁 礼物里藏着：万事皆胜意！',
        '🎁 礼物里藏着：冬天有人暖手！',
        '🎁 礼物里藏着：永远被偏爱！',
      ];
      hud.showToast(open ? blessings[idx % blessings.length] : '🎁 礼盒轻轻合上了丝带～');
      break;
    }
    case 'window': {
      const mode = room.cycleWeatherMode();
      room.summonSleigh();
      soundEngine.playBellSfx();
      hud.markEggFound('sleigh');
      const label =
        mode === 'aurora' ? '梦幻圣诞极光' : mode === 'blizzard' ? '浪漫暴风雪' : '静谧小雪';
      hud.showToast(`🌌 窗外切换为「${label}」，驯鹿雪橇飞过啦！`);
      break;
    }
    case 'bell':
      room.ringBells();
      soundEngine.playBellSfx();
      hud.showToast('🔔 叮当叮当～平安夜黄铜双铃敲响祝福！');
      break;
    case 'rocker':
      companions.rockChair();
      soundEngine.playCuteChime(81);
      setFocus('rocker');
      hud.showToast('⛄ 格纹摇椅上的小雪人悠闲摇了起来～');
      break;
    case 'plush': {
      const which = (subId as 'teddy' | 'lion' | 'mouse') || 'teddy';
      companions.pokePlush(which);
      soundEngine.playCuteChime(which === 'mouse' ? 93 : 83);
      if (which === 'teddy') {
        setFocus('teddy');
        hud.showToast('🧸 泰迪熊张开双臂要抱抱！');
      } else if (which === 'lion') {
        hud.showToast('🦁 小狮子摇了摇蓬松鬃毛向你问好！');
      } else {
        hud.showToast('🐭 树下的小老鼠欢快地蹦了两下！');
      }
      break;
    }
    case 'mantelCandle': {
      const idx = Number(subId?.split('-')[1] ?? 0);
      const lit = room.toggleMantelCandle(idx);
      if (lit) soundEngine.playCuteChime(86);
      else soundEngine.playPuffSfx();
      hud.showToast(lit ? '🕯️ 壁炉烛台重新燃起暖光' : '💨 壁炉烛台轻轻吹灭了');
      break;
    }
    case 'snowglobe':
      room.shakeSnowGlobe();
      soundEngine.playFairySparkleChime();
      hud.showToast('🔮 水晶球里下起了一场迷你雪花风暴！');
      break;
    case 'candycane': {
      const idx = Number(subId?.split('-')[1] ?? 0);
      companions.wobbleCandyCane(idx);
      soundEngine.playCuteChime(90);
      hud.showToast('🍬 薄荷味拐杖糖摇摇晃晃，甜度满分！');
      break;
    }
    case 'storybook': {
      const open = tabletop.toggleStorybook();
      soundEngine.playCuteChime(open ? 85 : 77);
      setFocus('storybook');
      hud.showToast(open ? '📖 《平安夜的提灯》立体雪国小镇展开啦！' : '📖 轻轻合上了圣诞故事书');
      break;
    }
    case 'heartbox':
      tabletop.pulseHeartBox();
      setFocus('heartbox');
      keepsakeModal.open();
      break;
    default:
      break;
  }
};

// Pointer / touch drag parallax + tap raycasting
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
let pointerDown = false;
let downX = 0;
let downY = 0;
let movedDist = 0;

canvas.addEventListener('pointerdown', (e) => {
  pointerDown = true;
  downX = e.clientX;
  downY = e.clientY;
  movedDist = 0;
});

canvas.addEventListener('pointermove', (e) => {
  const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
  const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;

  if (pointerDown) {
    const dx = e.clientX - downX;
    const dy = e.clientY - downY;
    movedDist += Math.hypot(dx, dy);
    downX = e.clientX;
    downY = e.clientY;
    targetYaw = THREE.MathUtils.clamp(targetYaw - dx * 0.0022, -0.22, 0.22);
    targetPitch = THREE.MathUtils.clamp(targetPitch - dy * 0.0014, -0.09, 0.1);
  } else if (e.pointerType === 'mouse') {
    targetYaw = THREE.MathUtils.clamp(nx * 0.14, -0.18, 0.18);
    targetPitch = THREE.MathUtils.clamp(-ny * 0.07, -0.08, 0.08);
  }
});

canvas.addEventListener('pointerup', (e) => {
  const wasTap = pointerDown && movedDist < 12;
  pointerDown = false;
  if (!wasTap) return;

  const rect = canvas.getBoundingClientRect();
  pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointerNdc, camera);
  const targets = interactiveEntries.map((item) => item.object);
  const hits = raycaster.intersectObjects(targets, true);
  if (hits.length === 0) return;

  const hitObj = hits[0].object;
  const matched = interactiveEntries.find((entry) => {
    let cur: THREE.Object3D | null = hitObj;
    while (cur) {
      if (cur === entry.object) return true;
      cur = cur.parent;
    }
    return false;
  });

  if (matched) {
    handleObjectInteraction(matched.id, matched.subId);
  }
});

// Keyboard shortcuts (Esc to return overview, Space for pink bow burst)
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && focusTarget !== 'overview') {
    setFocus('overview');
  } else if (e.key === ' ' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
    e.preventDefault();
    handleTreeBurst();
  }
});

// Resize handler
const onResize = () => {
  const w = window.innerWidth;
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  if (focusTarget === 'overview') {
    const resp = computeResponsiveCamera(w, h);
    camDesiredPos.set(...resp.position);
    camDesiredLook.set(...resp.target);
    desiredFov = resp.fov;
  }
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  hud.refreshOrientation();
};
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => window.setTimeout(onResize, 120));

// Main animation loop
const clock = new THREE.Clock();

function animate(): void {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

  // Sample microphone or manual hold blow when zoomed on cake
  if (focusTarget === 'cake' && tabletop.getLitCandleCount() > 0) {
    let blowStrength = 0;
    let blowProg = manualBlowProgress;

    if (blowDetector.status === 'listening') {
      const sample = blowDetector.sample(dt, 5);
      blowStrength = Math.max(blowStrength, sample.intensity);
      blowProg = Math.max(blowProg, sample.state.progress);
      const targetRem = 5 - sample.state.candlesExtinguished;
      while (tabletop.getLitCandleCount() > targetRem) {
        soundEngine.playPuffSfx();
        tabletop.extinguishNextCandle();
      }
      if (sample.state.completed) {
        tabletop.extinguishAllCandles();
      }
    }

    if (manualBlowHolding) {
      blowStrength = Math.max(blowStrength, 0.85);
      const next = advanceBlowProgress(manualBlowProgress, 0.9, dt, 5);
      manualBlowProgress = next.progress;
      blowProg = Math.max(blowProg, manualBlowProgress);
      const targetRem = 5 - next.candlesExtinguished;
      while (tabletop.getLitCandleCount() > targetRem) {
        soundEngine.playPuffSfx();
        tabletop.extinguishNextCandle();
      }
      if (next.completed) {
        manualBlowHolding = false;
        tabletop.extinguishAllCandles();
      }
    }

    tabletop.setBlowForce(blowStrength);
    hud.updateCakePanel(tabletop.getLitCandleCount(), blowProg, blowDetector.status);
  }

  // Update fairy lip-sync from audio analyser
  if (soundEngine.isFairySpeaking()) {
    fairy.setSpeaking(true, soundEngine.getVoiceAmplitude());
  }

  // Update all 3D modules
  room.update(elapsed, dt);
  treeAndBows.update(elapsed, dt);
  tabletop.update(elapsed, dt);
  fairy.update(elapsed, dt);
  companions.update(elapsed, dt);

  // Smooth camera transition + gentle 2.5D parallax offset
  const damp = Math.min(1, dt * 4.8);
  parallaxYaw += (targetYaw - parallaxYaw) * damp;
  parallaxPitch += (targetPitch - parallaxPitch) * damp;
  const parallaxScale = focusTarget === 'overview' ? 1 : 0.24;

  const goalPos = camDesiredPos.clone();
  goalPos.x += parallaxYaw * 1.15 * parallaxScale;
  goalPos.y += parallaxPitch * 0.65 * parallaxScale;

  camCurrentPos.lerp(goalPos, damp);
  camCurrentLook.lerp(camDesiredLook, damp);
  camera.position.copy(camCurrentPos);
  camera.lookAt(camCurrentLook);

  if (Math.abs(camera.fov - desiredFov) > 0.05) {
    camera.fov += (desiredFov - camera.fov) * damp;
    camera.updateProjectionMatrix();
  }

  composer.render();
}

// Gentle welcome toast
hud.showToast('🎄 欢迎来到送给 Yunyun 的圣诞小屋！点击任意物品试试吧～');
animate();
