import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Mock browser globals before importing browser-facing router & store utilities
const lsStore = new Map<string, string>();
const ssStore = new Map<string, string>();

let mockPathname = '/';
let mockSearch = '';
const historyHistory: Array<{ mode: 'push' | 'replace'; url: string }> = [];

function createStorageMock(backing: Map<string, string>) {
  return {
    getItem: (k: string) => (backing.has(k) ? backing.get(k)! : null),
    setItem: (k: string, v: string) => {
      backing.set(k, String(v));
    },
    removeItem: (k: string) => {
      backing.delete(k);
    },
    clear: () => backing.clear(),
  };
}

function setMockUrl(url: string) {
  const [p, s] = url.split('?');
  mockPathname = p || '/';
  mockSearch = s ? `?${s}` : '';
}

(globalThis as Record<string, unknown>).localStorage = createStorageMock(lsStore);
(globalThis as Record<string, unknown>).sessionStorage = createStorageMock(ssStore);
(globalThis as Record<string, unknown>).PopStateEvent = class PopStateEvent {
  type: string;
  constructor(type: string) {
    this.type = type;
  }
};
(globalThis as Record<string, unknown>).window = {
  location: {
    get pathname() {
      return mockPathname;
    },
    get search() {
      return mockSearch;
    },
    origin: 'https://example.test',
    hostname: 'example.test',
    href: 'https://example.test/',
  },
  history: {
    pushState: (_state: unknown, _title: string, url: string) => {
      historyHistory.push({ mode: 'push', url });
      setMockUrl(url);
    },
    replaceState: (_state: unknown, _title: string, url: string) => {
      historyHistory.push({ mode: 'replace', url });
      setMockUrl(url);
    },
  },
  dispatchEvent: () => true,
  scrollTo: () => {},
};

async function run() {
  const router = await import('../src/utils/router');
  const store = await import('../src/store/platformStore');
  const fb = await import('../src/firebase');

  // Test 1: Opening site for first time (no auth, root '/')
  lsStore.clear();
  ssStore.clear();
  setMockUrl('/');
  assert.deepEqual(router.parseCurrentRoute(), { page: 'landing' });
  assert.equal(store.loadAuthSession(), null);

  // Test 2 & 3: Regular user / tenant login & close-reopen persistence
  store.saveAuthSession({
    role: 'user',
    uid: 'user-1',
    email: 'customer@example.com',
    name: 'عميل عادي',
  });
  setMockUrl('/');
  assert.deepEqual(router.parseCurrentRoute(), { page: 'landing' });
  assert.equal(store.loadAuthSession()?.role, 'user');

  // Tenant session persistence on /dashboard and /
  store.saveAuthSession({
    role: 'tenant',
    uid: 'tenant-1',
    email: 'owner@clinic.com',
    name: 'عيادة الشفاء',
    tenantId: 't-1',
  });
  assert.equal(store.loadAuthSession()?.role, 'tenant');

  // Forged or stale 'master' role in localStorage must NEVER be restored without Firebase verification
  store.saveAuthSession({
    role: 'master',
    uid: 'fake-uid',
    email: 'attacker@example.com',
    name: 'Attacker',
  });
  assert.equal(store.loadAuthSession(), null);

  // Test 4: Page refresh & redirect storage isolation
  router.savePostLoginRedirect('/master-admin');
  assert.equal(
    ssStore.get(router.POST_LOGIN_REDIRECT_KEY),
    undefined,
    'savePostLoginRedirect must reject /master-admin'
  );
  router.savePostLoginRedirect('/dashboard?tab=bookings&bookingId=bk-1');
  assert.equal(
    router.consumePostLoginRedirect(),
    '/dashboard?tab=bookings&bookingId=bk-1'
  );
  assert.equal(router.consumePostLoginRedirect(), null);

  // Test 5: Logout clears session, post-login redirect, and remembered master email; replaces URL to '/'
  router.savePostLoginRedirect('/dashboard?tab=subscription');
  fb.saveRememberedMasterEmail('admin@example.com');
  store.saveAuthSession({ role: 'user', uid: 'u1', email: 'u1@test.com', name: 'U1' });
  store.saveAuthSession(null);
  router.clearPostLoginRedirect();
  fb.clearRememberedMasterEmail();
  router.navigateTo('/', { replace: true });
  assert.equal(store.loadAuthSession(), null);
  assert.equal(ssStore.get(router.POST_LOGIN_REDIRECT_KEY), undefined);
  assert.equal(fb.getRememberedMasterEmail(), '');
  assert.equal(mockPathname, '/');
  assert.equal(historyHistory.at(-1)?.mode, 'replace');

  // Test 6 & 7: Opening '/' without login vs opening '/master-admin' directly
  setMockUrl('/');
  assert.deepEqual(router.parseCurrentRoute(), { page: 'landing' });
  setMockUrl('/?auth=login');
  assert.deepEqual(router.parseCurrentRoute(), { page: 'landing' });
  setMockUrl('/master-admin');
  assert.deepEqual(router.parseCurrentRoute(), {
    page: 'master-admin',
    tenantId: undefined,
    bookingId: undefined,
  });

  // Test 8: Verify Super Admin predicate rejects unauthorized / unverified users
  assert.equal(
    fb.isSuperAdminUser({ email: fb.SUPER_ADMIN_EMAIL, emailVerified: false } as never),
    false
  );
  assert.equal(
    fb.isSuperAdminUser({ email: 'normaluser@gmail.com', emailVerified: true } as never),
    false
  );
  assert.equal(
    fb.isSuperAdminUser({ email: fb.SUPER_ADMIN_EMAIL, emailVerified: true } as never),
    true
  );

  // Static invariant checks across LandingPage, App, and MasterAdminPage
  const landingSrc = fs.readFileSync(path.resolve('src/pages/LandingPage.tsx'), 'utf-8');
  const routeAuthMatch = landingSrc.match(
    /const routeAuthenticatedUser[\s\S]*?const emailLower/
  );
  assert.ok(routeAuthMatch, 'routeAuthenticatedUser block must exist');
  assert.equal(
    routeAuthMatch[0].includes('onEnsureAuthorizedData'),
    true,
    'LandingPage routeAuthenticatedUser must await authorized data before routing'
  );
  assert.equal(
    routeAuthMatch[0].includes("navigateTo('/master-admin')"),
    true,
    'LandingPage routeAuthenticatedUser should redirect verified Master Admin to /master-admin'
  );

  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf-8');
  assert.ok(
    appSrc.includes("if (data.url.startsWith('/master-admin') && !isSuperAdminUser(auth.currentUser))"),
    'App.tsx must guard SW notification deep-links against non-master users'
  );
  assert.ok(
    appSrc.includes("role: 'user'"),
    'App.tsx must reconcile normal authenticated Firebase users cleanly'
  );

  const masterSrc = fs.readFileSync(path.resolve('src/pages/MasterAdminPage.tsx'), 'utf-8');
  assert.ok(
    masterSrc.includes('الوصول غير مصرح به'),
    'MasterAdminPage must show strict unauthorized denial to non-master authenticated users'
  );

  console.log('ALL_8_AUTH_ROUTING_CHECKS_PASSED');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
