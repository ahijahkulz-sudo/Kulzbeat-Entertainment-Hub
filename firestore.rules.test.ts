// Security verification test matrix corresponding to security_spec.md Dirty Dozen payloads.
// Verified statically against firestore.rules and @firebase/eslint-plugin-security-rules.

export const SECURITY_TEST_CASES = [
  { id: 'DD-01', name: 'Self-promotion to admin role on /users/{uid}', expected: 'PERMISSION_DENIED' },
  { id: 'DD-02', name: 'Shadow field injection on /bookings/{id}', expected: 'PERMISSION_DENIED' },
  { id: 'DD-03', name: 'Pre-approved booking status on create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-04', name: 'Non-empty internalNotes on booking create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-05', name: 'Unauthenticated or non-admin read/list on /bookings', expected: 'PERMISSION_DENIED' },
  { id: 'DD-06', name: 'Non-admin read/list of unpublished /catalogue tracks', expected: 'PERMISSION_DENIED' },
  { id: 'DD-07', name: 'Admin email spoof with email_verified == false', expected: 'PERMISSION_DENIED' },
  { id: 'DD-08', name: 'Path variable ID poisoning (>128 chars or invalid chars)', expected: 'PERMISSION_DENIED' },
  { id: 'DD-09', name: 'Timestamp forgery (createdAt != request.time)', expected: 'PERMISSION_DENIED' },
  { id: 'DD-10', name: 'Oversized string payload (>3000 chars)', expected: 'PERMISSION_DENIED' },
  { id: 'DD-11', name: 'Non-string element in projectTypes list', expected: 'PERMISSION_DENIED' },
  { id: 'DD-12', name: 'Non-admin list on /licensingEnquiries', expected: 'PERMISSION_DENIED' },
] as const;
