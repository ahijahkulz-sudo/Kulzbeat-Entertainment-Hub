/**
 * Future Expansion Architecture Schemas
 * Prepared modular interfaces for upcoming Artist Portal, Client Portal,
 * Beat Marketplace, Music Licensing, Digital Distribution, Project Management,
 * and Label Management modules. These modules are architecturally staged and
 * not activated as public claims until external integrations are configured.
 */

import type { Timestamp } from 'firebase/firestore';

export interface ArtistRecord {
  id: string;
  stageName: string;
  legalName?: string;
  bio: string;
  genres: string[];
  avatarUrl?: string;
  rosterStatus: 'active' | 'development' | 'alumni';
  createdAt: Timestamp;
}

export interface ClientRecord {
  id: string;
  uid?: string;
  fullName: string;
  companyOrArtistName?: string;
  projectIds: string[];
  createdAt: Timestamp;
}

export interface StudioProjectMilestone {
  id: string;
  title: string;
  dueDate?: string;
  assignedRole: string;
  approvalStatus: 'pending' | 'in_review' | 'approved' | 'revision_requested';
}

export interface ProjectRecord {
  id: string;
  bookingReferenceCode: string;
  title: string;
  clientId: string;
  artistId?: string;
  status: 'onboarding' | 'production' | 'mixing' | 'mastering' | 'delivered';
  milestones: StudioProjectMilestone[];
  updatedAt: Timestamp;
}

export interface LicenceRecord {
  id: string;
  trackId: string;
  licenceType: 'Personal Use' | 'Non-Exclusive Commercial Use' | 'Exclusive Licensing' | 'Custom Licensing';
  licenseeName: string;
  usageScope: string;
  paymentReference?: string;
  agreementStatus: 'draft' | 'issued' | 'executed';
  issuedAt?: Timestamp;
}

export interface PaymentRecord {
  id: string;
  referenceCode: string;
  amountMinor: number;
  currency: string;
  provider: string;
  status: 'pending' | 'settled' | 'refunded';
  createdAt: Timestamp;
}

export interface ReleaseRecord {
  id: string;
  title: string;
  artistId: string;
  artworkUrl?: string;
  upc?: string;
  isrc?: string;
  distributionStatus: 'metadata_ready' | 'pending_aggregator' | 'delivered';
  releaseDate?: string;
}

export interface RoyaltyRecord {
  id: string;
  releaseId: string;
  recipientUid: string;
  splitPercent: number;
  periodLabel: string;
  statementReference?: string;
}
