export type WallThemeId = 'holly-green' | 'cream-rose' | 'oat-cream';

export type TreeLightMode = 'warm-gold' | 'pink-dream' | 'vintage-color';

export type WeatherMode = 'gentle-snow' | 'blizzard' | 'aurora';

export type FocusTargetId =
  | 'overview'
  | 'cake'
  | 'cinnamoroll'
  | 'speaker'
  | 'cat'
  | 'storybook'
  | 'heartbox'
  | 'rocker'
  | 'teddy';

export type InteractiveId =
  | 'tree'
  | 'treestar'
  | 'cake'
  | 'fairy'
  | 'cinnamoroll'
  | 'speaker'
  | 'fireplace'
  | 'cat'
  | 'stocking'
  | 'gift'
  | 'window'
  | 'sleigh'
  | 'bell'
  | 'rocker'
  | 'plush'
  | 'mantelCandle'
  | 'snowglobe'
  | 'candycane'
  | 'storybook'
  | 'heartbox';

export interface WallThemeConfig {
  id: WallThemeId;
  name: string;
  swatch: string;
  wallColor: number;
  wallAccent: number;
  trimColor: number;
  woodColor: number;
  curtainColor: number;
  cushionColor: number;
  ambientColor: number;
  fogColor: number;
  auroraPrimary: [number, number, number];
  auroraSecondary: [number, number, number];
}

export interface EggDefinition {
  id: InteractiveId;
  icon: string;
  label: string;
  hint: string;
}

export interface SongEntry {
  id: string;
  title: string;
  subtitle: string;
  mp3Url?: string;
}

export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}
