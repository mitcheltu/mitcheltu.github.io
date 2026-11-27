'use client';
import { useMemo } from 'react';
import { generateTrees } from './treeLayout';
import { ForestInstances } from './ForestInstances';
import { asset } from '@/lib/asset';
export function Trees() {
  const trees = useMemo(() => generateTrees(), []);
  return <group data-trees><ForestInstances url={asset('/models/forest/tree_small_02/tree_small_02-far.glb')} placements={trees} height={8} maxDistance={48} padding={4} /></group>;
}
