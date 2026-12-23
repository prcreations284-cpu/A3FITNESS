import type {
  ActivityLog,
  AttendanceRecord,
  BlogPost,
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
  blogs: BlogPost[];
  website: WebsiteContent;
  counters: {
    memberSeq: number;
    receiptSeq: number;
  };
  schemaMigrations?: string[];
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
  address: 'Chitrwani Chowk, Bhatta Bajar, HDFC Bank 4th Floor',
  city: 'Purnea, Bihar',
  openingHours: 'Monday – Saturday: 6:00 AM – 9:00 PM',
  mapEmbedQuery: 'Chitrwani Chowk Bhatta Bajar HDFC Bank Purnea Bihar',
  mapLatitude: '25.7771',
  mapLongitude: '87.4753',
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
    blog: true,
    location: true,
  },
  promoBanner: {
    enabled: true,
    mode: 'both',
    displayStyle: 'inline',
    badgeText: 'Opening Discount · First 100 Members Only',
    headline: '50% OFF On 6-Month & 12-Month Plans',
    subtext:
      'Exclusive grand opening discount for the first 100 members at A3FITNESS Purnea — Half-Yearly at ₹8,000 (was ₹16,000), Annual at ₹15,000 (was ₹30,000), and Quarterly at ₹6,000 (was ₹7,500). Offer ends 27 January.',
    promoCode: 'FIRST100',
    highlightPoints: [
      '6-Month at ₹8,000 (50% OFF)',
      '12-Month at ₹15,000 (50% OFF)',
      'First 100 members only',
    ],
    targetIsoDate: '2027-01-27T23:59:59+05:30',
    expiredMessage: 'Our First 100 opening offer has ended — contact us on WhatsApp for current membership plans.',
    ctaLabel: 'Claim 50% OFF on WhatsApp',
    ctaAction: 'whatsapp',
  },
  publishedAt: new Date().toISOString(),
};

export const INITIAL_SEO_BLOGS: BlogPost[] = [
  {
    id: 'blog-best-gym-purnea-checklist',
    title: 'How to Choose the Best Gym in Purnea (Purnia): Complete Checklist',
    slug: 'best-gym-in-purnea-checklist',
    excerpt:
      'Searching for a gym near me in Purnea or Purnia? Compare strength equipment, turf access, coaching quality, hygiene, timings, and transparent membership fees before you join.',
    content: `Choosing the right gym in Purnea (Purnia) makes the difference between quitting after three weeks and staying consistent for years. Before paying for any membership, walk the floor and check these fundamentals.

## 1. Equipment Quality & Floor Space
A serious strength club should never force you to wait 20 minutes for a squat rack or bench. Look for calibrated power racks, heavy dumbbells, full cable stations, shock-absorbing deadlift platforms, and reliable cardio machines. Dedicated indoor turf space is a major bonus for warm-ups, sled pushes, and athletic conditioning.

## 2. Qualified Coaching & Form Correction
Good gyms do not leave beginners guessing. Ask whether your membership includes onboarding assessment, posture and exercise form correction, workout planning, and practical diet guidance so you train safely from day one.

## 3. Location & Daily Convenience in Purnea
Consistency depends on commute time. A3FITNESS is centrally located at Chitrwani Chowk, Bhatta Bajar, HDFC Bank 4th Floor, Purnea, Bihar — easy to reach from Line Bazar, Khuskibagh, Madhubani, and across Purnea town.

## 4. Timings That Fit Work or College
Check weekday operating hours carefully. At A3FITNESS Purnea, the floor is open Monday to Saturday from 6:00 AM to 9:00 PM, giving students, working professionals, and business owners 15 hours of daily training flexibility.

## 5. Transparent Pricing With Zero Hidden Fees
Compare what is actually included in Monthly, Quarterly, Half-Yearly, and Annual tiers. Make sure strength training, cardio, turf access, and initial trainer mentorship are clearly listed upfront.

## Ready to Visit A3FITNESS Purnea?
Stop by Chitrwani Chowk, Bhatta Bajar (HDFC Bank 4th Floor) or message us on WhatsApp at +918210758776 to book a tour and check our First 100 opening discount.`,
    coverImageUrl: '/src/assets/images/hero_gym_interior_1798010473609.jpg',
    authorName: 'A3FITNESS Coaching Team',
    category: 'Local Guide',
    tags: ['best gym in purnea', 'gym in purnia', 'gym near me', 'bhatta bajar gym', 'chitrwani chowk'],
    seoTitle: 'Best Gym in Purnea (Purnia) – Complete Checklist | A3FITNESS',
    seoDescription:
      'Compare equipment, coaching, timings, and fees before joining a gym in Purnea or Purnia. Visit A3FITNESS at Chitrwani Chowk, Bhatta Bajar, HDFC Bank 4th Floor.',
    readTimeMinutes: 3,
    status: 'published',
    publishedAt: '2026-12-23T06:00:00.000Z',
    createdAt: '2026-12-23T06:00:00.000Z',
    updatedAt: '2026-12-23T06:00:00.000Z',
  },
  {
    id: 'blog-beginner-strength-fat-loss-purnea',
    title: 'Beginner Strength & Fat-Loss Plan for Busy Lifters in Purnea',
    slug: 'beginner-strength-fat-loss-plan-purnea',
    excerpt:
      'A practical 4-day workout split, turf conditioning routine, and simple Indian nutrition habits built for beginners starting strength training and fat loss in Purnea.',
    content: `Starting at the gym does not require two hours a day or extreme crash diets. If you are a student or working professional in Purnea looking to drop fat and build lean muscle, a structured 4-day plan delivers reliable results.

## The 4-Day Full-Body & Upper/Lower Rhythm
- Day 1 (Upper Strength): Bench press or push-ups, lat pulldown, shoulder press, cable row, core plank
- Day 2 (Lower Strength): Squat or leg press, Romanian deadlift, walking lunges, calf raises, light incline walk
- Day 3 (Rest or Active Recovery): 30 minutes brisk walking around your neighbourhood or gentle mobility work
- Day 4 (Upper & Conditioning): Incline dumbbell press, dumbbell row, lateral raises, biceps/triceps superset, 10-minute turf sled finisher
- Day 5 (Lower & Core): Goblet squats, hip thrust, hamstring curl, farmer carries on turf, dead bugs

## Simple Indian Diet Habits That Stick
- Hit a protein target at every meal using eggs, paneer, chicken, dal + curd, sprouts, or whey protein
- Keep cooking oil measured instead of skipping rice or roti completely
- Drink 3–4 litres of water daily, especially during warm Bihar afternoons
- Prioritise 7+ hours of sleep so your strength recovers between sessions

## Track Progress Beyond the Scale
At A3FITNESS Purnea, every membership includes an initial body composition assessment plus exercise form correction and 1-week personalised diet guidance. Track your strength numbers and waist measurement alongside body weight so you see steady progress even when the scale fluctuates.

## Start With Guided Coaching
Visit A3FITNESS at Chitrwani Chowk, Bhatta Bajar, HDFC Bank 4th Floor, Purnea or WhatsApp +918210758776 to get started.`,
    coverImageUrl: '/src/assets/images/equipment_strength_zone_1798010471469.jpg',
    authorName: 'A3FITNESS Coaching Team',
    category: 'Training & Diet',
    tags: ['fat loss gym purnea', 'strength training purnia', 'beginner workout plan', 'diet guidance purnea'],
    seoTitle: 'Beginner Strength & Fat-Loss Plan | A3FITNESS Purnea',
    seoDescription:
      'Simple 4-day strength workout split, turf conditioning, and Indian fat-loss diet tips for beginners joining a gym in Purnea and Purnia.',
    readTimeMinutes: 3,
    status: 'published',
    publishedAt: '2026-12-22T06:00:00.000Z',
    createdAt: '2026-12-22T06:00:00.000Z',
    updatedAt: '2026-12-22T06:00:00.000Z',
  },
  {
    id: 'blog-a3fitness-opening-offer-first-100',
    title: 'A3FITNESS Opening Discount: 50% OFF for First 100 Members in Purnea',
    slug: 'a3fitness-purnea-opening-offer-first-100',
    excerpt:
      'Claim 50% OFF on Half-Yearly (₹8,000) and Annual (₹15,000) memberships at A3FITNESS, Chitrwani Chowk, Bhatta Bajar, Purnea. Limited to the first 100 members until 27 January.',
    content: `To celebrate our grand opening at Chitrwani Chowk, Bhatta Bajar, HDFC Bank 4th Floor, Purnea, A3FITNESS is offering an exclusive opening discount for our first 100 members — valid until 27 January.

## Grand Opening Membership Pricing
- Monthly Membership: ₹2,000 (30 days full gym, strength, cardio & turf access + 1-week training & diet guidance)
- Quarterly Membership: ₹6,000 (was ₹7,500 — save ₹1,500 on 90 days)
- Half-Yearly Membership: ₹8,000 (50% OFF — was ₹16,000, first 100 members only)
- Annual Membership: ₹15,000 (50% OFF — was ₹30,000, first 100 members only)

## What Every Member Gets Inside A3FITNESS
Every tier includes unlimited strength training, full cardio equipment, complete turf access, professional trainer guidance, posture and form correction, body composition assessment, and progressive workout planning.

## Club Location & Operating Hours
- Address: Chitrwani Chowk, Bhatta Bajar, HDFC Bank 4th Floor, Purnea, Bihar
- Timings: Monday – Saturday, 6:00 AM – 9:00 PM
- WhatsApp & Calls: +918210758776
- Promo Code: FIRST100

## How to Lock Your Spot
Spots are allotted strictly on a first-come, first-served basis for the first 100 members. Message us directly on WhatsApp at +918210758776 or submit the membership enquiry form on our homepage before 27 January.`,
    coverImageUrl: '/src/assets/images/equipment_cardio_zone_1798010474916.jpg',
    authorName: 'A3FITNESS Management',
    category: 'Club News',
    tags: ['a3fitness purnea offer', 'gym membership fees purnea', '50% off gym purnia', 'bhatta bajar fitness'],
    seoTitle: '50% OFF Gym Offer in Purnea – First 100 Members | A3FITNESS',
    seoDescription:
      'Grand opening discount at A3FITNESS Purnea: 6-Month at ₹8,000 and 12-Month at ₹15,000 (50% OFF) for first 100 members until 27 January. Call +918210758776.',
    readTimeMinutes: 2,
    status: 'published',
    publishedAt: '2026-12-21T06:00:00.000Z',
    createdAt: '2026-12-21T06:00:00.000Z',
    updatedAt: '2026-12-21T06:00:00.000Z',
  },
];

export function createInitialSeedState(): DatabaseState {
  const nowIso = new Date().toISOString();

  // Keep editable default plan templates so the public website & registration
  // dropdown work immediately. All operational records start at zero.
  const plans: MembershipPlan[] = [
    {
      id: 'plan-monthly',
      name: 'Monthly Membership',
      durationDays: 30,
      price: 2000,
      benefits: [
        'Full gym access',
        'Unlimited strength training access',
        'Full cardio equipment access',
        'Complete turf access',
        'Professional trainer guidance',
        '1-week professional training guidance',
        '1-week personalised diet guidance',
        'Initial body composition assessment',
        'Personalised workout recommendations',
        'Exercise form and posture correction',
        'Weight loss and muscle-building guidance',
        'Access to all standard gym equipment',
      ],
      specialOffer: 'Perfect for starting your fitness journey',
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'plan-quarterly',
      name: 'Quarterly Membership',
      durationDays: 90,
      price: 6000,
      benefits: [
        'All monthly membership benefits',
        'Full gym access for 3 months',
        'Unlimited strength training',
        'Unlimited cardio sessions',
        'Complete turf access',
        'Professional trainer supervision',
        '1-week advanced training guidance',
        '1-week personalised nutritional guidance',
        'Comprehensive body assessment',
        'Personalised workout planning',
        'Progressive overload training guidance',
        'Weight management consultation',
        'Exercise technique optimisation',
        'Fitness progress monitoring',
      ],
      specialOffer: 'Opening Offer · Was ₹7,500 · Save ₹1,500',
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'plan-half-yearly',
      name: 'Half-Yearly Membership',
      durationDays: 180,
      price: 8000,
      benefits: [
        'All quarterly membership benefits',
        'Full gym access for 6 months',
        'Unlimited strength training',
        'Unlimited cardio access',
        'Complete turf access',
        'Professional fitness consultation',
        'Advanced workout programming',
        '1-week professional training mentorship',
        '1-week structured diet planning',
        'Detailed body composition analysis',
        'Muscle development strategies',
        'Fat-loss optimisation guidance',
        'Strength and endurance development',
        'Exercise form correction',
        'Regular fitness progress evaluation',
      ],
      specialOffer: '50% OFF · Was ₹16,000 · First 100 Members',
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'plan-annual',
      name: 'Annual Membership',
      durationDays: 365,
      price: 15000,
      benefits: [
        'All half-yearly membership benefits',
        'Full gym access for 12 months',
        'Unlimited strength training',
        'Unlimited cardio access',
        'Complete turf access',
        'Professional trainer assistance',
        '1-week advanced training mentorship',
        '1-week personalised diet consultation',
        'Comprehensive body composition assessment',
        'Scientifically structured workout protocols',
        'Advanced muscle-building strategies',
        'Personalised fat-loss recommendations',
        'Strength and performance optimisation',
        'Progressive training methodologies',
        'Regular fitness progress tracking',
      ],
      specialOffer: '50% OFF · Was ₹30,000 · First 100 Members',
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
    blogs: INITIAL_SEO_BLOGS.map((b) => ({ ...b })),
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
