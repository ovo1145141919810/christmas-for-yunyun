import { describe, expect, it } from 'vitest';
import { CAKE_CANDLES, findHotspotAt, SCENE_LANDMARKS } from '../src/scene/stageHotspots';

describe('2.5D stage hotspot coordinate mapping', () => {
  it('maps hero objects accurately to their measured coordinates', () => {
    expect(findHotspotAt(0.29, 0.21)?.id).toBe('treestar');
    expect(findHotspotAt(0.29, 0.5)?.id).toBe('tree');
    expect(findHotspotAt(0.68, 0.65)?.id).toBe('cake');
    expect(findHotspotAt(0.753, 0.625)?.id).toBe('cinnamoroll');
    expect(findHotspotAt(0.835, 0.58)?.id).toBe('speaker');
    expect(findHotspotAt(0.5, 0.66)?.id).toBe('fireplace');
    expect(findHotspotAt(0.425, 0.78)?.id).toBe('cat');
    expect(findHotspotAt(0.688, 0.855)?.id).toBe('heartbox');
    expect(findHotspotAt(0.756, 0.205)?.id).toBe('bell');
    expect(findHotspotAt(0.756, 0.35)?.id).toBe('window');
  });

  it('activates fairy hitbox above cake only when fairy is visible', () => {
    const { x, y } = SCENE_LANDMARKS.fairyAnchor;
    expect(findHotspotAt(x, y, false)?.id).not.toBe('fairy');
    expect(findHotspotAt(x, y, true)?.id).toBe('fairy');
  });

  it('defines all 5 cake candle flames with backdrop colors', () => {
    expect(CAKE_CANDLES).toHaveLength(5);
    for (const c of CAKE_CANDLES) {
      expect(c.x).toBeGreaterThan(0.65);
      expect(c.x).toBeLessThan(0.71);
      expect(c.backdropRgb).toHaveLength(3);
    }
  });
});
