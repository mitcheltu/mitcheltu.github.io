// The HUD icons as plain SVG path data on the same 24-unit grid, for drawing
// into canvases (the floating hexagons in the world). Strokes unless marked filled.

export interface IconPath { d: string[]; filled?: boolean }

export const ICON_PATHS = {
  knight: { d: ['M6 21h12M7.5 21c0-4 1.5-5.5 3.5-7.5-2 .3-3.5.6-5-.5L9 5.5 10 3l1.5 2c4.5.5 7 4 7 9.5V21', 'M11.5 8.5h.5'] },
  rod: { d: ['M3 21 19 3M19 3v11.5', 'M17.5 17.5c0 1.4 1 2.5 2 2.5s1.5-.8 1.5-1.7', 'M5.5 16h3v3'] },
  run: { d: ['M16.3 4.5a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 1 1 3.6 0', 'm6 21 3.5-5.5 3 2.5 1-6-3.5-.5L7 14M13.5 12l2.5 3h4M10 11.5 12 8l4 1'] },
  door: { d: ['M5 21V3h11v18M3 21h18', 'M16 4.5 20 6v15', 'M12.5 12h.5'] },
  mail: { d: ['M3 5.5h18v13H3Z', 'm3 6 9 7 9-7'] },
  play: { d: ['M8 5v14l11-7Z'], filled: true },
  drag: { d: ['M12 3v18M3 12h18', 'M12 3 9 6m3-3 3 3M12 21l-3-3m3 3 3-3M3 12l3-3m-3 3 3 3M21 12l-3-3m3 3-3 3'] },
} satisfies Record<string, IconPath>;

export type IconName = keyof typeof ICON_PATHS;
