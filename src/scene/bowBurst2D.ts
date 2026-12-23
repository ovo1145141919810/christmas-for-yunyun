export interface Bow2DParticle {
  active: boolean;
  /** Normalized stage coordinates in [0, 1] */
  x: number;
  y: number;
  /** Simulated 2.5D depth: 0.65 (background) .. 1.45 (foreground flying past camera) */
  depth: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  /** 3D ribbon flip angle for realistic tumbling perspective */
  flipPhase: number;
  vflip: number;
  age: number;
  maxAge: number;
  settled: boolean;
  landingY: number;
}

/**
 * Pure testable 2.5D/3D-projected physics engine for the Christmas tree explosion
 * and fixed-capacity silky pink bow scatter pool.
 */
export class PinkBowBurstEngine {
  readonly capacity: number;
  readonly particles: Bow2DParticle[];
  burstProgress = 0; // 1 right at explosion -> decays smoothly to 0 as tree springs back
  burstCount = 0;
  private cursor = 0;

  constructor(capacity = 64) {
    this.capacity = capacity;
    this.particles = Array.from({ length: capacity }, () => ({
      active: false,
      x: 0.29,
      y: -0.2,
      depth: 1,
      vx: 0,
      vy: 0,
      rot: 0,
      vrot: 0,
      flipPhase: 0,
      vflip: 0,
      age: 0,
      maxAge: 9,
      settled: false,
      landingY: 0.85,
    }));
  }

  triggerBurst(
    originX = 0.292,
    originY = 0.48,
    spawnCount = 52,
    rng: () => number = Math.random,
  ): number {
    this.burstProgress = 1.0;
    this.burstCount += 1;
    const count = Math.min(spawnCount, this.capacity);

    for (let i = 0; i < count; i++) {
      const p = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % this.capacity;

      const angle = rng() * Math.PI * 2;
      const speed = 0.22 + rng() * 0.48;

      p.active = true;
      p.settled = false;
      p.age = 0;
      p.maxAge = 8.5 + rng() * 5.0;

      p.x = originX + (rng() - 0.5) * 0.11;
      p.y = originY + (rng() - 0.45) * 0.26;
      p.depth = 0.62 + rng() * 0.82;

      // Slight rightward bias so silky pink bows scatter beautifully across the whole parlour!
      p.vx = Math.cos(angle) * speed * 1.15 + 0.12 * rng();
      p.vy = -0.35 - rng() * 0.55;

      p.rot = (rng() - 0.5) * 1.8;
      p.vrot = (rng() - 0.5) * 4.4;
      p.flipPhase = rng() * Math.PI * 2;
      p.vflip = (rng() > 0.5 ? 1 : -1) * (3.2 + rng() * 4.6);

      // Settle either onto Persian rug/floor (0.80..0.90) or onto coffee table (0.69..0.72)
      p.landingY = 0.78 + rng() * 0.12;
    }
    return count;
  }

  step(dt: number): void {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    if (this.burstProgress > 0) {
      this.burstProgress = Math.max(0, this.burstProgress - safeDt * 0.85);
    }

    for (const p of this.particles) {
      if (!p.active) continue;
      p.age += safeDt;
      if (p.age >= p.maxAge) {
        p.active = false;
        continue;
      }

      if (!p.settled) {
        // Gentle satin ribbon air resistance + gravity + flutter sway
        p.vy += 0.68 * safeDt;
        p.vy = Math.min(p.vy, 0.24); // Terminal satin glide speed
        const flutter = Math.sin(p.age * 4.8 + p.flipPhase) * 0.12;
        p.vx = p.vx * Math.exp(-1.15 * safeDt) + flutter * safeDt;

        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.rot += p.vrot * safeDt;
        p.flipPhase += p.vflip * safeDt;

        // Soft room wall bounds
        if (p.x < 0.05) {
          p.x = 0.05;
          p.vx *= -0.4;
        } else if (p.x > 0.95) {
          p.x = 0.95;
          p.vx *= -0.4;
        }
        if (p.y < 0.04) {
          p.y = 0.04;
          p.vy = Math.abs(p.vy) * 0.25;
        }

        // Land gracefully on coffee table top if over table, otherwise Persian rug / wood floor
        const overTable = p.x > 0.63 && p.x < 0.89 && p.depth > 0.88;
        const floorY = overTable ? 0.705 : p.landingY;
        if (p.y >= floorY) {
          p.y = floorY;
          p.settled = true;
          p.vx = 0;
          p.vy = 0;
          p.vrot = 0;
          p.vflip = 0;
          p.flipPhase = 0; // Lay flat facing viewer when rested
          p.rot = Math.max(-0.38, Math.min(0.38, p.rot));
        }
      }
    }
  }

  activeCount(): number {
    let count = 0;
    for (const p of this.particles) {
      if (p.active) count++;
    }
    return count;
  }
}
