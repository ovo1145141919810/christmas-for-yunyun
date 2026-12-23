import type { FocusTargetId, InteractiveId } from '../types';

export interface HotspotRegion {
  id: InteractiveId;
  subId?: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  priority: number;
}

export interface CandlePoint {
  x: number;
  y: number;
  backdropRgb: [number, number, number];
}

export interface FocusViewPreset {
  cx: number; // normalized focus X in [0, 1]
  cy: number; // normalized focus Y in [0, 1]
  zoom: number;
}

/** Exact measured coordinates of the 5 candles on the strawberry cake in parlour-scene.jpg */
export const CAKE_CANDLES: CandlePoint[] = [
  { x: 0.666, y: 0.598, backdropRgb: [79, 23, 17] },
  { x: 0.673, y: 0.602, backdropRgb: [119, 66, 44] },
  { x: 0.681, y: 0.592, backdropRgb: [136, 115, 124] },
  { x: 0.689, y: 0.603, backdropRgb: [116, 79, 57] },
  { x: 0.697, y: 0.596, backdropRgb: [195, 206, 219] },
];

/** Exact measured coordinates of the mantel candlesticks */
export const MANTEL_CANDLES: CandlePoint[] = [
  { x: 0.412, y: 0.34, backdropRgb: [107, 103, 65] },
  { x: 0.429, y: 0.36, backdropRgb: [137, 121, 62] },
  { x: 0.588, y: 0.34, backdropRgb: [105, 98, 56] },
];

export const SCENE_LANDMARKS = {
  treeCenter: { x: 0.292, y: 0.48 },
  treeStar: { x: 0.29, y: 0.215 },
  fireplaceCore: { x: 0.498, y: 0.668 },
  clockCenter: { x: 0.55, y: 0.424, radius: 0.0145 },
  snowGlobe: { x: 0.459, y: 0.422, radius: 0.022 },
  bellsCenter: { x: 0.756, y: 0.205 },
  windowArch: {
    left: 0.682,
    right: 0.83,
    bottom: 0.586,
    springY: 0.325,
    centerX: 0.756,
    rx: 0.074,
    ry: 0.114,
  },
  cinnamoroll: {
    x1: 0.696,
    y1: 0.545,
    x2: 0.812,
    y2: 0.706,
    cx: 0.753,
    cy: 0.625,
    leftCheek: { x: 0.728, y: 0.616 },
    rightCheek: { x: 0.771, y: 0.618 },
  },
  speakerHorn: { x: 0.822, y: 0.565 },
  fairyAnchor: { x: 0.684, y: 0.455 },
  catCenter: { x: 0.426, y: 0.78 },
  stockings: [
    { x: 0.438, y: 0.555 },
    { x: 0.478, y: 0.555 },
    { x: 0.52, y: 0.555 },
    { x: 0.562, y: 0.555 },
  ],
};

/** Interactive hotspots ordered by priority (higher priority wins when regions overlap) */
export const HOTSPOT_REGIONS: HotspotRegion[] = [
  // Top-priority hero tabletop & small precise items
  { id: 'treestar', x1: 0.258, y1: 0.168, x2: 0.322, y2: 0.256, priority: 30 },
  { id: 'cake', x1: 0.635, y1: 0.565, x2: 0.715, y2: 0.712, priority: 28 },
  { id: 'cinnamoroll', x1: 0.702, y1: 0.542, x2: 0.808, y2: 0.708, priority: 27 },
  { id: 'speaker', x1: 0.802, y1: 0.505, x2: 0.888, y2: 0.712, priority: 26 },
  { id: 'heartbox', x1: 0.654, y1: 0.818, x2: 0.724, y2: 0.898, priority: 26 },
  { id: 'storybook', x1: 0.584, y1: 0.832, x2: 0.65, y2: 0.9, priority: 26 },

  // Mantel items
  { id: 'mantelCandle', subId: 'candle-0', x1: 0.398, y1: 0.32, x2: 0.442, y2: 0.448, priority: 25 },
  { id: 'mantelCandle', subId: 'candle-1', x1: 0.574, y1: 0.32, x2: 0.604, y2: 0.448, priority: 25 },
  { id: 'snowglobe', x1: 0.443, y1: 0.392, x2: 0.478, y2: 0.452, priority: 25 },
  { id: 'bell', x1: 0.712, y1: 0.142, x2: 0.802, y2: 0.256, priority: 25 },

  // 4 Stockings
  { id: 'stocking', subId: 'stocking-0', x1: 0.418, y1: 0.495, x2: 0.456, y2: 0.608, priority: 24 },
  { id: 'stocking', subId: 'stocking-1', x1: 0.458, y1: 0.495, x2: 0.496, y2: 0.608, priority: 24 },
  { id: 'stocking', subId: 'stocking-2', x1: 0.5, y1: 0.495, x2: 0.538, y2: 0.608, priority: 24 },
  { id: 'stocking', subId: 'stocking-3', x1: 0.542, y1: 0.495, x2: 0.582, y2: 0.608, priority: 24 },

  // Floor & furniture companions
  { id: 'cat', x1: 0.365, y1: 0.72, x2: 0.488, y2: 0.848, priority: 22 },
  { id: 'candycane', subId: 'cane-0', x1: 0.328, y1: 0.818, x2: 0.402, y2: 0.878, priority: 23 },
  { id: 'candycane', subId: 'cane-1', x1: 0.448, y1: 0.812, x2: 0.528, y2: 0.874, priority: 23 },
  { id: 'plush', subId: 'teddy', x1: 0.764, y1: 0.73, x2: 0.858, y2: 0.905, priority: 22 },
  { id: 'plush', subId: 'lion', x1: 0.088, y1: 0.73, x2: 0.168, y2: 0.888, priority: 22 },
  { id: 'plush', subId: 'mouse', x1: 0.322, y1: 0.708, x2: 0.368, y2: 0.806, priority: 23 },
  { id: 'gift', subId: 'gift-0', x1: 0.27, y1: 0.732, x2: 0.328, y2: 0.812, priority: 22 },
  { id: 'gift', subId: 'gift-1', x1: 0.352, y1: 0.692, x2: 0.404, y2: 0.778, priority: 21 },
  { id: 'rocker', x1: 0.128, y1: 0.57, x2: 0.264, y2: 0.858, priority: 20 },

  // Large backdrop interactive zones
  { id: 'fireplace', x1: 0.432, y1: 0.58, x2: 0.568, y2: 0.752, priority: 15 },
  { id: 'tree', x1: 0.205, y1: 0.252, x2: 0.382, y2: 0.728, priority: 14 },
  { id: 'window', x1: 0.675, y1: 0.23, x2: 0.838, y2: 0.585, priority: 12 },
];

export const FOCUS_VIEW_PRESETS: Record<FocusTargetId, FocusViewPreset> = {
  overview: { cx: 0.5, cy: 0.5, zoom: 1.0 },
  cake: { cx: 0.715, cy: 0.555, zoom: 2.25 },
  cinnamoroll: { cx: 0.752, cy: 0.618, zoom: 2.55 },
  speaker: { cx: 0.832, cy: 0.595, zoom: 2.45 },
  cat: { cx: 0.435, cy: 0.775, zoom: 2.35 },
  storybook: { cx: 0.625, cy: 0.85, zoom: 2.5 },
  heartbox: { cx: 0.688, cy: 0.845, zoom: 2.5 },
  rocker: { cx: 0.205, cy: 0.705, zoom: 2.15 },
  teddy: { cx: 0.808, cy: 0.805, zoom: 2.35 },
};

/**
 * Pure normalized hit-test against all 20 scene hotspots (plus optional active fairy hitbox).
 */
export function findHotspotAt(
  nx: number,
  ny: number,
  fairyActive = false,
): { id: InteractiveId; subId?: string } | null {
  if (fairyActive) {
    const fx = SCENE_LANDMARKS.fairyAnchor.x;
    const fy = SCENE_LANDMARKS.fairyAnchor.y;
    if (Math.abs(nx - fx) < 0.068 && Math.abs(ny - fy) < 0.135) {
      return { id: 'fairy' };
    }
  }

  let best: HotspotRegion | null = null;
  for (const h of HOTSPOT_REGIONS) {
    if (nx >= h.x1 && nx <= h.x2 && ny >= h.y1 && ny <= h.y2) {
      if (!best || h.priority > best.priority) {
        best = h;
      }
    }
  }
  return best ? { id: best.id, subId: best.subId } : null;
}
