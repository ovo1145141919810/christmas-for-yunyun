import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { buildSealedKeepsakePayload } from './keepsake-letter.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const baseHtmlPath = path.join(rootDir, 'src', 'parlour-base.html');
const distDir = path.join(rootDir, 'dist');
const outHtmlPath = path.join(distDir, 'index.html');

function shortFileHash(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').slice(0, 8);
}

const cssHash = shortFileHash(path.join(distDir, 'assets', 'yunyun-addon.css'));
const jsHash = shortFileHash(path.join(distDir, 'assets', 'yunyun-addon.js'));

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

// 1. Mobile landscape viewport-fit=cover, personalized title & encrypted heart keepsake letter (pass: 1030)
//    Note: script#winter-parlour-letter-v1 MUST appear BEFORE the main inline <script type="module"> so Mr === true!
const sealedHeartPayloadJson = JSON.stringify(buildSealedKeepsakePayload()).replace(/</g, '\\u003c');
html = replaceFirst(
  html,
  `<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />\n  <title>松影平安夜 · 圣诞壁炉互动壁纸</title>`,
  `<meta name="viewport" content="width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />\n  <title>送给 Yunyun 的圣诞小屋</title>\n  <link rel="stylesheet" href="./assets/yunyun-addon.css?v=${cssHash}" />\n  <script id="winter-parlour-letter-v1" type="application/json">${sealedHeartPayloadJson}</script>`,
  'head viewport, title & sealed heart keepsake letter',
);

// 2. GPU & Startup Performance Optimizations (Android Chrome, WeChat X5 & iOS Safari):
//    - Detect all mobile/tablet/WeChat environments reliably (not just CSS width)
//    - Disable redundant default-framebuffer MSAA & preserveDrawingBuffer (unlocks TBDR tile discard!)
//    - Smart DPR cap (1.05 mobile / 1.5 desktop -> massive fragment & 18-PointLight shader relief!)
//    - Bake static 6-face fireplace cubemap shadow once (eliminates 360 shadow passes/sec!)
//      and use faster hardware PCFShadowMap on mobile
//    - 0.32x mobile / 0.5x desktop UnrealBloomPass & disable 12-tap FXAA pass on mobile Retina screens
html = replaceExactOnce(
  html,
  `const $e=new Kn(40,window.innerWidth/window.innerHeight,.1,40),ir=new Yv({antialias:!0,powerPreference:"high-performance",preserveDrawingBuffer:!0});ir.setPixelRatio(Math.min(window.devicePixelRatio||1,2));`,
  `const __isMob=window.innerWidth<=980||/Android|iPhone|iPad|iPod|Mobile|MicroMessenger/i.test(navigator.userAgent),$e=new Kn(40,window.innerWidth/window.innerHeight,.1,40),ir=new Yv({antialias:!1,powerPreference:"high-performance",preserveDrawingBuffer:!1});ir.setPixelRatio(Math.min(window.devicePixelRatio||1,__isMob?1.05:1.5));`,
  'renderer fast-clear and mobile/Android DPR',
);

html = replaceExactOnce(
  html,
  `ir.shadowMap.enabled=!0;ir.shadowMap.type=oh;`,
  `ir.shadowMap.enabled=!0;ir.shadowMap.type=__isMob?of:oh;ir.shadowMap.autoUpdate=!1;ir.shadowMap.needsUpdate=!0;`,
  'static baked shadowMap & mobile hardware PCF',
);

html = replaceExactOnce(
  html,
  `const SS=new Ni(new et(window.innerWidth,window.innerHeight),.235,.31,.89);`,
  `const __bScale=__isMob?.32:.5;const SS=new Ni(new et(Math.max(1,Math.floor(window.innerWidth*__bScale)),Math.max(1,Math.floor(window.innerHeight*__bScale))),.235,.31,.89);`,
  'adaptive mobile/desktop UnrealBloomPass resolution',
);

html = replaceExactOnce(
  html,
  `const vp=new ud(a5);Vr.addPass(vp);`,
  `const vp=new ud(a5);vp.enabled=!__isMob;Vr.addPass(vp);`,
  'disable heavy 12-tap FXAA fullscreen pass on mobile',
);

html = replaceExactOnce(
  html,
  `ir.setSize(n,t),Vr.setSize(n,t);`,
  `ir.setSize(n,t),Vr.setSize(n,t),SS.setSize(Math.max(1,Math.floor(n*__bScale)),Math.max(1,Math.floor(t*__bScale)));`,
  'resize adaptive bloom pass',
);

html = replaceExactOnce(
  html,
  `is.shadow.mapSize.set(1024,1024)`,
  `is.shadow.mapSize.set(512,512)`,
  'soft 512x512 point-light cubemap shadow',
);

// Refresh baked fireplace shadow cleanly whenever user adjusts the fireplace flame slider
html = replaceExactOnce(
  html,
  `ge.setFlameIntensity(e),rn("fire")`,
  `ge.setFlameIntensity(e),ir.shadowMap.needsUpdate=!0,rn("fire")`,
  'refresh static shadow on flame adjustment',
);

// 3. Route fireplace audio (ge.setEnabled / ge.setFlameIntensity) directly to RealisticFireAudio ("滋滋声 + 噼啪声")
html = replaceExactOnce(
  html,
  `setEnabled(t){this.enabled=t,t?(this.init(),this.updateFlameVolume(),this.windGain&&this.ctx&&this.windGain.gain.setTargetAtTime(.035,this.ctx.currentTime,.4)):this.ctx&&(this.fireGain.gain.setTargetAtTime(0,this.ctx.currentTime,.25),this.windGain.gain.setTargetAtTime(0,this.ctx.currentTime,.25))}`,
  `setEnabled(t){this.enabled=t;if(window.__YUNYUN_FIRE_AUDIO__){window.__YUNYUN_FIRE_AUDIO__.setEnabled(t);return}t?(this.init(),this.updateFlameVolume(),this.windGain&&this.ctx&&this.windGain.gain.setTargetAtTime(.035,this.ctx.currentTime,.4)):this.ctx&&(this.fireGain.gain.setTargetAtTime(0,this.ctx.currentTime,.25),this.windGain.gain.setTargetAtTime(0,this.ctx.currentTime,.25))}`,
  'ge.setEnabled route to RealisticFireAudio',
);

html = replaceExactOnce(
  html,
  `setFlameIntensity(t){this.flameIntensity=t,this.updateFlameVolume()}`,
  `setFlameIntensity(t){this.flameIntensity=t,window.__YUNYUN_FIRE_AUDIO__?window.__YUNYUN_FIRE_AUDIO__.setIntensity(t):this.updateFlameVolume()}`,
  'ge.setFlameIntensity route to RealisticFireAudio',
);

html = replaceExactOnce(
  html,
  `He(n?"🔊 已开启壁炉木柴劈啪声与冬夜微风白噪音":"🔇 已关闭环境白噪音")`,
  `He(n?"🔥 已开启真实火焰燃烧滋滋声与木柴噼啪声":"🔇 已关闭壁炉火焰声")`,
  'realistic fire audio toast message',
);

// Update arched window hover label to mention double-click outdoor aurora world
html = replaceExactOnce(
  html,
  `label:"❄️ 点击窗户切换雪景/极光 & 召唤圣诞雪橇"`,
  `label:"❄️ 单击切换雪景极光 · 双击飞向窗外极光世界"`,
  'window hover double-click hint',
);

// 4. Shift coffee table slightly left so Cake + Cinnamoroll + Brass Gramophone are ALL visible in overview,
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

html = replaceExactOnce(
  html,
  `Sd=Pd.localToWorld(new N(.16,1.72,1.93))`,
  `Sd=Pd.localToWorld(new N(.16,1.92,2.28))`,
  'table overview camera Sd',
);

// Default interactive control menu closed on page entry, and keep detail-view return button (#btn-exit-table)
// and element switcher bar (#table-shelf) permanently hidden so close-up detail views stay clean and unobstructed!
html = replaceExactOnce(
  html,
  `function yl(n){ct.cleanMode=n,gp(),Md.hidden=n,wd.classList.toggle("hidden-clock",n||!!ct.detailView||!ct.clockVisible),Td.classList.toggle("hidden",n||!ct.detailView),TS.classList.toggle("hidden-ui",n),Sp.classList.toggle("hidden",!n),n&&jd.classList.add("hidden")}qS.addEventListener("click",()=>yl(!0));Sp.addEventListener("click",()=>yl(!1));(document.documentElement.dataset.wallpaper==="true"||new URLSearchParams(location.search).get("wallpaper")==="1")&&yl(!0);`,
  `function yl(n){ct.cleanMode=n,gp(),Md.hidden=n,wd.classList.toggle("hidden-clock",!!ct.detailView||!ct.clockVisible),Td.classList.add("hidden"),TS.classList.toggle("hidden-ui",n),Sp.classList.toggle("hidden",!n),n&&jd.classList.add("hidden")}qS.addEventListener("click",()=>yl(!0));Sp.addEventListener("click",()=>yl(!1));yl(!0);`,
  'default close interactive menu while keeping detail return bar hidden',
);

// Keep #btn-exit-table permanently hidden when opening any detail element (tap empty area or ESC to return)
html = replaceExactOnce(
  html,
  `wd.classList.toggle("hidden-clock",!!n||ct.cleanMode||!ct.clockVisible),Td.classList.toggle("hidden",!n||ct.cleanMode),gp()`,
  `wd.classList.toggle("hidden-clock",!!n||!ct.clockVisible),Td.classList.add("hidden"),gp()`,
  'keep exit-table button hidden in Ai()',
);

// Keep #table-shelf permanently hidden when opening any detail element
html = replaceExactOnce(
  html,
  `G0.hidden=ct.cleanMode||!(n==="table"||R0[n]);`,
  `G0.hidden=!0;`,
  'keep table-shelf hidden in detail views',
);

// Suppress hover tooltip boxes while in outdoor aurora view or when an interactable has an empty label
html = replaceExactOnce(
  html,
  `e&&(e.type!=="loveletter"||jp.dataset.mode==="sealed")?(Os.classList.add("pointer"),fr.textContent=e.label,fr.style.left=\`\${n.clientX}px\`,fr.style.top=\`\${n.clientY}px\`,fr.classList.remove("hidden")):(Os.classList.remove("pointer"),fr.classList.add("hidden"))`,
  `e&&e.label&&!window.__YUNYUN_OUTDOOR_ACTIVE__&&(e.type!=="loveletter"||jp.dataset.mode==="sealed")?(Os.classList.add("pointer"),fr.textContent=e.label,fr.style.left=\`\${n.clientX}px\`,fr.style.top=\`\${n.clientY}px\`,fr.classList.remove("hidden")):(Os.classList.remove("pointer"),fr.classList.add("hidden"))`,
  'suppress outdoor hover tooltip boxes',
);

// Update bell toast guard so toasts still show gently when interacting with 3D props while menu is closed
html = replaceExactOnce(
  html,
  `case"bell":Pt.solsticeBell.ring(),ge.playWindowBell(),rn("bell"),ct.cleanMode||He("窗边的两只铃铛一低一高地响了。",1600);break;`,
  `case"bell":Pt.solsticeBell.ring(),ge.playWindowBell(),rn("bell"),He("窗边的两只铃铛一低一高地响了。",1600);break;`,
  'allow bell toast when menu collapsed',
);

// 5. Hook tree click to trigger 3D pink bow burst, and default switch branch to delegate custom props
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

// 6. Guard Gp() indoor animations & camera when outdoor aurora world is active (locked 60fps outdoors!),
//    pause hidden 3D rendering while Snowletter cinema covers screen, and expose full bridge on window.__PARLOUR__
html = replaceExactOnce(
  html,
  `function Gp(){requestAnimationFrame(Gp);const n=Math.min(sh.getDelta(),.05),t=sh.elapsedTime;`,
  `function Gp(){requestAnimationFrame(Gp);const n=Math.min(sh.getDelta(),.05),t=sh.elapsedTime;if(window.__YUNYUN_PAUSE_3D__)return;if(window.__YUNYUN_OUTDOOR_ACTIVE__){ct.orbitYaw+=(ct.targetYaw-ct.orbitYaw)*Math.min(1,n*4.5);ct.orbitPitch+=(ct.targetPitch-ct.orbitPitch)*Math.min(1,n*4.5);Zr.enabled=!1;window.__YUNYUN_TICK__?.(t,n);Vr.render();return}`,
  'Gp outdoor fast-path camera and culling guard',
);

// Keep the parlour overview open on initial entry instead of auto-popping the heartbox password dialog;
// Yunyun unlocks the sealed heartbox naturally when clicking the Rose Enamel Heart Keepsake Box!
html = replaceExactOnce(
  html,
  `Zr.uniforms.amount.value=Qt.smoothstep(g,.62,1)),Vr.render()}Mr&&(Ai("heartbox"),Pi.show());Gp();</script>`,
  `Zr.uniforms.amount.value=Qt.smoothstep(g,.62,1)),window.__YUNYUN_TICK__?.(t,n),Vr.render()}window.__PARLOUR__={THREE:{Group:vt,Mesh:L,InstancedMesh:ja,MeshStandardMaterial:lt,MeshBasicMaterial:tn,ShaderMaterial:Ue,BufferGeometry:Ft,BufferAttribute:Se,Float32BufferAttribute:xt,Vector3:N,Quaternion:Qa,Matrix4:xe,Color:At,PointLight:gn,HemisphereLight:sm,DirectionalLight:lm,PlaneGeometry:De,SphereGeometry:Et,BoxGeometry:Gt,CylinderGeometry:Zt,ConeGeometry:En,CanvasTexture:Ae,SRGBColorSpace:le,PointsMaterial:Lh,Points:Va,AdditiveBlending:Lr,DoubleSide:Bt,MathUtils:Qt},scene:ns,camera:$e,renderer:ir,composer:Vr,bloomPass:SS,canvasWrap:Os,Hd,createWinterSkyMat:v5,createSleigh:n8,Pt,Pd,hr,R0,ct,Ai,He,rn,ge,q0,Op};window.dispatchEvent(new CustomEvent("parlour:ready"));Gp();</script>`,
  'Gp tick and extended __PARLOUR__ bridge',
);

// 7. Enhance real <body> HTML (last occurrences — NEVER the uS export template string!)
// 7A. Smooth startup loader veil right after <body>
html = replaceLast(
  html,
  `<body>\n  <div id="canvas-wrap"`,
  `<body>\n  <div id="yunyun-loader"><div class="yunyun-loader-orb"></div><div class="yunyun-loader-text">✨ 正在点亮 Yunyun 的圣诞小屋…</div></div>\n  <div id="canvas-wrap"`,
  'startup smooth loader veil',
);

// 7B. Add 4 new eggs to #egg-list (zo auto-recomputes 0/18!)
html = replaceLast(
  html,
  `      <li data-egg="cozy"><span>🧸</span><div><strong>炉边的毛绒伙伴</strong><small>熊会张臂拥抱，狮子摇鬃点头，抱胡萝卜的兔子会挥爪。墙角的鼠洞和拐杖糖也可以轻点。</small></div></li>\n    </ul>`,
  `      <li data-egg="cozy"><span>🧸</span><div><strong>炉边的毛绒伙伴</strong><small>熊会张臂拥抱，狮子摇鬃点头，抱胡萝卜的兔子会挥爪。墙角的鼠洞和拐杖糖也可以轻点。</small></div></li>\n      <li data-egg="cake"><span>🎂</span><div><strong>草莓许愿蛋糕</strong><small>点击茶几上的草莓奶油蛋糕，用嘴吹灭 5 根蜡烛许下圣诞愿望</small></div></li>\n      <li data-egg="fairy"><span>🧚</span><div><strong>会说话的圣诞小精灵</strong><small>吹灭全部 5 根蛋糕蜡烛后，可爱的小精灵男孩会飞出来送出专属祝福</small></div></li>\n      <li data-egg="cinnamoroll"><span>🐶</span><div><strong>玉桂狗小玩偶</strong><small>轻点茶几上围着蓝白条纹围巾的玉桂狗，看它开心扑扇大耳朵</small></div></li>\n      <li data-egg="speaker"><span>📻</span><div><strong>复古黄铜喇叭音响</strong><small>点击茶几上的复古黄铜留声机，看金喇叭随背景音乐欢快律动并飘出金色音符</small></div></li>\n    </ul>`,
  'egg-list 4 new eggs',
);

// 7C. Add compact quick buttons to #control-dock in <body>
html = replaceLast(
  html,
  `    <button id="btn-music" class="dock-btn" title="播放柔和圣诞八音盒">\n      <span class="btn-ico">🎵</span>\n      <span class="hide-sm">八音盒</span>\n    </button>`,
  `    <button id="btn-music" class="dock-btn" title="播放柔和圣诞八音盒">\n      <span class="btn-ico">🎵</span>\n      <span class="hide-sm">八音盒</span>\n    </button>\n    <button id="btn-pink-burst" class="dock-btn" title="点击让圣诞树炸开并散落满屋粉色蝴蝶结">\n      <span class="btn-ico">🎀</span>\n      <span class="hide-sm">炸蝴蝶结</span>\n    </button>\n    <button id="btn-yunyun-cake" class="dock-btn" title="凑近蛋糕用嘴吹灭蜡烛唤出小精灵">\n      <span class="btn-ico">🎂</span>\n      <span class="hide-sm">吹蜡烛</span>\n    </button>\n    <button id="btn-yunyun-speaker" class="dock-btn" title="播放或暂停复古喇叭圣诞歌曲">\n      <span class="btn-ico">📻</span>\n      <span id="yunyun-speaker-text" class="hide-sm">圣诞歌</span>\n    </button>\n    <button id="btn-yunyun-next" class="dock-btn" title="切换下一首圣诞歌曲">\n      <span class="btn-ico">⏭</span>\n    </button>`,
  'control-dock custom buttons',
);

// 7D. Add 3 new tabletop tabs to #table-shelf in <body>
html = replaceLast(
  html,
  `    <button data-view="cookies">曲奇</button>\n  </nav>`,
  `    <button data-view="cookies">曲奇</button>\n    <button data-view="cake">🎂 蛋糕</button>\n    <button data-view="cinnamoroll">🐶 玉桂狗</button>\n    <button data-view="speaker">📻 音响</button>\n  </nav>`,
  'table-shelf custom tabs',
);

// 7E. Inject our content-hashed built addon ES module before </body> (prevents stale mobile browser cache!)
html = replaceLast(
  html,
  `</body>\n</html>`,
  `  <script type="module" src="./assets/yunyun-addon.js?v=${jsHash}"></script>\n</body>\n</html>`,
  'body addon script tag',
);

// Validate the assembled inline module script parses with zero JS SyntaxErrors before writing!
const scriptMatch = html.match(/<script type="module" crossorigin>([\s\S]*?)<\/script>/);
if (!scriptMatch) {
  throw new Error('[assemble-parlour] Could not locate main inline module script for syntax check');
}
new vm.Script(scriptMatch[1], { filename: 'dist/index.html#inline-module' });

fs.mkdirSync(distDir, { recursive: true });
fs.writeFileSync(outHtmlPath, html, 'utf8');
console.log(
  `[assemble-parlour] Wrote ${outHtmlPath} (${(Buffer.byteLength(html, 'utf8') / 1024 / 1024).toFixed(2)} MB) [JS syntax OK]`,
);
