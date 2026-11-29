import { beforeEach, describe, expect, it } from 'vitest';
import { CATCH_GUARD, useFishing } from './fishingStore';
import { rollFish, SPECIES } from '@/scene/fishing';

describe('a catch', () => {
  beforeEach(() => {
    useFishing.getState().begin();
    useFishing.setState({ status: 'caught', clock: 10, since: 10, fish: rollFish(SPECIES[0]) });
  });

  it("isn't put away by the press that was still going when it landed", () => {
    useFishing.getState().press();
    useFishing.getState().tick(CATCH_GUARD * 0.5);
    useFishing.getState().press();
    expect(useFishing.getState().status).toBe('caught');
    expect(useFishing.getState().fish).not.toBeNull();
  });

  it('is put away by a press once it has been up a moment, and only the next press casts', () => {
    useFishing.getState().tick(CATCH_GUARD + 0.05);
    useFishing.getState().press();
    expect(useFishing.getState().status).toBe('ready');
    expect(useFishing.getState().fish).toBeNull();
    useFishing.getState().press();
    expect(useFishing.getState().status).toBe('winding');
  });
});
