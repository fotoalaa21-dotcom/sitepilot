/**
 * Phase 0 Payload-First Security Test Specification (Dirty Dozen)
 * Verifies that adversarial payloads against SitePilot platform Firestore rules
 * are structurally denied (PERMISSION_DENIED).
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unverified Admin Email Spoof',
    operation: 'update',
    path: '/platformConfig/public',
    auth: { uid: 'spoof-uid', email: 'fotoalaa21@gmail.com', email_verified: false },
    payload: { platformName: 'Hijacked', usdToTryRate: 1 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Self-Admin Escalation',
    operation: 'create',
    path: '/admins/attacker-uid',
    auth: { uid: 'attacker-uid', email: 'attacker@example.com', email_verified: true },
    payload: { uid: 'attacker-uid', email: 'attacker@example.com', role: 'super_admin' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Tenant Subscription Self-Extension',
    operation: 'update',
    path: '/tenants/tenant-barber',
    auth: { uid: 'owner-barber', email: 'barber@demo.com', email_verified: true },
    payload: { planId: 'enterprise', subscriptionEnd: '2099-12-31' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Field Injection on Tenant',
    operation: 'update',
    path: '/tenants/tenant-barber',
    auth: { uid: 'owner-barber', email: 'barber@demo.com', email_verified: true },
    payload: { name: 'Valid Name', ghostBypass: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Cross-Tenant Booking PII Read',
    operation: 'list',
    path: '/tenants/tenant-clinic/bookings',
    auth: { uid: 'owner-barber', email: 'barber@demo.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Orphaned Booking Write',
    operation: 'create',
    path: '/tenants/non-existent-tenant/bookings/bk-orphan-1',
    auth: null,
    payload: {
      id: 'bk-orphan-1',
      tenantId: 'non-existent-tenant',
      referenceCode: 'ORPHAN-1',
      serviceId: 'srv-1',
      serviceTitle: 'Test',
      date: '2026-12-25',
      time: '12:00',
      customerName: 'Visitor',
      customerPhone: '+905300000000',
      status: 'pending',
      source: 'online',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Pre-Confirmed Public Booking Spoof',
    operation: 'create',
    path: '/tenants/tenant-barber/bookings/bk-spoof-1',
    auth: null,
    payload: {
      id: 'bk-spoof-1',
      tenantId: 'tenant-barber',
      referenceCode: 'SPOOF-1',
      serviceId: 'srv-1',
      serviceTitle: 'Cut',
      date: '2026-12-25',
      time: '12:00',
      customerName: 'Visitor',
      customerPhone: '+905300000000',
      status: 'confirmed',
      source: 'manual',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Document ID Poisoning',
    operation: 'create',
    path: '/supportTickets/invalid$id..with..chars',
    auth: { uid: 'owner-barber', email: 'barber@demo.com', email_verified: true },
    payload: { id: 'invalid$id..with..chars', tenantId: 'tenant-barber', ownerUid: 'owner-barber' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Terminal Booking Status Override',
    operation: 'update',
    path: '/tenants/tenant-barber/bookings/bk-completed-1',
    auth: { uid: 'owner-barber', email: 'barber@demo.com', email_verified: true },
    payload: { status: 'pending' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Invoice Status Tampering by Non-Admin',
    operation: 'update',
    path: '/invoices/inv-2026-001',
    auth: { uid: 'owner-barber', email: 'barber@demo.com', email_verified: true },
    payload: { status: 'paid' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Audit Log Deletion',
    operation: 'delete',
    path: '/auditLogs/log-1',
    auth: { uid: 'admin-uid', email: 'fotoalaa21@gmail.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Forged Ticket Timestamp',
    operation: 'create',
    path: '/supportTickets/tkt-forged-1',
    auth: { uid: 'owner-barber', email: 'barber@demo.com', email_verified: true },
    payload: {
      id: 'tkt-forged-1',
      tenantId: 'tenant-barber',
      ownerUid: 'owner-barber',
      tenantName: 'Barber',
      subject: 'Forged',
      message: 'Attempting timestamp bypass',
      status: 'open',
      priority: 'normal',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
];
