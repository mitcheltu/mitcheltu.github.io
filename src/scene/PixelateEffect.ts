import { Effect } from 'postprocessing';
import * as THREE from 'three';
import { resolvePixelParams, CLARITY_EASE, type PixelParams } from './pixelParams';

/**
 * Pixelation post-process — the world's only filter.
 *
 * Three things happen, and all three are needed. Snapping UVs alone gives you a
 * low-resolution render, which looks like a mistake; it only reads as *pixel
 * art* once the palette is reduced too.
 *
 *   1. SNAP.       UVs are quantised to a block grid, and each block samples
 *      its own centre. Sampling the centre rather than the corner matters —
 *      corner sampling shifts the whole image by half a block and makes the
 *      grid drift against the screen edges.
 *
 *   2. POSTERISE.  Each channel is quantised to a small number of levels. This
 *      is what turns a downscaled photo into something that looks drawn.
 *
 *   3. DITHER.     A 4×4 Bayer matrix offsets each pixel slightly before
 *      quantising, so smooth gradients break into stipple instead of hard
 *      bands. The threshold is keyed to the *block*, not the screen pixel, so
 *      the dither pattern moves with the blocks rather than crawling under
 *      them as the camera turns.
 *
 * CLARITY dissolves all three together. At clarity 1 the block size falls to a
 * single pixel and posterisation, dither and edge shading all go to zero, which
 * is mathematically identical to no filter at all — so a focused chess board is
 * rendered clean rather than merely less chunky. Interpolating one scalar in
 * the shader keeps the transition to a single uniform write per frame.
 *
 * The effect eases its own clarity inside update(), pulling the target from a
 * getter supplied at construction. Driving it from a React useFrame instead
 * would mean mutating a memoised value every frame, which the React Compiler
 * rules reject — and rightly: a shader animating itself off the render loop is
 * simply not React's business.
 */

const FRAGMENT = /* glsl */ `
uniform float uPixelSize;
uniform float uColorLevels;
uniform float uPosterize;
uniform float uDither;
uniform float uEdge;
uniform float uClarity;

// 4x4 Bayer ordered-dither threshold in 0..1.
float bayer(vec2 cell) {
  vec2 c = mod(cell, 4.0);
  int index = int(c.y) * 4 + int(c.x);
  float m[16];
  m[0]  =  0.0; m[1]  =  8.0; m[2]  =  2.0; m[3]  = 10.0;
  m[4]  = 12.0; m[5]  =  4.0; m[6]  = 14.0; m[7]  =  6.0;
  m[8]  =  3.0; m[9]  = 11.0; m[10] =  1.0; m[11] =  9.0;
  m[12] = 15.0; m[13] =  7.0; m[14] = 13.0; m[15] =  5.0;

  // WebGL1 forbids dynamic indexing of a local array, so unroll the lookup.
  float value = 0.0;
  for (int i = 0; i < 16; i++) {
    if (i == index) value = m[i];
  }
  return value / 16.0;
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  // Everything eases toward "no effect" together. At clarity 1 the block is one
  // screen pixel and every other term is zero, so the pass becomes a copy.
  float clarity = clamp(uClarity, 0.0, 1.0);
  float pixelSize = mix(uPixelSize, 1.0, clarity);
  float levels = mix(uColorLevels, 255.0, clarity);
  float posterize = uPosterize * (1.0 - clarity);
  float dither = uDither * (1.0 - clarity);
  float edge = uEdge * (1.0 - clarity);

  vec2 blocks = resolution / pixelSize;

  // -- 1. snap to the block grid, sampling each block's centre ---------------
  vec2 cell = floor(uv * blocks);
  vec2 snapped = (cell + 0.5) / blocks;
  vec3 color = texture2D(inputBuffer, snapped).rgb;

  // -- 2 & 3. dither, then posterise ----------------------------------------
  float threshold = (bayer(cell) - 0.5) * dither / levels;
  vec3 quantized = floor(color * levels + threshold + 0.5) / levels;
  color = mix(color, quantized, posterize);

  // -- block edge shading ---------------------------------------------------
  // Darkens the outer rim of each block. Subtle, but it gives the pixels a
  // sense of being physical tiles rather than flat fills.
  vec2 withinBlock = abs(fract(uv * blocks) - 0.5) * 2.0;
  float rim = max(withinBlock.x, withinBlock.y);
  color *= 1.0 - edge * smoothstep(0.75, 1.0, rim);

  outputColor = vec4(clamp(color, 0.0, 1.0), inputColor.a);
}
`;

export class PixelateEffect extends Effect {
  private readonly targetClarity: () => number;
  private readonly ease: number;

  constructor(
    params: Partial<PixelParams> = {},
    targetClarity: () => number = () => 0,
    ease = CLARITY_EASE,
  ) {
    const p = resolvePixelParams(params);

    super('PixelateEffect', FRAGMENT, {
      uniforms: new Map<string, THREE.Uniform>([
        ['uPixelSize', new THREE.Uniform(p.pixelSize)],
        ['uColorLevels', new THREE.Uniform(p.colorLevels)],
        ['uPosterize', new THREE.Uniform(p.posterize)],
        ['uDither', new THREE.Uniform(p.dither)],
        ['uEdge', new THREE.Uniform(p.edge)],
        ['uClarity', new THREE.Uniform(0)],
      ]),
    });

    this.targetClarity = targetClarity;
    this.ease = ease;
  }

  /** 0 = full pixelation, 1 = a clean render. */
  get clarity(): number {
    return this.uniforms.get('uClarity')?.value ?? 0;
  }

  set clarity(value: number) {
    const uniform = this.uniforms.get('uClarity');
    if (uniform) uniform.value = Math.min(1, Math.max(0, value));
  }

  update(
    _renderer: THREE.WebGLRenderer,
    _input: THREE.WebGLRenderTarget,
    deltaTime = 0,
  ) {
    // Clamped: a backgrounded tab hands back an enormous delta, which would
    // make the filter snap rather than ease on the first frame back.
    const dt = Math.min(deltaTime, 0.1);
    const target = this.targetClarity();
    const next =
      this.clarity + (target - this.clarity) * (1 - Math.exp(-this.ease * dt));
    // Settle exactly, so the uniform stops changing once focus has resolved.
    this.clarity = Math.abs(target - next) < 0.001 ? target : next;
  }
}
