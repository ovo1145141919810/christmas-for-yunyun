# 🎄 松影平安夜 · 送给 Yunyun 的专属 3D 互动圣诞小屋

> 在线访问（支持中国大陆手机横屏直接打开）：  
> **https://ovo1145141919810.github.io/christmas-for-yunyun/**

本项目直接基于开源项目 **[zerakii12/christmas-parlour](https://github.com/zerakii12/christmas-parlour)**（Three.js r172 维多利亚冬青绿圣诞壁炉小屋）进行深度二次开发与 3D 扩展，完整保留原版全部 14 类互动彩蛋、真实景深特写与泛光渲染，并新增了 **5 个独立精雕 3D `.glb` 模型** 与 4 大专属浪漫互动。

---

## ✨ 新增专属功能与 3D 模型（共 18 类互动彩蛋）

1. **🎀 粉色蝴蝶结炸开圣诞树（`pink_bow.glb`）**
   - 圣诞树枝头常驻 12 枚 3D 粉色缎面蝴蝶结。
   - 点击圣诞树或底部「🎀 炸蝴蝶结」按钮，圣诞树弹性嘭地炸开，52 枚 3D 粉色蝴蝶结随物理引擎飞舞、飘落并铺满地毯与茶几。
2. **🎂 草莓许愿蛋糕 & 麦克风吹灭蜡烛（`cake.glb`）**
   - 点击茶几上的双层草莓奶油蛋糕或「🎂 吹蜡烛」拉近景深特写。
   - 5 根彩色蜡烛搭载自定义 GLSL 风力摇曳火焰着色器，支持**手机麦克风真实吹气**逐根吹灭（并升起袅袅白烟），同时提供「✨ 长按/轻点吹灭」无缝兜底与「🕯️ 重新点亮蜡烛」。
3. **🧚 吹灭蜡烛唤出动漫男生小精灵（`anime_elf_boy.glb`）**
   - 5 根蜡烛全部吹灭后，专属动漫男生圣诞小精灵伴随星尘旋舞飞出，悬浮在蛋糕上方，半透明水晶翅膀扇动、星光魔杖挥舞，嘴巴实时跟随语音振幅开合送出圣诞祝福。
4. **🐶 1:1 三丽鸥玉桂狗小玩偶（`cinnamoroll.glb`）**
   - 坐落在茶几上的精雕 3D 玉桂狗（大长垂耳、天蓝椭圆眼与高光、粉腮红、`ω` 小嘴、蓝白条纹围巾与卷尾），点击后开心跳跃并扑扇大耳朵，洒出星光特效。
5. **📻 复古黄铜喇叭留声机音响（`gramophone.glb`）**
   - 10 瓣花纹空心黄铜喇叭 + 黑胶唱盘，内置 4 首经典圣诞旋律（*Jingle Bells*、*Silent Night*、*We Wish You a Merry Christmas*、*Deck the Halls*），播放时唱盘旋转、喇叭律动、飘出金色音符，支持随时切歌。
6. **🔥 真实火焰燃烧滋滋声 & 噼啪壁炉音效（`fireAudio.ts`）**
   - 基于 Web Audio 多层物理噪声合成：低频暖炉火苗呼呼底噪 + 树脂/木炭细密持续「滋滋声」 + 干木柴随机连发「噼啪」瞬态爆裂声（零电子蜂鸣感），随炉火滑块实时变化。
7. **🌌 双击拱窗飞往窗外动态极光世界（`outdoorWorld.ts`）**
   - 在室内**双击拱窗**即可穿越到窗外极光雪夜：背景与室内拱窗使用完全一致的动态 GLSL 极光星空着色器与雾凇雪林远山，动态圣诞老人驾着 4 只奔跑驯鹿与星尘拖尾划过夜空；**双击雪地里的维多利亚圣诞小屋**即可丝滑返回温暖室内。
8. **⚡ 手机端高帧率优化 & 零外部 CDN**
   - 消除每帧约 70 万面冗余点光源阴影投影、52 枚粉色蝴蝶结改用 `InstancedMesh` 批处理、半分辨率泛光、分帧加载与小精灵懒加载 + 动态自适应 FPS 保护，手机横屏丝滑流畅；全部资源同源部署，中国大陆免梯子秒开。

---

## 🎙️ 如何加入你的专属表白录音（小精灵开口说话）

小精灵已内置实时音频波形分析器（Web Audio `AnalyserNode`）与口型同步逻辑，后续放入录音只需 2 步：

1. 将你的语音文件命名为 `fairy-voice.mp3`（也支持 `.m4a` 或 `.wav`），放入 `public/audio/` 目录。
2. 打开 `src/config/themes.ts`，将 `GIFT_CONFIG.fairyVoiceEnabled` 改为 `true`（并可按需修改 `fairyDefaultMessage` 同步字幕），然后提交推送即可自动更新在线网址：
   ```bash
   git add public/audio/fairy-voice.mp3 src/config/themes.ts
   git commit -m "feat: add fairy voice recording for Yunyun"
   git push origin main
   ```

---

## 🛠️ 本地构建与测试

```bash
npm install
npm test
npm run build
```

- 构建流程：`tsc --noEmit` 类型检查 → `vite build` 打包 3D 扩展脚本与样式 → `node scripts/assemble-parlour.mjs` 无损组装 `src/parlour-base.html` 至 `dist/index.html` → GitHub Actions 自动部署至 GitHub Pages。

## 🙏 致谢与开源许可

- 基础 3D 圣诞壁炉小屋场景与原版交互来源于开源项目 [zerakii12/christmas-parlour](https://github.com/zerakii12/christmas-parlour)。
- Three.js 许可详见 [THREE-LICENSE.txt](./THREE-LICENSE.txt)。
