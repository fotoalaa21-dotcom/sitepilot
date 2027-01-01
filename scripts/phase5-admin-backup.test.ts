import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import {
  exportFirestoreReadOnlyBackup,
  isExcludedBackupCollection,
  isSensitiveFieldName,
  looksLikeSecretValue,
  registerAdminBackupRoutes,
  type ReadOnlyCollectionRefLike,
  type ReadOnlyFirestoreLike,
} from '../serverBackup.js';

interface FakeDoc {
  id: string;
  data: Record<string, unknown>;
  subcollections?: Record<string, FakeDoc[]>;
}

function createFakeReadOnlyFirestore(
  tree: Record<string, FakeDoc[]>,
  accessLog: string[]
): ReadOnlyFirestoreLike {
  const makeCol = (id: string, docs: FakeDoc[], prefix = ''): ReadOnlyCollectionRefLike => {
    const colPath = prefix ? `${prefix}/${id}` : id;
    return {
      id,
      path: colPath,
      get: async () => {
        accessLog.push(`READ:${colPath}`);
        return {
          empty: docs.length === 0,
          size: docs.length,
          docs: docs.map((d) => ({
            id: d.id,
            data: () => d.data,
            ref: {
              id: d.id,
              path: `${colPath}/${d.id}`,
              listCollections: async () => {
                const subs = d.subcollections || {};
                return Object.entries(subs).map(([subId, subDocs]) =>
                  makeCol(subId, subDocs, `${colPath}/${d.id}`)
                );
              },
            },
          })),
        };
      },
    };
  };

  return {
    listCollections: async () =>
      Object.entries(tree).map(([colId, docs]) => makeCol(colId, docs)),
  };
}

async function runTests() {
  let passed = 0;
  const test = async (name: string, fn: () => Promise<void> | void) => {
    await fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  };

  await test('Collection blocklist excludes secret/push collections but allows tenantPrivate', () => {
    assert.equal(isExcludedBackupCollection('systemPrivate'), true);
    assert.equal(isExcludedBackupCollection('adminPushDevices'), true);
    assert.equal(isExcludedBackupCollection('pushDevices'), true);
    assert.equal(isExcludedBackupCollection('customerPush'), true);
    assert.equal(isExcludedBackupCollection('oauthTokens'), true);
    assert.equal(isExcludedBackupCollection('tenantPrivate'), false);
    assert.equal(isExcludedBackupCollection('tenants'), false);
    assert.equal(isExcludedBackupCollection('bookings'), false);
    assert.equal(isExcludedBackupCollection('platformConfig'), false);
  });

  await test('Sensitive field name & secret value detectors catch passwords, tokens, and keys', () => {
    for (const k of [
      'password',
      'ownerPassword',
      'secret',
      'apiKey',
      'api_key',
      'privateKey',
      'accessToken',
      'refreshToken',
      'idToken',
      'customToken',
      'p256dh',
      'auth',
      'keys',
      'sessionId',
      'csrfToken',
      'vapidPrivateKey',
      'secretKey',
    ]) {
      assert.equal(isSensitiveFieldName(k), true, `Expected ${k} to be sensitive`);
    }
    for (const safe of ['name', 'slug', 'ownerEmail', 'ownerUid', 'planId', 'accentColor', 'seoKeywords', 'key']) {
      assert.equal(isSensitiveFieldName(safe), false, `Expected ${safe} to be safe`);
    }
    assert.equal(looksLikeSecretValue('-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----'), true);
    assert.equal(looksLikeSecretValue('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U'), true);
    assert.equal(looksLikeSecretValue('AIzaSyA123456789012345678901234567890123'), true);
    assert.equal(looksLikeSecretValue('sk-1234567890abcdefghijklmnop'), true);
    assert.equal(looksLikeSecretValue('Normal business title'), false);
  });

  await test('Recursive read-only export includes nested subcollections, skips private/push collections, and strips secrets', async () => {
    const accessLog: string[] = [];
    const fakeDb = createFakeReadOnlyFirestore(
      {
        platformConfig: [
          {
            id: 'public',
            data: {
              platformName: 'SitePilot',
              updatedAt: { toDate: () => new Date('2027-01-01T00:00:00.000Z') },
              hiddenSecret: 'should-be-stripped',
            },
          },
        ],
        systemPrivate: [
          {
            id: 'vapidConfig',
            data: { privateKey: 'SUPER_SECRET_VAPID', publicKey: 'PUB' },
          },
        ],
        adminPushDevices: [
          {
            id: 'dev-1',
            data: { endpoint: 'https://push.example', keys: { p256dh: 'abc', auth: 'def' } },
          },
        ],
        tenantPrivate: [
          {
            id: 't1',
            data: {
              tenantId: 't1',
              ownerEmail: 'owner@example.com',
              ownerPassword: 'plain-password-123',
              refreshToken: 'tok-xyz',
            },
          },
        ],
        tenants: [
          {
            id: 't1',
            data: {
              id: 't1',
              name: 'Demo Clinic',
              location: { latitude: 41.01, longitude: 28.97 },
              nested: {
                safe: 'ok',
                apiKey: 'secret-key',
                leakedJwt: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U',
              },
            },
            subcollections: {
              bookings: [
                {
                  id: 'bk-1',
                  data: {
                    id: 'bk-1',
                    customerName: 'Ali',
                    fcmToken: 'secret-fcm',
                    createdAt: { toDate: () => new Date('2027-01-01T05:00:00.000Z') },
                  },
                  subcollections: {
                    notes: [
                      {
                        id: 'n-1',
                        data: { text: 'Confirmed', secretNote: 'nope' },
                      },
                    ],
                  },
                },
              ],
              pushDevices: [
                {
                  id: 'pd-1',
                  data: { keys: { auth: 'secret-auth', p256dh: 'secret-p256dh' } },
                },
              ],
              customerPush: [
                {
                  id: 'cp-1',
                  data: { auth: 'secret-customer-auth' },
                },
              ],
            },
          },
        ],
      },
      accessLog
    );

    const payload = await exportFirestoreReadOnlyBackup(fakeDb, {
      exportedBy: 'fotoalaa21@gmail.com',
    });

    // Secret/push collections were NEVER even read!
    assert.equal(accessLog.includes('READ:systemPrivate'), false);
    assert.equal(accessLog.includes('READ:adminPushDevices'), false);
    assert.equal(accessLog.includes('READ:tenants/t1/pushDevices'), false);
    assert.equal(accessLog.includes('READ:tenants/t1/customerPush'), false);

    // Exported structure contains nested subcollections (depth 2 and 3)
    assert.equal(payload.mode, 'read_only_firestore_export');
    assert.equal(payload.collections.platformConfig.public.data.platformName, 'SitePilot');
    assert.equal(payload.collections.platformConfig.public.data.updatedAt, '2027-01-01T00:00:00.000Z');
    assert.equal(payload.collections.tenants.t1.subcollections?.bookings?.['bk-1']?.data.customerName, 'Ali');
    assert.equal(
      payload.collections.tenants.t1.subcollections?.bookings?.['bk-1']?.subcollections?.notes?.['n-1']?.data.text,
      'Confirmed'
    );
    assert.deepEqual(payload.collections.tenants.t1.data.location, {
      _type: 'geopoint',
      latitude: 41.01,
      longitude: 28.97,
    });

    // Zero secrets anywhere in serialized JSON
    const serialized = JSON.stringify(payload);
    for (const forbidden of [
      'SUPER_SECRET_VAPID',
      'plain-password-123',
      'tok-xyz',
      'secret-key',
      'secret-fcm',
      'secret-auth',
      'secret-p256dh',
      'secret-customer-auth',
      'should-be-stripped',
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9',
    ]) {
      assert.equal(serialized.includes(forbidden), false, `Forbidden secret leaked: ${forbidden}`);
    }

    assert.equal(payload.stats.totalDocuments, 5);
    assert.equal(payload.stats.totalSubcollections, 2);
    assert.equal(payload.stats.estimatedDocumentReads, 5);
    assert.ok(payload.stats.estimatedReadUnits4KiB >= 5);
    assert.ok(payload.stats.strippedFieldsCount >= 6);
    assert.deepEqual(payload.stats.excludedCollections, [
      'adminPushDevices',
      'customerPush',
      'pushDevices',
      'systemPrivate',
    ]);
  });

  await test('HTTP route enforces 401 for unauthenticated and 403 for non-admin or unverified users', async () => {
    const app = express();
    registerAdminBackupRoutes(app, {
      firebaseConfig: {
        projectId: 'test-proj',
        apiKey: 'test-key',
        firestoreDatabaseId: 'test-isolated-db',
      },
      superAdminEmail: 'fotoalaa21@gmail.com',
      verifyFirebaseUserBearer: async (req) => {
        const auth = req.headers.authorization || '';
        if (auth === 'Bearer regular-user') {
          return { email: 'user@example.com', uid: 'u1', emailVerified: true };
        }
        if (auth === 'Bearer unverified-admin') {
          return { email: 'fotoalaa21@gmail.com', uid: 'a1', emailVerified: false };
        }
        return null;
      },
      createRateLimiter: () => (_req, _res, next) => next(),
    });

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;

    try {
      const r1 = await fetch(`http://127.0.0.1:${port}/api/admin/firestore-backup`);
      assert.equal(r1.status, 401);
      assert.equal(r1.headers.get('cache-control')?.includes('no-store'), true);

      const r2 = await fetch(`http://127.0.0.1:${port}/api/admin/firestore-backup`, {
        headers: { Authorization: 'Bearer regular-user' },
      });
      assert.equal(r2.status, 403);

      const r3 = await fetch(`http://127.0.0.1:${port}/api/admin/firestore-backup`, {
        headers: { Authorization: 'Bearer unverified-admin' },
      });
      assert.equal(r3.status, 403);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  console.log(`\nAll ${passed} Phase 5 admin backup tests passed.`);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
