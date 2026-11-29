import { describe, expect, it } from 'vitest';
import { careerStops, projectStops } from '@/data/showcase';
import { careerRoute, HOME, parseHash, projectsRoute, routeToHash } from './route';

describe('hero routes', () => {
  it('round-trips every page through its address', () => {
    const routes = [HOME, projectsRoute(), careerRoute(), ...projectStops.map((_, i) => projectsRoute(i)), ...careerStops.map((_, i) => careerRoute(i))];
    for (const r of routes) expect(parseHash(`#${routeToHash(r)}`)).toEqual(r);
  });

  it('uses readable ids', () => {
    expect(routeToHash(projectsRoute(2))).toBe('projects/nimbus');
    expect(routeToHash(careerRoute(careerStops.findIndex((c) => c.id === 'stats')))).toBe('career/stats');
    expect(routeToHash(HOME)).toBe('');
  });

  it('falls back to the nearest page for unknown addresses', () => {
    expect(parseHash('#projects/nope')).toEqual(projectsRoute());
    expect(parseHash('#career/nope')).toEqual(careerRoute());
    expect(parseHash('#whatever')).toEqual(HOME);
    expect(parseHash('')).toEqual(HOME);
  });
});
