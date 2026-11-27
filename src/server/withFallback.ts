/**
 * Degrade to a local repository when the remote one cannot be reached.
 *
 * The world's contributions are ambient — footprints in the grass, a list of
 * sprint times. If Supabase is unreachable (DNS failure, an antivirus
 * intercepting TLS, an outage, a project that no longer exists), the right
 * outcome is a world that still works with whatever this instance knows about,
 * not a 500 that takes down the page.
 *
 * The trade-off is explicit: while the remote is down, writes land in memory
 * and are lost when the process restarts. For footsteps and scores that is
 * plainly better than refusing to render. It would NOT be acceptable for
 * anything a visitor believes they have permanently saved.
 *
 * Both repositories expose only async methods, which is what makes a single
 * proxy sufficient here.
 */
export function withFallback<T extends object>(
  primary: T,
  fallback: T,
  label: string,
): T {
  let warned = false;

  return new Proxy(primary, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof value !== 'function') return value;

      return async (...args: unknown[]) => {
        try {
          return await (value as (...a: unknown[]) => unknown).apply(target, args);
        } catch (error) {
          // One line per process, not one per request — a sustained outage
          // should not bury the rest of the log.
          if (!warned) {
            warned = true;
            console.warn(
              `[${label}] remote unavailable, serving from memory:`,
              error instanceof Error ? error.message : error,
            );
          }
          const local = Reflect.get(fallback, prop) as (...a: unknown[]) => unknown;
          return local.apply(fallback, args);
        }
      };
    },
  }) as T;
}
