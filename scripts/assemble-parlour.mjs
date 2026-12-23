import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const baseHtmlPath = path.join(rootDir, 'src', 'parlour-base.html');
const distDir = path.join(rootDir, 'dist');
const outHtmlPath = path.join(distDir, 'index.html');

let html = fs.readFileSync(baseHtmlPath, 'utf8').replace(/\r\n/g, '\n');

function replaceExactOnce(source, target, replacement, label) {
  const first = source.indexOf(target);
  if (first === -1) {
    throw new Error(`[assemble-parlour] Target not found for "${label}": ${target.slice(0, 80)}`);
  }
  const second = source.indexOf(target, first + target.length);
  if (second !== -1) {
    throw new Error(
      `[assemble-parlour] Target matched more than once for "${label}" (at ${first} and ${second})`,
    );
  }
  return source.slice(0, first) + replacement + source.slice(first + target.length);
}

function replaceLast(source, target, replacement, label) {
  const idx = source.lastIndexOf(target);
  if (idx === -1) {
    throw new Error(`[assemble-parlour] Last target not found for "${label}": ${target.slice(0, 80)}`);
  }
  return source.slice(0, idx) + replacement + source.slice(idx + target.length);
}

function replaceFirst(source, target, replacement, label) {
  const idx = source.indexOf(target);
  if (idx === -1) {
    throw new Error(`[assemble-parlour] First target not found for "${label}": ${target.slice(0, 80)}`);
  }
  return source.slice(0, idx) + replacement + source.slice(idx + target.length);
}

// 1. Mobile landscape viewport-fit=cover & personalized title in main <head> (first occurrence)
html = replaceFirst(
  html,
  `<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />\n  <title>松影平安夜 · 圣诞壁炉互动壁纸</title>`,
  `<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />\n  <title>松影平安夜 · 送给 Yunyun 的圣诞小屋</title>\n  <link rel="stylesheet" href="./assets/yunyun-addon.css" />`,
  'head viewport & title',
);

// 2. Shift coffee table slightly left so Cake + Cinnamoroll + Brass Gramophone are ALL visible in overview,
//    widen parametrically (o=1.66,c=.88 -> o=1.96,c=1.0), and space original props cleanly
html = replaceExactOnce(
  html,
  `i.position.set(2.4,.0255,1.12),i.scale.setScalar(.87),i.rotation.y=.45`,
  `i.position.set(2.14,.0255,1.16),i.scale.setScalar(.87),i.rotation.y=.38`,
  'coffee table world position',
);

html = replaceExactOnce(
  html,
  `const o=1.66,c=.88,l=.62`,
  `const o=1.96,c=1.0,l=.62`,
  'coffee table dimensions',
);

html = replaceExactOnce(
  html,
  `function WP(n,t,e){const r=new vt;r.position.set(-.535,t,-.14)`,
  `function WP(n,t,e){const r=new vt;r.position.set(-.76,t,-.24)`,
  'carousel placement',
);

html = replaceExactOnce(
  html,
  `function VP(n,t,e){const r=new vt;r.position.set(.015,t,-.085)`,
  `function VP(n,t,e){const r=new vt;r.position.set(-.22,t,-.28)`,
  'santabook placement',
);

html = replaceExactOnce(
  html,
  `function PP(n,t,e){const r=da(n,-.33,t,.222)`,
  `function PP(n,t,e){const r=da(n,-.78,t,.24)`,
  'cookies placement',
);

html = replaceExactOnce(
  html,
  `function xP(n,t,e){const r=da(n,.565,t,-.155)`,
  `function xP(n,t,e){const r=da(n,.8,t,-.27)`,
  'nutcracker placement',
);

html = replaceExactOnce(
  html,
  `function fP(n,t,e){const r=new vt;r.name="Rose enamel heart keepsake",r.position.set(.475,t-.0075,.277)`,
  `function fP(n,t,e){const r=new vt;r.name="Rose enamel heart keepsake",r.position.set(.24,t-.0075,.32)`,
  'heartbox placement',
);

// Adjust "table" overview camera slightly back to frame all 8 tabletop items comfortably
html = replaceExactOnce(
  html,
  `Sd=Pd.localToWorld(new N(.16,1.72,1.93))`,
  `Sd=Pd.localToWorld(new N(.16,1.92,2.28))`,
  'table overview camera Sd',
);

// 3. Hook tree click to trigger 3D pink bow burst, and default switch branch to delegate custom props
html = replaceExactOnce(
  html,
  `case"tree":Op();break;`,
  `case"tree":Op(),window.__YUNYUN_TREE_BURST__?.();break;`,
  'tree click pink bow burst hook',
);

html = replaceExactOnce(
  html,
  `rn("cozy"),He(a.name,2400);break}}}const ah=new dm;`,
  `rn("cozy"),He(a.name,2400);break}default:window.__YUNYUN_CLICK__?.(n,t);break}}const ah=new dm;`,
  'Vp default click delegate',
);

// 4. Hook Gp() render loop tick and expose window.__PARLOUR__ right before Gp() starts
html = replaceExactOnce(
  html,
  `Zr.uniforms.amount.value=Qt.smoothstep(g,.62,1)),Vr.render()}Mr&&(Ai("heartbox"),Pi.show());Gp();</script>`,
  `Zr.uniforms.amount.value=Qt.smoothstep(g,.62,1)),window.__YUNYUN_TICK__?.(t,n),Vr.render()}window.__PARLOUR__={THREE:{Group:vt,Mesh:L,MeshStandardMaterial:lt,MeshBasicMaterial:tn,ShaderMaterial:Ue,BufferGeometry:Ft,BufferAttribute:Se,Float32BufferAttribute:xt,Vector3:N,Quaternion:Qa,Color:At,PointLight:gn,PlaneGeometry:De,SphereGeometry:Et,BoxGeometry:Gt,CanvasTexture:Ae,SRGBColorSpace:le,PointsMaterial:Lh,Points:Va,AdditiveBlending:Lr,DoubleSide:Bt,MathUtils:Qt},scene:ns,camera:$e,Pt,Pd,hr,R0,ct,Ai,He,rn,ge,q0,Op};window.dispatchEvent(new CustomEvent("parlour:ready"));Mr&&(Ai("heartbox"),Pi.show());Gp();</script>`,
  'Gp tick and __PARLOUR__ bridge',
);

// 5. Enhance real <body> HTML (last occurrences — NEVER the uS export template string!)
// 5A. Add 4 new eggs to #egg-list (zo auto-recomputes 0/18!)
html = replaceLast(
  html,
  `      <li data-egg="cozy"><span>🧸</span><div><strong>炉边的毛绒伙伴</strong><small>熊会张臂拥抱，狮子摇鬃点头，抱胡萝卜的兔子会挥爪。墙角的鼠洞和拐杖糖也可以轻点。</small></div></li>\n    </ul>`,
  `      <li data-egg="cozy"><span>🧸</span><div><strong>炉边的毛绒伙伴</strong><small>熊会张臂拥抱，狮子摇鬃点头，抱胡萝卜的兔子会挥爪。墙角的鼠洞和拐杖糖也可以轻点。</small></div></li>\n      <li data-egg="cake"><span>🎂</span><div><strong>草莓许愿蛋糕</strong><small>点击茶几上的草莓奶油蛋糕，用嘴吹灭 5 根蜡烛许下圣诞愿望</small></div></li>\n      <li data-egg="fairy"><span>🧚</span><div><strong>会说话的圣诞小精灵</strong><small>吹灭全部 5 根蛋糕蜡烛后，可爱的小精灵男孩会飞出来送出专属祝福</small></div></li>\n      <li data-egg="cinnamoroll"><span>🐶</span><div><strong>玉桂狗小玩偶</strong><small>轻点茶几上围着蓝白条纹围巾的玉桂狗，看它开心扑扇大耳朵</small></div></li>\n      <li data-egg="speaker"><span>📻</span><div><strong>复古黄铜喇叭音响</strong><small>点击茶几上的复古黄铜留声机，播放并切换四首经典圣诞旋律</small></div></li>\n    </ul>`,
  'egg-list 4 new eggs',
);

// 5B. Add compact quick buttons to #control-dock in <body>
html = replaceLast(
  html,
  `    <button id="btn-music" class="dock-btn" title="播放柔和圣诞八音盒">\n      <span class="btn-ico">🎵</span>\n      <span class="hide-sm">八音盒</span>\n    </button>`,
  `    <button id="btn-music" class="dock-btn" title="播放柔和圣诞八音盒">\n      <span class="btn-ico">🎵</span>\n      <span class="hide-sm">八音盒</span>\n    </button>\n    <button id="btn-pink-burst" class="dock-btn" title="点击让圣诞树炸开并散落满屋粉色蝴蝶结">\n      <span class="btn-ico">🎀</span>\n      <span class="hide-sm">炸蝴蝶结</span>\n    </button>\n    <button id="btn-yunyun-cake" class="dock-btn" title="凑近蛋糕用嘴吹灭蜡烛唤出小精灵">\n      <span class="btn-ico">🎂</span>\n      <span class="hide-sm">吹蜡烛</span>\n    </button>\n    <button id="btn-yunyun-speaker" class="dock-btn" title="播放或暂停复古喇叭圣诞歌曲">\n      <span class="btn-ico">📻</span>\n      <span id="yunyun-speaker-text" class="hide-sm">圣诞歌</span>\n    </button>\n    <button id="btn-yunyun-next" class="dock-btn" title="切换下一首圣诞歌曲">\n      <span class="btn-ico">⏭</span>\n    </button>`,
  'control-dock custom buttons',
);

// 5C. Add 3 new tabletop tabs to #table-shelf in <body>
html = replaceLast(
  html,
  `    <button data-view="cookies">曲奇</button>\n  </nav>`,
  `    <button data-view="cookies">曲奇</button>\n    <button data-view="cake">🎂 蛋糕</button>\n    <button data-view="cinnamoroll">🐶 玉桂狗</button>\n    <button data-view="speaker">📻 音响</button>\n  </nav>`,
  'table-shelf custom tabs',
);

// 5D. Inject our built addon ES module before </body> (last occurrence)
html = replaceLast(
  html,
  `</body>\n</html>`,
  `  <script type="module" src="./assets/yunyun-addon.js"></script>\n</body>\n</html>`,
  'body addon script tag',
);

fs.mkdirSync(distDir, { recursive: true });
fs.writeFileSync(outHtmlPath, html, 'utf8');
console.log(
  `[assemble-parlour] Wrote ${outHtmlPath} (${(Buffer.byteLength(html, 'utf8') / 1024 / 1024).toFixed(2)} MB)`,
);
