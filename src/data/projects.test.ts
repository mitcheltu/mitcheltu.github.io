import { describe, it, expect } from 'vitest';
import { projects, getProject, ProjectSchema } from './projects';
import repositories from './github-repositories.json';

describe('projects', () => {
  it('shows only the six most recently updated project repositories', () => {
    expect(projects).toHaveLength(6);
    expect(projects.map(p => p.id)).toEqual(repositories.filter(r => r.name !== 'mitcheltu').sort((a,b) => b.updated_at.localeCompare(a.updated_at)).slice(0,6).map(r => r.name));
  });
  it('every project passes the schema', () => {
    for (const p of projects) expect(() => ProjectSchema.parse(p)).not.toThrow();
  });
  it('has unique ids', () => {
    expect(new Set(projects.map((p) => p.id)).size).toBe(projects.length);
  });
  it('getProject returns by id and throws on unknown', () => {
    expect(getProject(projects[0].id).id).toBe(projects[0].id);
    expect(() => getProject('nope')).toThrow();
  });
});
