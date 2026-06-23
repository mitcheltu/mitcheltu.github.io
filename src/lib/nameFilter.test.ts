import { describe, it, expect } from 'vitest';
import { cleanName } from './nameFilter';

describe('cleanName', () => {
  it('accepts a normal name (trimmed)', () => {
    expect(cleanName('  Mitch ')).toEqual({ ok: true, name: 'Mitch' });
  });
  it('rejects empty and too-long names', () => {
    expect(cleanName('').ok).toBe(false);
    expect(cleanName('x'.repeat(25)).ok).toBe(false);
  });
  it('rejects profanity, including simple leetspeak', () => {
    expect(cleanName('shit').ok).toBe(false);
    expect(cleanName('sh1t').ok).toBe(false);
    expect(cleanName('A$$hole').ok).toBe(false);
  });
});
