import { Silkscreen, Space_Mono } from 'next/font/google';

/** Pixel font for the name (drawn into the cell mask), and a sharp mono for the few lines of UI. */
export const pixelFont = Silkscreen({ weight: ['400', '700'], subsets: ['latin'], variable: '--font-pixel', display: 'swap' });
export const monoFont = Space_Mono({ weight: ['400', '700'], subsets: ['latin'], variable: '--font-mono-ui', display: 'swap' });
