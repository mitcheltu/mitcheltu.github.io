import { describe, it, expect, beforeEach } from 'vitest';
import { useExperience } from './experienceStore';

const s = () => useExperience.getState();

describe('experienceStore', () => {
  beforeEach(() => s().reset());

  it('starts at INTRO with no project selected', () => {
    expect(s().phase).toBe('INTRO');
    expect(s().selectedProjectId).toBeNull();
  });
  it('enter() advances INTRO -> OVERVIEW', () => {
    s().enter();
    expect(s().phase).toBe('OVERVIEW');
  });
  it('focusProject moves to PROJECT_FOCUS and records id', () => {
    s().enter();
    s().focusProject('p1');
    expect(s().phase).toBe('PROJECT_FOCUS');
    expect(s().selectedProjectId).toBe('p1');
  });
  it('focusChess moves to CHESS_FOCUS and clears project', () => {
    s().enter();
    s().focusProject('p1');
    s().focusChess();
    expect(s().phase).toBe('CHESS_FOCUS');
    expect(s().selectedProjectId).toBeNull();
  });
  it('viewArchive then back returns to CHESS_FOCUS', () => {
    s().enter();
    s().focusChess();
    s().viewArchive();
    expect(s().phase).toBe('CHESS_ARCHIVE');
    s().back();
    expect(s().phase).toBe('CHESS_FOCUS');
  });
  it('back from PROJECT_FOCUS returns to OVERVIEW and clears selection', () => {
    s().enter();
    s().focusProject('p1');
    s().back();
    expect(s().phase).toBe('OVERVIEW');
    expect(s().selectedProjectId).toBeNull();
  });
  it('reset returns to INTRO', () => {
    s().enter();
    s().focusProject('p1');
    s().reset();
    expect(s().phase).toBe('INTRO');
    expect(s().selectedProjectId).toBeNull();
  });
});
