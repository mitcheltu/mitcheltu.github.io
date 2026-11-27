import { describe, it, expect, beforeEach } from 'vitest';
import { useExperience, isFocused, type Phase } from './experienceStore';

const get = () => useExperience.getState();

beforeEach(() => get().reset());

describe('experience store', () => {
  it('starts at the entry gate', () => {
    expect(get().phase).toBe('GATE');
    expect(get().focused).toBeNull();
  });

  it('enters the world', () => {
    get().enter();
    expect(get().phase).toBe('EXPLORING');
  });

  it('focuses each interactable', () => {
    get().enter();
    get().focus('chess');
    expect(get().phase).toBe('FOCUS_CHESS');
    expect(get().focused).toBe('chess');

    get().focus('pond');
    expect(get().phase).toBe('FOCUS_POND');

    get().focus('track');
    expect(get().phase).toBe('FOCUS_TRACK');
  });

  it('backs out of a focus to walking', () => {
    get().enter();
    get().focus('pond');
    get().back();
    expect(get().phase).toBe('EXPLORING');
    expect(get().focused).toBeNull();
  });

  it('resets to the gate from anywhere', () => {
    get().enter();
    get().focus('track');
    get().reset();
    expect(get().phase).toBe('GATE');
    expect(get().focused).toBeNull();
  });
});

describe('isFocused', () => {
  it('is false while walking or gated', () => {
    expect(isFocused('GATE')).toBe(false);
    expect(isFocused('EXPLORING')).toBe(false);
  });

  it('is true for every seated phase', () => {
    const seated: Phase[] = [
      'FOCUS_CHESS',
      'FOCUS_POND',
      'FOCUS_TRACK',
    ];
    for (const p of seated) expect(isFocused(p)).toBe(true);
  });
});
