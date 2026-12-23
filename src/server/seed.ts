import type {
  ActivityLog,
  AttendanceRecord,
  CommunicationNote,
  Enquiry,
  Expense,
  Member,
  MembershipPlan,
  NotificationItem,
  Payment,
  SubscriptionHistoryEntry,
  Trainer,
  WebsiteContent,
  WeightRecord,
} from '../shared/types.ts';

export interface StoredUserRecord {
  id: string;
  email: string;
  name: string;
  role: 'agency_admin' | 'owner';
  passwordHash: string; // salt:hash from scryptSync
  createdAt: string;
}

export interface StoredSessionRecord {
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface DatabaseState {
  users: StoredUserRecord[];
  sessions: StoredSessionRecord[];
  plans: MembershipPlan[];
  trainers: Trainer[];
  members: Member[];
  subscriptionHistory: SubscriptionHistoryEntry[];
  payments: Payment[];
  expenses: Expense[];
  attendance: AttendanceRecord[];
  weightRecords: WeightRecord[];
  communications: CommunicationNote[];
  notifications: NotificationItem[];
  activityLogs: ActivityLog[];
  enquiries: Enquiry[];
  website: WebsiteContent;
  counters: {
    memberSeq: number;
    receiptSeq: number;
  };
}

export const INITIAL_WEBSITE_CONTENT: WebsiteContent = {
  heroHeading: 'Built For Serious Strength',
  tagline: 'Precision training, calibrated iron, and disciplined coaching in one dark architectural club.',
  heroSubheading:
    'A3FITNESS brings Olympic power racks, conditioning turf, and dedicated one-on-one strength coaching under one roof. No distractions, no gimmicks — measurable progress every week.',
  heroImageUrl: '/src/assets/images/hero_gym_interior_1798010473609.jpg',
  aboutHeading: 'A Training Room Designed Around Consistency',
  aboutBody:
    'Founded to serve lifters, athletes, and working professionals tired of overcrowded commercial floors, A3FITNESS pairs competition-grade strength equipment with attentive human coaching. Every membership includes baseline movement assessment, structured program check-ins, and access to our conditioning turf during full operating hours.',
  features: [
    {
      title: 'Calibrated Strength Floor',
      description: 'Six matte-black power racks, competition benches, calibrated bumper plates, and dumbbells up to 50 kg.',
    },
    {
      title: 'Conditioning & Turf Lane',
      description: 'Curved non-motorized treadmills, Concept rowers, prowler sled track, and kettlebell bays.',
    },
    {
      title: 'Structured Coaching Support',
      description: 'Small-group supervision and dedicated personal training plans tailored to fat loss, hypertrophy, or strength.',
    },
    {
      title: 'Body Composition Tracking',
      description: 'Periodic weigh-ins and strength benchmarks recorded inside your member profile to keep every block accountable.',
    },
  ],
  interiorGallery: [
    {
      id: 'gal-int-1',
      title: 'Main Strength Bay',
      caption: 'Six power racks with full deadlift platforms and linear architectural lighting.',
      imageUrl: '/src/assets/images/hero_gym_interior_1798010473609.jpg',
      category: 'interior',
    },
    {
      id: 'gal-int-2',
      title: 'Conditioning Floor',
      caption: 'Curved treadmills, rowers, and weighted sled track open to every member.',
      imageUrl: '/src/assets/images/equipment_cardio_zone_1798010474916.jpg',
      category: 'interior',
    },
  ],
  equipmentGallery: [
    {
      id: 'gal-eq-1',
      title: 'Free Weight & Dumbbell Wall',
      caption: 'Knurled steel urethane dumbbells and calibrated Olympic plates.',
      imageUrl: '/src/assets/images/equipment_strength_zone_1798010471469.jpg',
      category: 'equipment',
    },
    {
      id: 'gal-eq-2',
      title: 'Cardio & Sled Turf',
      caption: 'Low-impact conditioning machines paired with a full sprint and push lane.',
      imageUrl: '/src/assets/images/equipment_cardio_zone_1798010474916.jpg',
      category: 'equipment',
    },
    {
      id: 'gal-eq-3',
      title: 'Deadlift & Power Zone',
      caption: 'Shock-absorbing lifting platforms engineered for heavy compound pulls.',
      imageUrl: '/src/assets/images/transformation_studio_space_1798010476375.jpg',
      category: 'equipment',
    },
  ],
  transformations: [],
  contactPhone: '+91 82107 58776',
  whatsappNumber: '+918210758776',
  contactEmail: 'hello@a3fitness.in',
  address: 'Level 2, Meridian Arcade, 100 Feet Road, Indiranagar',
  city: 'Bengaluru, Karnataka 560038',
  openingHours: 'Mon–Sat: 5:30 AM – 10:30 PM  ·  Sun: 7:00 AM – 2:00 PM',
  mapEmbedQuery: '100 Feet Road Indiranagar Bengaluru',
  mapLatitude: '12.9784',
  mapLongitude: '77.6408',
  socialLinks: {
    instagram: 'https://instagram.com/a3fitnessclub',
    youtube: 'https://youtube.com/@a3fitnessclub',
    facebook: 'https://facebook.com/a3fitnessclub',
  },
  footerText: 'A3FITNESS Strength Club — Built for consistent training and measurable results.',
  sectionVisibility: {
    features: true,
    transformations: true,
    equipment: true,
    trainers: true,
    about: true,
    memberships: true,
    location: true,
  },
  promoBanner: {
    enabled: true,
    mode: 'both',
    displayStyle: 'inline',
    badgeText: 'Limited-Time Club Offer',
    headline: 'Founders Sale — Save 25% On Annual & 6-Month Plans',
    subtext: 'Lock in priority personal training slots, full strength & turf access, and a complimentary body assessment before the countdown ends.',
    promoCode: 'A3LAUNCH',
    highlightPoints: ['25% off Annual Founders tier', 'Free onboarding & form check', 'Zero hidden joining fees'],
    targetIsoDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    expiredMessage: 'This offer has ended — contact us on WhatsApp for our latest plans.',
    ctaLabel: 'Claim Offer on WhatsApp',
    ctaAction: 'whatsapp',
  },
  publishedAt: new Date().toISOString(),
};

export function createInitialSeedState(): DatabaseState {
  const nowIso = new Date().toISOString();

  // Keep editable default plan templates so the public website & registration
  // dropdown work immediately. All operational records start at zero.
  const plans: MembershipPlan[] = [
    {
      id: 'plan-monthly',
      name: 'Monthly Access',
      durationDays: 30,
      price: 3000,
      benefits: ['Full strength & cardio floor access', 'Locker room & shower facility', 'Initial orientation session'],
      specialOffer: '',
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'plan-quarterly',
      name: 'Quarterly Strength',
      durationDays: 90,
      price: 7500,
      benefits: [
        'Full strength, turf & cardio access',
        'Monthly body weight & measurement review',
        'Custom 4-day training split',
        '1 guest pass per month',
      ],
      specialOffer: 'Save ₹1,500 vs monthly',
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'plan-half-yearly',
      name: '6-Month Commit',
      durationDays: 180,
      price: 13500,
      benefits: [
        'Everything in Quarterly Strength',
        'Bi-weekly coach check-in',
        '7-day freeze allowance',
        'Nutrition habit blueprint',
      ],
      specialOffer: 'Free assessment & kit bag',
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'plan-annual',
      name: 'Annual Founders',
      durationDays: 365,
      price: 24000,
      benefits: [
        'Unrestricted full-club access',
        'Monthly 1-on-1 form clinic',
        '30-day membership freeze option',
        'Priority personal training slots',
        '4 guest passes per quarter',
      ],
      specialOffer: 'Best Value · ₹2,000/mo effective',
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  return {
    users: [],
    sessions: [],
    plans,
    trainers: [],
    members: [],
    subscriptionHistory: [],
    payments: [],
    expenses: [],
    attendance: [],
    weightRecords: [],
    communications: [],
    notifications: [],
    activityLogs: [],
    enquiries: [],
    website: {
      ...INITIAL_WEBSITE_CONTENT,
      publishedAt: nowIso,
    },
    counters: {
      memberSeq: 1000,
      receiptSeq: 1000,
    },
  };
}
