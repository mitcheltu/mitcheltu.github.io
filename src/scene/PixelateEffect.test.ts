import { describe, it, expect } from 'vitest';
import type * as THREE from 'three';
import { PixelateEffect } from './PixelateEffect';

// The effect eases its own clarity in update(). No WebGL is involved in that
// arithmetic, so it can be driven directly with a fake frame loop — which is
// the whole reason the easing lives on the effect rather than in a useFrame.

const renderer = {} as THREE.WebGLRenderer;
const input = {} as THREE.WebGLRenderTarget;

/** Run `seconds` of frames at 60fps. */
function run(effect: PixelateEffect, seconds: number) {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) effect.update(renderer, input, dt);
}

describe('PixelateEffect clarity', () => {
  it('starts fully pixelated', () => {
    expect(new PixelateEffect().clarity).toBe(0);
  });

  it('eases toward a clear render when the target says so', () => {
    const effect = new PixelateEffect({}, () => 1);
    run(effect, 1);
    expect(effect.clarity).toBe(1);
  });

  it('gets most of the way there quickly', () => {
    // Sitting down at the board should feel immediate, not like a slow dissolve.
    const effect = new PixelateEffect({}, () => 1);
    run(effect, 0.3);
    expect(effect.clarity).toBeGreaterThan(0.9);
  });

  it('does not snap on the first frame', () => {
    const effect = new PixelateEffect({}, () => 1);
    effect.update(renderer, input, 1 / 60);
    expect(effect.clarity).toBeGreaterThan(0);
    expect(effect.clarity).toBeLessThan(0.5);
  });

  it('eases back when focus is released', () => {
    let target = 1;
    const effect = new PixelateEffect({}, () => target);
    run(effect, 1);
    expect(effect.clarity).toBe(1);

    target = 0;
    run(effect, 1);
    expect(effect.clarity).toBe(0);
  });

  it('settles exactly, so the uniform stops changing once focused', () => {
    const effect = new PixelateEffect({}, () => 1);
    run(effect, 2);
    const settled = effect.clarity;
    run(effect, 1);
    expect(effect.clarity).toBe(settled);
    expect(settled).toBe(1);
  });

  it('reaches a partial target without overshooting it', () => {
    const effect = new PixelateEffect({}, () => 0.6);
    for (let i = 0; i < 600; i++) {
      effect.update(renderer, input, 1 / 60);
      expect(effect.clarity).toBeLessThanOrEqual(0.6 + 1e-9);
    }
    expect(effect.clarity).toBeCloseTo(0.6, 6);
  });

  it('is frame-rate independent', () => {
    const slow = new PixelateEffect({}, () => 1);
    const fast = new PixelateEffect({}, () => 1);
    for (let i = 0; i < 6; i++) slow.update(renderer, input, 1 / 30);
    for (let i = 0; i < 12; i++) fast.update(renderer, input, 1 / 60);
    expect(fast.clarity).toBeCloseTo(slow.clarity, 4);
  });

  it('does not jump when a backgrounded tab hands back a huge delta', () => {
    const effect = new PixelateEffect({}, () => 1);
    effect.update(renderer, input, 30);
    // Clamped to a 0.1s step, so it eases from the frame it returns rather than
    // snapping straight to clear.
    expect(effect.clarity).toBeLessThan(0.7);
  });

  it('clamps clarity to 0…1 however it is set', () => {
    const effect = new PixelateEffect();
    effect.clarity = 5;
    expect(effect.clarity).toBe(1);
    effect.clarity = -5;
    expect(effect.clarity).toBe(0);
  });

  it('stays fully pixelated with no target supplied', () => {
    const effect = new PixelateEffect();
    run(effect, 1);
    expect(effect.clarity).toBe(0);
  });
});
