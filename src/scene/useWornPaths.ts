'use client';
import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { GRID_SIZE, GRID_CELLS } from '@/lib/wornPaths';

/**
 * Fetches the world's accumulated wear and hands back a texture the ground
 * material samples.
 *
 * One red channel, one byte per cell, no mipmaps: the grid is 128² and gets
 * stretched over the whole world, so linear filtering between neighbouring
 * cells is exactly the softening a trodden path wants.
 */
export function useWornPaths(): THREE.DataTexture | null {
  const [texture, setTexture] = useState<THREE.DataTexture | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const res = await fetch('/api/paths');
        if (!res.ok) return;
        const { grid } = (await res.json()) as { grid: string };
        const bytes = Uint8Array.from(atob(grid), (c) => c.charCodeAt(0));
        if (cancelled || bytes.length !== GRID_CELLS) return;

        const tex = new THREE.DataTexture(
          bytes,
          GRID_SIZE,
          GRID_SIZE,
          THREE.RedFormat,
          THREE.UnsignedByteType,
        );
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.needsUpdate = true;
        setTexture(tex);
      } catch {
        // No paths is a perfectly good state — the world just looks untrodden.
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  // Free the GPU allocation when the texture is replaced or the world unmounts.
  useEffect(() => () => texture?.dispose(), [texture]);

  return texture;
}
