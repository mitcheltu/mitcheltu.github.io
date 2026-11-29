import { IBM_Plex_Sans, Silkscreen, Space_Mono } from 'next/font/google';

/** Pixel font for the name and short titles, a sharp mono for labels, and a plain sans for anything read at length. */
export const pixelFont = Silkscreen({ weight: ['400', '700'], subsets: ['latin'], variable: '--font-pixel', display: 'swap' });
export const monoFont = Space_Mono({ weight: ['400', '700'], subsets: ['latin'], variable: '--font-mono-ui', display: 'swap' });
export const sansFont = IBM_Plex_Sans({ weight: ['400', '500', '700'], subsets: ['latin'], variable: '--font-sans', display: 'swap' });
