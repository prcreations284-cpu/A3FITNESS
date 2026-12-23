export type UserRole = 'agency_admin' | 'owner';

export type MembershipStatus =
  | 'Active'
  | 'Expiring Soon'
  | 'Expired'
  | 'Upcoming'
  | 'Paused'
  | 'Cancelled';

export type PaymentMethod = 'Cash' | 'UPI' | 'Bank Transfer' | 'Card' | 'Other';

export type PaymentRecordStatus = 'Completed' | 'Partially Paid' | 'Pending' | 'Refunded';

export type ExpenseCategory =
  | 'Electricity'
  | 'Rent'
  | 'Equipment'
  | 'Maintenance'
  | 'Staff salaries'
  | 'Marketing'
  | 'Cleaning'
  | 'Other';

export type DateFilterPreset =
  | 'today'
  | 'yesterday'
  | 'last_7_days'
  | 'last_30_days'
  | 'this_month'
  | 'last_month'
  | 'custom';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: string;
}

export interface MembershipPlan {
  id: string;
  name: string;
  durationDays: number;
  price: number;
  benefits: string[];
  specialOffer: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Trainer {
  id: string;
  fullName: string;
  photoUrl: string;
  phone: string;
  email: string;
  specialisation: string;
  joiningDate: string; // YYYY-MM-DD
  salary: number;
  notes: string;
  createdAt: string;
}

export interface SubscriptionHistoryEntry {
  id: string;
  memberId: string;
  planId: string;
  planName: string;
  action: 'Registered' | 'Renewed' | 'Upgraded' | 'Downgraded' | 'Extended' | 'Paused' | 'Resumed' | 'Cancelled';
  startDate: string;
  expiryDate: string;
  totalFee: number;
  notes: string;
  createdAt: string;
}

export interface Member {
  id: string;
  memberCode: string; // e.g. A3F-1001
  fullName: string;
  photoUrl: string;
  phone: string;
  email: string;
  dateOfBirth: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  heightCm: number;
  weightKg: number;
  occupation: string;
  address: string;
  emergencyContact: string;
  fitnessGoal: string;
  medicalNotes: string;
  planId: string;
  registrationDate: string; // YYYY-MM-DD
  startDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  totalFee: number;
  assignedTrainerId: string | null;
  paused: boolean;
  cancelled: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  receiptNumber: string;
  memberId: string;
  memberName: string;
  amount: number;
  paymentDate: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  transactionId: string;
  status: PaymentRecordStatus;
  isRefund?: boolean;
  isAdvance?: boolean;
  notes: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  description: string;
  receiptUrl: string;
  createdAt: string;
}

export interface AttendanceRecord {
  id: string;
  memberId: string;
  memberCode: string;
  memberName: string;
  date: string; // YYYY-MM-DD
  checkInTime: string; // HH:mm
  status: 'Present' | 'Absent';
  createdAt: string;
}

export interface WeightRecord {
  id: string;
  memberId: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  notes: string;
  createdAt: string;
}

export interface CommunicationNote {
  id: string;
  memberId: string;
  note: string;
  outcome:
    | 'Called about renewal'
    | 'Discussed pending payment'
    | 'Member requested more time'
    | 'Member confirmed renewal'
    | 'Follow-up required'
    | 'General update';
  date: string; // YYYY-MM-DD
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  type:
    | 'registration'
    | 'enquiry'
    | 'expiring'
    | 'expired'
    | 'payment'
    | 'partial_payment'
    | 'renewal'
    | 'cancellation'
    | 'attendance'
    | 'trainer'
    | 'admin';
  title: string;
  message: string;
  memberId?: string;
  enquiryId?: string;
  read: boolean;
  dismissed: boolean;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  actorName: string;
  actorRole: UserRole | 'public';
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  memberId?: string;
  createdAt: string;
}

export interface Enquiry {
  id: string;
  fullName: string;
  phone: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  heightCm: number;
  weightKg: number;
  fitnessGoal: string;
  occupation: string;
  preferredPlanId: string;
  address: string;
  additionalInfo: string;
  status: 'New' | 'Contacted' | 'Converted' | 'Closed';
  convertedMemberId?: string;
  createdAt: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  caption: string;
  imageUrl: string;
  category: 'interior' | 'equipment' | 'transformation';
}

export interface TransformationCase {
  id: string;
  memberName: string;
  program: string;
  timeframe: string;
  resultSummary: string;
  imageUrl: string;
}

export interface PromoScreenConfig {
  enabled: boolean;
  mode: 'timer' | 'offer' | 'both';
  displayStyle: 'inline' | 'popup';
  badgeText: string;
  headline: string;
  subtext: string;
  promoCode: string;
  highlightPoints: string[];
  targetIsoDate: string;
  expiredMessage: string;
  ctaLabel: string;
  ctaAction: 'register' | 'whatsapp' | 'plans';
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImageUrl: string;
  authorName: string;
  category: string;
  tags: string[];
  seoTitle: string;
  seoDescription: string;
  readTimeMinutes: number;
  status: 'published' | 'draft';
  publishedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface WebsiteContent {
  heroHeading: string;
  tagline: string;
  heroSubheading: string;
  heroImageUrl: string;
  aboutHeading: string;
  aboutBody: string;
  features: { title: string; description: string }[];
  interiorGallery: GalleryItem[];
  equipmentGallery: GalleryItem[];
  transformations: TransformationCase[];
  contactPhone: string;
  whatsappNumber: string;
  contactEmail: string;
  address: string;
  city: string;
  openingHours: string;
  mapEmbedQuery: string;
  mapLatitude: string;
  mapLongitude: string;
  socialLinks: {
    instagram: string;
    youtube: string;
    facebook: string;
  };
  footerText: string;
  sectionVisibility: {
    features: boolean;
    transformations: boolean;
    equipment: boolean;
    trainers: boolean;
    about: boolean;
    memberships: boolean;
    blog: boolean;
    location: boolean;
  };
  promoBanner: PromoScreenConfig;
  publishedAt: string;
}

export interface EnrichedMember extends Member {
  planName: string;
  trainerName: string;
  remainingDays: number;
  status: MembershipStatus;
  amountPaid: number;
  remainingBalance: number;
  paymentSummaryStatus: 'Paid' | 'Partially Paid' | 'Pending';
  lastAttendanceDate: string | null;
  attendanceCount: number;
  lastCommunicationDate: string | null;
}

export interface DashboardKPIs {
  totalMembers: number;
  activeMembers: number;
  inactiveMembers: number;
  newRegistrations: number;
  todaysRegistrations: number;
  expiringSoon: number;
  alreadyExpired: number;
  todaysCollections: number;
  monthlyRevenue: number;
  totalPendingPayments: number;
  totalOutstandingAmount: number;
  monthlyExpenses: number;
  totalTrainers: number;
  todaysAttendance: number;
  netProfit: number;
  rangeCollections: number;
  rangeExpenses: number;
}

export interface DashboardCharts {
  monthlyRevenue: { month: string; revenue: number; expenses: number; profit: number }[];
  dailyCollections: { date: string; amount: number }[];
  newRegistrationsTrend: { date: string; count: number }[];
  activeVsExpired: { name: string; value: number; color: string }[];
  planPopularity: { plan: string; members: number; revenue: number }[];
  expensesByCategory: { category: string; amount: number }[];
}

export interface DashboardResponse {
  today: string;
  range: { start: string; end: string; preset: DateFilterPreset };
  kpis: DashboardKPIs;
  charts: DashboardCharts;
}

export interface PaymentDashboardSummary {
  todaysCollection: number;
  yesterdaysCollection: number;
  thisWeeksCollection: number;
  thisMonthsCollection: number;
  totalRevenue: number;
  pendingPaymentsCount: number;
  totalOutstandingAmount: number;
  advancePayments: number;
  refunds: number;
  totalExpenses: number;
  netRevenue: number;
}
