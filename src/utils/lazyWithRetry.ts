import { ComponentType, LazyExoticComponent, lazy } from 'react';

const CHUNK_RELOAD_KEY = 'sp_chunk_reload_at_v1';
const CHUNK_RELOAD_COOLDOWN_MS = 15_000;
const LAZY_IMPORT_TIMEOUT_MS = 12_000;
const RELOAD_GRACE_MS = 2_200;

export function isReactDispatcherError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error || '');
  return (
    /Cannot read properties of null \(reading '(?:useState|useEffect|useRef|useMemo|useCallback|useContext|useReducer|useLayoutEffect|useSyncExternalStore)'\)/i.test(
      msg
    ) ||
    /null is not an object \(evaluating '[^']*\.(?:useState|useEffect|useRef|useMemo|useCallback|useContext)'\)/i.test(
      msg
    ) ||
    /Invalid hook call/i.test(msg)
  );
}

export function isDynamicImportError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error || '');
  return (
    /Failed to fetch dynamically imported module/i.test(msg) ||
    /Importing a module script failed/i.test(msg) ||
    /error loading dynamically imported module/i.test(msg) ||
    /Loading chunk [\w-]+ failed/i.test(msg) ||
    /ChunkLoadError/i.test(msg) ||
    /Outdated Optimize Dep/i.test(msg) ||
    /\b504\b.*(?:Outdated|Gateway|Optimize)/i.test(msg) ||
    /TypeError:\s*Failed to fetch/i.test(msg) ||
    /TypeError:\s*Load failed/i.test(msg) ||
    /LAZY_IMPORT_TIMEOUT/i.test(msg)
  );
}

export function triggerGuardedHardReload(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const lastReload = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || '0');
    if (lastReload && Date.now() - lastReload <= CHUNK_RELOAD_COOLDOWN_MS) {
      return false;
    }
    sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
  } catch {
    // Continue to reload even if sessionStorage is restricted
  }
  window.location.reload();
  return true;
}

export function forceHardReload(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(CHUNK_RELOAD_KEY);
  } catch {
    // Ignore storage errors
  }
  window.location.reload();
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error('LAZY_IMPORT_TIMEOUT: Page chunk took too long to load.'));
    }, ms);

    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export function lazyWithRetry<T extends ComponentType<any>>(
  loader: () => Promise<{ default: T }>
): LazyExoticComponent<T> {
  return lazy(async () => {
    const retryDelays = [350, 900];

    for (let attempt = 0; attempt <= retryDelays.length; attempt += 1) {
      try {
        return await withTimeout(loader(), LAZY_IMPORT_TIMEOUT_MS);
      } catch (err) {
        if (!isDynamicImportError(err) && !isReactDispatcherError(err)) {
          throw err;
        }
        if (attempt < retryDelays.length) {
          await wait(retryDelays[attempt]);
          continue;
        }

        if (triggerGuardedHardReload()) {
          // Wait briefly for navigation to start, then fail cleanly instead of hanging Suspense forever
          await wait(RELOAD_GRACE_MS);
        }

        throw err;
      }
    }

    return withTimeout(loader(), LAZY_IMPORT_TIMEOUT_MS);
  });
}
