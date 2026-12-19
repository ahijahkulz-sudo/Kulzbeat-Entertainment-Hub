import type { Timestamp } from 'firebase/firestore';

export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'studio_manager'
  | 'producer'
  | 'artist'
  | 'client';

export type MarketplaceCurrency = 'USD' | 'NGN' | 'GBP' | 'EUR';

export type ProducerStatus = 'pending' | 'approved' | 'suspended' | 'rejected';

export type MarketplaceProductStatus =
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'unpublished'
  | 'suspended';

export type CatalogueCategory =
  | 'Original Songs'
  | 'Instrumentals'
  | 'Beats'
  | 'Jingles'
  | 'Ambient Music'
  | 'Relaxation Music'
  | 'Spoken-Word Music'
  | 'Cinematic Music'
  | 'Production Works';

export type LicenceCategory =
  | 'Personal Use'
  | 'Non-Exclusive Commercial Use'
  | 'Exclusive Licensing'
  | 'Custom Licensing';

export type LicensingStatus =
  | 'Available for Enquiry'
  | 'Enquiry Only'
  | 'Unavailable';

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  role: UserRole;
  roles?: UserRole[];
  requestedAccountType?: 'artist' | 'producer';
  producerStatus?: 'none' | ProducerStatus;
  status: 'active' | 'suspended';
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface ProducerProfile {
  producerUid: string;
  stageName: string;
  slug: string;
  bio: string;
  country?: string;
  city?: string;
  genres: string[];
  avatarUrl?: string;
  bannerUrl?: string;
  socialLinks?: {
    instagram?: string;
    youtube?: string;
    spotify?: string;
    website?: string;
  };
  status: ProducerStatus;
  isFeatured: boolean;
  verifiedBadge: boolean;
  totalSalesCount: number;
  isSample?: boolean;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface ArtistProfile {
  artistUid: string;
  artistName: string;
  email: string;
  preferredGenres: string[];
  bio?: string;
  country?: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface ProducerApplication {
  id: string;
  applicantUid: string;
  applicantEmail: string;
  stageName: string;
  primaryGenres: string;
  portfolioLink?: string;
  dawSetup?: string;
  bio: string;
  status: ProducerStatus;
  reviewNotes: string;
  reviewedBy?: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface MarketplaceLicenceOption {
  licenceId: string;
  name: string;
  slug: string;
  priceCents: number;
  currency: MarketplaceCurrency;
  isExclusive: boolean;
  includedFormats: string;
  streamLimit: string;
  distributionLimit: string;
  usageTerms: string;
  enabled: boolean;
}

export interface ProductLicenceTemplate {
  id: string;
  name: string;
  slug: string;
  defaultPriceCents: number;
  currency: MarketplaceCurrency;
  isExclusive: boolean;
  includedFormats: string;
  streamLimit: string;
  distributionLimit: string;
  usageTerms: string;
  isActive: boolean;
  order: number;
  updatedAt?: Timestamp | Date | null;
}

export interface MarketplaceProduct {
  id: string;
  producerUid: string;
  producerName: string;
  producerSlug: string;
  title: string;
  description: string;
  category: string;
  genre: string;
  bpm: number;
  musicalKey: string;
  mood: string;
  instrumentation?: string;
  duration: string;
  durationSeconds: number;
  artworkUrl?: string;
  previewAudioUrl: string;
  masterFileKey: string;
  masterFormat: 'MP3' | 'WAV' | 'WAV + MP3' | 'WAV + Stems';
  masterFileSizeMb?: number;
  currency: MarketplaceCurrency;
  basePriceCents: number;
  licenceOptions: MarketplaceLicenceOption[];
  exclusiveSold: boolean;
  isExclusiveAvailable: boolean;
  status: MarketplaceProductStatus;
  moderationNotes?: string;
  isPublished: boolean;
  isFeatured: boolean;
  salesCount: number;
  playsCount: number;
  favouritesCount: number;
  isSample?: boolean;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface ProductCategory {
  id: string;
  name: string;
  slug: string;
  kind: 'genre' | 'mood' | 'collection';
  description: string;
  order: number;
  isActive: boolean;
  updatedAt?: Timestamp | Date | null;
}

export interface ShoppingCartItem {
  productId: string;
  productTitle: string;
  producerUid: string;
  producerName: string;
  producerSlug: string;
  artworkUrl?: string;
  licenceId: string;
  licenceName: string;
  priceCents: number;
  currency: MarketplaceCurrency;
  isExclusive: boolean;
  includedFormats: string;
}

export interface MarketplaceOrder {
  id: string;
  orderNumber: string;
  buyerUid: string;
  buyerName: string;
  buyerEmail: string;
  currency: MarketplaceCurrency;
  subtotalCents: number;
  platformCommissionCents: number;
  commissionRatePercent: number;
  paymentMethod: 'paystack' | 'stripe' | 'test_verification';
  paymentMode: 'live_verified' | 'sandbox_verified';
  paymentStatus: 'pending' | 'verified' | 'refunded' | 'disputed' | 'failed';
  paymentReceiptSignature: string;
  itemCount: number;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface OrderItem {
  id: string;
  orderId: string;
  orderNumber: string;
  buyerUid: string;
  buyerDisplayName: string;
  producerUid: string;
  producerName: string;
  productId: string;
  productTitle: string;
  licenceName: string;
  isExclusive: boolean;
  usageTerms?: string;
  currency: MarketplaceCurrency;
  priceCents: number;
  commissionCents: number;
  producerNetCents: number;
  entitlementSignature: string;
  status: 'completed' | 'refunded' | 'disputed';
  createdAt?: Timestamp | Date | null;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  buyerUid: string;
  provider: 'paystack' | 'stripe' | 'test_verification';
  providerReference: string;
  currency: MarketplaceCurrency;
  amountCents: number;
  status: 'verified' | 'pending' | 'refunded' | 'failed';
  paymentMode: 'live_verified' | 'sandbox_verified';
  verificationSignature: string;
  createdAt?: Timestamp | Date | null;
}

export interface PlatformCommission {
  id: string;
  orderId: string;
  orderItemId: string;
  buyerUid: string;
  producerUid: string;
  grossCents: number;
  commissionRatePercent: number;
  commissionCents: number;
  currency: MarketplaceCurrency;
  status: 'recorded' | 'refunded';
  createdAt?: Timestamp | Date | null;
}

export interface ProducerEarning {
  id: string;
  orderId: string;
  orderItemId: string;
  buyerUid: string;
  producerUid: string;
  productId: string;
  productTitle: string;
  grossCents: number;
  commissionCents: number;
  netCents: number;
  currency: MarketplaceCurrency;
  payoutStatus: 'held_pending_settlement' | 'available' | 'paid_out' | 'refunded';
  createdAt?: Timestamp | Date | null;
}

export interface PayoutRecord {
  id: string;
  producerUid: string;
  producerName: string;
  amountCents: number;
  currency: MarketplaceCurrency;
  reference: string;
  method: string;
  status: 'recorded' | 'completed' | 'cancelled';
  notes?: string;
  recordedBy: string;
  createdAt?: Timestamp | Date | null;
}

export interface DownloadEntitlement {
  id: string;
  orderId: string;
  orderItemId: string;
  buyerUid: string;
  producerUid: string;
  producerName: string;
  productId: string;
  productTitle: string;
  artworkUrl?: string;
  masterFileKey: string;
  masterFormat: string;
  licenceName: string;
  isExclusive: boolean;
  usageTerms?: string;
  entitlementSignature: string;
  downloadCount: number;
  revoked: boolean;
  lastDownloadedAt?: Timestamp | Date | null;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface FavouriteProduct {
  id: string;
  userUid: string;
  productId: string;
  productTitle: string;
  producerName: string;
  createdAt?: Timestamp | Date | null;
}

export interface ProducerFollower {
  id: string;
  followerUid: string;
  producerUid: string;
  producerStageName: string;
  createdAt?: Timestamp | Date | null;
}

export interface ProductReview {
  id: string;
  productId: string;
  producerUid: string;
  reviewerUid: string;
  reviewerName: string;
  verifiedPurchase: boolean;
  rating: number;
  comment: string;
  status: 'published' | 'hidden';
  createdAt?: Timestamp | Date | null;
}

export interface MarketplaceDispute {
  id: string;
  orderId: string;
  orderNumber: string;
  buyerUid: string;
  producerUid: string;
  reason: string;
  type: 'refund_request' | 'file_issue' | 'copyright_report' | 'other';
  status: 'open' | 'under_review' | 'refunded' | 'resolved' | 'dismissed';
  resolutionNotes: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface UserNotification {
  id: string;
  recipientUid: string;
  title: string;
  body: string;
  link?: string;
  isRead: boolean;
  createdAt?: Timestamp | Date | null;
}

export interface MarketplaceSettings {
  docType: 'marketplaceSettings';
  commissionRatePercent: number;
  defaultCurrency: MarketplaceCurrency;
  maxPreviewSizeMb: number;
  maxMasterSizeMb: number;
  maxArtworkSizeMb: number;
  autoPayoutsEnabled: boolean;
}

export interface CatalogueTrack {
  id: string;
  title: string;
  category: CatalogueCategory;
  genre: string;
  bpm: number;
  musicalKey: string;
  mood: string;
  duration: string;
  durationSeconds: number;
  instrumentation?: string;
  credits: string;
  description: string;
  productionInfo?: string;
  artworkUrl?: string;
  previewAudioUrl?: string;
  licensingStatus: LicensingStatus;
  licensingOptions: LicenceCategory[];
  isPublished: boolean;
  isFeatured: boolean;
  isSample: boolean;
  createdBy: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface SoundCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  catalogueCategory?: string;
  genreFilter?: string;
  order: number;
  isActive: boolean;
}

export type BookingStatus =
  | 'pending'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'completed';

export type BookingUrgency =
  | 'Flexible'
  | 'Standard (2-4 weeks)'
  | 'Priority (Under 2 weeks)'
  | 'Urgent';

export type ContactMethod = 'Email' | 'Phone' | 'WhatsApp';

export interface BookingRequest {
  id: string;
  referenceCode: string;
  projectTypes: string[];
  projectTitle: string;
  projectDescription: string;
  projectCategory: string;
  projectRequirements?: string;
  genre?: string;
  deliverablesCount?: string;
  referenceLinks?: string;
  estimatedBudget?: string;
  additionalInfo?: string;
  referenceFileName?: string;
  preferredDate: string;
  alternativeDate?: string;
  preferredTime: string;
  urgency: BookingUrgency;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  companyOrArtistName?: string;
  preferredContactMethod: ContactMethod;
  status: BookingStatus;
  agreedDate: string;
  internalNotes: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface StudioService {
  id: string;
  title: string;
  slug: string;
  group: string;
  shortDescription: string;
  description: string;
  deliverables: string[];
  imageUrl?: string;
  pricingMode: 'quotation' | 'fixed';
  priceLabel: string;
  order: number;
  isPublished: boolean;
}

export interface PortfolioProject {
  id: string;
  title: string;
  clientOrArtist: string;
  category: string;
  credits: string;
  description: string;
  artworkUrl?: string;
  previewAudioUrl?: string;
  releaseYear?: string;
  isPublished: boolean;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface HomepageContent {
  docType: 'homepage';
  heroTitle: string;
  heroStatement: string;
  heroSupportText: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  heroImageUrl: string;
  bookingBannerHeadline: string;
  bookingBannerCta: string;
  soundLabImageUrl: string;
}

export interface AboutContent {
  docType: 'about';
  aboutHeadline: string;
  aboutIntro: string;
  aboutPhilosophy: string;
  aboutMission: string;
  aboutApproach: string;
  aboutCapabilities: string;
  aboutValues: string;
}

export interface SiteSettings {
  docType: 'settings';
  companyName: string;
  motto: string;
  positioning: string;
  contactEmail: string;
  contactPhone: string;
  drumTriggerUrl?: string;
  instagramUrl: string;
  youtubeUrl: string;
  spotifyUrl: string;
  xUrl: string;
  footerDescription: string;
  copyrightText: string;
}

export interface LicensingEnquiry {
  id: string;
  trackId: string;
  trackTitle: string;
  licenceType: LicenceCategory;
  inquirerName: string;
  inquirerEmail: string;
  companyOrProject?: string;
  usageNotes: string;
  status: 'pending' | 'reviewed' | 'resolved';
  createdAt?: Timestamp | Date | null;
}

export interface SoundLabDemo {
  id: string;
  title: string;
  description: string;
  rawAudioUrl: string;
  processedAudioUrl: string;
  isSample: boolean;
  isPublished: boolean;
  order: number;
}

export interface AdminMember {
  uid: string;
  email: string;
  role: 'super_admin' | 'admin' | 'studio_manager';
  displayName: string;
}

export type CreatorDesignation =
  | 'Producer'
  | 'Artist'
  | 'Producer & Artist'
  | 'Audio Engineer'
  | 'Songwriter'
  | 'Musician'
  | 'Administrator';

export interface CommunityCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  order: number;
  isActive: boolean;
  postCount: number;
  updatedAt?: Timestamp | Date | null;
}

export interface CommunityMemberProfile {
  uid: string;
  username: string;
  displayName: string;
  designation: CreatorDesignation;
  bio: string;
  avatarUrl?: string;
  interests: string[];
  location?: string;
  producerSlug?: string;
  portfolioHighlight?: string;
  isApprovedProducer: boolean;
  communityStatus: 'active' | 'restricted' | 'suspended';
  postsCount: number;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface CommunityNotificationPrefs {
  userUid: string;
  replies: boolean;
  comments: boolean;
  mentions: boolean;
  reactions: boolean;
  followedDiscussions: boolean;
  collabResponses: boolean;
  announcements: boolean;
  updatedAt?: Timestamp | Date | null;
}

export interface CommunityPost {
  id: string;
  authorUid: string;
  authorUsername: string;
  authorDisplayName: string;
  authorDesignation: CreatorDesignation;
  authorAvatarUrl?: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  title: string;
  body: string;
  tags: string[];
  mentions: string[];
  imageUrl?: string;
  audioUrl?: string;
  audioTitle?: string;
  linkedProductId?: string;
  linkedProductTitle?: string;
  linkedProducerSlug?: string;
  linkedProductPriceLabel?: string;
  isPinned: boolean;
  isAnnouncement: boolean;
  status: 'published' | 'edited' | 'removed' | 'flagged';
  moderationReason?: string;
  likesCount: number;
  commentsCount: number;
  savesCount: number;
  engagementScore: number;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface CommunityComment {
  id: string;
  postId: string;
  parentCommentId: string;
  authorUid: string;
  authorUsername: string;
  authorDisplayName: string;
  authorDesignation: CreatorDesignation;
  authorAvatarUrl?: string;
  body: string;
  mentions: string[];
  status: 'published' | 'removed';
  likesCount: number;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export type CommunityReactionType = 'like' | 'fire' | 'helpful' | 'collab';

export interface CommunityReaction {
  id: string;
  userUid: string;
  targetType: 'post' | 'comment';
  targetId: string;
  postId: string;
  reactionType: CommunityReactionType;
  createdAt?: Timestamp | Date | null;
}

export interface CommunityTag {
  id: string;
  name: string;
  slug: string;
  usageCount: number;
  updatedAt?: Timestamp | Date | null;
}

export interface CommunityReport {
  id: string;
  reporterUid: string;
  reporterName: string;
  targetType: 'post' | 'comment' | 'collaboration' | 'profile';
  targetId: string;
  targetAuthorUid: string;
  reason: string;
  details: string;
  status: 'open' | 'reviewed' | 'removed_content' | 'dismissed';
  reviewedBy?: string;
  resolutionNotes: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface CommunityFollow {
  id: string;
  userUid: string;
  followType: 'discussion_follow' | 'discussion_save' | 'member_follow';
  targetId: string;
  targetTitle: string;
  createdAt?: Timestamp | Date | null;
}

export type CommunityNotificationType =
  | 'reply'
  | 'comment'
  | 'mention'
  | 'reaction'
  | 'followed_discussion'
  | 'collab_response'
  | 'announcement';

export interface CommunityNotification {
  id: string;
  recipientUid: string;
  actorUid: string;
  actorName: string;
  type: CommunityNotificationType;
  title: string;
  body: string;
  link: string;
  targetId: string;
  isRead: boolean;
  createdAt?: Timestamp | Date | null;
}

export type CollaborationRole =
  | 'Producer'
  | 'Artist'
  | 'Vocalist'
  | 'Songwriter'
  | 'Mixing Engineer'
  | 'Instrumentalist'
  | 'Studio Collaborator';

export interface CollaborationListing {
  id: string;
  authorUid: string;
  authorUsername: string;
  authorDisplayName: string;
  authorDesignation: CreatorDesignation;
  authorAvatarUrl?: string;
  title: string;
  description: string;
  seekingRole: CollaborationRole;
  genre: string;
  projectType: string;
  compensationType: string;
  compensationDetails?: string;
  status: 'open' | 'in_progress' | 'closed';
  contactMethod: string;
  responsesCount: number;
  isFeatured: boolean;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface CollaborationResponse {
  id: string;
  listingId: string;
  listingAuthorUid: string;
  responderUid: string;
  responderName: string;
  responderUsername: string;
  message: string;
  portfolioLink?: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt?: Timestamp | Date | null;
}

export interface CommunityModerator {
  uid: string;
  displayName: string;
  role: 'moderator' | 'community_admin';
  assignedBy: string;
  createdAt?: Timestamp | Date | null;
}

export interface CommunitySettings {
  docType: 'communitySettings';
  postCooldownSeconds: number;
  maxPostsPerDay: number;
  maxPromoPostsPerDay: number;
  requireVerifiedEmail: boolean;
  allowAudioUploads: boolean;
  allowImageUploads: boolean;
  maxImageSizeMb: number;
  maxAudioSizeMb: number;
  postingRestrictedToApproved: boolean;
}

