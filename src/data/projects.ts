import { z } from 'zod';

export const ProjectSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  image: z.string(), // path under /public; placeholder for now
  description: z.string(),
  tags: z.array(z.string()),
  links: z.array(z.object({ label: z.string(), url: z.url() })),
  table: z.object({
    position: z.tuple([z.number(), z.number(), z.number()]),
    rotationY: z.number().optional(),
  }),
});

export type Project = z.infer<typeof ProjectSchema>;

// Placeholder content — replace title/image/description/links later.
// Tables are laid out in a row along the river (z = 0), spaced 2.4 units.
export const projects: Project[] = [
  { id: 'project-1', title: 'Project One', image: '/projects/placeholder.svg',
    description: 'TODO: describe this project.', tags: ['placeholder'],
    links: [{ label: 'Repo', url: 'https://example.com' }],
    table: { position: [-4.8, 0, 0] } },
  { id: 'project-2', title: 'Project Two', image: '/projects/placeholder.svg',
    description: 'TODO: describe this project.', tags: ['placeholder'],
    links: [{ label: 'Repo', url: 'https://example.com' }],
    table: { position: [-2.4, 0, 0] } },
  { id: 'project-3', title: 'Project Three', image: '/projects/placeholder.svg',
    description: 'TODO: describe this project.', tags: ['placeholder'],
    links: [{ label: 'Repo', url: 'https://example.com' }],
    table: { position: [0, 0, 0] } },
  { id: 'project-4', title: 'Project Four', image: '/projects/placeholder.svg',
    description: 'TODO: describe this project.', tags: ['placeholder'],
    links: [{ label: 'Repo', url: 'https://example.com' }],
    table: { position: [2.4, 0, 0] } },
  { id: 'project-5', title: 'Project Five', image: '/projects/placeholder.svg',
    description: 'TODO: describe this project.', tags: ['placeholder'],
    links: [{ label: 'Repo', url: 'https://example.com' }],
    table: { position: [4.8, 0, 0] } },
];

export function getProject(id: string): Project {
  const p = projects.find((p) => p.id === id);
  if (!p) throw new Error(`unknown project: ${id}`);
  return p;
}
