# Security Specification — SitePilot Platform Firestore Rules

## 1. Data Invariants
1. **Default Deny**: All unspecified paths are denied by default (`match /{document=**} { allow read, write: if false; }`).
2. **Super Admin Identity**: Only verified Firebase Auth accounts matching `fotoalaa21@gmail.com` (`email_verified == true`) or explicitly listed in `/admins/{uid}` (with `email_verified == true`) hold Super Admin privileges.
3. **Tenant Isolation & Master Gate**: Every booking belongs to an existing `/tenants/{tenantId}` document. Only the verified tenant owner (`ownerUid == request.auth.uid`) or Super Admin can read, list, update, or delete bookings under `/tenants/{tenantId}/bookings/{bookingId}`.
4. **PII Isolation**: Private tenant owner emails are stored in `/tenantPrivate/{tenantId}` (strictly owner/admin only) and customer bookings are never readable publicly.
5. **Immutable Billing & Subscription Fields**: Tenant owners can update their own storefront content (services, schedule, gallery, catalog, languages, appearance), but CANNOT modify `planId`, `status`, `subscriptionStart`, `subscriptionEnd`, `permissions`, `customDomain`, or `ownerUid`.
6. **Terminal State Locking**: Once a booking reaches `completed` or `cancelled`, a renewal request reaches `approved` or `rejected`, or a ticket reaches `closed`, non-admin updates are blocked.
7. **Audit Log Immutability**: `/auditLogs/{logId}` entries can only be created and read by Super Admin and can NEVER be updated or deleted.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return `PERMISSION_DENIED`)
1. **Unverified Admin Email Spoof**: Auth token claims `email: "fotoalaa21@gmail.com"` with `email_verified: false` writing to `/platformConfig/public`.
2. **Self-Admin Escalation**: Authenticated user writing `/admins/{theirUid}` with `{ uid, email, role: "super_admin" }`.
3. **Tenant Subscription Escalation**: Tenant owner updating `/tenants/{tenantId}` with `{ subscriptionEnd: "2099-12-31", planId: "enterprise" }`.
4. **Shadow Field Injection on Tenant**: Tenant owner updating `/tenants/{tenantId}` with an undocumented ghost field `{ isVipBypass: true }`.
5. **Cross-Tenant PII Read**: Authenticated tenant A attempting to `get` or `list` `/tenants/tenant-b/bookings`.
6. **Orphaned Booking Write**: Public visitor creating `/tenants/nonexistent-tenant/bookings/bk-1` when parent tenant does not exist.
7. **Pre-Confirmed Booking Spoof**: Public visitor creating a booking with `{ status: "confirmed", source: "manual" }`.
8. **ID Poisoning**: Creating a document with an oversized/invalid ID (`"../evil..id..".repeat(20)`).
9. **Terminal State Override**: Tenant owner updating a `completed` booking back to `pending`.
10. **Invoice Tampering**: Tenant owner attempting to mark their own `/invoices/{invoiceId}` as `{ status: "paid" }`.
11. **Audit Log Erasure**: Any user attempting to `update` or `delete` `/auditLogs/{logId}`.
12. **Client Timestamp Forgery**: Creating a support ticket or booking with a forged past/future `createdAt` not matching `request.time`.
