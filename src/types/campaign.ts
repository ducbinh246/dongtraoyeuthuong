export type PaymentMethod = 'vietqr' | 'momo' | 'vnpay';

export type ContributionType = 'preorder' | 'donation';

export type PickupStatus = 'paid_waiting_pickup' | 'picked_up' | 'direct_donation';

export type AppRoleMode = 'user' | 'admin';

export interface CertificateConfig {
  signatureDataUrl: string;
  signerName: string;
  signerRole: string;
  updatedAtIso?: string;
}

export type CertificateFontPreset = 'script-gold' | 'serif-crisp' | 'serif-classic' | 'sans-bold';

export type CertificateTextAlign = 'left' | 'center' | 'right';

export interface CertificateStyleOptions {
  fontPreset: CertificateFontPreset;
  nameScale: number;
  nameAlign: CertificateTextAlign;
  nameOffsetX: number;
  nameOffsetY: number;
  metaScale: number;
  metaOffsetX: number;
  metaOffsetY: number;
  strokeEnhance: boolean;
}

export interface CertificateRenderOptions {
  overrideName?: string;
  overrideClassName?: string;
  overrideStudentId?: string;
  style?: Partial<CertificateStyleOptions>;
}

export interface PaymentQrConfig {
  qrImageDataUrl: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  updatedAtIso?: string;
}

export interface AdminUserRecord {
  email: string;
  displayName: string;
  addedBy?: string;
  isSuperAdmin?: boolean;
  createdAtIso: string;
  source?: 'firestore' | 'local' | 'bootstrap';
}


export interface ContributionRecord {
  id: string;
  donorName: string;
  studentId: string;
  className: string;
  amount: number;
  type: ContributionType;
  itemsSummary: string;
  pickupCode: string;
  pickupStatus: PickupStatus;
  paymentMethod: PaymentMethod;
  message: string;
  isPublic: boolean;
  ownerUid: string;
  createdAtIso: string;
  source?: 'firestore' | 'local' | 'seed';
}

export interface StudentRecord {
  studentId: string;
  fullName: string;
  className: string;
  faculty: string;
  updatedAtIso?: string;
  source?: 'firestore' | 'local' | 'seed';
}

export interface CampaignStats {
  raisedAmount: number;
  goalAmount: number;
  donorCount: number;
  mealsCount: number;
  orderCount: number;
  percentComplete: number;
}

export interface LeaderboardEntry {
  key: string;
  rank: number;
  donorName: string;
  studentId: string;
  className: string;
  totalAmount: number;
  contributionCount: number;
  mealsFunded: number;
  latestMessage: string;
  latestContribution: ContributionRecord;
}

export interface InspiringStory {
  id: string;
  location: string;
  dateLabel: string;
  title: string;
  summary: string;
  metricHighlight: string;
  fullText: string[];
  imageUrl?: string;
  imageAlt?: string;
}

export interface ThematicHighlandScene {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  highlight: string;
  imageUrl: string;
  imageAlt: string;
}

export type AppSectionTab = 'home' | 'leaderboard' | 'admin';

export interface CampaignSong {
  id: string;
  title: string;
  artist: string;
  moodNote: string;
  audioUrl: string;
}

export interface LookupResult {
  query: string;
  matchedStudent: StudentRecord | null;
  matchedContributions: ContributionRecord[];
}

export interface StudentCertificateLookupResult {
  studentId: string;
  matchedStudent: StudentRecord | null;
  matchedContributions: ContributionRecord[];
  totalAmount: number;
  contributionCount: number;
  isEligible: boolean;
  remainingAmount: number;
  progressPct: number;
  certificateRecord: ContributionRecord | null;
}

export type DirectBuyerPaymentChannel = 'cash' | 'vietqr';

export interface ParsedDirectBuyerRow {
  rowId: string;
  rowNumber: number;
  studentId: string;
  donorName: string;
  className: string;
  amount: number;
  itemsSummary: string;
  paymentChannel: DirectBuyerPaymentChannel;
  matchedFromDirectory: boolean;
  projectedTotalForStudent: number;
  willUnlockCertificate: boolean;
}

export interface DirectBuyerSkippedRow {
  rowNumber: number;
  rawPreview: string;
  reason: string;
}

export interface DirectBuyerImportResult {
  validRows: ParsedDirectBuyerRow[];
  skippedRows: DirectBuyerSkippedRow[];
  totalAmount: number;
  uniqueStudentCount: number;
  certificateEligibleCount: number;
}

export interface CertificateLookupCandidate {
  key: string;
  donorName: string;
  studentId: string;
  className: string;
  totalAmount: number;
  contributionCount: number;
  latestSummary: string;
  latestDateIso: string;
  pickupCodes: string[];
  isEligible: boolean;
  lookupResult: StudentCertificateLookupResult;
}

export interface CertificateQueryLookupResult {
  query: string;
  isMsvQuery: boolean;
  tooShort: boolean;
  exactMatch: CertificateLookupCandidate | null;
  candidates: CertificateLookupCandidate[];
}

export interface AiExtractedContributionItem {
  studentId?: string;
  donorName: string;
  className?: string;
  amount: number;
  note?: string;
  paymentChannel?: string;
}

export type ProofCategory = 'handover' | 'finance' | 'booth' | 'other';

export interface ProofPhotoRecord {
  id: string;
  title: string;
  caption: string;
  category: ProofCategory;
  dateLabel: string;
  amountLabel: string;
  imageDataUrl: string;
  isPublic: boolean;
  uploadedBy: string;
  createdAtIso: string;
  source?: 'firestore' | 'local';
}

