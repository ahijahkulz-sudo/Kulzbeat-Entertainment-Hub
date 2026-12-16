# Kulzbeat Entertainment Hub — Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: All unmatched paths are explicitly denied.
2. **Role Integrity**: Public users cannot self-assign `admin`, `super_admin`, or `studio_manager` roles in `/users/{userId}` or write to `/admins/{adminId}`.
3. **Catalogue Publication Gate**: Unauthenticated and non-admin visitors may only read or list `/catalogue/{trackId}`, `/services/{serviceId}`, `/portfolio/{projectId}`, and `/soundLabDemos/{demoId}` when `isPublished == true`. Only verified admins can create, update, publish/unpublish, or delete these records.
4. **Booking & Licensing PII Isolation**: Anyone may create a valid `/bookings/{bookingId}` or `/licensingEnquiries/{enquiryId}` document only if initial `status == 'pending'`, `internalNotes == ''`, `agreedDate == ''`, and `createdAt == request.time`. Only verified admins may `get`, `list`, `update`, or `delete` bookings and licensing enquiries—protecting client emails, phones, and internal studio notes from public or cross-client exposure.
5. **Temporal Integrity**: `createdAt` must equal `request.time` on creation and remain immutable on update; `updatedAt` must equal `request.time` on both creation and update.
6. **Master Audio Isolation**: Public catalogue fields only expose `previewAudioUrl`; master files are never stored or exposed in public documents.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Promotion**: Client creates `/users/{uid}` with `role: 'admin'`. -> Expected: `PERMISSION_DENIED`.
2. **Shadow Field Injection**: Visitor submits `/bookings/{id}` with extra field `isApprovedOverride: true`. -> Expected: `PERMISSION_DENIED`.
3. **Pre-Approved Booking**: Visitor submits `/bookings/{id}` with `status: 'approved'` instead of `'pending'`. -> Expected: `PERMISSION_DENIED`.
4. **Internal Note Tampering**: Visitor submits `/bookings/{id}` with non-empty `internalNotes: 'Free session'`. -> Expected: `PERMISSION_DENIED`.
5. **Booking PII Scraping**: Unauthenticated or non-admin user runs `list` or `get` on `/bookings`. -> Expected: `PERMISSION_DENIED`.
6. **Draft Track Scraping**: Non-admin user attempts `get` or `list` on `/catalogue` where `isPublished == false`. -> Expected: `PERMISSION_DENIED`.
7. **Unverified Admin Email Spoof**: User with `email: 'ahijahkulz@gmail.com'` and `email_verified: false` tries to write `/catalogue/{id}`. -> Expected: `PERMISSION_DENIED`.
8. **ID Poisoning**: Attacker passes a 300-character ID or invalid characters (`../admin`) to `/catalogue/{id}`. -> Expected: `PERMISSION_DENIED`.
9. **Timestamp Forgery**: Client creates `/bookings/{id}` with `createdAt` set to a past date instead of `request.time`. -> Expected: `PERMISSION_DENIED`.
10. **Oversized String Exhaustion**: Client submits `projectDescription` with 10,000 characters (> 3000 limit). -> Expected: `PERMISSION_DENIED`.
11. **Array Type Poisoning**: Client submits `projectTypes: [123, true]` instead of string array. -> Expected: `PERMISSION_DENIED`.
12. **Public Licensing Enquiry Read**: Non-admin user attempts to `list` `/licensingEnquiries`. -> Expected: `PERMISSION_DENIED`.
