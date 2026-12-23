import { advanceBlowProgress, MicrophoneBlowDetector } from './audio/blowDetector';
import { ChristmasSoundEngine } from './audio/soundEngine';
import { GIFT_CONFIG, WALL_THEMES } from './config/themes';
import { KeepsakeModalController } from './keepsake/modal';
import { ParlourStage25D } from './scene/parlourStage';
import { findHotspotAt } from './scene/stageHotspots';
import './styles/main.css';
import type { FocusTargetId, InteractiveId, WallThemeId } from './types';
import { HudController } from './ui/hud';

const stagePlane = document.getElementById('stage-plane') as HTMLDivElement;
const canvas = document.getElementById('scene-canvas') as HTMLCanvasElement;
const hudRoot = document.getElementById('hud-root') as HTMLDivElement;

const soundEngine = new ChristmasSoundEngine();
const blowDetector = new MicrophoneBlowDetector();

let hud!: HudController;

const onAllCandlesOut = () => {
  soundEngine.playPuffSfx();
  hud.markEggFound('cake');
  hud.updateCakePanel(0, 1, blowDetector.status);
  hud.showToast('✨ 蜡烛全部吹灭啦！动漫男生小精灵带着悄悄话飞出来了～');

  window.setTimeout(() => {
    stage.summonFairy();
    hud.markEggFound('fairy');
    hud.showFairySubtitle(true, GIFT_CONFIG.fairyDefaultMessage);
    stage.setFairySpeaking(true, 0.35);
    void soundEngine
      .playFairyVoice(() => {
        stage.setFairySpeaking(false, 0);
      })
      .then((mode) => {
        if (mode === 'recording') {
          hud.showToast('🎙️ 小精灵正在为你播放专属语音悄悄话...');
        }
      });
  }, 500);
};

const stage = new ParlourStage25D(stagePlane, canvas, {
  onAllCandlesExtinguished: onAllCandlesOut,
});

// Manual blow fallback state
let manualBlowHolding = false;
let manualBlowProgress = 0;

const setFocus = (target: FocusTargetId) => {
  stage.setFocusTarget(target);
  if (target === 'overview') {
    blowDetector.stop();
    manualBlowHolding = false;
  }
  hud.setFocusTarget(target);
  if (target === 'cake') {
    const lit = stage.getLitCandleCount();
    hud.updateCakePanel(lit, lit === 0 ? 1 : manualBlowProgress, blowDetector.status);
    if (lit === 0 && stage.isFairyActive()) {
      hud.showFairySubtitle(true);
    }
  }
};

// Keepsake modal mounted on document.body so HUD re-renders never detach it
const keepsakeModal = new KeepsakeModalController(document.body, () => {
  if (stage.getFocusTarget() === 'heartbox') setFocus('overview');
});

const triggerReplayFairy = () => {
  soundEngine.unlock();
  if (!stage.isFairyActive()) stage.summonFairy();
  hud.showFairySubtitle(true, GIFT_CONFIG.fairyDefaultMessage);
  stage.setFairySpeaking(true, 0.35);
  void soundEngine.playFairyVoice(() => {
    stage.setFairySpeaking(false, 0);
  });
};

const handleRelightCandles = () => {
  soundEngine.unlock();
  soundEngine.stopFairyVoice();
  stage.relightCandles();
  blowDetector.resetProgress();
  manualBlowProgress = 0;
  hud.showFairySubtitle(false);
  hud.setFocusTarget('cake');
  hud.updateCakePanel(5, 0, blowDetector.status);
  soundEngine.playCuteChime(86);
  hud.showToast('🕯️ 5 支许愿蜡烛重新点亮啦，再许一个愿吧～');
};

const handleThemeChange = (id: WallThemeId) => {
  stage.setTheme(id);
  hud.showToast(`🎨 已切换氛围：${WALL_THEMES[id].name}`);
};

const handleTreeBurst = () => {
  soundEngine.unlock();
  stage.explodeTree();
  soundEngine.playBowBurstSfx();
  hud.markEggFound('tree');
  hud.showToast('🎀 圣诞树炸开啦！漫天粉色丝绸蝴蝶结送给 Yunyun ✨');
};

hud = new HudController(hudRoot, {
  onSelectTheme: handleThemeChange,
  onTreeBurst: handleTreeBurst,
  onCycleTreeMode: () => {
    soundEngine.unlock();
    const mode = stage.cycleTreeLightMode();
    soundEngine.playCuteChime(88);
    const label =
      mode === 'warm-gold' ? '暖金星芒' : mode === 'pink-dream' ? '粉金甜梦' : '复古彩灯';
    hud.showToast(`✨ 树灯已切换：${label}`);
  },
  onFireSlider: (val) => {
    soundEngine.unlock();
    stage.setFireIntensity(val);
    soundEngine.setFireLevel(val);
    hud.markEggFound('fireplace');
  },
  onToggleFireSound: () => {
    soundEngine.unlock();
    const playing = soundEngine.toggleFireSound();
    soundEngine.setFireLevel(stage.getFireIntensity());
    hud.updateFireUi(stage.getFireIntensity(), playing);
    hud.showToast(playing ? '🔥 炉火劈啪声已开启' : '🔇 炉火声已静音');
  },
  onToggleSpeaker: () => {
    soundEngine.unlock();
    const playing = soundEngine.toggleSpeakerMusic();
    stage.setSpeakerPlaying(playing);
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
    stage.setSpeakerPlaying(true);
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
      hud.updateCakePanel(stage.getLitCandleCount(), manualBlowProgress, status);
      if (status === 'listening') {
        hud.showToast('🎤 对着手机底部麦克风轻轻吹气吧！');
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
    stage.setBlowForce(0);
  },
  onManualBlowTap: () => {
    soundEngine.unlock();
    if (stage.getLitCandleCount() <= 0) return;
    soundEngine.playPuffSfx();
    const rem = stage.extinguishNextCandle();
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
    const mode = stage.cycleWeatherMode();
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
    stage.summonSleigh();
    soundEngine.playBellSfx();
    hud.markEggFound('sleigh');
    hud.showToast('🦌 圣诞老人的驯鹿雪橇正掠过窗外夜空！');
  },
  onOpenKeepsake: () => {
    soundEngine.unlock();
    stage.pulseHeartBox();
    hud.markEggFound('heartbox');
    setFocus('heartbox');
    keepsakeModal.open();
  },
  onReturnOverview: () => setFocus('overview'),
  onTakeSnapshot: () => {
    const a = document.createElement('a');
    a.href = stage.exportSnapshotDataUrl();
    a.download = `christmas-parlour-${GIFT_CONFIG.recipientName}.png`;
    a.click();
    hud.showToast('📷 圣诞小屋高清留念照已保存！');
  },
});

// Dispatch tap interactions on all 20 scene hotspots
const handleObjectInteraction = (id: InteractiveId, subId?: string) => {
  soundEngine.unlock();
  hud.markEggFound(id);

  switch (id) {
    case 'tree':
      handleTreeBurst();
      break;
    case 'treestar':
      stage.triggerStarMagic();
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
      stage.pokeCinnamoroll();
      soundEngine.playCuteChime(91);
      setFocus('cinnamoroll');
      hud.showToast('🐶 玉桂狗晃着大耳朵对 Yunyun 说圣诞快乐！');
      break;
    case 'speaker': {
      const playing = soundEngine.isMusicPlaying()
        ? (soundEngine.nextSong(), true)
        : soundEngine.toggleSpeakerMusic();
      stage.setSpeakerPlaying(playing);
      hud.updateSpeakerUi(playing, soundEngine.getCurrentSong());
      setFocus('speaker');
      hud.showToast(`📻 复古喇叭：${soundEngine.getCurrentSong().subtitle}`);
      break;
    }
    case 'fireplace': {
      const next = stage.stokeFire();
      soundEngine.setFireLevel(next);
      hud.updateFireUi(next, soundEngine.isFireSoundPlaying());
      soundEngine.playCuteChime(74);
      hud.showToast(`🔥 拨旺了壁炉炉火（${Math.round(next * 100)}%）`);
      break;
    }
    case 'cat':
      stage.petCat();
      soundEngine.playPurrSfx();
      setFocus('cat');
      hud.showToast('🐈 小橘猫舒服地呼噜呼噜，发出甜甜的暖光～');
      break;
    case 'stocking': {
      const idx = Number(subId?.split('-')[1] ?? 0);
      stage.pokeStocking(idx);
      soundEngine.playCuteChime(84 + idx * 2);
      hud.showToast('🧦 圣诞袜蹦出亮晶晶的糖果与祝福！');
      break;
    }
    case 'gift': {
      const idx = Number(subId?.split('-')[1] ?? 0);
      stage.pokeGift(idx);
      soundEngine.playCuteChime(88);
      const blessings = [
        '🎁 礼物里藏着：岁岁常欢愉，万事皆胜意！',
        '🎁 礼物里藏着：每个冬天都有人陪你暖手！',
      ];
      hud.showToast(blessings[idx % blessings.length]);
      break;
    }
    case 'window': {
      const mode = stage.cycleWeatherMode();
      stage.summonSleigh();
      soundEngine.playBellSfx();
      hud.markEggFound('sleigh');
      const label =
        mode === 'aurora' ? '梦幻圣诞极光' : mode === 'blizzard' ? '浪漫暴风雪' : '静谧小雪';
      hud.showToast(`🌌 窗外切换为「${label}」，驯鹿雪橇飞过啦！`);
      break;
    }
    case 'bell':
      stage.ringBells();
      soundEngine.playBellSfx();
      hud.showToast('🔔 叮当叮当～窗檐黄铜双铃敲响平安夜祝福！');
      break;
    case 'rocker':
      stage.rockChair();
      soundEngine.playCuteChime(81);
      setFocus('rocker');
      hud.showToast('⛄ 格纹摇椅上的小雪人微笑着向你挥手～');
      break;
    case 'plush': {
      const which = (subId as 'teddy' | 'lion' | 'mouse') || 'teddy';
      stage.pokePlush(which);
      soundEngine.playCuteChime(which === 'mouse' ? 93 : 83);
      if (which === 'teddy') {
        setFocus('teddy');
        hud.showToast('🧸 泰迪熊张开双臂要给 Yunyun 一个大抱抱！');
      } else if (which === 'lion') {
        hud.showToast('🦁 小狮子抖抖毛茸茸的鬃毛向你打招呼！');
      } else {
        hud.showToast('🐭 圣诞树下的小老鼠探头送来平安夜问候！');
      }
      break;
    }
    case 'mantelCandle': {
      const idx = Number(subId?.split('-')[1] ?? 0);
      const lit = stage.toggleMantelCandle(idx);
      if (lit) soundEngine.playCuteChime(86);
      else soundEngine.playPuffSfx();
      hud.showToast(lit ? '🕯️ 壁炉烛台重新燃起温暖摇曳的火光' : '💨 轻轻吹灭了壁炉上的黄铜烛台');
      break;
    }
    case 'snowglobe':
      stage.shakeSnowGlobe();
      soundEngine.playFairySparkleChime();
      hud.showToast('🔮 玻璃水晶球里下起了一场梦幻迷你雪花风暴！');
      break;
    case 'candycane': {
      const idx = Number(subId?.split('-')[1] ?? 0);
      stage.wobbleCandyCane(idx);
      soundEngine.playCuteChime(90);
      hud.showToast('🍬 薄荷拐杖糖闪出甜滋滋的圣诞星光！');
      break;
    }
    case 'storybook':
      stage.pokeStorybook();
      soundEngine.playCuteChime(85);
      setFocus('storybook');
      hud.showToast('📖 翻开《平安夜的提灯》，漫天星光从书页里浮了出来～');
      break;
    case 'heartbox':
      stage.pulseHeartBox();
      setFocus('heartbox');
      keepsakeModal.open();
      break;
    default:
      break;
  }
};

// Pointer / touch drag 2.5D parallax & crisp tap hit-testing
let pointerDown = false;
let downX = 0;
let downY = 0;
let movedDist = 0;
let dragPx = 0;
let dragPy = 0;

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
    dragPx = Math.max(-1, Math.min(1, dragPx + dx * 0.005));
    dragPy = Math.max(-1, Math.min(1, dragPy + dy * 0.005));
    stage.setParallax(dragPx, dragPy);
  } else if (e.pointerType === 'mouse') {
    stage.setParallax(nx * 0.65, ny * 0.55);
  }
});

canvas.addEventListener('pointerup', (e) => {
  const wasTap = pointerDown && movedDist < 12;
  pointerDown = false;
  if (!wasTap) return;

  const coord = stage.clientToNormalized(e.clientX, e.clientY);
  if (!coord) return;
  const hit = findHotspotAt(coord.nx, coord.ny, stage.isFairyActive());
  if (hit) {
    handleObjectInteraction(hit.id, hit.subId);
  }
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && stage.getFocusTarget() !== 'overview') {
    setFocus('overview');
  } else if (
    e.key === ' ' &&
    document.activeElement?.tagName !== 'INPUT' &&
    document.activeElement?.tagName !== 'TEXTAREA'
  ) {
    e.preventDefault();
    handleTreeBurst();
  }
});

window.addEventListener('resize', () => hud.refreshOrientation());
window.addEventListener('orientationchange', () => window.setTimeout(() => hud.refreshOrientation(), 120));

// Main 60fps animation loop
let lastTs = performance.now();
const startTs = lastTs;

function animate(now: number): void {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTs) / 1000, 0.05);
  const elapsed = (now - startTs) / 1000;
  lastTs = now;

  // Sample microphone or manual hold blow when zoomed on cake
  if (stage.getFocusTarget() === 'cake' && stage.getLitCandleCount() > 0) {
    let blowStrength = 0;
    let blowProg = manualBlowProgress;

    if (blowDetector.status === 'listening') {
      const sample = blowDetector.sample(dt, 5);
      blowStrength = Math.max(blowStrength, sample.intensity);
      blowProg = Math.max(blowProg, sample.state.progress);
      const targetRem = 5 - sample.state.candlesExtinguished;
      while (stage.getLitCandleCount() > targetRem) {
        soundEngine.playPuffSfx();
        stage.extinguishNextCandle();
      }
      if (sample.state.completed) {
        stage.extinguishAllCandles();
      }
    }

    if (manualBlowHolding) {
      blowStrength = Math.max(blowStrength, 0.88);
      const next = advanceBlowProgress(manualBlowProgress, 0.9, dt, 5);
      manualBlowProgress = next.progress;
      blowProg = Math.max(blowProg, manualBlowProgress);
      const targetRem = 5 - next.candlesExtinguished;
      while (stage.getLitCandleCount() > targetRem) {
        soundEngine.playPuffSfx();
        stage.extinguishNextCandle();
      }
      if (next.completed) {
        manualBlowHolding = false;
        stage.extinguishAllCandles();
      }
    }

    stage.setBlowForce(blowStrength);
    hud.updateCakePanel(stage.getLitCandleCount(), blowProg, blowDetector.status);
  }

  // Real-time voice amplitude sync for anime-boy elf aura & speech motion
  if (soundEngine.isFairySpeaking()) {
    stage.setFairySpeaking(true, soundEngine.getVoiceAmplitude());
  }

  stage.update(elapsed, dt);
}

hud.showToast('🎄 欢迎来到送给 Yunyun 的圣诞小屋！点圣诞树、蛋糕、玉桂狗和喇叭试试吧～');
requestAnimationFrame(animate);
