import { describe, it, expect } from 'vitest';
import { projects, getProject, ProjectSchema } from './projects';

describe('projects', () => {
  it('ships exactly 5 placeholder projects', () => {
    expect(projects).toHaveLength(5);
  });
  it('every project passes the schema', () => {
    for (const p of projects) expect(() => ProjectSchema.parse(p)).not.toThrow();
  });
  it('has unique ids', () => {
    expect(new Set(projects.map((p) => p.id)).size).toBe(5);
  });
  it('getProject returns by id and throws on unknown', () => {
    expect(getProject(projects[0].id).id).toBe(projects[0].id);
    expect(() => getProject('nope')).toThrow();
  });
});
