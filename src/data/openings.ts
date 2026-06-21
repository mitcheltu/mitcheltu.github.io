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

// Placeholder entries — replace name/moves/heroPieceId/project with real content later.
export const openings: Opening[] = [
  {
    id: 'opening-1', name: 'Opening One', eco: 'C60',
    sanMoves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'],
    heroPieceId: 'white-bishop-5',
    camera: { targetSquare: 'b5', azimuthDeg: 40, polarDeg: 65, distance: 4 },
    project: { title: 'Project One', description: 'TODO: describe project one.', tags: ['placeholder'], links: [{ label: 'Repo', url: 'https://example.com' }] },
  },
  {
    id: 'opening-2', name: 'Opening Two', eco: 'C50',
    sanMoves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'],
    heroPieceId: 'white-bishop-5',
    camera: { targetSquare: 'c4', azimuthDeg: -35, polarDeg: 60, distance: 4 },
    project: { title: 'Project Two', description: 'TODO: describe project two.', tags: ['placeholder'], links: [{ label: 'Repo', url: 'https://example.com' }] },
  },
  {
    id: 'opening-3', name: 'Opening Three', eco: 'D06',
    sanMoves: ['d4', 'd5', 'c4'],
    heroPieceId: 'white-pawn-2',
    camera: { targetSquare: 'c4', azimuthDeg: 25, polarDeg: 70, distance: 4 },
    project: { title: 'Project Three', description: 'TODO: describe project three.', tags: ['placeholder'], links: [{ label: 'Repo', url: 'https://example.com' }] },
  },
  {
    id: 'opening-4', name: 'Opening Four', eco: 'A15',
    sanMoves: ['c4', 'Nf6'],
    heroPieceId: 'white-pawn-2',
    camera: { targetSquare: 'c4', azimuthDeg: 50, polarDeg: 62, distance: 4.2 },
    project: { title: 'Project Four', description: 'TODO: describe project four.', tags: ['placeholder'], links: [{ label: 'Repo', url: 'https://example.com' }] },
  },
  {
    id: 'opening-5', name: 'Opening Five', eco: 'D02',
    sanMoves: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4'],
    heroPieceId: 'white-bishop-2',
    camera: { targetSquare: 'f4', azimuthDeg: -45, polarDeg: 58, distance: 4.2 },
    project: { title: 'Project Five', description: 'TODO: describe project five.', tags: ['placeholder'], links: [{ label: 'Repo', url: 'https://example.com' }] },
  },
];

export function getOpening(id: string): Opening {
  const o = openings.find(o => o.id === id);
  if (!o) throw new Error(`unknown opening: ${id}`);
  return o;
}
