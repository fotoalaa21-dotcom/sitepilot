interface PublicTenantsCacheEntry {
  fetchedAt: number;
  tenants: Record<string, any>[];
  usdToTryRate: number;
  platformSettings: Record<string, unknown>;
  plans: unknown[];
  modules: unknown[];
}


const PUBLIC_TENANTS_CACHE_TTL_MS = 5 * 60_000; // 5 minutes server-side cache
let cachedPublicTenants: PublicTenantsCacheEntry | null = null;
let cachedPublicTenantsInFlight: Promise<PublicTenantsCacheEntry> | null = null;

export async function getCachedPublicTenants(
  fetcher: () => Promise<PublicTenantsCacheEntry>
): Promise<PublicTenantsCacheEntry> {
  const now = Date.now();
  if (cachedPublicTenants && now - cachedPublicTenants.fetchedAt < PUBLIC_TENANTS_CACHE_TTL_MS) {
    return cachedPublicTenants;
  }
  if (cachedPublicTenantsInFlight) return cachedPublicTenantsInFlight;

  const promise = (async () => {
    const res = await fetcher();
    cachedPublicTenants = res;
    return res;
  })().finally(() => {
    cachedPublicTenantsInFlight = null;
  });

  cachedPublicTenantsInFlight = promise;
  return promise;
}
