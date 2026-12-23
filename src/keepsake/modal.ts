import { GIFT_CONFIG } from '../config/themes';
import {
  decryptKeepsake,
  encryptKeepsake,
  type EncryptedKeepsake,
  type KeepsakePayload,
} from './crypto';

const STORAGE_KEY = 'christmas-for-yunyun-keepsake-v1';

export class KeepsakeModalController {
  private overlay: HTMLDivElement;
  private onCloseCallback: () => void;
  private currentPhotoDataUrl: string | undefined;

  constructor(container: HTMLElement, onClose: () => void) {
    this.onCloseCallback = onClose;
    this.overlay = document.createElement('div');
    this.overlay.className = 'keepsake-overlay hidden';
    container.appendChild(this.overlay);
  }

  open(): void {
    this.overlay.classList.remove('hidden');
    const saved = this.loadEncrypted();
    if (saved) {
      this.renderUnlockView(saved);
    } else {
      this.renderComposeView();
    }
  }

  close(): void {
    this.overlay.classList.add('hidden');
    this.onCloseCallback();
  }

  private loadEncrypted(): EncryptedKeepsake | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as EncryptedKeepsake;
    } catch {
      return null;
    }
  }

  private renderComposeView(): void {
    this.currentPhotoDataUrl = undefined;
    this.overlay.innerHTML = `
      <div class="keepsake-card">
        <button class="keepsake-close" type="button" aria-label="关闭">✕</button>
        <div class="keepsake-badge">💌 心形密码信盒</div>
        <h2>写给 ${GIFT_CONFIG.recipientName} 的圣诞情书</h2>
        <p class="keepsake-sub">设一个属于你们的纪念日密码，把情书与合照封进火漆信盒里。</p>
        <div class="keepsake-form">
          <input id="ks-pass" type="password" placeholder="设置解锁密码（如纪念日 1225）" />
          <input id="ks-hint" type="text" placeholder="密码提示（选填，例如：我们在一起的那天）" />
          <textarea id="ks-letter" rows="4" placeholder="写下想对 ${GIFT_CONFIG.recipientName} 说的话...">亲爱的 ${GIFT_CONFIG.recipientName}：&#10;圣诞快乐！愿这间亮着暖金灯火和粉色蝴蝶结的小屋，把冬天所有的温柔都藏给你。</textarea>
          <label class="ks-upload-btn">
            📷 添加一张合照（选填）
            <input id="ks-photo" type="file" accept="image/*" hidden />
          </label>
          <div id="ks-photo-preview" class="ks-photo-preview hidden"></div>
          <div class="ks-actions">
            <button id="ks-save" class="ks-btn primary" type="button">封存进心形信盒</button>
          </div>
          <div id="ks-err" class="ks-err"></div>
        </div>
      </div>
    `;

    this.overlay.querySelector('.keepsake-close')?.addEventListener('click', () => this.close());
    const photoInput = this.overlay.querySelector<HTMLInputElement>('#ks-photo');
    const preview = this.overlay.querySelector<HTMLDivElement>('#ks-photo-preview');
    photoInput?.addEventListener('change', () => {
      const file = photoInput.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        this.currentPhotoDataUrl = String(reader.result);
        if (preview) {
          preview.classList.remove('hidden');
          preview.innerHTML = `<img src="${this.currentPhotoDataUrl}" alt="合照预览" />`;
        }
      };
      reader.readAsDataURL(file);
    });

    this.overlay.querySelector('#ks-save')?.addEventListener('click', async () => {
      const pass = (this.overlay.querySelector<HTMLInputElement>('#ks-pass')?.value ?? '').trim();
      const hint = (this.overlay.querySelector<HTMLInputElement>('#ks-hint')?.value ?? '').trim();
      const letter = (this.overlay.querySelector<HTMLTextAreaElement>('#ks-letter')?.value ?? '').trim();
      const errEl = this.overlay.querySelector<HTMLDivElement>('#ks-err');

      if (!pass) {
        if (errEl) errEl.textContent = '请先输入一个解锁密码哦～';
        return;
      }
      if (!letter) {
        if (errEl) errEl.textContent = '写上几句心里话再封存吧～';
        return;
      }

      const payload: KeepsakePayload = {
        title: `给 ${GIFT_CONFIG.recipientName} 的平安夜信笺`,
        sender: '爱你的我',
        recipient: GIFT_CONFIG.recipientName,
        letter,
        photoDataUrl: this.currentPhotoDataUrl,
        createdAt: new Date().toLocaleDateString('zh-CN'),
      };
      const encrypted = await encryptKeepsake(payload, pass, hint || undefined);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(encrypted));
      this.renderReadView(payload);
    });
  }

  private renderUnlockView(encrypted: EncryptedKeepsake): void {
    this.overlay.innerHTML = `
      <div class="keepsake-card">
        <button class="keepsake-close" type="button" aria-label="关闭">✕</button>
        <div class="keepsake-badge">🔒 心形火漆信盒</div>
        <h2>致 ${GIFT_CONFIG.recipientName}</h2>
        <p class="keepsake-sub">${encrypted.hint ? `提示：${this.escapeHtml(encrypted.hint)}` : '输入专属密码拆开火漆信封'}</p>
        <div class="keepsake-form">
          <input id="ks-unlock-pass" type="password" placeholder="输入纪念日密码..." />
          <div class="ks-actions">
            <button id="ks-unlock-btn" class="ks-btn primary" type="button">拆开火漆信封</button>
            <button id="ks-reset-btn" class="ks-btn ghost" type="button">重写一封</button>
          </div>
          <div id="ks-err" class="ks-err"></div>
        </div>
      </div>
    `;

    this.overlay.querySelector('.keepsake-close')?.addEventListener('click', () => this.close());
    this.overlay.querySelector('#ks-reset-btn')?.addEventListener('click', () => {
      localStorage.removeItem(STORAGE_KEY);
      this.renderComposeView();
    });

    const tryUnlock = async () => {
      const pass = (this.overlay.querySelector<HTMLInputElement>('#ks-unlock-pass')?.value ?? '').trim();
      const errEl = this.overlay.querySelector<HTMLDivElement>('#ks-err');
      try {
        const payload = await decryptKeepsake(encrypted, pass);
        this.renderReadView(payload);
      } catch {
        if (errEl) errEl.textContent = '密码不太对，再试试看呀～';
      }
    };

    this.overlay.querySelector('#ks-unlock-btn')?.addEventListener('click', () => void tryUnlock());
    this.overlay.querySelector('#ks-unlock-pass')?.addEventListener('keydown', (e) => {
      if ((e as KeyboardEvent).key === 'Enter') void tryUnlock();
    });
  }

  private renderReadView(payload: KeepsakePayload): void {
    this.overlay.innerHTML = `
      <div class="keepsake-card letter-open">
        <button class="keepsake-close" type="button" aria-label="关闭">✕</button>
        <div class="keepsake-badge">✨ 已开启的圣诞信笺</div>
        <h2>${this.escapeHtml(payload.title)}</h2>
        ${payload.photoDataUrl ? `<div class="ks-photo-preview"><img src="${payload.photoDataUrl}" alt="专属合照" /></div>` : ''}
        <div class="ks-letter-body">${this.escapeHtml(payload.letter).replace(/\n/g, '<br/>')}</div>
        <div class="ks-letter-footer">${this.escapeHtml(payload.createdAt)} · Forever Yours</div>
        <div class="ks-actions">
          <button id="ks-export-card" class="ks-btn primary" type="button">保存纪念信笺图片</button>
          <button id="ks-rewrite" class="ks-btn ghost" type="button">重新编辑</button>
        </div>
      </div>
    `;
    this.overlay.querySelector('.keepsake-close')?.addEventListener('click', () => this.close());
    this.overlay.querySelector('#ks-rewrite')?.addEventListener('click', () => {
      localStorage.removeItem(STORAGE_KEY);
      this.renderComposeView();
    });
    this.overlay.querySelector('#ks-export-card')?.addEventListener('click', () => {
      this.exportLetterCard(payload);
    });
  }

  private exportLetterCard(payload: KeepsakePayload): void {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bg = ctx.createLinearGradient(0, 0, 960, 640);
    bg.addColorStop(0, '#182f27');
    bg.addColorStop(1, '#2a1d19');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 960, 640);

    ctx.strokeStyle = '#e5be75';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, 904, 584);

    ctx.fillStyle = '#f8dfa6';
    ctx.font = 'bold 34px Georgia, "PingFang SC", serif';
    ctx.fillText(payload.title, 70, 108);

    ctx.fillStyle = '#f6ece0';
    ctx.font = '24px "PingFang SC", "Microsoft YaHei", sans-serif';
    const lines = payload.letter.split('\n');
    let y = 180;
    for (const rawLine of lines) {
      for (let i = 0; i < rawLine.length; i += 28) {
        ctx.fillText(rawLine.slice(i, i + 28), 70, y);
        y += 40;
      }
      y += 10;
    }

    ctx.fillStyle = '#f4a6c4';
    ctx.font = '20px Georgia, serif';
    ctx.fillText(`🎀 Merry Christmas, ${payload.recipient} · ${payload.createdAt}`, 70, 560);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `christmas-letter-${payload.recipient}.png`;
    a.click();
  }

  private escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
