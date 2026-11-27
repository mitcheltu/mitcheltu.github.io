import { describe, it, expect } from 'vitest';
import {
  desiredVelocity,
  stepVelocity,
  integrate,
  speedOf,
  DEFAULT_PHYSICS,
  NO_INPUT,
  type Vec2,
} from './playerPhysics';

const CFG = DEFAULT_PHYSICS;

describe('desiredVelocity', () => {
  it('is zero with no input', () => {
    expect(desiredVelocity(NO_INPUT, 0)).toEqual({ x: 0, z: 0 });
  });

  it('walks down -Z at yaw 0', () => {
    const v = desiredVelocity({ forward: 1, right: 0, sprint: false }, 0);
    expect(v.x).toBeCloseTo(0, 6);
    expect(v.z).toBeCloseTo(-CFG.walkSpeed, 6);
  });

  it('strafes along +X at yaw 0', () => {
    const v = desiredVelocity({ forward: 0, right: 1, sprint: false }, 0);
    expect(v.x).toBeCloseTo(CFG.walkSpeed, 6);
    expect(v.z).toBeCloseTo(0, 6);
  });

  it('normalizes diagonals so W+D is not faster than W', () => {
    const straight = desiredVelocity({ forward: 1, right: 0, sprint: false }, 0);
    const diagonal = desiredVelocity({ forward: 1, right: 1, sprint: false }, 0);
    expect(speedOf(diagonal)).toBeCloseTo(speedOf(straight), 6);
    expect(speedOf(diagonal)).toBeCloseTo(CFG.walkSpeed, 6);
  });

  it('rotates with yaw', () => {
    const v = desiredVelocity(
      { forward: 1, right: 0, sprint: false },
      Math.PI / 2,
    );
    expect(v.x).toBeCloseTo(-CFG.walkSpeed, 6);
    expect(v.z).toBeCloseTo(0, 6);
  });

  it('preserves speed under any yaw', () => {
    for (const yaw of [0, 0.3, 1.1, 2.7, -1.9, 5.5]) {
      const v = desiredVelocity({ forward: 1, right: -0.4, sprint: false }, yaw);
      expect(speedOf(v)).toBeCloseTo(CFG.walkSpeed, 6);
    }
  });

  it('uses the sprint speed when sprinting', () => {
    const v = desiredVelocity({ forward: 1, right: 0, sprint: true }, 0);
    expect(speedOf(v)).toBeCloseTo(CFG.sprintSpeed, 6);
  });
});

describe('stepVelocity', () => {
  const target: Vec2 = { x: CFG.walkSpeed, z: 0 };

  it('moves toward the target without overshooting it', () => {
    let v: Vec2 = { x: 0, z: 0 };
    for (let i = 0; i < 200; i++) v = stepVelocity(v, target, 1 / 60, CFG);
    expect(v.x).toBeGreaterThan(0);
    expect(v.x).toBeLessThanOrEqual(target.x + 1e-9);
  });

  it('converges to the target given enough time', () => {
    let v: Vec2 = { x: 0, z: 0 };
    for (let i = 0; i < 600; i++) v = stepVelocity(v, target, 1 / 60, CFG);
    expect(v.x).toBeCloseTo(target.x, 4);
  });

  it('is frame-rate independent', () => {
    // The whole reason for the exponential form: one 0.1s step and ten 0.01s
    // steps must land in the same place. A per-frame lerp fails this badly.
    const one = stepVelocity({ x: 0, z: 0 }, target, 0.1, CFG);

    let many: Vec2 = { x: 0, z: 0 };
    for (let i = 0; i < 10; i++) many = stepVelocity(many, target, 0.01, CFG);

    expect(many.x).toBeCloseTo(one.x, 10);
    expect(many.z).toBeCloseTo(one.z, 10);
  });

  it('decays toward zero when input stops, without crossing zero', () => {
    let v: Vec2 = { x: CFG.walkSpeed, z: 0 };
    for (let i = 0; i < 300; i++) {
      v = stepVelocity(v, { x: 0, z: 0 }, 1 / 60, CFG);
      expect(v.x).toBeGreaterThanOrEqual(0);
    }
    expect(v.x).toBeCloseTo(0, 4);
  });

  it('coasts to a stop more slowly than it accelerates', () => {
    // Deceleration is deliberately gentler so releasing a key has weight.
    expect(CFG.decel).toBeLessThan(CFG.accel);
    const speedUp = stepVelocity({ x: 0, z: 0 }, target, 0.05, CFG).x;
    const slowDown = CFG.walkSpeed
      - stepVelocity({ x: CFG.walkSpeed, z: 0 }, { x: 0, z: 0 }, 0.05, CFG).x;
    expect(speedUp).toBeGreaterThan(slowDown);
  });

  it('is a no-op for a non-positive timestep', () => {
    const v = { x: 1, z: 2 };
    expect(stepVelocity(v, target, 0, CFG)).toEqual(v);
    expect(stepVelocity(v, target, -1, CFG)).toEqual(v);
  });
});

describe('integrate', () => {
  it('advances the position and reports the distance travelled', () => {
    const r = integrate({ x: 0, z: 0 }, { x: 3, z: 4 }, 2);
    expect(r.position).toEqual({ x: 6, z: 8 });
    expect(r.distance).toBeCloseTo(10, 10);
  });

  it('reports zero distance when standing still', () => {
    expect(integrate({ x: 5, z: 5 }, { x: 0, z: 0 }, 0.016).distance).toBe(0);
  });
});
