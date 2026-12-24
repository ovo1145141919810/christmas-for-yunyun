export interface GyroParallaxOutput {
  /** Normalized horizontal parallax [-1, 1] */
  x: number;
  /** Normalized vertical parallax [-1, 1] */
  y: number;
}

export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function applyDeadzone(deltaDeg: number, deadzoneDeg = 0.55): number {
  if (Math.abs(deltaDeg) <= deadzoneDeg) return 0;
  return deltaDeg > 0 ? deltaDeg - deadzoneDeg : deltaDeg + deadzoneDeg;
}

function quatMultiply(a: Quat, b: Quat): Quat {
  return {
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
  };
}

function quatConjugate(q: Quat): Quat {
  return { x: -q.x, y: -q.y, z: -q.z, w: q.w };
}

function quatNormalize(q: Quat): Quat {
  const len = Math.hypot(q.x, q.y, q.z, q.w);
  if (len < 1e-8) return { x: 0, y: 0, z: 0, w: 1 };
  return { x: q.x / len, y: q.y / len, z: q.z / len, w: q.w / len };
}

function quatNlerp(a: Quat, b: Quat, t: number): Quat {
  let bx = b.x;
  let by = b.y;
  let bz = b.z;
  let bw = b.w;
  const dot = a.x * bx + a.y * by + a.z * bz + a.w * bw;
  if (dot < 0) {
    bx = -bx;
    by = -by;
    bz = -bz;
    bw = -bw;
  }
  return quatNormalize({
    x: a.x + (bx - a.x) * t,
    y: a.y + (by - a.y) * t,
    z: a.z + (bz - a.z) * t,
    w: a.w + (bw - a.w) * t,
  });
}

function quatFromAxisAngle(ax: number, ay: number, az: number, rad: number): Quat {
  const half = rad * 0.5;
  const s = Math.sin(half);
  return { x: ax * s, y: ay * s, z: az * s, w: Math.cos(half) };
}

/**
 * Converts W3C DeviceOrientationEvent (alpha, beta, gamma) + screen orientation angle
 * into a gimbal-lock-free unit quaternion in screen-aligned coordinates.
 * Works accurately at any phone holding angle (flat, 45°, or 90° upright in landscape or portrait).
 */
export function computeDeviceScreenQuaternion(
  alphaDeg: number,
  betaDeg: number,
  gammaDeg: number,
  screenAngleDeg: number,
): Quat {
  const alpha = (Number.isFinite(alphaDeg) ? alphaDeg : 0) * DEG2RAD;
  const beta = (Number.isFinite(betaDeg) ? betaDeg : 0) * DEG2RAD;
  const gamma = (Number.isFinite(gammaDeg) ? gammaDeg : 0) * DEG2RAD;
  const orient = (Number.isFinite(screenAngleDeg) ? screenAngleDeg : 0) * DEG2RAD;

  // W3C Z-X'-Y'' intrinsic Euler sequence: Rz(alpha) * Rx(beta) * Ry(gamma)
  const qZ = quatFromAxisAngle(0, 0, 1, alpha);
  const qX = quatFromAxisAngle(1, 0, 0, beta);
  const qY = quatFromAxisAngle(0, 1, 0, gamma);
  const qDevice = quatMultiply(quatMultiply(qZ, qX), qY);

  // Align screen Z-axis to current viewport orientation (0°, 90°, 180°, 270°)
  const qScreen = quatFromAxisAngle(0, 0, 1, -orient);
  return quatNormalize(quatMultiply(qDevice, qScreen));
}

/**
 * Extracts small relative screen-space rotation angles (pitchDeg, yawDeg, rollDeg)
 * between a neutral reference quaternion and the current screen quaternion.
 */
export function computeRelativeScreenAnglesDeg(
  neutral: Quat,
  current: Quat,
): { pitchDeg: number; yawDeg: number; rollDeg: number } {
  const delta = quatNormalize(quatMultiply(quatConjugate(neutral), current));
  const wSign = delta.w < 0 ? -1 : 1;
  const x = delta.x * wSign;
  const y = delta.y * wSign;
  const z = delta.z * wSign;
  const w = delta.w * wSign;

  // Intrinsic Y-X-Z extraction (yaw around screen up, pitch around screen right, roll around view axis)
  const sinPitch = clamp(2 * (w * x - y * z), -1, 1);
  const pitchRad = Math.asin(sinPitch);
  const yawRad = Math.atan2(2 * (w * y + x * z), 1 - 2 * (x * x + y * y));
  const rollRad = Math.atan2(2 * (w * z + x * y), 1 - 2 * (x * x + z * z));

  return {
    pitchDeg: pitchRad * RAD2DEG,
    yawDeg: yawRad * RAD2DEG,
    rollDeg: rollRad * RAD2DEG,
  };
}

/**
 * Maps gimbal-lock-free screen-space rotation angles into normalized [-1, 1] parallax.
 * Combines both horizontal turning (yaw) and subtle roll tilt so rotating or tilting
 * the phone in landscape/portrait always moves the room smoothly.
 */
export function mapRelativeScreenAnglesToParallax(
  pitchDeg: number,
  yawDeg: number,
  rollDeg: number,
  maxTiltDeg = 12,
  deadzoneDeg = 0.5,
): GyroParallaxOutput {
  if (!Number.isFinite(pitchDeg) || !Number.isFinite(yawDeg) || !Number.isFinite(rollDeg)) {
    return { x: 0, y: 0 };
  }
  const denom = Math.max(5, maxTiltDeg);
  // Turning phone left/right (yaw) OR tilting/rolling left/right smoothly pans horizontally
  const combinedHoriz = yawDeg - rollDeg * 0.65;
  const x = clamp(applyDeadzone(combinedHoriz, deadzoneDeg) / denom, -1, 1);
  const y = clamp(applyDeadzone(pitchDeg, deadzoneDeg) / denom, -1, 1);
  return { x, y };
}

/**
 * Legacy/direct orientation-aware mapping from (beta, gamma) into normalized parallax [-1, 1].
 * Preserved for direct beta/gamma fallback when alpha is unavailable.
 */
export function mapDeviceOrientationToParallax(
  beta: number,
  gamma: number,
  screenAngle: number,
  neutralBeta: number,
  neutralGamma: number,
  maxTiltDeg = 14,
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
    rawX = dBeta;
    rawY = -dGamma;
  } else if (normAngle === 270) {
    rawX = -dBeta;
    rawY = dGamma;
  } else if (normAngle === 180) {
    rawX = -dGamma;
    rawY = -dBeta;
  } else {
    rawX = dGamma;
    rawY = dBeta;
  }

  const x = clamp(applyDeadzone(rawX, 1.4) / Math.max(6, maxTiltDeg), -1, 1);
  const y = clamp(applyDeadzone(rawY, 1.4) / Math.max(6, maxTiltDeg), -1, 1);
  return { x, y };
}

function readScreenOrientationAngle(): number {
  if (typeof window === 'undefined') return 0;
  const so = window.screen?.orientation?.angle;
  if (typeof so === 'number' && Number.isFinite(so)) return so;
  const legacy = (window as unknown as { orientation?: number }).orientation;
  return typeof legacy === 'number' && Number.isFinite(legacy) ? legacy : 0;
}

export function needsIosMotionPermission(): boolean {
  if (typeof window === 'undefined' || typeof DeviceOrientationEvent === 'undefined') {
    return false;
  }
  const reqPerm = (
    DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }
  ).requestPermission;
  return typeof reqPerm === 'function';
}

export type GyroPermissionState = 'unknown' | 'prompt-needed' | 'granted' | 'denied' | 'unsupported';

/**
 * Gimbal-lock-free, orientation-aware mobile gyroscope parallax controller:
 * - Starts automatically on Android / browsers without permission gates
 * - Requests iOS 13+ DeviceOrientationEvent permission strictly inside a real click gesture,
 *   and cleanly retries if a non-activating event threw NotAllowedError
 * - Uses 3D quaternions so holding the phone upright in landscape NEVER hits Euler gimbal lock
 */
export class GyroParallaxController {
  private active = false;
  private listening = false;
  private permissionState: GyroPermissionState = 'unknown';
  private requestInFlight = false;

  private hasSample = false;
  private neutralQuat: Quat = { x: 0, y: 0, z: 0, w: 1 };
  private currentQuat: Quat = { x: 0, y: 0, z: 0, w: 1 };
  private neutralBeta = 0;
  private neutralGamma = 0;
  private rawBeta = 0;
  private rawGamma = 0;
  private useQuaternion = false;

  private targetX = 0;
  private targetY = 0;
  private currentX = 0;
  private currentY = 0;

  private readonly onOrientation = (ev: DeviceOrientationEvent): void => {
    if (typeof ev.beta !== 'number' || typeof ev.gamma !== 'number') return;
    if (!Number.isFinite(ev.beta) || !Number.isFinite(ev.gamma)) return;

    const screenAngle = readScreenOrientationAngle();
    this.rawBeta = ev.beta;
    this.rawGamma = ev.gamma;

    const hasAlpha = typeof ev.alpha === 'number' && Number.isFinite(ev.alpha);
    if (hasAlpha) {
      const q = computeDeviceScreenQuaternion(ev.alpha as number, ev.beta, ev.gamma, screenAngle);
      this.currentQuat = q;
      if (!this.hasSample || !this.useQuaternion) {
        this.neutralQuat = q;
        this.useQuaternion = true;
        this.hasSample = true;
      }
      const rel = computeRelativeScreenAnglesDeg(this.neutralQuat, q);
      const mapped = mapRelativeScreenAnglesToParallax(rel.pitchDeg, rel.yawDeg, rel.rollDeg);
      this.targetX = mapped.x;
      this.targetY = mapped.y;
    } else {
      if (!this.hasSample) {
        this.neutralBeta = ev.beta;
        this.neutralGamma = ev.gamma;
        this.useQuaternion = false;
        this.hasSample = true;
      }
      const mapped = mapDeviceOrientationToParallax(
        ev.beta,
        ev.gamma,
        screenAngle,
        this.neutralBeta,
        this.neutralGamma,
      );
      this.targetX = mapped.x;
      this.targetY = mapped.y;
    }

    this.active = true;
    this.permissionState = 'granted';
  };

  private readonly onOrientationChange = (): void => {
    this.hasSample = false;
    this.targetX = 0;
    this.targetY = 0;
  };

  start(): void {
    if (typeof window === 'undefined' || this.listening) return;
    if (typeof DeviceOrientationEvent === 'undefined') {
      this.permissionState = 'unsupported';
      return;
    }

    if (needsIosMotionPermission()) {
      this.permissionState = 'prompt-needed';
      return;
    }
    this.permissionState = 'granted';
    this.attachListeners();
  }

  getPermissionState(): GyroPermissionState {
    return this.permissionState;
  }

  /**
   * Must be called synchronously inside a real `click` event handler on iOS Safari!
   * Does NOT permanently lock out retries if the browser throws NotAllowedError.
   */
  requestPermissionOnClick(): Promise<boolean> {
    if (typeof window === 'undefined' || typeof DeviceOrientationEvent === 'undefined') {
      this.permissionState = 'unsupported';
      return Promise.resolve(false);
    }
    if (this.listening) {
      this.permissionState = 'granted';
      return Promise.resolve(true);
    }

    const reqPerm = (
      DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }
    ).requestPermission;

    if (typeof reqPerm !== 'function') {
      this.permissionState = 'granted';
      this.attachListeners();
      return Promise.resolve(true);
    }

    if (this.permissionState === 'denied' || this.requestInFlight) {
      return Promise.resolve(false);
    }

    this.requestInFlight = true;
    try {
      // IMPORTANT: invoke reqPerm() synchronously (before any await) to preserve iOS user gesture!
      return Promise.resolve(reqPerm())
        .then((result) => {
          this.requestInFlight = false;
          if (result === 'granted') {
            this.permissionState = 'granted';
            this.attachListeners();
            return true;
          }
          if (result === 'denied') {
            this.permissionState = 'denied';
          }
          return false;
        })
        .catch(() => {
          // Often NotAllowedError when triggered outside a qualifying click — keep retryable!
          this.requestInFlight = false;
          this.permissionState = 'prompt-needed';
          return false;
        });
    } catch {
      this.requestInFlight = false;
      this.permissionState = 'prompt-needed';
      return Promise.resolve(false);
    }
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

  isListening(): boolean {
    return this.listening;
  }

  step(dt: number): GyroParallaxOutput {
    if (!this.active) return { x: 0, y: 0 };
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

    // Very gentle neutral drift so changing holding posture slowly re-centers
    // while deliberate phone rotations hold their view clearly
    if (this.hasSample) {
      const recenter = 1 - Math.exp(-0.038 * safeDt);
      if (this.useQuaternion) {
        this.neutralQuat = quatNlerp(this.neutralQuat, this.currentQuat, recenter);
      } else {
        this.neutralBeta += (this.rawBeta - this.neutralBeta) * recenter;
        this.neutralGamma += (this.rawGamma - this.neutralGamma) * recenter;
      }
    }

    const alpha = 1 - Math.exp(-8.5 * safeDt);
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
