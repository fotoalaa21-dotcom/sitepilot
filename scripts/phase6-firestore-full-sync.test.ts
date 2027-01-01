import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  OWNER_EDITABLE_TENANT_FIELDS,
  buildInvoiceCreatePayload,
  buildInvoiceUpdatePayload,
  buildRenewalRequestCreatePayload,
  buildRenewalRequestUpdatePayload,
  buildSupportTicketCreatePayload,
  buildSupportTicketUpdatePayload,
  toOwnerEditableTenantUpdate,
} from '../src/utils/firestoreSync.ts';
import { loadPlatformState } from '../src/store/platformStore.ts';

function runTests() {
  let passed = 0;
  const test = (name: string, fn: () => void) => {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  };

  const rulesText = fs.readFileSync('firestore.rules', 'utf8');
  const initialState = loadPlatformState({ persistIfEmpty: false });
  const sampleTenant = initialState.tenants[0];

  test('Owner-editable tenant update keys stay strictly inside firestore.rules allowlist', () => {
    const allowedInRules = new Set<string>([...OWNER_EDITABLE_TENANT_FIELDS, 'updatedAt']);
    for (const key of OWNER_EDITABLE_TENANT_FIELDS) {
      assert.ok(
        rulesText.includes(`'${key}'`),
        `Expected owner field '${key}' to exist in firestore.rules`
      );
    }

    const dirtyTenant = {
      ...sampleTenant,
      ga4MeasurementId: 'invalid-ga',
      metaPixelId: 'not-numeric',
      tiktokPixelId: 'short',
      promoBannerLink: 'javascript:alert(1)',
      socialUrl: 'javascript:alert(2)',
      visitCount: 9999,
      subscriptionStatus: 'suspended' as const,
      planId: 'enterprise' as const,
    };

    const payload = toOwnerEditableTenantUpdate(dirtyTenant);
    for (const k of Object.keys(payload)) {
      assert.ok(allowedInRules.has(k), `Forbidden key '${k}' leaked into owner update payload`);
    }
    for (const forbidden of [
      'id',
      'slug',
      'ownerUid',
      'planId',
      'permissions',
      'subscriptionStatus',
      'subscriptionEnd',
      'visitCount',
      'visitInsights',
      'customHtml',
      'useCustomHtml',
      'createdAt',
    ]) {
      assert.equal(forbidden in payload, false, `Owner update must NOT include ${forbidden}`);
    }
    assert.equal(payload.ga4MeasurementId, '');
    assert.equal(payload.metaPixelId, '');
    assert.equal(payload.tiktokPixelId, '');
    assert.equal(payload.promoBannerLink, '');
    assert.equal(payload.socialUrl, '');
  });

  test('Invoice create and update payloads strictly match firestore.rules schema and update allowlist', () => {
    const created = buildInvoiceCreatePayload(
      {
        id: 'inv-100',
        invoiceNumber: 'INV-2027-100',
        tenantId: 'tenant-1',
        tenantName: 'Clinic',
        planId: 'booking_pro',
        planName: 'Pro',
        amountTRY: 1200,
        paymentMethod: 'تحويل بنكي',
        status: 'pending',
        periodLabel: 'شهري',
        issuedAt: '2027-01-01',
        notes: 'Test note',
      },
      'uid-owner-1'
    );
    const allowedCreate = new Set([
      'id',
      'invoiceNumber',
      'tenantId',
      'ownerUid',
      'tenantName',
      'planId',
      'planName',
      'amountTRY',
      'paymentMethod',
      'status',
      'periodLabel',
      'issuedAt',
      'notes',
      'createdAt',
    ]);
    for (const k of Object.keys(created)) {
      assert.ok(allowedCreate.has(k), `Unexpected invoice create key: ${k}`);
    }

    const updated = buildInvoiceUpdatePayload({
      id: 'inv-100',
      invoiceNumber: 'INV-2027-100',
      tenantId: 'tenant-1',
      tenantName: 'Clinic',
      planId: 'booking_pro',
      planName: 'Pro',
      amountTRY: 1200,
      paymentMethod: 'بطاقة ائتمان',
      status: 'paid',
      periodLabel: 'شهري',
      issuedAt: '2027-01-01',
      notes: 'Paid',
    });
    assert.deepEqual(Object.keys(updated).sort(), ['notes', 'paymentMethod', 'status']);
  });

  test('RenewalRequest create and update payloads strictly match firestore.rules', () => {
    const created = buildRenewalRequestCreatePayload(
      {
        id: 'ren-100',
        tenantId: 'tenant-1',
        tenantName: 'Clinic',
        requestedPlanId: 'enterprise',
        months: 12,
        note: 'Yearly upgrade',
        status: 'approved', // must be coerced to pending on create
        createdAt: '2027-01-01',
      },
      'uid-owner-1'
    );
    assert.equal(created.status, 'pending');
    assert.equal(created.ownerUid, 'uid-owner-1');
    assert.equal(created.months, 12);

    const updated = buildRenewalRequestUpdatePayload({
      id: 'ren-100',
      tenantId: 'tenant-1',
      tenantName: 'Clinic',
      requestedPlanId: 'enterprise',
      months: 12,
      note: 'Approved by master',
      status: 'approved',
      createdAt: '2027-01-01',
    });
    assert.deepEqual(Object.keys(updated).sort(), ['note', 'status']);
  });

  test('SupportTicket create and Admin/Owner update payloads strictly match firestore.rules', () => {
    const created = buildSupportTicketCreatePayload(
      {
        id: 'tkt-100',
        tenantId: 'tenant-1',
        tenantName: 'Clinic',
        subject: 'A', // coerced to >= 2 chars
        message: 'B', // coerced to >= 2 chars
        priority: 'urgent',
        status: 'closed', // coerced to open on create
        createdAt: '2027-01-01',
      },
      'uid-owner-1'
    );
    assert.equal(created.status, 'open');
    assert.ok(String(created.subject).length >= 2);
    assert.ok(String(created.message).length >= 2);
    assert.equal(created.ownerUid, 'uid-owner-1');

    const adminUpdated = buildSupportTicketUpdatePayload(
      {
        id: 'tkt-100',
        tenantId: 'tenant-1',
        tenantName: 'Clinic',
        subject: 'Help',
        message: 'Details',
        priority: 'normal',
        status: 'replied',
        reply: 'Done',
        repliedAt: '2027-01-01',
        createdAt: '2027-01-01',
      },
      true
    );
    assert.deepEqual(Object.keys(adminUpdated).sort(), ['priority', 'repliedAt', 'reply', 'status']);

    const ownerClosed = buildSupportTicketUpdatePayload(
      {
        id: 'tkt-100',
        tenantId: 'tenant-1',
        tenantName: 'Clinic',
        subject: 'Help',
        message: 'Details',
        priority: 'normal',
        status: 'closed',
        createdAt: '2027-01-01',
      },
      false
    );
    assert.deepEqual(ownerClosed, { status: 'closed' });
  });

  console.log(`\nAll ${passed} Phase 6 Firestore full-sync tests passed.`);
}

runTests();
