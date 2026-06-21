import { describe, it, expect } from 'vitest';
import { openings, getOpening, OpeningSchema } from './openings';

describe('openings', () => {
  it('ships exactly 5 placeholder openings', () => {
    expect(openings).toHaveLength(5);
  });
  it('every opening passes the schema', () => {
    for (const o of openings) expect(() => OpeningSchema.parse(o)).not.toThrow();
  });
  it('has unique ids', () => {
    expect(new Set(openings.map(o => o.id)).size).toBe(5);
  });
  it('getOpening returns by id and throws on unknown', () => {
    expect(getOpening(openings[0].id).id).toBe(openings[0].id);
    expect(() => getOpening('nope')).toThrow();
  });
});
