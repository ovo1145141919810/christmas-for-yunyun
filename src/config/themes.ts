import type { EggDefinition, SongEntry, WallThemeConfig, WallThemeId } from '../types';

export const GIFT_CONFIG = {
  recipientName: 'Yunyun',
  pageTitle: '送给 Yunyun 的圣诞小屋',
  subtitle: '专属互动圣诞小屋',
  /** 放入 public/audio/fairy-voice.mp3 后将此项改为 true 即可播放你的真人录音 */
  fairyVoiceEnabled: false,
  fairyVoiceUrls: [
    './audio/fairy-voice.mp3',
    './audio/fairy-voice.m4a',
    './audio/fairy-voice.wav',
  ],
  fairyDefaultMessage:
    'Yunyun，圣诞快乐！愿每一朵落下的粉色蝴蝶结，都藏着我满心欢喜的心意。吹灭蜡烛许下的愿望，都会一点点实现哦～',
  fairyBlessings: [
    'Yunyun，圣诞快乐！愿每一朵落下的粉色蝴蝶结，都藏着我满心欢喜的心意。吹灭蜡烛许下的愿望，都会一点点实现哦～',
    '愿这个冬天的每一场雪都温柔落在你肩头，往后每一个平安夜，都有我陪在你身边一起看漫天极光 ✨',
    '吹灭这五根温暖的许愿蜡烛，把所有烦恼都随轻烟飘走吧！愿我的女孩永远被偏爱、永远开心自在 🎀',
    '不管窗外风雪多大，这间点着暖炉、摆着草莓蛋糕和玉桂狗的圣诞小屋，永远为你亮着最温柔的灯 🕯️',
    '圣诞老人送礼物给全世界，而我只想把一整年的偏爱、好运和浪漫，都偷偷塞进 Yunyun 的圣诞袜里 💌',
  ],
  candleBlowPrompts: [
    '🕯️ 吹灭第 1 根蜡烛！闭上眼睛许个甜甜的愿望吧～',
    '🕯️ 吹灭第 2 根蜡烛！烛光正随着你的呼吸摇曳哦～',
    '🕯️ 吹灭第 3 根蜡烛！愿望的星光正在悄悄汇聚 ✨',
    '🕯️ 还剩最后 1 根蜡烛啦，再轻轻吹一口气！',
  ],
  customSongs: [
    {
      id: 'first-snow-playlist',
      title: '初雪歌单',
      subtitle: '雪落无声，安静接住一整个冬天',
      mp3Url: './audio/gramophone-bg.mp3?v=2',
    },
  ] as SongEntry[],
};

export const BUILTIN_SONGS: SongEntry[] = [
  { id: 'jingle-bells', title: 'Jingle Bells', subtitle: '铃儿响叮当 · 复古八音盒' },
  { id: 'silent-night', title: 'Silent Night', subtitle: '平安夜 · 暖金星光夜曲' },
  { id: 'merry-christmas', title: 'We Wish You a Merry Christmas', subtitle: '祝你圣诞快乐 · 欢快舞曲' },
  { id: 'deck-the-halls', title: 'Deck the Halls', subtitle: '装点大厅 · 暖冬弦音' },
];

export const WALL_THEMES: Record<WallThemeId, WallThemeConfig> = {
  'holly-green': {
    id: 'holly-green',
    name: '冬青绿',
    swatch: '#3a6b5c',
    wallColor: 0x1f3a31,
    wallAccent: 0x162b24,
    trimColor: 0x462b1c,
    woodColor: 0x3b2316,
    curtainColor: 0x7b1a23,
    cushionColor: 0x8a1e29,
    ambientColor: 0xffe4c4,
    fogColor: 0x0f1a16,
    auroraPrimary: [0.16, 0.92, 0.68],
    auroraSecondary: [0.22, 0.52, 0.98],
  },
  'cream-rose': {
    id: 'cream-rose',
    name: '奶油玫瑰',
    swatch: '#d7a19a',
    wallColor: 0xcaa09a,
    wallAccent: 0xb78b85,
    trimColor: 0xdccbc0,
    woodColor: 0x6f4a35,
    curtainColor: 0xa14e5d,
    cushionColor: 0xb05c6c,
    ambientColor: 0xfff0e5,
    fogColor: 0x261a1c,
    auroraPrimary: [0.35, 0.88, 0.78],
    auroraSecondary: [0.95, 0.56, 0.78],
  },
  'oat-cream': {
    id: 'oat-cream',
    name: '燕麦奶油',
    swatch: '#d6c6a8',
    wallColor: 0xcab99c,
    wallAccent: 0xb8a688,
    trimColor: 0xdfd3be,
    woodColor: 0x5c3c28,
    curtainColor: 0x8d2d34,
    cushionColor: 0x9b363e,
    ambientColor: 0xfff2dc,
    fogColor: 0x201a15,
    auroraPrimary: [0.2, 0.88, 0.72],
    auroraSecondary: [0.36, 0.62, 0.96],
  },
};

export const WALL_THEME_LIST: WallThemeConfig[] = [
  WALL_THEMES['holly-green'],
  WALL_THEMES['cream-rose'],
  WALL_THEMES['oat-cream'],
];

export const EGG_DEFINITIONS: EggDefinition[] = [
  { id: 'tree', icon: '🎀', label: '蝴蝶结圣诞树', hint: '点击圣诞树炸开散落粉色蝴蝶结' },
  { id: 'treestar', icon: '⭐', label: '树顶星光魔法', hint: '轻点树顶八角星触发全屋星尘' },
  { id: 'cake', icon: '🎂', label: '吹灭许愿蜡烛', hint: '点击蛋糕凑近，用嘴吹灭蜡烛' },
  { id: 'fairy', icon: '🧚', label: '会说话的小精灵', hint: '吹灭全部蜡烛唤出小精灵听悄悄话' },
  { id: 'cinnamoroll', icon: '🐶', label: '玉桂狗小玩偶', hint: '轻点桌上的玉桂狗看它扑扇大耳朵' },
  { id: 'speaker', icon: '📻', label: '复古喇叭音响', hint: '点击黄铜留声机播放与切换圣诞歌' },
  { id: 'fireplace', icon: '🔥', label: '暖冬壁炉炉火', hint: '点击或拖动滑块拨旺壁炉火焰' },
  { id: 'cat', icon: '🐈', label: '壁炉打盹橘猫', hint: '摸摸穿圣诞披风打盹的小橘猫' },
  { id: 'stocking', icon: '🧦', label: '针织圣诞袜', hint: '轻拍壁炉架上晃动的圣诞袜' },
  { id: 'gift', icon: '🎁', label: '树下惊喜礼物', hint: '拆开圣诞树下的丝带礼盒' },
  { id: 'window', icon: '🌌', label: '极光飘雪拱窗', hint: '轻点窗户切换小雪、暴雪与极光' },
  { id: 'sleigh', icon: '🦌', label: '圣诞驯鹿雪橇', hint: '召唤驯鹿雪橇掠过窗外夜空' },
  { id: 'bell', icon: '🔔', label: '窗顶黄铜双铃', hint: '摇响窗檐系着丝带的黄铜铃铛' },
  { id: 'rocker', icon: '⛄', label: '摇椅雪人', hint: '推一下格纹摇椅上的小雪人' },
  { id: 'plush', icon: '🧸', label: '毛绒小伙伴', hint: '和泰迪熊、小狮子、小老鼠打招呼' },
  { id: 'mantelCandle', icon: '🕯️', label: '壁炉黄铜烛台', hint: '吹灭或点亮壁炉架上的高脚蜡烛' },
  { id: 'snowglobe', icon: '🔮', label: '玻璃雪花水晶球', hint: '摇一摇壁炉架上的迷你水晶球' },
  { id: 'candycane', icon: '🍬', label: '薄荷拐杖糖', hint: '戳一下壁炉边摇摇晃晃的拐杖糖' },
  { id: 'storybook', icon: '📖', label: '立体圣诞故事书', hint: '翻开茶几上的迷你雪国立体书' },
  { id: 'heartbox', icon: '💌', label: '心形密码信盒', hint: '打开心形信盒藏下专属情书与合照' },
];
