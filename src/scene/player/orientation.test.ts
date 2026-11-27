import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  composeLook,
  clampPitch,
  forwardVector,
  upVector,
  PITCH_LIMIT,
} from './orientation';
import { DEFAULT_BOB, bobAt } from './headBob';

const WORLD_UP = new THREE.Vector3(0, 1, 0);

describe('clampPitch', () => {
  it('leaves ordinary pitches alone', () => {
    expect(clampPitch(0.4)).toBeCloseTo(0.4, 10);
  });

  it('never reaches straight up or straight down', () => {
    // Exactly ±90° is gimbal lock: yaw and roll collapse onto the same axis.
    expect(clampPitch(Math.PI)).toBe(PITCH_LIMIT);
    expect(clampPitch(-Math.PI)).toBe(-PITCH_LIMIT);
    expect(Math.abs(clampPitch(99))).toBeLessThan(Math.PI / 2);
  });
});

describe('composeLook', () => {
  it('looks down -Z at rest, the three.js default forward', () => {
    const f = forwardVector(composeLook(0, 0, 0));
    expect(f.x).toBeCloseTo(0, 10);
    expect(f.y).toBeCloseTo(0, 10);
    expect(f.z).toBeCloseTo(-1, 10);
  });

  it('turns left for positive yaw', () => {
    const f = forwardVector(composeLook(Math.PI / 2, 0, 0));
    expect(f.x).toBeCloseTo(-1, 10);
    expect(f.z).toBeCloseTo(0, 10);
  });

  it('looks up for positive pitch', () => {
    expect(forwardVector(composeLook(0, 0.5, 0)).y).toBeGreaterThan(0);
    expect(forwardVector(composeLook(0, -0.5, 0)).y).toBeLessThan(0);
  });

  /**
   * THE REGRESSION TEST.
   *
   * The shipped bug was that turning around while head bob applied a roll
   * flipped the view upside down. Whatever the yaw, whatever the bob, the
   * player's head must stay above their shoulders.
   */
  it('never tips the view upside down, at any heading, with bob applied', () => {
    for (let yaw = -Math.PI * 2; yaw <= Math.PI * 2; yaw += Math.PI / 60) {
      for (const pitch of [-1.2, -0.4, 0, 0.4, 1.2]) {
        // Sample bob across a full stride at full speed — the worst case.
        for (let d = 0; d < DEFAULT_BOB.strideLength * 2; d += 0.11) {
          const { roll } = bobAt(d, DEFAULT_BOB.referenceSpeed, DEFAULT_BOB);
          const up = upVector(composeLook(yaw, pitch, roll));
          expect(up.dot(WORLD_UP)).toBeGreaterThan(0);
        }
      }
    }
  });

  it('keeps the look direction pointing where yaw says, regardless of roll', () => {
    // Roll must lean the view, never steer it. This is what the YXZ ordering
    // buys: roll is applied after aiming, so it cannot drag the aim with it.
    for (let yaw = -3; yaw <= 3; yaw += 0.25) {
      const noRoll = forwardVector(composeLook(yaw, 0, 0));
      const rolled = forwardVector(composeLook(yaw, 0, DEFAULT_BOB.amplitudeRoll));
      expect(rolled.angleTo(noRoll)).toBeLessThan(0.002);
    }
  });

  it('is stateless — the same inputs always give the same orientation', () => {
    // The old code accumulated onto the camera and drifted. Composing fresh
    // every frame means a heading is a pure function of yaw, pitch and roll.
    const a = forwardVector(composeLook(2.3, 0.4, 0.01));
    const b = forwardVector(composeLook(2.3, 0.4, 0.01));
    expect(a.equals(b)).toBe(true);
  });

  it('does not drift when the same orientation is composed repeatedly', () => {
    const first = forwardVector(composeLook(1.1, 0.2, 0.008)).clone();
    let latest = first;
    for (let i = 0; i < 1000; i++) {
      latest = forwardVector(composeLook(1.1, 0.2, 0.008));
    }
    expect(latest.distanceTo(first)).toBeLessThan(1e-12);
  });

  it('writes into a supplied euler rather than allocating per frame', () => {
    const reused = new THREE.Euler();
    expect(composeLook(1, 0.2, 0, reused)).toBe(reused);
    expect(reused.order).toBe('YXZ');
  });
});
