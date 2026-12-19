// Security verification test matrix corresponding to security_spec.md Dirty Dozen+ payloads.
// Verified statically against firestore.rules and @firebase/eslint-plugin-security-rules.

export const SECURITY_TEST_CASES = [
  { id: 'DD-01', name: 'Self-promotion to producer/admin or approved producerStatus on /users/{uid}', expected: 'PERMISSION_DENIED' },
  { id: 'DD-02', name: 'Pending producer self-approving /producerProfiles/{uid} or setting verifiedBadge', expected: 'PERMISSION_DENIED' },
  { id: 'DD-03', name: 'Artist-only or unapproved producer creating /marketplaceProducts/{id}', expected: 'PERMISSION_DENIED' },
  { id: 'DD-04', name: 'Producer A modifying Producer B product or storefront', expected: 'PERMISSION_DENIED' },
  { id: 'DD-05', name: 'Producer reading other producer earnings or /platformCommissions', expected: 'PERMISSION_DENIED' },
  { id: 'DD-06', name: 'Non-admin creating or updating /payoutRecords/{id} or /productLicences/{id}', expected: 'PERMISSION_DENIED' },
  { id: 'DD-07', name: 'Orphaned /downloads/{id} creation without atomic /orders/{orderId}', expected: 'PERMISSION_DENIED' },
  { id: 'DD-08', name: 'Shadow field injection on /bookings/{id} or /marketplaceProducts/{id}', expected: 'PERMISSION_DENIED' },
  { id: 'DD-09', name: 'Pre-approved booking status or non-empty internalNotes on /bookings create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-10', name: 'Admin email spoof with email_verified == false', expected: 'PERMISSION_DENIED' },
  { id: 'DD-11', name: 'Path variable ID poisoning (>128 chars or invalid chars) or timestamp forgery', expected: 'PERMISSION_DENIED' },
  { id: 'DD-12', name: 'Non-admin read/list on /bookings, /licensingEnquiries, or /artistProfiles', expected: 'PERMISSION_DENIED' },
  { id: 'DD-13', name: 'Cross-member tampering on /communityPosts or setting isPinned/isAnnouncement', expected: 'PERMISSION_DENIED' },
  { id: 'DD-14', name: 'Artist-only or unapproved producer embedding linkedProductId in /communityPosts', expected: 'PERMISSION_DENIED' },
  { id: 'DD-15', name: 'Non-admin creating /communityModerators/{uid} or reading other user /communityReports', expected: 'PERMISSION_DENIED' },
] as const;
