export interface GyroParallaxOutput {
  /** Normalized horizontal parallax [-1, 1] */
  x: number;
  /** Normalized vertical parallax [-1, 1] */
  y: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function applyDeadzone(deltaDeg: number, deadzoneDeg = 1.4): number {
  if (Math.abs(deltaDeg) <= deadzoneDeg) return 0;
  return deltaDeg > 0 ? deltaDeg - deadzoneDeg : deltaDeg + deadzoneDeg;
}

/**
 * Pure orientation-aware mapping from raw DeviceOrientationEvent (beta, gamma)
 * into normalized subtle camera parallax [-1, 1] for landscape-left (90°),
 * landscape-right (-90° / 270°), and portrait (0° / 180°) phones.
 */
export function mapDeviceOrientationToParallax(
  beta: number,
  gamma: number,
  screenAngle: number,
  neutralBeta: number,
  neutralGamma: number,
  maxTiltDeg = 22,
): GyroParallaxOutput {
  if (!Number.isFinite(beta) || !Number.isFinite(gamma)) {
    return { x: 0, y: 0 };
  }

  const dBeta = beta - neutralBeta;
  const dGamma = gamma - neutralGamma;
  const normAngle = ((screenAngle % 360) + 360) % 360;

  let rawX = 0;
  let rawY = 0;

  if (normAngle === 90) {
    // Landscape-primary (home bar / charging port on right):
    // Tilting phone left/right changes beta; tilting forward/back changes gamma
    rawX = dBeta;
    rawY = -dGamma;
  } else if (normAngle === 270) {
    // Landscape-secondary (rotated clockwise): axes inverted
    rawX = -dBeta;
    rawY = dGamma;
  } else if (normAngle === 180) {
    rawX = -dGamma;
    rawY = -dBeta;
  } else {
    // Portrait (0°): tilting left/right changes gamma; tilting up/down changes beta
    rawX = dGamma;
    rawY = dBeta;
  }

  const x = clamp(applyDeadzone(rawX) / Math.max(6, maxTiltDeg), -1, 1);
  const y = clamp(applyDeadzone(rawY) / Math.max(6, maxTiltDeg), -1, 1);
  return { x, y };
}

function readScreenOrientationAngle(): number {
  if (typeof window === 'undefined') return 0;
  const so = window.screen?.orientation?.angle;
  if (typeof so === 'number' && Number.isFinite(so)) return so;
  const legacy = (window as unknown as { orientation?: number }).orientation;
  return typeof legacy === 'number' && Number.isFinite(legacy) ? legacy : 0;
}

/**
 * Smooth, orientation-aware mobile gyroscope parallax controller:
 * - Starts automatically on Android / browsers without permission gates
 * - Requests iOS 13+ DeviceOrientationEvent permission cleanly on first tap/click
 * - Auto-calibrates & slowly recenters to the user's comfortable holding posture
 */
export class GyroParallaxController {
  private active = false;
  private listening = false;
  private permissionRequested = false;

  private hasSample = false;
  private rawBeta = 0;
  private rawGamma = 0;
  private neutralBeta = 0;
  private neutralGamma = 0;

  private targetX = 0;
  private targetY = 0;
  private currentX = 0;
  private currentY = 0;

  private readonly onOrientation = (ev: DeviceOrientationEvent): void => {
    if (typeof ev.beta !== 'number' || typeof ev.gamma !== 'number') return;
    if (!Number.isFinite(ev.beta) || !Number.isFinite(ev.gamma)) return;

    this.rawBeta = ev.beta;
    this.rawGamma = ev.gamma;

    if (!this.hasSample) {
      this.neutralBeta = ev.beta;
      this.neutralGamma = ev.gamma;
      this.hasSample = true;
    }

    const mapped = mapDeviceOrientationToParallax(
      ev.beta,
      ev.gamma,
      readScreenOrientationAngle(),
      this.neutralBeta,
      this.neutralGamma,
    );
    this.targetX = mapped.x;
    this.targetY = mapped.y;
    this.active = true;
  };

  private readonly onOrientationChange = (): void => {
    // Re-anchor neutral posture smoothly when the phone flips between portrait and landscape
    this.hasSample = false;
    this.targetX = 0;
    this.targetY = 0;
  };

  start(): void {
    if (typeof window === 'undefined' || this.listening) return;
    if (typeof DeviceOrientationEvent === 'undefined') return;

    const reqPerm = (
      DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }
    ).requestPermission;

    // On iOS 13+, requestPermission must be invoked inside a user gesture; wait for first tap
    if (typeof reqPerm === 'function') {
      return;
    }
    this.attachListeners();
  }

  async requestPermissionOnGesture(): Promise<boolean> {
    if (typeof window === 'undefined' || typeof DeviceOrientationEvent === 'undefined') {
      return false;
    }
    if (this.listening) return true;

    const reqPerm = (
      DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }
    ).requestPermission;

    if (typeof reqPerm !== 'function') {
      this.attachListeners();
      return true;
    }
    if (this.permissionRequested) return false;
    this.permissionRequested = true;

    try {
      const result = await reqPerm();
      if (result === 'granted') {
        this.attachListeners();
        return true;
      }
    } catch {
      // User dismissed or browser blocked; keep manual touch/mouse look-around working cleanly
    }
    return false;
  }

  private attachListeners(): void {
    if (this.listening) return;
    this.listening = true;
    window.addEventListener('deviceorientation', this.onOrientation, { passive: true });
    window.addEventListener('orientationchange', this.onOrientationChange, { passive: true });
  }

  isActive(): boolean {
    return this.active;
  }

  step(dt: number): GyroParallaxOutput {
    if (!this.active) return { x: 0, y: 0 };
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

    // Gentle auto-recenter so changing holding posture never pins the room at one edge
    if (this.hasSample) {
      const recenter = 1 - Math.exp(-0.12 * safeDt);
      this.neutralBeta += (this.rawBeta - this.neutralBeta) * recenter;
      this.neutralGamma += (this.rawGamma - this.neutralGamma) * recenter;
    }

    const alpha = 1 - Math.exp(-6.5 * safeDt);
    this.currentX += (this.targetX - this.currentX) * alpha;
    this.currentY += (this.targetY - this.currentY) * alpha;
    return { x: this.currentX, y: this.currentY };
  }

  dispose(): void {
    if (!this.listening) return;
    this.listening = false;
    this.active = false;
    window.removeEventListener('deviceorientation', this.onOrientation);
    window.removeEventListener('orientationchange', this.onOrientationChange);
  }
}
