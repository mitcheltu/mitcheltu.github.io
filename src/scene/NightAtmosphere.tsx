'use client';
import { useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

/** Height, middle-distance and far fog are evaluated in the material shader;
 * no transparent particle sheets or fullscreen postprocessing are needed. */
export function NightAtmosphere() {
  const scene = useThree(s => s.scene);
  useLayoutEffect(() => {
    const restore: (() => void)[] = [];
    const seen = new Set<THREE.Material>();
    scene.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (seen.has(material) || material instanceof THREE.ShaderMaterial) continue;
        seen.add(material);
        const previous = material.onBeforeCompile;
        const previousKey = material.customProgramCacheKey;
        const baseKey = previousKey.call(material);
        material.onBeforeCompile = function(shader: Parameters<THREE.Material['onBeforeCompile']>[0], renderer: THREE.WebGLRenderer) {
          previous.call(this, shader, renderer);
          shader.vertexShader = shader.vertexShader.replace('#include <fog_pars_vertex>', '#include <fog_pars_vertex>\nvarying vec3 vMistWorld;')
            .replace('#include <fog_vertex>', `#include <fog_vertex>
              vec4 mistPosition = vec4(transformed, 1.0);
              #ifdef USE_INSTANCING
                mistPosition = instanceMatrix * mistPosition;
              #endif
              vMistWorld = (modelMatrix * mistPosition).xyz;`);
          shader.fragmentShader = shader.fragmentShader.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\nvarying vec3 vMistWorld;')
            .replace('#include <fog_fragment>', `
              #ifdef USE_FOG
                float mistHeight = vMistWorld.y + dot(vMistWorld.xz, vMistWorld.xz) / 6000.0;
                float banks = 0.6 + 0.4 * sin(vMistWorld.x * 0.12 + sin(vMistWorld.z * 0.13) * 2.0);
                float lowMist = exp(-max(0.0, mistHeight) * 0.8) * banks * (1.0 - exp(-vFogDepth * 0.026));
                float middleMist = smoothstep(12.0, 43.0, vFogDepth) * 0.64;
                gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.055, 0.085, 0.105), lowMist * 0.38);
                gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, middleMist);
                gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(35.0, 54.0, vFogDepth));
              #endif`);
        };
        material.customProgramCacheKey = () => `${baseKey}:layered-night-fog-v1`;
        material.needsUpdate = true;
        restore.push(() => { material.onBeforeCompile = previous; material.customProgramCacheKey = previousKey; material.needsUpdate = true; });
      }
    });
    return () => restore.forEach(fn => fn());
  }, [scene]);
  return null;
}
