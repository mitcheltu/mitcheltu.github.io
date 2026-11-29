import { careerStops, projectStops } from '@/data/showcase';
import type { MapMode } from '@/pixel/camera';

/**
 * Where the hero is, as a shareable address: #projects, #projects/nimbus,
 * #career, #career/stats; no hash is home. A hash keeps it working on static
 * hosting (GitHub Pages) with no server rewrites.
 */
export interface Route {
  mode: MapMode;
  /** The open project, or null for the overview. */
  project: number | null;
  /** The open role, or null for the career list. */
  role: number | null;
}

export const HOME: Route = { mode: 'home', project: null, role: null };

export const projectsRoute = (project: number | null = null): Route => ({ mode: 'projects', project, role: null });
export const careerRoute = (role: number | null = null): Route => ({ mode: 'career', project: null, role });

export function routeToHash(r: Route): string {
  if (r.mode === 'projects') return r.project === null ? 'projects' : `projects/${projectStops[r.project]?.id ?? ''}`;
  if (r.mode === 'career') return r.role === null ? 'career' : `career/${careerStops[r.role]?.id ?? ''}`;
  return '';
}

/** Anything unrecognised falls back to the nearest page that exists. */
export function parseHash(hash: string): Route {
  const [section, id] = hash.replace(/^#\/?/, '').split('/');
  if (section === 'projects') {
    const i = projectStops.findIndex((p) => p.id === id);
    return projectsRoute(i < 0 ? null : i);
  }
  if (section === 'career') {
    const i = careerStops.findIndex((c) => c.id === id);
    return careerRoute(i < 0 ? null : i);
  }
  return HOME;
}
