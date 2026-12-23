import { describe, expect, it } from 'vitest';
import { computeResponsiveCamera, shouldShowPortraitHint } from '../src/ui/viewport';

describe('mobile landscape & portrait viewport layout', () => {
  it('shows portrait rotation hint on vertical phone viewports', () => {
    expect(shouldShowPortraitHint(390, 844)).toBe(true);
    expect(shouldShowPortraitHint(412, 915)).toBe(true);
  });

  it('hides portrait hint and activates mobile landscape framing on 844x390 phone', () => {
    expect(shouldShowPortraitHint(844, 390)).toBe(false);
    const cam = computeResponsiveCamera(844, 390);
    expect(cam.isPortrait).toBe(false);
    expect(cam.isMobileLandscape).toBe(true);
    expect(cam.fov).toBeLessThanOrEqual(40);
  });

  it('computes widescreen desktop framing without portrait flag', () => {
    const cam = computeResponsiveCamera(1280, 720);
    expect(cam.isPortrait).toBe(false);
    expect(cam.isMobileLandscape).toBe(false);
  });
});
