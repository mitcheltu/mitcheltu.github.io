import { z } from 'zod';

export const CameraKeyframeSchema = z.object({
  targetSquare: z.string(),
  azimuthDeg: z.number(),
  polarDeg: z.number(),
  distance: z.number().positive(),
  roll: z.number().optional(),
});

export const ProjectSchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().optional(),
  description: z.string(),
  tags: z.array(z.string()),
  links: z.array(z.object({ label: z.string(), url: z.url() })),
  media: z.array(z.object({ type: z.enum(['image', 'video']), src: z.string() })).optional(),
});

export const OpeningSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  eco: z.string().optional(),
  sanMoves: z.array(z.string()).min(1),
  heroPieceId: z.string().min(1),
  camera: CameraKeyframeSchema,
  project: ProjectSchema,
});

export type Opening = z.infer<typeof OpeningSchema>;

// Five common white openings, each tied to a DISTINCT hero piece so every
// reveal frames a different model. Pieces don't move, so `camera.targetSquare`
// is the hero piece's *starting* square; the camera approaches from White's
// side (azimuth ~180°), close and side-on, and rolls 90°.
// Project copy is placeholder — replace title/description/links with real
// content later (the system is fully data-driven).
export const openings: Opening[] = [
  {
    id: 'ruy-lopez', name: 'Ruy Lopez', eco: 'C60',
    sanMoves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'],
    heroPieceId: 'white-bishop-5', // f1 light-squared bishop
    camera: { targetSquare: 'f1', azimuthDeg: 195, polarDeg: 80, distance: 1.8, roll: 90 },
    project: { title: 'Project One', description: 'TODO: describe this project.', tags: ['placeholder'], links: [{ label: 'Repo', url: 'https://example.com' }] },
  },
  {
    id: 'london-system', name: 'London System', eco: 'D02',
    sanMoves: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4'],
    heroPieceId: 'white-bishop-2', // c1 dark-squared bishop
    camera: { targetSquare: 'c1', azimuthDeg: 165, polarDeg: 80, distance: 1.8, roll: 90 },
    project: { title: 'Project Two', description: 'TODO: describe this project.', tags: ['placeholder'], links: [{ label: 'Repo', url: 'https://example.com' }] },
  },
  {
    id: 'vienna-game', name: 'Vienna Game', eco: 'C25',
    sanMoves: ['e4', 'e5', 'Nc3'],
    heroPieceId: 'white-knight-1', // b1 queen's knight
    camera: { targetSquare: 'b1', azimuthDeg: 168, polarDeg: 78, distance: 1.8, roll: 90 },
    project: { title: 'Project Three', description: 'TODO: describe this project.', tags: ['placeholder'], links: [{ label: 'Repo', url: 'https://example.com' }] },
  },
  {
    id: 'reti-opening', name: 'Réti Opening', eco: 'A09',
    sanMoves: ['Nf3', 'd5', 'c4'],
    heroPieceId: 'white-knight-6', // g1 king's knight
    camera: { targetSquare: 'g1', azimuthDeg: 192, polarDeg: 78, distance: 1.8, roll: 90 },
    project: { title: 'Project Four', description: 'TODO: describe this project.', tags: ['placeholder'], links: [{ label: 'Repo', url: 'https://example.com' }] },
  },
  {
    id: 'queens-gambit', name: "Queen's Gambit", eco: 'D06',
    sanMoves: ['d4', 'd5', 'c4'],
    heroPieceId: 'white-queen-3', // d1 queen
    camera: { targetSquare: 'd1', azimuthDeg: 180, polarDeg: 78, distance: 2.1, roll: 90 },
    project: { title: 'Project Five', description: 'TODO: describe this project.', tags: ['placeholder'], links: [{ label: 'Repo', url: 'https://example.com' }] },
  },
];

export function getOpening(id: string): Opening {
  const o = openings.find(o => o.id === id);
  if (!o) throw new Error(`unknown opening: ${id}`);
  return o;
}
