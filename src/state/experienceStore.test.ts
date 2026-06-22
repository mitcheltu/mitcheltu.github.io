import { describe, it, expect, beforeEach } from 'vitest';
import { useExperience } from './experienceStore';

const s = () => useExperience.getState();

describe('experienceStore', () => {
  beforeEach(() => s().reset());

  it('starts at the INTRO establishing shot with no selection', () => {
    expect(s().phase).toBe('INTRO');
    expect(s().selectedOpeningId).toBeNull();
  });
  it('enter() advances INTRO -> IDLE', () => {
    s().enter();
    expect(s().phase).toBe('IDLE');
  });
  it('selectOpening moves into the cinematic and records id', () => {
    s().enter();
    s().selectOpening('opening-1');
    expect(s().phase).toBe('PLAYING_OPENING');
    expect(s().selectedOpeningId).toBe('opening-1');
  });
  it('finishCinematic reaches PROJECT_REVEALED', () => {
    s().enter();
    s().selectOpening('opening-1');
    s().finishCinematic();
    expect(s().phase).toBe('PROJECT_REVEALED');
  });
  it('back from PROJECT_REVEALED returns to IDLE and clears selection', () => {
    s().enter();
    s().selectOpening('opening-1');
    s().finishCinematic();
    s().back();
    expect(s().phase).toBe('IDLE');
    expect(s().selectedOpeningId).toBeNull();
  });
  it('reset returns to INTRO and clears selection', () => {
    s().enter();
    s().selectOpening('opening-1');
    s().reset();
    expect(s().phase).toBe('INTRO');
    expect(s().selectedOpeningId).toBeNull();
  });
});
