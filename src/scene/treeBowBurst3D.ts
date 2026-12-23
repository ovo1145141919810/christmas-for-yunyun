export interface Bow3DParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scale: number;
  age: number;
  maxAge: number;
  settled: boolean;
}

/**
 * Pure testable 3D explosion & satin pink bow scatter physics pool
 * tuned to christmas-parlour's real world coordinates:
 * - Tree center: (-1.91, 2.35, -0.73)
 * - Persian rug floor: Y = 0.06
 * - Coffee table top around X in [1.45..3.35], Z in [0.45..1.75], Y = 0.62
 */
export class PinkBowBurst3D {
  readonly capacity: number;
  readonly particles: Bow3DParticle[];
  burstProgress = 0; // 1 -> 0 drives tree elastic burst & rebound
  burstCount = 0;
  private cursor = 0;

  constructor(capacity = 52) {
    this.capacity = capacity;
    this.particles = Array.from({ length: capacity }, () => ({
      active: false,
      x: -1.91,
      y: -10,
      z: -0.73,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      vrx: 0,
      vry: 0,
      vrz: 0,
      scale: 0.42,
      age: 0,
      maxAge: 9,
      settled: false,
    }));
  }

  triggerBurst(
    originX = -1.91,
    originY = 2.35,
    originZ = -0.73,
    spawnCount = 46,
    rng: () => number = Math.random,
  ): number {
    this.burstProgress = 1.0;
    this.burstCount += 1;
    const count = Math.min(spawnCount, this.capacity);

    for (let i = 0; i < count; i++) {
      const p = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % this.capacity;

      const angle = rng() * Math.PI * 2;
      const spread = 1.35 + rng() * 2.85;
      const yOffset = (rng() - 0.42) * 1.9;

      p.active = true;
      p.settled = false;
      p.age = 0;
      p.maxAge = 9.5 + rng() * 4.5;
      p.scale = 0.5 + rng() * 0.3;

      p.x = originX + Math.cos(angle) * (0.22 + rng() * 0.72);
      p.y = originY + yOffset;
      p.z = originZ + Math.sin(angle) * (0.22 + rng() * 0.72);

      // Wide joyful explosion across the Victorian parlour so dozens of 3D pink bows shower the room
      p.vx = Math.cos(angle) * spread + 1.35 * rng();
      p.vy = 1.9 + rng() * 2.75;
      p.vz = Math.sin(angle) * spread * 0.8 + 1.05 + rng() * 1.35;

      p.rx = rng() * Math.PI * 2;
      p.ry = rng() * Math.PI * 2;
      p.rz = rng() * Math.PI * 2;
      p.vrx = (rng() - 0.5) * 5.2;
      p.vry = (rng() - 0.5) * 5.8;
      p.vrz = (rng() - 0.5) * 4.4;
    }

    return count;
  }

  step(dt: number): void {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    if (this.burstProgress > 0) {
      this.burstProgress = Math.max(0, this.burstProgress - safeDt * 0.76);
    }

    for (const p of this.particles) {
      if (!p.active) continue;
      p.age += safeDt;
      if (p.age >= p.maxAge) {
        p.active = false;
        continue;
      }

      if (!p.settled) {
        // Gentle satin ribbon glide & flutter physics
        p.vy -= 2.65 * safeDt;
        p.vy = Math.max(p.vy, -1.1);
        const flutter = Math.sin(p.age * 5.2 + p.ry) * 0.65;
        p.vx = p.vx * Math.exp(-0.82 * safeDt) + flutter * safeDt;
        p.vz = p.vz * Math.exp(-0.82 * safeDt);

        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.z += p.vz * safeDt;

        p.rx += p.vrx * safeDt;
        p.ry += p.vry * safeDt;
        p.rz += p.vrz * safeDt;

        // Parlour wall boundaries
        if (p.x < -3.6) {
          p.x = -3.6;
          p.vx *= -0.4;
        } else if (p.x > 3.6) {
          p.x = 3.6;
          p.vx *= -0.4;
        }
        if (p.z < -2.1) {
          p.z = -2.1;
          p.vz *= -0.4;
        } else if (p.z > 2.8) {
          p.z = 2.8;
          p.vz *= -0.3;
        }

        // Settle softly onto coffee table top or Persian rug/wood floor
        const overTable = p.x > 1.48 && p.x < 3.35 && p.z > 0.45 && p.z < 1.78;
        const landingY = overTable ? 0.63 : 0.07;
        if (p.y <= landingY) {
          p.y = landingY;
          p.settled = true;
          p.vx = 0;
          p.vy = 0;
          p.vz = 0;
          p.vrx = 0;
          p.vry = 0;
          p.vrz = 0;
          p.rx = -Math.PI / 2 + 0.14;
        }
      }
    }
  }

  activeCount(): number {
    let n = 0;
    for (const p of this.particles) {
      if (p.active) n++;
    }
    return n;
  }
}
