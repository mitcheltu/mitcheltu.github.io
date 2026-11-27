/**
 * Paints the name into an RG mask: red = the letters, green = a blurred halo
 * the shader uses to clear the cloud behind them. The shader samples it at each
 * hexagon centre, so the letters come out built from cells.
 *
 * The halo uses shadowBlur (with the glyphs drawn off-canvas so only their
 * shadow lands) rather than ctx.filter, which Safari does not support.
 */
export function paintNameMask(ctx: CanvasRenderingContext2D, w: number, h: number, scale: number, family: string): void {
  const lines = w / scale < 720 ? ['MITCHEL', 'TU'] : ['MITCHEL TU'];
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 100px ${family}`;
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const size = Math.min((100 * w * 0.84) / widest, (h * 0.3) / lines.length, 260 * scale);
  ctx.font = `700 ${size.toFixed(0)}px ${family}`;
  const lead = size * 1.05, top = h * 0.49 - ((lines.length - 1) * lead) / 2;
  ctx.globalCompositeOperation = 'lighter';

  const off = w * 3;
  ctx.shadowColor = 'rgb(0,255,0)';
  ctx.shadowBlur = 30 * scale;
  ctx.shadowOffsetX = off;
  ctx.fillStyle = 'rgb(0,255,0)';
  ctx.strokeStyle = 'rgb(0,255,0)';
  ctx.lineWidth = 40 * scale;
  ctx.lineJoin = 'round';
  lines.forEach((l, i) => { ctx.strokeText(l, w / 2 - off, top + i * lead); ctx.fillText(l, w / 2 - off, top + i * lead); });

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.fillStyle = 'rgb(255,0,0)';
  lines.forEach((l, i) => ctx.fillText(l, w / 2, top + i * lead));
  ctx.globalCompositeOperation = 'source-over';
}
