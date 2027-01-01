import { ComponentType, LazyExoticComponent, lazy } from 'react';

const CHUNK_RELOAD_KEY = 'sp_chunk_reload_at_v1';
const CHUNK_RELOAD_COOLDOWN_MS = 15_000;

export function isDynamicImportError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error || '');
  return (
    /Failed to fetch dynamically imported module/i.test(msg) ||
    /Importing a module script failed/i.test(msg) ||
    /error loading dynamically imported module/i.test(msg) ||
    /Loading chunk [\w-]+ failed/i.test(msg)
  );
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function lazyWithRetry<T extends ComponentType<any>>(
  loader: () => Promise<{ default: T }>
): LazyExoticComponent<T> {
  return lazy(async () => {
    const retryDelays = [350, 900];

    for (let attempt = 0; attempt <= retryDelays.length; attempt += 1) {
      try {
        return await loader();
      } catch (err) {
        if (!isDynamicImportError(err)) {
          throw err;
        }
        if (attempt < retryDelays.length) {
          await wait(retryDelays[attempt]);
          continue;
        }

        if (typeof window !== 'undefined') {
          try {
            const lastReload = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || '0');
            if (!lastReload || Date.now() - lastReload > CHUNK_RELOAD_COOLDOWN_MS) {
              sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
              window.location.reload();
              return await new Promise<{ default: T }>(() => {
                // Keep Suspense fallback visible while page reloads cleanly
              });
            }
          } catch {
            // Fall through to throw error in restricted storage environments
          }
        }

        throw err;
      }
    }

    return loader();
  });
}
