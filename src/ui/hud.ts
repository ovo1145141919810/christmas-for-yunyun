import type { BlowDetectorStatus } from '../audio/blowDetector';
import { EGG_DEFINITIONS, GIFT_CONFIG, WALL_THEME_LIST } from '../config/themes';
import type { FocusTargetId, InteractiveId, SongEntry, WallThemeId } from '../types';
import { shouldShowPortraitHint } from './viewport';

export interface HudCallbacks {
  onSelectTheme: (id: WallThemeId) => void;
  onTreeBurst: () => void;
  onCycleTreeMode: () => void;
  onFireSlider: (val: number) => void;
  onToggleFireSound: () => void;
  onToggleSpeaker: () => void;
  onNextSong: () => void;
  onFocusCake: () => void;
  onStartMicBlow: () => void;
  onManualBlowStart: () => void;
  onManualBlowEnd: () => void;
  onManualBlowTap: () => void;
  onRelightCandles: () => void;
  onReplayFairyVoice: () => void;
  onCycleWeather: () => void;
  onSummonSleigh: () => void;
  onOpenKeepsake: () => void;
  onReturnOverview: () => void;
  onTakeSnapshot: () => void;
}

export class HudController {
  private root: HTMLElement;
  private toastEl!: HTMLDivElement;
  private toastTimer: number | null = null;
  private backBtn!: HTMLButtonElement;
  private cakeOverlay!: HTMLDivElement;
  private cakeStatusEl!: HTMLDivElement;
  private blowFillEl!: HTMLDivElement;
  private micBtn!: HTMLButtonElement;
  private manualBlowBtn!: HTMLButtonElement;
  private relightBtn!: HTMLButtonElement;
  private fairySubEl!: HTMLDivElement;
  private fairySubBodyEl!: HTMLDivElement;
  private eggDrawerEl!: HTMLDivElement;
  private eggListEl!: HTMLDivElement;
  private eggCountBtn!: HTMLButtonElement;
  private speakerBtn!: HTMLButtonElement;
  private fireSoundBtn!: HTMLButtonElement;
  private fireSlider!: HTMLInputElement;
  private fireValEl!: HTMLSpanElement;
  private portraitGuide!: HTMLDivElement;
  private wallpaperExitBtn!: HTMLButtonElement;
  private clockEl!: HTMLDivElement;
  private dateEl!: HTMLDivElement;
  private foundEggs = new Set<InteractiveId>();
  private portraitDismissed = false;
  private wallpaperMode = false;

  constructor(root: HTMLElement, private callbacks: HudCallbacks) {
    this.root = root;
    this.render();
    this.updateClock();
    window.setInterval(() => this.updateClock(), 15000);
    this.refreshOrientation();
  }

  private render(): void {
    const swatches = WALL_THEME_LIST.map(
      (t, i) =>
        `<button class="swatch-btn ${i === 0 ? 'active' : ''}" data-theme="${t.id}" title="${t.name}" style="background:${t.swatch}" type="button"></button>`,
    ).join('');

    this.root.innerHTML = `
      <div class="top-left-bar">
        <div class="top-date" id="hud-date"></div>
        <div class="top-clock" id="hud-clock"></div>
        <div class="top-title">🎀 ${GIFT_CONFIG.pageTitle}</div>
      </div>

      <div class="top-right-bar hud-interactive">
        <button class="back-overview-btn hidden" id="btn-back-overview" type="button">↩ 返回全景</button>
        <div class="theme-pill" aria-label="墙面配色">
          <span>墙色</span>
          ${swatches}
        </div>
      </div>

      <div class="hud-toast" id="hud-toast"></div>

      <div class="cake-overlay hud-interactive hidden" id="cake-overlay">
        <div class="cake-overlay-head">
          <span>🎂 许愿吹蜡烛</span>
          <span id="cake-lit-badge">5 支亮着</span>
        </div>
        <div class="cake-status-text" id="cake-status-text">点击下方开启麦克风，对着手机轻轻吹气灭蜡烛吧～</div>
        <div class="blow-meter-track"><div class="blow-meter-fill" id="blow-meter-fill"></div></div>
        <div class="cake-btn-row">
          <button class="action-chip" id="btn-mic-blow" type="button">🎤 对着吹气</button>
          <button class="action-chip pink" id="btn-manual-blow" type="button">✨ 长按/轻点吹灭</button>
          <button class="action-chip hidden" id="btn-relight" type="button">🕯️ 重新点亮</button>
        </div>
      </div>

      <div class="fairy-subtitle hud-interactive hidden" id="fairy-subtitle">
        <div class="fairy-subtitle-head">
          <span>🧚 小精灵带来的悄悄话</span>
          <span>Merry Christmas</span>
        </div>
        <div class="fairy-subtitle-body" id="fairy-subtitle-body">${GIFT_CONFIG.fairyDefaultMessage}</div>
        <div class="fairy-subtitle-actions">
          <button class="action-chip pink" id="btn-fairy-replay" type="button">🔊 再听一遍</button>
          <button class="action-chip" id="btn-fairy-relight" type="button">🕯️ 重新点亮蜡烛</button>
        </div>
      </div>

      <div class="egg-drawer hud-interactive hidden" id="egg-drawer">
        <div class="egg-drawer-head">
          <span>🎁 小屋互动彩蛋</span>
          <span id="egg-drawer-count">0 / ${EGG_DEFINITIONS.length}</span>
        </div>
        <div class="egg-list" id="egg-list"></div>
      </div>

      <div class="bottom-dock hud-interactive" id="bottom-dock">
        <button class="dock-btn active" id="btn-tree-burst" type="button">🎀 蝴蝶结</button>
        <button class="dock-btn" id="btn-tree-mode" type="button">✨ 树灯</button>
        <button class="dock-btn" id="btn-cake" type="button">🎂 吹蜡烛</button>
        <button class="dock-btn" id="btn-speaker" type="button">📻 圣诞歌</button>
        <button class="dock-btn" id="btn-next-song" type="button" title="切换下一首圣诞歌">⏭</button>
        <div class="dock-slider-wrap" title="壁炉炉火">
          <span>🔥</span>
          <input id="fire-slider" type="range" min="0" max="100" value="72" />
          <span id="fire-val">72%</span>
        </div>
        <button class="dock-btn" id="btn-fire-sound" type="button" title="炉火劈啪声">🔊</button>
        <button class="dock-btn" id="btn-weather" type="button">🌌 极光</button>
        <button class="dock-btn" id="btn-sleigh" type="button">🦌 雪橇</button>
        <button class="dock-btn" id="btn-keepsake" type="button">💌 信盒</button>
        <button class="dock-btn" id="btn-eggs" type="button">🎁 0/${EGG_DEFINITIONS.length}</button>
        <button class="dock-btn" id="btn-snap" type="button" title="拍照留念">📷</button>
        <button class="dock-btn" id="btn-wallpaper" type="button" title="纯净画面">🖼️</button>
      </div>

      <button class="wallpaper-exit-pill hud-interactive hidden" id="btn-exit-wallpaper" type="button">显示控制栏</button>

      <div class="portrait-guide hud-interactive hidden" id="portrait-guide">
        <div class="portrait-phone-icon"></div>
        <h2>横屏打开圣诞小屋更浪漫 ✨</h2>
        <p>请把手机横向旋转，就能一次看到圣诞树、壁炉、极光窗和桌上的玉桂狗与蜡烛蛋糕啦～</p>
        <button class="action-chip pink" id="btn-dismiss-portrait" type="button">先竖屏逛逛</button>
      </div>
    `;

    this.toastEl = this.root.querySelector('#hud-toast')!;
    this.backBtn = this.root.querySelector('#btn-back-overview')!;
    this.cakeOverlay = this.root.querySelector('#cake-overlay')!;
    this.cakeStatusEl = this.root.querySelector('#cake-status-text')!;
    this.blowFillEl = this.root.querySelector('#blow-meter-fill')!;
    this.micBtn = this.root.querySelector('#btn-mic-blow')!;
    this.manualBlowBtn = this.root.querySelector('#btn-manual-blow')!;
    this.relightBtn = this.root.querySelector('#btn-relight')!;
    this.fairySubEl = this.root.querySelector('#fairy-subtitle')!;
    this.fairySubBodyEl = this.root.querySelector('#fairy-subtitle-body')!;
    this.eggDrawerEl = this.root.querySelector('#egg-drawer')!;
    this.eggListEl = this.root.querySelector('#egg-list')!;
    this.eggCountBtn = this.root.querySelector('#btn-eggs')!;
    this.speakerBtn = this.root.querySelector('#btn-speaker')!;
    this.fireSoundBtn = this.root.querySelector('#btn-fire-sound')!;
    this.fireSlider = this.root.querySelector('#fire-slider')!;
    this.fireValEl = this.root.querySelector('#fire-val')!;
    this.portraitGuide = this.root.querySelector('#portrait-guide')!;
    this.wallpaperExitBtn = this.root.querySelector('#btn-exit-wallpaper')!;
    this.clockEl = this.root.querySelector('#hud-clock')!;
    this.dateEl = this.root.querySelector('#hud-date')!;

    this.renderEggList();
    this.bindEvents();
  }

  private bindEvents(): void {
    this.root.querySelectorAll<HTMLButtonElement>('.swatch-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.theme as WallThemeId;
        this.root.querySelectorAll('.swatch-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.callbacks.onSelectTheme(id);
      });
    });

    this.backBtn.addEventListener('click', () => this.callbacks.onReturnOverview());
    this.root.querySelector('#btn-tree-burst')?.addEventListener('click', () => this.callbacks.onTreeBurst());
    this.root.querySelector('#btn-tree-mode')?.addEventListener('click', () => this.callbacks.onCycleTreeMode());
    this.root.querySelector('#btn-cake')?.addEventListener('click', () => this.callbacks.onFocusCake());
    this.speakerBtn.addEventListener('click', () => this.callbacks.onToggleSpeaker());
    this.root.querySelector('#btn-next-song')?.addEventListener('click', () => this.callbacks.onNextSong());
    this.fireSoundBtn.addEventListener('click', () => this.callbacks.onToggleFireSound());
    this.root.querySelector('#btn-weather')?.addEventListener('click', () => this.callbacks.onCycleWeather());
    this.root.querySelector('#btn-sleigh')?.addEventListener('click', () => this.callbacks.onSummonSleigh());
    this.root.querySelector('#btn-keepsake')?.addEventListener('click', () => this.callbacks.onOpenKeepsake());
    this.root.querySelector('#btn-snap')?.addEventListener('click', () => this.callbacks.onTakeSnapshot());

    this.fireSlider.addEventListener('input', () => {
      const val = Number(this.fireSlider.value) / 100;
      this.fireValEl.textContent = `${this.fireSlider.value}%`;
      this.callbacks.onFireSlider(val);
    });

    this.eggCountBtn.addEventListener('click', () => {
      this.eggDrawerEl.classList.toggle('hidden');
    });

    this.root.querySelector('#btn-wallpaper')?.addEventListener('click', () => this.setWallpaperMode(true));
    this.wallpaperExitBtn.addEventListener('click', () => this.setWallpaperMode(false));

    this.micBtn.addEventListener('click', () => this.callbacks.onStartMicBlow());
    this.manualBlowBtn.addEventListener('pointerdown', () => this.callbacks.onManualBlowStart());
    this.manualBlowBtn.addEventListener('pointerup', () => this.callbacks.onManualBlowEnd());
    this.manualBlowBtn.addEventListener('pointerleave', () => this.callbacks.onManualBlowEnd());
    this.manualBlowBtn.addEventListener('click', () => this.callbacks.onManualBlowTap());

    this.relightBtn.addEventListener('click', () => this.callbacks.onRelightCandles());
    this.root.querySelector('#btn-fairy-relight')?.addEventListener('click', () => this.callbacks.onRelightCandles());
    this.root.querySelector('#btn-fairy-replay')?.addEventListener('click', () => this.callbacks.onReplayFairyVoice());

    this.root.querySelector('#btn-dismiss-portrait')?.addEventListener('click', () => {
      this.portraitDismissed = true;
      this.portraitGuide.classList.add('hidden');
    });
  }

  setWallpaperMode(enabled: boolean): void {
    this.wallpaperMode = enabled;
    this.root.classList.toggle('wallpaper-hidden', enabled);
    this.wallpaperExitBtn.classList.toggle('hidden', !enabled);
    if (enabled) this.eggDrawerEl.classList.add('hidden');
  }

  refreshOrientation(): void {
    const show = !this.portraitDismissed && shouldShowPortraitHint(window.innerWidth, window.innerHeight);
    this.portraitGuide.classList.toggle('hidden', !show);
  }

  showToast(message: string): void {
    this.toastEl.textContent = message;
    this.toastEl.classList.add('visible');
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('visible');
    }, 2800);
  }

  setFocusTarget(target: FocusTargetId): void {
    const isOverview = target === 'overview';
    this.backBtn.classList.toggle('hidden', isOverview);
    this.cakeOverlay.classList.toggle('hidden', target !== 'cake');
    if (target !== 'cake') {
      this.fairySubEl.classList.add('hidden');
    }
  }

  updateCakePanel(litCount: number, blowProgress: number, micStatus: BlowDetectorStatus): void {
    const badge = this.root.querySelector('#cake-lit-badge');
    if (badge) badge.textContent = litCount > 0 ? `${litCount} 支亮着` : '全部吹灭 ✨';
    this.blowFillEl.style.width = `${Math.round(blowProgress * 100)}%`;

    const allOut = litCount === 0;
    this.micBtn.classList.toggle('hidden', allOut);
    this.manualBlowBtn.classList.toggle('hidden', allOut);
    this.relightBtn.classList.toggle('hidden', !allOut);

    if (allOut) {
      this.cakeStatusEl.textContent = '蜡烛全部吹灭啦！看，小精灵带着你的祝福飞出来了～';
      return;
    }

    if (micStatus === 'listening') {
      this.cakeStatusEl.textContent = '🎤 麦克风已就绪！对着手机底部麦克风轻轻持续吹气～';
      this.micBtn.textContent = '🎤 收音中...';
      this.micBtn.classList.add('pink');
    } else if (micStatus === 'denied' || micStatus === 'unsupported') {
      this.cakeStatusEl.textContent = '当前浏览器未开启麦克风，直接长按或轻点「吹灭」按钮也能吹灭蜡烛哦～';
      this.micBtn.textContent = '🎤 重试麦克风';
      this.micBtn.classList.remove('pink');
    } else {
      this.cakeStatusEl.textContent = '点左侧「对着吹气」用嘴吹灭蜡烛，或直接点右侧按钮吹灭～';
      this.micBtn.textContent = '🎤 对着吹气';
      this.micBtn.classList.remove('pink');
    }
  }

  showFairySubtitle(visible: boolean, text?: string): void {
    if (text) this.fairySubBodyEl.textContent = text;
    this.fairySubEl.classList.toggle('hidden', !visible);
    if (visible) {
      this.cakeOverlay.classList.add('hidden');
    }
  }

  updateSpeakerUi(playing: boolean, song: SongEntry): void {
    this.speakerBtn.classList.toggle('active', playing);
    this.speakerBtn.textContent = playing ? '📻 播放中' : '📻 圣诞歌';
    this.speakerBtn.title = playing ? song.subtitle : '播放圣诞歌曲';
  }

  updateFireUi(intensity: number, soundPlaying: boolean): void {
    const pct = Math.round(intensity * 100);
    this.fireSlider.value = String(pct);
    this.fireValEl.textContent = `${pct}%`;
    this.fireSoundBtn.classList.toggle('active', soundPlaying);
  }

  markEggFound(id: InteractiveId): void {
    if (this.foundEggs.has(id)) return;
    this.foundEggs.add(id);
    this.renderEggList();
  }

  private renderEggList(): void {
    const count = this.foundEggs.size;
    const total = EGG_DEFINITIONS.length;
    this.eggCountBtn.textContent = `🎁 ${count}/${total}`;
    const headCount = this.root.querySelector('#egg-drawer-count');
    if (headCount) headCount.textContent = `${count} / ${total}`;

    this.eggListEl.innerHTML = EGG_DEFINITIONS.map((egg) => {
      const found = this.foundEggs.has(egg.id);
      return `<div class="egg-item ${found ? 'found' : ''}" title="${egg.hint}">
        <span>${egg.icon}</span>
        <span>${egg.label}</span>
      </div>`;
    }).join('');
  }

  private updateClock(): void {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    this.clockEl.textContent = `${hh}:${mm}`;
    const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    this.dateEl.textContent = `${now.getMonth() + 1}月${now.getDate()}日 · ${weekdays[now.getDay()]}`;
  }
}
