import { describe, it, expect, beforeEach } from 'vitest';
import { useExperience } from './experienceStore';

const s = () => useExperience.getState();

describe('experienceStore', () => {
  beforeEach(() => s().reset());

  it('starts IDLE with no selection', () => {
    expect(s().phase).toBe('IDLE');
    expect(s().selectedOpeningId).toBeNull();
  });
  it('selectOpening moves to OPENING_SELECTED and records id', () => {
    s().selectOpening('opening-1');
    expect(s().phase).toBe('OPENING_SELECTED');
    expect(s().selectedOpeningId).toBe('opening-1');
  });
  it('startCinematic then finishCinematic reaches PROJECT_REVEALED', () => {
    s().selectOpening('opening-1');
    s().startCinematic();
    expect(s().phase).toBe('PLAYING_OPENING');
    s().finishCinematic();
    expect(s().phase).toBe('PROJECT_REVEALED');
  });
  it('back from PROJECT_REVEALED returns to IDLE and clears selection', () => {
    s().selectOpening('opening-1'); s().startCinematic(); s().finishCinematic();
    s().back();
    expect(s().phase).toBe('IDLE');
    expect(s().selectedOpeningId).toBeNull();
  });
});
