import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { withFallback } from './withFallback';

interface Store {
  read: () => Promise<string>;
  write: (value: string) => Promise<string>;
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('withFallback', () => {
  it('uses the primary while it works', async () => {
    const primary: Store = {
      read: async () => 'remote',
      write: async (v) => `remote:${v}`,
    };
    const fallback: Store = {
      read: async () => 'local',
      write: async (v) => `local:${v}`,
    };

    const repo = withFallback<Store>(primary, fallback, 'test');
    await expect(repo.read()).resolves.toBe('remote');
    await expect(repo.write('x')).resolves.toBe('remote:x');
  });

  it('falls back when the primary throws', async () => {
    const primary: Store = {
      read: async () => {
        throw new Error('getaddrinfo ENOTFOUND');
      },
      write: async () => {
        throw new Error('getaddrinfo ENOTFOUND');
      },
    };
    const fallback: Store = {
      read: async () => 'local',
      write: async (v) => `local:${v}`,
    };

    const repo = withFallback<Store>(primary, fallback, 'test');
    await expect(repo.read()).resolves.toBe('local');
    await expect(repo.write('x')).resolves.toBe('local:x');
  });

  it('passes arguments through to the fallback', async () => {
    const write = vi.fn(async (v: string) => `local:${v}`);
    const repo = withFallback<Store>(
      {
        read: async () => 'remote',
        write: async () => {
          throw new Error('down');
        },
      },
      { read: async () => 'local', write },
      'test',
    );

    await repo.write('payload');
    expect(write).toHaveBeenCalledWith('payload');
  });

  it('warns once, not once per request', async () => {
    const repo = withFallback<Store>(
      {
        read: async () => {
          throw new Error('down');
        },
        write: async () => 'unused',
      },
      { read: async () => 'local', write: async () => 'local' },
      'test',
    );

    for (let i = 0; i < 5; i++) await repo.read();
    expect(console.warn).toHaveBeenCalledTimes(1);
  });

  it('recovers on its own once the primary comes back', async () => {
    let healthy = false;
    const repo = withFallback<Store>(
      {
        read: async () => {
          if (!healthy) throw new Error('down');
          return 'remote';
        },
        write: async () => 'unused',
      },
      { read: async () => 'local', write: async () => 'local' },
      'test',
    );

    await expect(repo.read()).resolves.toBe('local');
    healthy = true;
    await expect(repo.read()).resolves.toBe('remote');
  });
});
