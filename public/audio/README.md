# 音频替换说明

- **小精灵专属录音**：将你的录音文件命名为 `fairy-voice.mp3`（或 `fairy-voice.m4a` / `fairy-voice.wav`）放入本目录（`public/audio/`），并将 `src/config/themes.ts` 中的 `GIFT_CONFIG.fairyVoiceEnabled` 改为 `true`，重新推送即可在吹灭蛋糕蜡烛、小精灵飞出时自动播放你的声音！
- **自定义圣诞歌曲**：如需用 MP3 替换复古喇叭音响的内置经典圣诞旋律，可将 MP3 放入 `public/audio/songs/` 并在 `src/config/themes.ts` 的 `GIFT_CONFIG.customSongs` 中添加路径与歌名。
