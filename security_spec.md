# Kulzbeat Entertainment Hub & Multi-Vendor Music Marketplace — Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: All unmatched paths are explicitly denied.
2. **Strict Role Integrity (No Client-Trusted Roles)**: Public users registering via `/users/{userId}` can only create accounts with `role: 'artist'`, `roles: ['artist']`, `status: 'active'`, and `producerStatus` of `'none'` or `'pending'`. Self-promotion to `'producer'`, `'admin'`, `'super_admin'`, or `'studio_manager'`, or setting `producerStatus: 'approved'`, is unconditionally denied unless performed by a verified admin.
3. **Producer Onboarding & Publishing Gate**: Only verified users whose `/producerProfiles/{uid}` has `status == 'approved'` (and who are not suspended) may list or publish beats in `/marketplaceProducts/{productId}`. Artist-only and unapproved accounts cannot publish marketplace products. Producers may only create, edit, or manage products where `producerUid == request.auth.uid`.
4. **Financial, Order & Entitlement Isolation**:
   - Buyers can only read their own `/orders`, `/downloads`, `/shoppingCarts`, and `/payments`.
   - Producers can only read `/orderItems` and `/producerEarnings` where `producerUid == request.auth.uid` — never other producers' earnings or buyers' private PII.
   - `/platformCommissions` is readable and updatable only by admins; payout records in `/payoutRecords` can only be created or modified by admins.
   - Checkout writes require verified authentication, a server-generated `paymentReceiptSignature` / `entitlementSignature`, and atomic `writeBatch` linkage (`existsAfter`) on `/orders`.
5. **Studio PII & Admin-Only Moderation**: `/bookings`, `/licensingEnquiries`, `/artistProfiles`, and `/producerApplications` isolate emails, phones, and review notes to record owners and verified admins.
6. **Master Deliverable Isolation**: Public marketplace and catalogue documents store only artwork and preview audio URLs (`/api/marketplace/media/...` or `/samples/...`). Master files live strictly in private server storage (`./storage/private_masters/`) and are streamed via `/api/marketplace/download` only after server-side Firebase ID token verification, ownership check, and HMAC signature validation.
7. **Temporal & ID Integrity**: Document IDs must match `^[a-zA-Z0-9_-]+$` (`<= 128` chars), `createdAt == request.time` on creation and immutable on update, and `updatedAt == request.time` on every write.
8. **Community Ownership, PII Isolation & Promo Gating**:
   - Public `/communityMemberProfiles/{uid}` contains strictly creator profile fields (`username`, `displayName`, `designation`, `bio`, optional voluntary `location`) — never account emails, phone numbers, or payment details.
   - Members can create, edit, and delete only their own `/communityPosts`, `/communityComments`, `/communityReactions`, `/communityFollows`, and `/collaborationListings`. They cannot modify another member's posts, comments, or profiles, nor set `isPinned`, `isAnnouncement`, or moderation flags.
   - Embedding a Track Market product (`linkedProductId`) in `/communityPosts` is strictly restricted to verified approved producers (`isApprovedProducer()`) or moderators/admins, and further capped by server-side anti-spam & daily promotional limits (`/api/community/validate-post`).
   - `/communityReports` and `/collaborationResponses` restrict reads to involved parties (reporter/responder/listing owner) and verified moderators/admins.

## 2. The "Dirty Dozen+" Adversarial Payloads
1. **Self-Promotion to Producer/Admin**: New user creates `/users/{uid}` with `role: 'producer'` or `roles: ['artist', 'producer']` or `producerStatus: 'approved'`. -> Expected: `PERMISSION_DENIED`.
2. **Shadow Producer Approval**: Pending producer updates `/producerProfiles/{uid}` with `status: 'approved'` or `verifiedBadge: true`. -> Expected: `PERMISSION_DENIED`.
3. **Artist Product Upload Bypass**: Artist-only account (no approved `/producerProfiles/{uid}`) tries to create `/marketplaceProducts/{id}`. -> Expected: `PERMISSION_DENIED`.
4. **Cross-Vendor Tampering**: Producer A updates or deletes Producer B's `/marketplaceProducts/{id}` or `/producerProfiles/{producerB}`. -> Expected: `PERMISSION_DENIED`.
5. **Cross-Vendor Financial Scraping**: Producer A queries `/producerEarnings` or `/payoutRecords` for Producer B, or tries to read `/platformCommissions`. -> Expected: `PERMISSION_DENIED`.
6. **Forged Payout Creation**: Producer creates a `/payoutRecords/{id}` self-payout document. -> Expected: `PERMISSION_DENIED`.
7. **Orphaned / Unsigned Download Entitlement**: User creates `/downloads/{id}` with `revoked: false` without an atomic `/orders/{orderId}` creation (`existsAfter`). -> Expected: `PERMISSION_DENIED`.
8. **Shadow Field Injection**: Visitor submits `/bookings/{id}` or `/marketplaceProducts/{id}` with extra field `isApprovedOverride: true`. -> Expected: `PERMISSION_DENIED`.
9. **Pre-Approved Booking / Note Tampering**: Visitor submits `/bookings/{id}` with `status: 'approved'` or non-empty `internalNotes`. -> Expected: `PERMISSION_DENIED`.
10. **Unverified Admin Email Spoof**: User with `email: 'ahijahkulz@gmail.com'` and `email_verified: false` tries to write `/catalogue/{id}` or approve a producer. -> Expected: `PERMISSION_DENIED`.
11. **Path ID & Timestamp Poisoning**: Attacker passes invalid ID (`../admin` or `>128` chars) or backdated `createdAt`. -> Expected: `PERMISSION_DENIED`.
12. **Oversized String / Array Type Poisoning & PII Scraping**: Non-admin reads `/bookings`, `/licensingEnquiries`, or `/artistProfiles`, or sends `>3000` char strings or non-string array entries. -> Expected: `PERMISSION_DENIED`.
13. **Cross-Member Community Post Tampering & Pin Spoofing**: Member A tries to edit/delete Member B's `/communityPosts/{id}`, or set `isPinned: true` / `isAnnouncement: true` on create/update. -> Expected: `PERMISSION_DENIED`.
14. **Unapproved Producer Marketplace Promo Bypass**: Artist-only or pending user tries to create a `/communityPosts/{id}` with a non-empty `linkedProductId`. -> Expected: `PERMISSION_DENIED`.
15. **Self-Moderation Promotion & Report Scraping**: Standard member creates `/communityModerators/{uid}` or reads another member's `/communityReports/{id}`. -> Expected: `PERMISSION_DENIED`.

