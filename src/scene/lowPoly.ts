import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * The world's look (docs/specs/2026-11-27-soft-poly-world-design.md): solid
 * colours, flat shading, no textures. Everything is built here from a few
 * primitives, so the world downloads as code rather than models.
 */

export const PALETTE = {
  grass: ['#8cc461', '#9fd06c', '#7ab755', '#b2db7c', '#6aa74b'],
  ground: '#96c86a',
  clearing: '#a9d37a',
  sand: '#e8d6a6',
  earth: '#9b6b45',
  earthDark: '#7a5236',
  pine: ['#3f8a52', '#4c9a5a', '#5aa85f', '#357a4a', '#67b066'],
  round: ['#8cc35a', '#a6d26a', '#74b04f', '#b7d977', '#96c860'],
  trunk: '#8a5a3b',
  rock: ['#a7adb3', '#bfc4c8', '#8f969c'],
  wood: '#a8744a',
  woodDark: '#6e4a30',
  water: '#5ec4de',
  shallows: '#b4ecf2',
  stone: '#e2c99a',
  flowers: ['#ffffff', '#ffe27a', '#ffb3c7', '#f7f0d0'],
} as const;

export function flat(color: THREE.ColorRepresentation = '#ffffff', extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.92, metalness: 0, ...extra });
}

/** Mulberry32, so every visit plants the same world. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // Primitives mix indexed and non-indexed geometry; merging needs one kind.
  const flatParts = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const merged = mergeGeometries(flatParts)!;
  parts.forEach((p) => p.dispose());
  flatParts.forEach((p) => p.dispose());
  return merged;
}

/** Pine crown: three stacked cones, for a tree `h` tall standing at the origin. */
export function pineCrown(h = 6, variant = 0): THREE.BufferGeometry {
  const sides = variant ? 6 : 7;
  return merge([0, 1, 2].map((k) => {
    const r = ((1.55 - k * 0.38) * h) / 6;
    return new THREE.ConeGeometry(r, h * (0.42 - k * 0.06), sides).rotateY(k * 0.7 + variant).translate(0, h * (0.36 + k * 0.2), 0);
  }));
}

export function pineTrunk(h = 6): THREE.BufferGeometry {
  return new THREE.CylinderGeometry((0.22 * h) / 6, (0.3 * h) / 6, h * 0.25, 6).translate(0, h * 0.12, 0);
}

/** Round tree crown: two or three faceted blobs on a short trunk. */
export function roundCrown(h = 4.6): THREE.BufferGeometry {
  return merge([
    new THREE.IcosahedronGeometry(h * 0.34, 1).translate(0, h * 0.72, 0),
    new THREE.IcosahedronGeometry(h * 0.27, 1).rotateX(0.7).translate(h * 0.16, h * 0.82, h * 0.1),
    new THREE.IcosahedronGeometry(h * 0.24, 1).rotateZ(0.5).translate(-h * 0.15, h * 0.66, -h * 0.12),
  ]);
}

export function roundTrunk(h = 4.6): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(0.2, 0.3, h * 0.55, 6).translate(0, h * 0.27, 0);
}

/** One tuft: seven short, wide blades fanning out, darker at the base, so clumps read as soft. */
export function grassTuft(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 8; k++) {
    // Short, wide blades, splayed out: soft clumps rather than spikes at eye level.
    const c = new THREE.ConeGeometry(0.11, 0.3, 3, 1, true).translate(0, 0.15, 0).rotateZ((k % 4 - 1.5) * 0.34).rotateY(k * 0.8);
    const pos = c.attributes.position, cols: number[] = [];
    for (let i = 0; i < pos.count; i++) { const v = 0.7 + 0.3 * Math.min(1, pos.getY(i) / 0.3 + 0.1); cols.push(v, v, v); }
    c.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    parts.push(c);
  }
  return merge(parts);
}

export function rockGeometry(): THREE.BufferGeometry {
  return new THREE.DodecahedronGeometry(1, 0);
}

/** A lantern post: wooden post, glowing box, little roof. Two parts: frame and lamp. */
export function lanternFrame(): THREE.BufferGeometry {
  return merge([
    new THREE.CylinderGeometry(0.07, 0.09, 2, 6).translate(0, 1, 0),
    new THREE.ConeGeometry(0.42, 0.32, 4).rotateY(Math.PI / 4).translate(0, 2.55, 0),
    new THREE.BoxGeometry(0.5, 0.06, 0.5).translate(0, 1.88, 0),
  ]);
}

export function lanternLamp(): THREE.BufferGeometry {
  return new THREE.BoxGeometry(0.42, 0.5, 0.42).translate(0, 2.15, 0);
}
