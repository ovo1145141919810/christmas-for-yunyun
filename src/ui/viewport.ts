import type { CameraPreset, FocusTargetId } from '../types';

export interface ResponsiveCameraConfig {
  fov: number;
  position: [number, number, number];
  target: [number, number, number];
  isMobileLandscape: boolean;
  isPortrait: boolean;
}

export function shouldShowPortraitHint(width: number, height: number): boolean {
  if (width <= 0 || height <= 0) return false;
  return height > width * 1.04;
}

/**
 * Computes mobile-landscape-optimized framing so the entire Christmas parlour
 * (left Christmas tree, center fireplace, right arched window & coffee table)
 * fits harmoniously across 16:9, 19.5:9, 20:9 phones and desktop screens.
 */
export function computeResponsiveCamera(width: number, height: number): ResponsiveCameraConfig {
  const safeH = Math.max(1, height);
  const aspect = width / safeH;
  const isPortrait = shouldShowPortraitHint(width, height);
  const isMobileLandscape = !isPortrait && height <= 520;

  if (isPortrait) {
    return {
      fov: 54,
      position: [0.1, 2.25, 8.95],
      target: [0.1, 1.9, -0.55],
      isMobileLandscape: false,
      isPortrait: true,
    };
  }

  // Ultra-wide mobile landscape (e.g. 844x390 -> aspect ~2.16)
  if (aspect >= 1.9) {
    return {
      fov: 37.5,
      position: [-0.08, 2.15, 7.15],
      target: [-0.05, 1.92, -0.6],
      isMobileLandscape,
      isPortrait: false,
    };
  }

  // Standard 16:9 widescreen
  return {
    fov: 39.5,
    position: [-0.06, 2.22, 7.55],
    target: [-0.04, 1.94, -0.6],
    isMobileLandscape,
    isPortrait: false,
  };
}

export const FOCUS_CAMERA_PRESETS: Record<Exclude<FocusTargetId, 'overview'>, CameraPreset> = {
  cake: {
    position: [1.82, 1.54, 2.88],
    target: [1.96, 1.32, 0.72],
    fov: 35,
  },
  cinnamoroll: {
    position: [2.46, 1.48, 2.28],
    target: [2.47, 1.24, 0.68],
    fov: 32,
  },
  speaker: {
    position: [3.26, 1.54, 2.28],
    target: [3.3, 1.26, 0.62],
    fov: 33,
  },
  cat: {
    position: [-0.52, 1.15, 2.48],
    target: [-0.56, 0.42, 0.52],
    fov: 34,
  },
  storybook: {
    position: [2.82, 1.56, 2.28],
    target: [2.84, 0.98, 1.08],
    fov: 32,
  },
  heartbox: {
    position: [2.02, 1.56, 2.28],
    target: [2.06, 0.96, 1.08],
    fov: 32,
  },
  rocker: {
    position: [-2.6, 1.45, 2.6],
    target: [-3.6, 0.95, 0.34],
    fov: 36,
  },
  teddy: {
    position: [0.95, 1.1, 2.65],
    target: [0.96, 0.48, 0.92],
    fov: 35,
  },
};
