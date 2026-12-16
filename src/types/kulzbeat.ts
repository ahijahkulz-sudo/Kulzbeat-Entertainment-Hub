import type { Timestamp } from 'firebase/firestore';

export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'studio_manager'
  | 'artist'
  | 'client';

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
