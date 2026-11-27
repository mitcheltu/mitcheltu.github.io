/** Overlapping solid layers join the face to its offset lower edge. */
export function keycapShadow(depth: number) {
  const layers = Array.from({ length: 32 }, (_, i) => {
    const y = depth * (i + 1) / 32;
    return (-y * .42).toFixed(2) + 'px ' + y.toFixed(2) + 'px 0 ' + (i < 25 ? 'var(--cap-edge)' : 'var(--cap-dark)');
  });
  return ['inset 0 2px 1px #ffffff66', 'inset 0 -4px 0 #0000000d', ...layers, (-depth * .42 - 4) + 'px ' + (depth + 14) + 'px 24px #0005'].join(',');
}
