import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { z } from 'zod';
import {
  addDays,
  classifyExpiringBuckets,
  computeAttendancePercentage,
  computeDashboardAnalytics,
  computePaymentBalances,
  computePaymentDashboardSummary,
  enrichMembers,
  formatINR,
  getDateRange,
  getISTDateString,
  getISTTimeString,
} from './src/shared/calculations.ts';
import type {
  ActivityLog,
  BlogPost,
  DateFilterPreset,
  ExpenseCategory,
  NotificationItem,
  PaymentMethod,
} from './src/shared/types.ts';
import {
  buildBlogPostingJsonLd,
  buildGymJsonLd,
  buildRobotsTxt,
  buildSitemapXml,
  escapeHtml,
  estimateReadTime,
  safeJsonLd,
  slugifyTitle,
  toAbsoluteUrl,
} from './src/shared/seo.ts';
import {
  createSession,
  ensureEnvUser,
  getEnvCredentials,
  getUserFromRequest,
  hashPassword,
  isSetupRequired,
  requireAgency,
  requireAuth,
  revokeSession,
  toPublicUser,
  verifyPassword,
  type AuthedRequest,
} from './src/server/auth.ts';
import {
  flushStoreSync,
  getPersistenceMode,
  initStore,
  loadStore,
  mutateStore,
  nextId,
  nextMemberCode,
  nextReceiptNumber,
} from './src/server/store.ts';
import { isSupabaseConfigured, uploadMediaToSupabase } from './src/server/supabase.ts';
import type { DatabaseState } from './src/server/seed.ts';

const PORT = Number(process.env.PORT) || 3000;
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const allowedImageMime = new Set(['image/jpeg', 'image/png', 'image/webp']);
const mimeToExt: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (allowedImageMime.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, and WebP images up to 5 MB are allowed.'));
    }
  },
});

function safeUrl(val: string | undefined): string {
  if (!val) return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return trimmed;
  } catch {
    return '';
  }
  return '';
}

const blogPostSchema = z.object({
  title: z.string().trim().min(3).max(160),
  slug: z.string().trim().max(120).optional(),
  excerpt: z.string().trim().min(10).max(400),
  content: z.string().trim().min(20).max(20000),
  coverImageUrl: z.string().trim().max(500).optional(),
  authorName: z.string().trim().max(80).optional(),
  category: z.string().trim().max(50).optional(),
  tags: z.array(z.string().trim().max(40)).max(12).optional(),
  seoTitle: z.string().trim().max(120).optional(),
  seoDescription: z.string().trim().max(260).optional(),
  status: z.enum(['published', 'draft']).default('published'),
});

function resolveBaseUrl(req: express.Request): string {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured && /^https?:\/\//i.test(configured)) return configured;
  const host = req.get('x-forwarded-host') || req.get('host') || `localhost:${PORT}`;
  const proto = req.get('x-forwarded-proto') || req.protocol || 'http';
  return `${proto}://${host}`.replace(/\/+$/, '');
}

function buildUniqueBlogSlug(state: DatabaseState, desired: string, excludeId?: string): string {
  const base = slugifyTitle(desired);
  let candidate = base;
  let n = 2;
  while (state.blogs.some((b) => b.slug === candidate && b.id !== excludeId)) {
    candidate = `${base}-${n}`;
    n += 1;
  }
  return candidate;
}

function injectSeoIntoHtml(rawHtml: string, req: express.Request, state: DatabaseState): string {
  const baseUrl = resolveBaseUrl(req);
  const reqPath = (req.path || '/').split('?')[0];
  const publishedBlogs = state.blogs
    .filter((b) => b.status === 'published')
    .sort((a, b) => (b.publishedAt || b.createdAt).localeCompare(a.publishedAt || a.createdAt));

  let title = 'A3FITNESS – Best Gym in Purnea & Purnia | Strength Club';
  let description = `Join A3FITNESS, the best gym in Purnea (Purnia) at ${state.website.address}, ${state.website.city}. Strength, cardio, turf, trainers & 50% OFF opening offer.`;
  let canonicalUrl = `${baseUrl}/`;
  let ogType = 'website';
  let ogImage = toAbsoluteUrl(baseUrl, state.website.heroImageUrl);
  let jsonLd: unknown = buildGymJsonLd(baseUrl, state.website, state.plans, publishedBlogs);

  const blogMatch = reqPath.match(/^\/blog\/([^/]+)\/?$/);
  if (blogMatch) {
    let decodedSlug = blogMatch[1];
    try {
      decodedSlug = decodeURIComponent(blogMatch[1]);
    } catch {
      // keep raw
    }
    const post = publishedBlogs.find((b) => b.slug === decodedSlug);
    if (post) {
      title = post.seoTitle || `${post.title} | A3FITNESS Purnea`;
      description = post.seoDescription || post.excerpt;
      canonicalUrl = `${baseUrl}/blog/${encodeURIComponent(post.slug)}`;
      ogType = 'article';
      ogImage = toAbsoluteUrl(baseUrl, post.coverImageUrl || state.website.heroImageUrl);
      jsonLd = buildBlogPostingJsonLd(baseUrl, post, state.website);
    }
  }

  const headBlock = [
    '<!--SEO_HEAD_START-->',
    `    <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `    <meta property="og:image" content="${escapeHtml(ogImage)}" />`,
    `    <meta name="twitter:image" content="${escapeHtml(ogImage)}" />`,
    `    <script type="application/ld+json">${safeJsonLd(jsonLd)}</script>`,
    '    <!--SEO_HEAD_END-->',
  ].join('\n');

  return rawHtml
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${escapeHtml(description)}" />`,
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${escapeHtml(title)}" />`,
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${escapeHtml(description)}" />`,
    )
    .replace(
      /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:type" content="${escapeHtml(ogType)}" />`,
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
    )
    .replace(/<!--SEO_HEAD_START-->[\s\S]*?<!--SEO_HEAD_END-->/, headBlock);
}

function logActivity(
  state: DatabaseState,
  actorName: string,
  actorRole: ActivityLog['actorRole'],
  action: string,
  entityType: string,
  entityId: string,
  details: string,
  memberId?: string,
) {
  state.activityLogs.unshift({
    id: nextId('act'),
    actorName,
    actorRole,
    action,
    entityType,
    entityId,
    details,
    memberId,
    createdAt: new Date().toISOString(),
  });
  if (state.activityLogs.length > 500) {
    state.activityLogs = state.activityLogs.slice(0, 500);
  }
}

function pushNotification(
  state: DatabaseState,
  type: NotificationItem['type'],
  title: string,
  message: string,
  refs?: { memberId?: string; enquiryId?: string },
) {
  state.notifications.unshift({
    id: nextId('notif'),
    type,
    title,
    message,
    memberId: refs?.memberId,
    enquiryId: refs?.enquiryId,
    read: false,
    dismissed: false,
    createdAt: new Date().toISOString(),
  });
  if (state.notifications.length > 300) {
    state.notifications = state.notifications.slice(0, 300);
  }
}

function getEnriched(state: DatabaseState) {
  const today = getISTDateString();
  return enrichMembers(
    state.members,
    state.plans,
    state.trainers,
    state.payments,
    state.attendance,
    state.communications,
    today,
  );
}

const dateStrRegex = /^\d{4}-\d{2}-\d{2}$/;

const setupSchema = z.object({
  adminName: z.string().trim().min(2).max(80).default('Agency Admin'),
  adminEmail: z.string().trim().email().max(120),
  adminPassword: z.string().min(6).max(128),
  ownerName: z.string().trim().max(80).optional(),
  ownerEmail: z.string().trim().email().max(120).optional().or(z.literal('')),
  ownerPassword: z.string().min(6).max(128).optional().or(z.literal('')),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

const enquirySchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(8).max(20),
  age: z.coerce.number().int().min(12).max(100),
  gender: z.enum(['Male', 'Female', 'Other']),
  heightCm: z.coerce.number().min(100).max(250),
  weightKg: z.coerce.number().min(25).max(300),
  fitnessGoal: z.string().trim().min(2).max(120),
  occupation: z.string().trim().max(100).default(''),
  preferredPlanId: z.string().trim().min(1),
  address: z.string().trim().max(300).default(''),
  additionalInfo: z.string().trim().max(500).default(''),
});

const memberCreateSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  photoUrl: z.string().max(400).optional().default(''),
  phone: z.string().trim().min(8).max(20),
  email: z.string().trim().email().max(120).optional().or(z.literal('')),
  dateOfBirth: z.string().regex(dateStrRegex).optional().or(z.literal('')),
  age: z.coerce.number().int().min(12).max(100),
  gender: z.enum(['Male', 'Female', 'Other']),
  heightCm: z.coerce.number().min(0).max(250).default(0),
  weightKg: z.coerce.number().min(0).max(300).default(0),
  occupation: z.string().trim().max(100).default(''),
  address: z.string().trim().max(300).default(''),
  emergencyContact: z.string().trim().max(120).default(''),
  fitnessGoal: z.string().trim().max(120).default('General Fitness'),
  medicalNotes: z.string().trim().max(400).default(''),
  planId: z.string().trim().min(1),
  startDate: z.string().regex(dateStrRegex),
  expiryDate: z.string().regex(dateStrRegex).optional(),
  totalFee: z.coerce.number().min(0).max(1_000_000),
  amountPaid: z.coerce.number().min(0).max(1_000_000).default(0),
  paymentMethod: z.enum(['Cash', 'UPI', 'Bank Transfer', 'Card', 'Other']).default('UPI'),
  transactionId: z.string().trim().max(80).default(''),
  assignedTrainerId: z.string().nullable().optional(),
  notes: z.string().trim().max(500).default(''),
  enquiryId: z.string().optional(),
});

const memberUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  photoUrl: z.string().max(400).optional(),
  phone: z.string().trim().min(8).max(20).optional(),
  email: z.string().trim().email().max(120).optional().or(z.literal('')),
  dateOfBirth: z.string().regex(dateStrRegex).optional().or(z.literal('')),
  age: z.coerce.number().int().min(12).max(100).optional(),
  gender: z.enum(['Male', 'Female', 'Other']).optional(),
  heightCm: z.coerce.number().min(0).max(250).optional(),
  weightKg: z.coerce.number().min(0).max(300).optional(),
  occupation: z.string().trim().max(100).optional(),
  address: z.string().trim().max(300).optional(),
  emergencyContact: z.string().trim().max(120).optional(),
  fitnessGoal: z.string().trim().max(120).optional(),
  medicalNotes: z.string().trim().max(400).optional(),
  assignedTrainerId: z.string().nullable().optional(),
  notes: z.string().trim().max(500).optional(),
});

const subscriptionActionSchema = z.object({
  action: z.enum(['Renewed', 'Upgraded', 'Downgraded', 'Extended', 'Paused', 'Resumed', 'Cancelled']),
  planId: z.string().optional(),
  startDate: z.string().regex(dateStrRegex).optional(),
  expiryDate: z.string().regex(dateStrRegex).optional(),
  extendDays: z.coerce.number().int().min(1).max(730).optional(),
  additionalFee: z.coerce.number().min(0).max(1_000_000).optional(),
  notes: z.string().trim().max(300).default(''),
});

const planSchema = z.object({
  name: z.string().trim().min(2).max(80),
  durationDays: z.coerce.number().int().min(1).max(1095),
  price: z.coerce.number().min(0).max(1_000_000),
  benefits: z.array(z.string().trim().min(1).max(160)).max(20),
  specialOffer: z.string().trim().max(120).default(''),
  active: z.boolean().default(true),
});

const paymentSchema = z.object({
  memberId: z.string().trim().min(1),
  amount: z.coerce.number().positive().max(1_000_000),
  paymentDate: z.string().regex(dateStrRegex),
  paymentMethod: z.enum(['Cash', 'UPI', 'Bank Transfer', 'Card', 'Other']),
  transactionId: z.string().trim().max(80).default(''),
  status: z.enum(['Completed', 'Partially Paid', 'Pending', 'Refunded']).optional(),
  isRefund: z.boolean().optional().default(false),
  isAdvance: z.boolean().optional().default(false),
  notes: z.string().trim().max(400).default(''),
});

const expenseSchema = z.object({
  title: z.string().trim().min(2).max(120),
  category: z.enum([
    'Electricity',
    'Rent',
    'Equipment',
    'Maintenance',
    'Staff salaries',
    'Marketing',
    'Cleaning',
    'Other',
  ]),
  amount: z.coerce.number().positive().max(5_000_000),
  date: z.string().regex(dateStrRegex),
  paymentMethod: z.enum(['Cash', 'UPI', 'Bank Transfer', 'Card', 'Other']),
  description: z.string().trim().max(400).default(''),
  receiptUrl: z.string().max(400).optional().default(''),
});

const attendanceSchema = z.object({
  memberId: z.string().trim().min(1),
  date: z.string().regex(dateStrRegex).optional(),
  checkInTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  status: z.enum(['Present', 'Absent']),
});

const trainerSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  photoUrl: z.string().max(400).optional().default(''),
  phone: z.string().trim().min(8).max(20),
  email: z.string().trim().email().max(120),
  specialisation: z.string().trim().min(2).max(120),
  joiningDate: z.string().regex(dateStrRegex),
  salary: z.coerce.number().min(0).max(5_000_000),
  notes: z.string().trim().max(400).default(''),
});

const commNoteSchema = z.object({
  memberId: z.string().trim().min(1),
  note: z.string().trim().min(2).max(500),
  outcome: z.enum([
    'Called about renewal',
    'Discussed pending payment',
    'Member requested more time',
    'Member confirmed renewal',
    'Follow-up required',
    'General update',
  ]),
  date: z.string().regex(dateStrRegex).optional(),
});

const weightSchema = z.object({
  date: z.string().regex(dateStrRegex).optional(),
  weightKg: z.coerce.number().positive().max(350),
  notes: z.string().trim().max(250).default(''),
});

async function startServer() {
  const mode = await initStore();
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  // Lightweight health check for Render and uptime monitors
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', persistence: getPersistenceMode(), timestamp: new Date().toISOString() });
  });

  // Serve uploaded files safely with path confinement
  app.get('/uploads/:filename', (req, res) => {
    const filename = path.basename(req.params.filename || '');
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    res.sendFile(resolved);
  });

  // ========== SEO CRAWLER ENDPOINTS ==========
  app.get('/robots.txt', (req, res) => {
    res.type('text/plain').send(buildRobotsTxt(resolveBaseUrl(req)));
  });

  app.get('/sitemap.xml', (req, res) => {
    const state = loadStore();
    const published = state.blogs
      .filter((b) => b.status === 'published')
      .sort((a, b) => (b.updatedAt || b.publishedAt).localeCompare(a.updatedAt || a.publishedAt));
    res
      .type('application/xml')
      .send(buildSitemapXml(resolveBaseUrl(req), published, state.website.publishedAt));
  });

  // ========== PUBLIC ROUTES ==========
  app.get('/api/public/site', (_req, res) => {
    const state = loadStore();
    res.json({
      website: state.website,
      plans: state.plans.filter((p) => p.active),
      trainers: state.trainers.map((t) => ({
        id: t.id,
        fullName: t.fullName,
        photoUrl: t.photoUrl,
        specialisation: t.specialisation,
        notes: t.notes,
      })),
      blogs: state.blogs
        .filter((b) => b.status === 'published')
        .sort((a, b) => (b.publishedAt || b.createdAt).localeCompare(a.publishedAt || a.createdAt)),
    });
  });

  app.get('/api/public/blogs', (_req, res) => {
    const state = loadStore();
    res.json({
      blogs: state.blogs
        .filter((b) => b.status === 'published')
        .sort((a, b) => (b.publishedAt || b.createdAt).localeCompare(a.publishedAt || a.createdAt)),
    });
  });

  app.get('/api/public/blogs/:slug', (req, res) => {
    const state = loadStore();
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const post = state.blogs.find((b) => b.status === 'published' && b.slug.toLowerCase() === slug);
    if (!post) {
      res.status(404).json({ error: 'Article not found.' });
      return;
    }
    res.json({ blog: post });
  });

  app.post('/api/public/enquiries', (req, res) => {
    const parsed = enquirySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all required registration fields accurately.', details: parsed.error.flatten() });
      return;
    }
    const created = mutateStore((state) => {
      const plan = state.plans.find((p) => p.id === parsed.data.preferredPlanId);
      const entry = {
        id: nextId('enq'),
        ...parsed.data,
        status: 'New' as const,
        createdAt: new Date().toISOString(),
      };
      state.enquiries.unshift(entry);
      pushNotification(
        state,
        'enquiry',
        'New website enquiry',
        `${entry.fullName} (${entry.phone}) enquired for ${plan?.name ?? 'a membership plan'}.`,
        { enquiryId: entry.id },
      );
      logActivity(
        state,
        entry.fullName,
        'public',
        'Submitted registration enquiry',
        'enquiry',
        entry.id,
        `Phone ${entry.phone} · Goal: ${entry.fitnessGoal}`,
      );
      return entry;
    });
    res.status(201).json({ enquiry: created });
  });

  // ========== AUTH ROUTES ==========
  app.get('/api/auth/status', (req, res) => {
    const found = getUserFromRequest(req);
    const state = loadStore();
    const env = getEnvCredentials();
    res.json({
      setupRequired: isSetupRequired(),
      hasOwnerAccount: Boolean(env.ownerPassword) || state.users.some((u) => u.role === 'owner'),
      user: found?.user ?? null,
    });
  });

  app.post('/api/auth/setup', (req, res) => {
    if (!isSetupRequired()) {
      res.status(409).json({ error: 'Accounts are already configured. Please sign in.' });
      return;
    }
    const parsed = setupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid email and password (minimum 6 characters).' });
      return;
    }
    const createdAdmin = mutateStore((state) => {
      const adminEmail = parsed.data.adminEmail.toLowerCase();
      const admin = {
        id: nextId('usr'),
        email: adminEmail,
        name: parsed.data.adminName,
        role: 'agency_admin' as const,
        passwordHash: hashPassword(parsed.data.adminPassword),
        createdAt: new Date().toISOString(),
      };
      state.users.push(admin);

      if (parsed.data.ownerEmail && parsed.data.ownerPassword) {
        const ownerEmail = parsed.data.ownerEmail.toLowerCase();
        if (ownerEmail !== adminEmail) {
          state.users.push({
            id: nextId('usr'),
            email: ownerEmail,
            name: parsed.data.ownerName?.trim() || 'Gym Owner',
            role: 'owner',
            passwordHash: hashPassword(parsed.data.ownerPassword),
            createdAt: new Date().toISOString(),
          });
        }
      }
      logActivity(state, admin.name, 'agency_admin', 'Initialized secure access', 'auth', admin.id, 'First-run admin account created');
      return admin;
    });
    const token = createSession(createdAdmin.id);
    res.status(201).json({ token, user: toPublicUser(createdAdmin) });
  });

  app.post('/api/auth/login', (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter both email and password.' });
      return;
    }
    const email = parsed.data.email.toLowerCase();
    const password = parsed.data.password;
    const env = getEnvCredentials();

    // Check env-configured override credentials first
    if (env.adminPassword && email === env.adminEmail) {
      const envBuf = Buffer.from(env.adminPassword);
      const inBuf = Buffer.from(password);
      if (envBuf.length === inBuf.length && crypto.timingSafeEqual(envBuf, inBuf)) {
        const user = ensureEnvUser('agency_admin', env.adminEmail, 'Agency Admin', env.adminPassword);
        const token = createSession(user.id);
        res.json({ token, user: toPublicUser(user) });
        return;
      }
    }
    if (env.ownerPassword && email === env.ownerEmail) {
      const envBuf = Buffer.from(env.ownerPassword);
      const inBuf = Buffer.from(password);
      if (envBuf.length === inBuf.length && crypto.timingSafeEqual(envBuf, inBuf)) {
        const user = ensureEnvUser('owner', env.ownerEmail, 'Gym Owner', env.ownerPassword);
        const token = createSession(user.id);
        res.json({ token, user: toPublicUser(user) });
        return;
      }
    }

    const state = loadStore();
    const user = state.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const token = createSession(user.id);
    res.json({ token, user: toPublicUser(user) });
  });

  app.post('/api/auth/logout', (req: AuthedRequest, res) => {
    const found = getUserFromRequest(req);
    if (found) revokeSession(found.token);
    res.json({ ok: true });
  });

  // Agency can create/update Owner read-only credentials from Settings
  app.post('/api/auth/owner-account', requireAuth, requireAgency, (req: AuthedRequest, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(80).default('Gym Owner'),
      email: z.string().trim().email().max(120),
      password: z.string().min(6).max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide a valid email and password (min 6 characters).' });
      return;
    }
    const owner = mutateStore((state) => {
      const email = parsed.data.email.toLowerCase();
      if (state.users.some((u) => u.role === 'agency_admin' && u.email.toLowerCase() === email)) {
        throw new Error('Owner email must be different from the Agency Admin email.');
      }
      const existing = state.users.find((u) => u.role === 'owner');
      if (existing) {
        existing.name = parsed.data.name;
        existing.email = email;
        existing.passwordHash = hashPassword(parsed.data.password);
        logActivity(state, req.user!.name, 'agency_admin', 'Updated owner credentials', 'auth', existing.id, `Owner email: ${email}`);
        return existing;
      }
      const created = {
        id: nextId('usr'),
        email,
        name: parsed.data.name,
        role: 'owner' as const,
        passwordHash: hashPassword(parsed.data.password),
        createdAt: new Date().toISOString(),
      };
      state.users.push(created);
      logActivity(state, req.user!.name, 'agency_admin', 'Created owner account', 'auth', created.id, `Owner email: ${email}`);
      return created;
    });
    res.status(201).json({ owner: toPublicUser(owner) });
  });

  app.get('/api/auth/owner-account', requireAuth, requireAgency, (_req, res) => {
    const state = loadStore();
    const owner = state.users.find((u) => u.role === 'owner');
    res.json({ owner: owner ? toPublicUser(owner) : null });
  });

  // ========== IMAGE UPLOAD (Authenticated: Agency + Owner/Trainer) ==========
  app.post('/api/uploads', requireAuth, (req, res) => {
    upload.single('file')(req, res, async (err) => {
      if (err) {
        res.status(400).json({ error: err.message || 'Image upload failed.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No image file provided.' });
        return;
      }
      const ext = mimeToExt[req.file.mimetype] || '.jpg';
      const filename = `${crypto.randomUUID()}${ext}`;

      if (isSupabaseConfigured()) {
        const uploaded = await uploadMediaToSupabase(filename, req.file.buffer, req.file.mimetype);
        if (uploaded.url) {
          res.status(201).json({ url: uploaded.url });
          return;
        }
        console.error('Supabase Storage upload failed; falling back to local disk:', uploaded.error);
      }

      try {
        fs.writeFileSync(path.join(UPLOADS_DIR, filename), req.file.buffer);
        res.status(201).json({ url: `/uploads/${filename}` });
      } catch (writeErr) {
        console.error('Local image write failed:', writeErr);
        res.status(500).json({ error: 'Unable to save uploaded image.' });
      }
    });
  });

  // ========== DASHBOARD (Authenticated: Agency + Owner/Trainer) ==========
  app.get('/api/dashboard', requireAuth, (req, res) => {
    const today = getISTDateString();
    const presetRaw = String(req.query.preset || 'this_month') as DateFilterPreset;
    const validPresets: DateFilterPreset[] = [
      'today',
      'yesterday',
      'last_7_days',
      'last_30_days',
      'this_month',
      'last_month',
      'custom',
    ];
    const preset: DateFilterPreset = validPresets.includes(presetRaw) ? presetRaw : 'this_month';
    const range = getDateRange(
      preset,
      today,
      typeof req.query.start === 'string' ? req.query.start : undefined,
      typeof req.query.end === 'string' ? req.query.end : undefined,
    );
    const state = loadStore();
    const enriched = getEnriched(state);
    const analytics = computeDashboardAnalytics(
      enriched,
      state.plans,
      state.payments,
      state.expenses,
      state.attendance,
      state.trainers,
      today,
      range,
    );
    res.json({
      today,
      range,
      ...analytics,
      unreadNotifications: state.notifications.filter((n) => !n.read && !n.dismissed).length,
    });
  });

  // ========== MEMBERS ==========
  app.get('/api/members', requireAuth, (_req, res) => {
    const state = loadStore();
    const enriched = getEnriched(state).sort((a, b) => b.registrationDate.localeCompare(a.registrationDate));
    res.json({
      members: enriched,
      expiring: classifyExpiringBuckets(enriched),
    });
  });

  app.get('/api/members/:id', requireAuth, (req, res) => {
    const state = loadStore();
    const enriched = getEnriched(state);
    const member = enriched.find((m) => m.id === req.params.id);
    if (!member) {
      res.status(404).json({ error: 'Member not found.' });
      return;
    }
    const payments = state.payments
      .filter((p) => p.memberId === member.id)
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.createdAt.localeCompare(a.createdAt));
    const attendance = state.attendance
      .filter((a) => a.memberId === member.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    const weightRecords = state.weightRecords
      .filter((w) => w.memberId === member.id)
      .sort((a, b) => a.date.localeCompare(b.date));
    const communications = state.communications
      .filter((c) => c.memberId === member.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const subscriptionHistory = state.subscriptionHistory
      .filter((s) => s.memberId === member.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const activityLogs = state.activityLogs
      .filter((l) => l.memberId === member.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    res.json({
      member,
      payments,
      attendance,
      attendanceStats: {
        total: attendance.length,
        present: attendance.filter((a) => a.status === 'Present').length,
        absent: attendance.filter((a) => a.status === 'Absent').length,
        percentage: computeAttendancePercentage(attendance),
        lastVisit: attendance.find((a) => a.status === 'Present')?.date ?? null,
      },
      weightRecords,
      communications,
      subscriptionHistory,
      activityLogs,
    });
  });

  app.post('/api/members', requireAuth, (req: AuthedRequest, res) => {
    const parsed = memberCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please check member form fields.', details: parsed.error.flatten() });
      return;
    }
    const result = mutateStore((state) => {
      const plan = state.plans.find((p) => p.id === parsed.data.planId);
      if (!plan) return { error: 'Selected membership plan does not exist.' as const };
      const today = getISTDateString();
      const nowIso = new Date().toISOString();
      const expiryDate =
        parsed.data.expiryDate && parsed.data.expiryDate >= parsed.data.startDate
          ? parsed.data.expiryDate
          : addDays(parsed.data.startDate, plan.durationDays);

      const memberId = nextId('mem');
      const memberCode = nextMemberCode(state);

      const member = {
        id: memberId,
        memberCode,
        fullName: parsed.data.fullName,
        photoUrl: safeUrl(parsed.data.photoUrl),
        phone: parsed.data.phone,
        email: parsed.data.email || '',
        dateOfBirth: parsed.data.dateOfBirth || '',
        age: parsed.data.age,
        gender: parsed.data.gender,
        heightCm: parsed.data.heightCm,
        weightKg: parsed.data.weightKg,
        occupation: parsed.data.occupation,
        address: parsed.data.address,
        emergencyContact: parsed.data.emergencyContact,
        fitnessGoal: parsed.data.fitnessGoal,
        medicalNotes: parsed.data.medicalNotes,
        planId: plan.id,
        registrationDate: today,
        startDate: parsed.data.startDate,
        expiryDate,
        totalFee: parsed.data.totalFee,
        assignedTrainerId: parsed.data.assignedTrainerId || null,
        paused: false,
        cancelled: false,
        notes: parsed.data.notes,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      state.members.unshift(member);

      state.subscriptionHistory.unshift({
        id: nextId('sub'),
        memberId,
        planId: plan.id,
        planName: plan.name,
        action: 'Registered',
        startDate: member.startDate,
        expiryDate: member.expiryDate,
        totalFee: member.totalFee,
        notes: `Registered on ${plan.name}`,
        createdAt: nowIso,
      });

      if (member.weightKg > 0) {
        state.weightRecords.push({
          id: nextId('wt'),
          memberId,
          date: today,
          weightKg: member.weightKg,
          notes: 'Initial registration weight',
          createdAt: nowIso,
        });
      }

      if (parsed.data.amountPaid > 0) {
        const balance = Math.max(0, member.totalFee - parsed.data.amountPaid);
        const payStatus = balance > 0 ? 'Partially Paid' : 'Completed';
        state.payments.unshift({
          id: nextId('pay'),
          receiptNumber: nextReceiptNumber(state),
          memberId,
          memberName: member.fullName,
          amount: parsed.data.amountPaid,
          paymentDate: today,
          paymentMethod: parsed.data.paymentMethod,
          transactionId: parsed.data.transactionId || `${parsed.data.paymentMethod.toUpperCase()}-${memberCode}`,
          status: payStatus,
          notes:
            balance > 0
              ? `Initial partial payment. Balance ${formatINR(balance)} pending.`
              : `Initial payment for ${plan.name}`,
          createdAt: nowIso,
        });
        if (balance > 0) {
          pushNotification(
            state,
            'partial_payment',
            'Partial payment recorded',
            `${member.fullName} (${memberCode}) paid ${formatINR(parsed.data.amountPaid)}; ${formatINR(balance)} remaining.`,
            { memberId },
          );
        }
      }

      if (parsed.data.enquiryId && req.user!.role === 'agency_admin') {
        const enq = state.enquiries.find((e) => e.id === parsed.data.enquiryId);
        if (enq) {
          enq.status = 'Converted';
          enq.convertedMemberId = memberId;
        }
      }

      pushNotification(
        state,
        'registration',
        'New member registered',
        `${member.fullName} (${memberCode}) joined on ${plan.name}.`,
        { memberId },
      );
      logActivity(
        state,
        req.user!.name,
        req.user!.role,
        'Registered member',
        'member',
        memberId,
        `${member.fullName} (${memberCode}) · ${plan.name}`,
        memberId,
      );

      return { member: getEnriched(state).find((m) => m.id === memberId) };
    });

    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  });

  app.put('/api/members/:id', requireAuth, requireAgency, (req: AuthedRequest, res) => {
    const parsed = memberUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid member update fields.' });
      return;
    }
    const updated = mutateStore((state) => {
      const m = state.members.find((x) => x.id === req.params.id);
      if (!m) return null;
      Object.assign(m, {
        ...parsed.data,
        photoUrl: parsed.data.photoUrl !== undefined ? safeUrl(parsed.data.photoUrl) : m.photoUrl,
        updatedAt: new Date().toISOString(),
      });
      logActivity(state, req.user!.name, 'agency_admin', 'Updated member profile', 'member', m.id, `Updated details for ${m.fullName}`, m.id);
      return getEnriched(state).find((x) => x.id === m.id);
    });
    if (!updated) {
      res.status(404).json({ error: 'Member not found.' });
      return;
    }
    res.json({ member: updated });
  });

  app.delete('/api/members/:id', requireAuth, requireAgency, (req: AuthedRequest, res) => {
    const ok = mutateStore((state) => {
      const idx = state.members.findIndex((x) => x.id === req.params.id);
      if (idx === -1) return false;
      const [removed] = state.members.splice(idx, 1);
      logActivity(state, req.user!.name, 'agency_admin', 'Deleted member', 'member', removed.id, `Removed ${removed.fullName} (${removed.memberCode})`);
      return true;
    });
    if (!ok) {
      res.status(404).json({ error: 'Member not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/members/:id/subscription', requireAuth, requireAgency, (req: AuthedRequest, res) => {
    const parsed = subscriptionActionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid subscription update.' });
      return;
    }
    const result = mutateStore((state) => {
      const m = state.members.find((x) => x.id === req.params.id);
      if (!m) return { status: 404 as const, error: 'Member not found.' };
      const today = getISTDateString();
      const nowIso = new Date().toISOString();
      const { action } = parsed.data;
      let plan = state.plans.find((p) => p.id === (parsed.data.planId || m.planId));
      if (!plan) return { status: 400 as const, error: 'Plan not found.' };

      if (action === 'Paused') {
        m.paused = true;
      } else if (action === 'Resumed') {
        m.paused = false;
      } else if (action === 'Cancelled') {
        m.cancelled = true;
        pushNotification(state, 'cancellation', 'Membership cancelled', `${m.fullName} (${m.memberCode}) membership was cancelled.`, { memberId: m.id });
      } else if (action === 'Extended') {
        const days = parsed.data.extendDays ?? 7;
        m.expiryDate = parsed.data.expiryDate || addDays(m.expiryDate < today ? today : m.expiryDate, days);
        m.cancelled = false;
        m.paused = false;
      } else {
        // Renewed / Upgraded / Downgraded
        const baseStart = parsed.data.startDate || (action === 'Renewed' && m.expiryDate >= today ? addDays(m.expiryDate, 1) : today);
        m.planId = plan.id;
        m.startDate = baseStart;
        m.expiryDate = parsed.data.expiryDate || addDays(baseStart, plan.durationDays);
        const feeDelta = parsed.data.additionalFee !== undefined ? parsed.data.additionalFee : plan.price;
        m.totalFee += feeDelta;
        m.cancelled = false;
        m.paused = false;
        pushNotification(
          state,
          'renewal',
          `Membership ${action.toLowerCase()}`,
          `${m.fullName} (${m.memberCode}) ${action.toLowerCase()} to ${plan.name} until ${m.expiryDate}.`,
          { memberId: m.id },
        );
      }

      m.updatedAt = nowIso;
      state.subscriptionHistory.unshift({
        id: nextId('sub'),
        memberId: m.id,
        planId: plan.id,
        planName: plan.name,
        action,
        startDate: m.startDate,
        expiryDate: m.expiryDate,
        totalFee: m.totalFee,
        notes: parsed.data.notes || `${action} via Agency Admin Panel`,
        createdAt: nowIso,
      });
      logActivity(
        state,
        req.user!.name,
        'agency_admin',
        `Subscription ${action}`,
        'subscription',
        m.id,
        `${m.fullName} · ${plan.name} · expires ${m.expiryDate}`,
        m.id,
      );
      return { status: 200 as const, member: getEnriched(state).find((x) => x.id === m.id) };
    });
    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ member: result.member });
  });

  app.post('/api/members/:id/weights', requireAuth, requireAgency, (req: AuthedRequest, res) => {
    const parsed = weightSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid weight value.' });
      return;
    }
    const record = mutateStore((state) => {
      const m = state.members.find((x) => x.id === req.params.id);
      if (!m) return null;
      const entry = {
        id: nextId('wt'),
        memberId: m.id,
        date: parsed.data.date || getISTDateString(),
        weightKg: parsed.data.weightKg,
        notes: parsed.data.notes,
        createdAt: new Date().toISOString(),
      };
      state.weightRecords.push(entry);
      m.weightKg = parsed.data.weightKg;
      m.updatedAt = new Date().toISOString();
      logActivity(state, req.user!.name, 'agency_admin', 'Logged weight progress', 'weight', entry.id, `${m.fullName}: ${entry.weightKg} kg`, m.id);
      return entry;
    });
    if (!record) {
      res.status(404).json({ error: 'Member not found.' });
      return;
    }
    res.status(201).json({ record });
  });

  // ========== MEMBERSHIP PLANS ==========
  app.get('/api/plans', requireAuth, (_req, res) => {
    const state = loadStore();
    res.json({ plans: state.plans, renewalHistory: state.subscriptionHistory.slice(0, 100) });
  });

  app.post('/api/plans', requireAuth, requireAgency, (req: AuthedRequest, res) => {
    const parsed = planSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please check membership plan fields.' });
      return;
    }
    const plan = mutateStore((state) => {
      const nowIso = new Date().toISOString();
      const created = {
        id: nextId('plan'),
        ...parsed.data,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      state.plans.push(created);
      logActivity(state, req.user!.name, 'agency_admin', 'Created membership plan', 'plan', created.id, `${created.name} (${formatINR(created.price)})`);
      return created;
    });
    res.status(201).json({ plan });
  });

  app.put('/api/plans/:id', requireAuth, requireAgency, (req: AuthedRequest, res) => {
    const parsed = planSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid plan update.' });
      return;
    }
    const plan = mutateStore((state) => {
      const p = state.plans.find((x) => x.id === req.params.id);
      if (!p) return null;
      Object.assign(p, parsed.data, { updatedAt: new Date().toISOString() });
      logActivity(state, req.user!.name, 'agency_admin', 'Updated membership plan', 'plan', p.id, `${p.name} (${formatINR(p.price)})`);
      return p;
    });
    if (!plan) {
      res.status(404).json({ error: 'Plan not found.' });
      return;
    }
    res.json({ plan });
  });

  app.delete('/api/plans/:id', requireAuth, requireAgency, (req: AuthedRequest, res) => {
    const result = mutateStore((state) => {
      const idx = state.plans.findIndex((x) => x.id === req.params.id);
      if (idx === -1) return { status: 404 as const, error: 'Plan not found.' };
      if (state.members.some((m) => m.planId === req.params.id)) {
        return { status: 400 as const, error: 'Cannot delete a plan currently assigned to members. Archive/disable it instead.' };
      }
      const [removed] = state.plans.splice(idx, 1);
      logActivity(state, req.user!.name, 'agency_admin', 'Deleted membership plan', 'plan', removed.id, removed.name);
      return { status: 200 as const, ok: true };
    });
    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  // ========== PAYMENTS & EXPENSES ==========
  app.get('/api/payments', requireAuth, (_req, res) => {
    const state = loadStore();
    const today = getISTDateString();
    const enriched = getEnriched(state);
    const summary = computePaymentDashboardSummary(state.payments, state.expenses, enriched, today);
    const memberPhotoMap = new Map(state.members.map((m) => [m.id, m.photoUrl]));
    const memberBalanceMap = new Map(enriched.map((m) => [m.id, { totalFee: m.totalFee, amountPaid: m.amountPaid, remainingBalance: m.remainingBalance, memberCode: m.memberCode, phone: m.phone }]));
    const payments = [...state.payments]
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.createdAt.localeCompare(a.createdAt))
      .map((p) => ({
        ...p,
        memberPhotoUrl: memberPhotoMap.get(p.memberId) ?? '',
        memberCode: memberBalanceMap.get(p.memberId)?.memberCode ?? '',
        memberPhone: memberBalanceMap.get(p.memberId)?.phone ?? '',
        memberTotalFee: memberBalanceMap.get(p.memberId)?.totalFee ?? p.amount,
        memberTotalPaid: memberBalanceMap.get(p.memberId)?.amountPaid ?? p.amount,
        memberRemainingBalance: memberBalanceMap.get(p.memberId)?.remainingBalance ?? 0,
      }));
    res.json({
      summary,
      payments,
      pendingMembers: enriched.filter((m) => !m.cancelled && m.remainingBalance > 0),
    });
  });

  app.post('/api/payments', requireAuth, requireAgency, (req: AuthedRequest, res) => {
    const parsed = paymentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please check payment fields.', details: parsed.error.flatten() });
      return;
    }
    const result = mutateStore((state) => {
      const m = state.members.find((x) => x.id === parsed.data.memberId);
      if (!m) return { status: 404 as const, error: 'Member not found.' };

      const priorPayments = state.payments.filter((p) => p.memberId === m.id);
      const isRefund = parsed.data.isRefund || parsed.data.status === 'Refunded';
      const projected = computePaymentBalances(m.totalFee, [
        ...priorPayments,
        {
          amount: parsed.data.amount,
          status: parsed.data.status || (isRefund ? 'Refunded' : 'Completed'),
          isRefund,
        },
      ]);

      // Never mark as Completed if an outstanding balance remains on the member fee!
      let finalStatus = parsed.data.status;
      if (!finalStatus) {
        if (isRefund) finalStatus = 'Refunded';
        else if (projected.remainingBalance > 0) finalStatus = 'Partially Paid';
        else finalStatus = 'Completed';
      } else if (finalStatus === 'Completed' && projected.remainingBalance > 0 && !isRefund) {
        finalStatus = 'Partially Paid';
      }

      const payment = {
        id: nextId('pay'),
        receiptNumber: nextReceiptNumber(state),
        memberId: m.id,
        memberName: m.fullName,
        amount: Math.round(parsed.data.amount),
        paymentDate: parsed.data.paymentDate,
        paymentMethod: parsed.data.paymentMethod as PaymentMethod,
        transactionId: parsed.data.transactionId || `${parsed.data.paymentMethod.replace(/\s+/g, '').toUpperCase()}-${Date.now().toString().slice(-6)}`,
        status: finalStatus,
        isRefund,
        isAdvance: parsed.data.isAdvance,
        notes: parsed.data.notes,
        createdAt: new Date().toISOString(),
      };
      state.payments.unshift(payment);

      pushNotification(
        state,
        finalStatus === 'Partially Paid' ? 'partial_payment' : 'payment',
        isRefund ? 'Refund recorded' : finalStatus === 'Partially Paid' ? 'Partial payment received' : 'Payment received',
        `${m.fullName} · ${formatINR(payment.amount)} via ${payment.paymentMethod}${projected.remainingBalance > 0 ? ` · Balance ${formatINR(projected.remainingBalance)}` : ''}`,
        { memberId: m.id },
      );
      logActivity(
        state,
        req.user!.name,
        'agency_admin',
        isRefund ? 'Recorded refund' : 'Recorded payment',
        'payment',
        payment.id,
        `${m.fullName} · ${formatINR(payment.amount)} (${payment.receiptNumber}) · Status: ${finalStatus}`,
        m.id,
      );
      return {
        status: 201 as const,
        payment,
        balances: projected,
      };
    });
    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({ payment: result.payment, balances: result.balances });
  });

  app.get('/api/expenses', requireAuth, (_req, res) => {
    const state = loadStore();
    const expenses = [...state.expenses].sort((a, b) => b.date.localeCompare(a.date));
    res.json({ expenses });
  });

  app.post('/api/expenses', requireAuth, requireAgency, (req: AuthedRequest, res) => {
    const parsed = expenseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please check expense fields.' });
      return;
    }
    const expense = mutateStore((state) => {
      const created = {
        id: nextId('exp'),
        title: parsed.data.title,
        category: parsed.data.category as ExpenseCategory,
        amount: Math.round(parsed.data.amount),
        date: parsed.data.date,
        paymentMethod: parsed.data.paymentMethod as PaymentMethod,
        description: parsed.data.description,
        receiptUrl: safeUrl(parsed.data.receiptUrl),
        createdAt: new Date().toISOString(),
      };
      state.expenses.unshift(created);
      logActivity(state, req.user!.name, 'agency_admin', 'Recorded expense', 'expense', created.id, `${created.title} · ${formatINR(created.amount)}`);
      return created;
    });
    res.status(201).json({ expense });
  });

  app.delete('/api/expenses/:id', requireAuth, requireAgency, (req: AuthedRequest, res) => {
    const ok = mutateStore((state) => {
      const idx = state.expenses.findIndex((e) => e.id === req.params.id);
      if (idx === -1) return false;
      const [removed] = state.expenses.splice(idx, 1);
      logActivity(state, req.user!.name, 'agency_admin', 'Deleted expense', 'expense', removed.id, removed.title);
      return true;
    });
    if (!ok) {
      res.status(404).json({ error: 'Expense not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // ========== ATTENDANCE ==========
  app.get('/api/attendance', requireAuth, (req, res) => {
    const state = loadStore();
    const today = getISTDateString();
    const selectedDate = typeof req.query.date === 'string' && dateStrRegex.test(req.query.date) ? req.query.date : today;
    const recordsForDate = state.attendance.filter((a) => a.date === selectedDate);
    const enriched = getEnriched(state);
    const activeMembers = enriched.filter((m) => m.status === 'Active' || m.status === 'Expiring Soon');
    const presentCount = recordsForDate.filter((r) => r.status === 'Present').length;
    const absentCount = recordsForDate.filter((r) => r.status === 'Absent').length;
    const recentThreshold = addDays(today, -7);
    const notVisitedRecently = activeMembers.filter(
      (m) => !m.lastAttendanceDate || m.lastAttendanceDate < recentThreshold,
    );

    res.json({
      date: selectedDate,
      today,
      records: [...state.attendance].sort((a, b) => b.date.localeCompare(a.date) || b.checkInTime.localeCompare(a.checkInTime)),
      dateRecords: recordsForDate,
      stats: {
        totalMarked: recordsForDate.length,
        present: presentCount,
        absent: absentCount,
        percentage: activeMembers.length > 0 ? Math.round((presentCount / activeMembers.length) * 100) : 0,
      },
      notVisitedRecently,
    });
  });

  app.post('/api/attendance', requireAuth, requireAgency, (req: AuthedRequest, res) => {
    const parsed = attendanceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid attendance payload.' });
      return;
    }
    const record = mutateStore((state) => {
      const m = state.members.find((x) => x.id === parsed.data.memberId);
      if (!m) return null;
      const date = parsed.data.date || getISTDateString();
      const checkInTime = parsed.data.checkInTime || getISTTimeString();
      const existing = state.attendance.find((a) => a.memberId === m.id && a.date === date);
      if (existing) {
        existing.status = parsed.data.status;
        existing.checkInTime = checkInTime;
        logActivity(state, req.user!.name, 'agency_admin', 'Updated attendance', 'attendance', existing.id, `${m.fullName} marked ${existing.status} on ${date}`, m.id);
        return existing;
      }
      const created = {
        id: nextId('att'),
        memberId: m.id,
        memberCode: m.memberCode,
        memberName: m.fullName,
        date,
        checkInTime,
        status: parsed.data.status,
        createdAt: new Date().toISOString(),
      };
      state.attendance.unshift(created);
      pushNotification(state, 'attendance', 'Attendance marked', `${m.fullName} (${m.memberCode}) marked ${created.status} (${date}).`, { memberId: m.id });
      logActivity(state, req.user!.name, 'agency_admin', 'Marked attendance', 'attendance', created.id, `${m.fullName} · ${created.status} · ${date}`, m.id);
      return created;
    });
    if (!record) {
      res.status(404).json({ error: 'Member not found.' });
      return;
    }
    res.status(201).json({ record });
  });

  // ========== TRAINERS ==========
  app.get('/api/trainers', requireAuth, (_req, res) => {
    const state = loadStore();
    const enriched = getEnriched(state);
    const trainers = state.trainers.map((t) => {
      const assigned = enriched.filter((m) => m.assignedTrainerId === t.id);
      return {
        ...t,
        assignedMembers: assigned,
        activeMemberCount: assigned.filter((m) => m.status === 'Active' || m.status === 'Expiring Soon').length,
      };
    });
    res.json({ trainers });
  });

  app.post('/api/trainers', requireAuth, requireAgency, (req: AuthedRequest, res) => {
    const parsed = trainerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please check trainer fields.' });
      return;
    }
    const trainer = mutateStore((state) => {
      const created = {
        id: nextId('tr'),
        ...parsed.data,
        photoUrl: safeUrl(parsed.data.photoUrl),
        createdAt: new Date().toISOString(),
      };
      state.trainers.push(created);
      pushNotification(state, 'trainer', 'Trainer added', `${created.fullName} joined (${created.specialisation}).`);
      logActivity(state, req.user!.name, 'agency_admin', 'Added trainer', 'trainer', created.id, created.fullName);
      return created;
    });
    res.status(201).json({ trainer });
  });

  app.put('/api/trainers/:id', requireAuth, requireAgency, (req: AuthedRequest, res) => {
    const parsed = trainerSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid trainer update.' });
      return;
    }
    const trainer = mutateStore((state) => {
      const t = state.trainers.find((x) => x.id === req.params.id);
      if (!t) return null;
      Object.assign(t, parsed.data, {
        photoUrl: parsed.data.photoUrl !== undefined ? safeUrl(parsed.data.photoUrl) : t.photoUrl,
      });
      logActivity(state, req.user!.name, 'agency_admin', 'Updated trainer', 'trainer', t.id, t.fullName);
      return t;
    });
    if (!trainer) {
      res.status(404).json({ error: 'Trainer not found.' });
      return;
    }
    res.json({ trainer });
  });

  app.delete('/api/trainers/:id', requireAuth, requireAgency, (req: AuthedRequest, res) => {
    const ok = mutateStore((state) => {
      const idx = state.trainers.findIndex((x) => x.id === req.params.id);
      if (idx === -1) return false;
      const [removed] = state.trainers.splice(idx, 1);
      for (const m of state.members) {
        if (m.assignedTrainerId === removed.id) m.assignedTrainerId = null;
      }
      logActivity(state, req.user!.name, 'agency_admin', 'Removed trainer', 'trainer', removed.id, removed.fullName);
      return true;
    });
    if (!ok) {
      res.status(404).json({ error: 'Trainer not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // ========== ENQUIRIES ==========
  app.get('/api/enquiries', requireAuth, (_req, res) => {
    const state = loadStore();
    const planMap = new Map(state.plans.map((p) => [p.id, p.name]));
    res.json({
      enquiries: state.enquiries.map((e) => ({
        ...e,
        preferredPlanName: planMap.get(e.preferredPlanId) ?? 'General Membership',
      })),
    });
  });

  app.put('/api/enquiries/:id/status', requireAuth, requireAgency, (req: AuthedRequest, res) => {
    const parsed = z.object({ status: z.enum(['New', 'Contacted', 'Converted', 'Closed']) }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid enquiry status.' });
      return;
    }
    const enquiry = mutateStore((state) => {
      const e = state.enquiries.find((x) => x.id === req.params.id);
      if (!e) return null;
      e.status = parsed.data.status;
      logActivity(state, req.user!.name, 'agency_admin', 'Updated enquiry status', 'enquiry', e.id, `${e.fullName} → ${e.status}`);
      return e;
    });
    if (!enquiry) {
      res.status(404).json({ error: 'Enquiry not found.' });
      return;
    }
    res.json({ enquiry });
  });

  // ========== NOTIFICATIONS & ACTIVITY LOGS ==========
  app.get('/api/notifications', requireAuth, (_req, res) => {
    const state = loadStore();
    res.json({
      notifications: state.notifications.filter((n) => !n.dismissed),
      unreadCount: state.notifications.filter((n) => !n.read && !n.dismissed).length,
      activityLogs: state.activityLogs,
    });
  });

  app.post('/api/notifications/:id/read', requireAuth, requireAgency, (req, res) => {
    mutateStore((state) => {
      const n = state.notifications.find((x) => x.id === req.params.id);
      if (n) n.read = true;
    });
    res.json({ ok: true });
  });

  app.post('/api/notifications/read-all', requireAuth, requireAgency, (_req, res) => {
    mutateStore((state) => {
      for (const n of state.notifications) n.read = true;
    });
    res.json({ ok: true });
  });

  app.post('/api/notifications/:id/dismiss', requireAuth, requireAgency, (req, res) => {
    mutateStore((state) => {
      const n = state.notifications.find((x) => x.id === req.params.id);
      if (n) n.dismissed = true;
    });
    res.json({ ok: true });
  });

  // ========== MANUAL COMMUNICATION CENTRE ==========
  app.get('/api/communications', requireAuth, (_req, res) => {
    const state = loadStore();
    const enriched = getEnriched(state);
    res.json({
      members: enriched,
      notes: [...state.communications].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    });
  });

  app.post('/api/communications', requireAuth, requireAgency, (req: AuthedRequest, res) => {
    const parsed = commNoteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter communication notes.' });
      return;
    }
    const created = mutateStore((state) => {
      const m = state.members.find((x) => x.id === parsed.data.memberId);
      if (!m) return null;
      const entry = {
        id: nextId('com'),
        memberId: m.id,
        note: parsed.data.note,
        outcome: parsed.data.outcome,
        date: parsed.data.date || getISTDateString(),
        createdAt: new Date().toISOString(),
      };
      state.communications.unshift(entry);
      logActivity(
        state,
        req.user!.name,
        'agency_admin',
        'Logged communication note',
        'communication',
        entry.id,
        `${m.fullName} · ${entry.outcome}: ${entry.note}`,
        m.id,
      );
      return entry;
    });
    if (!created) {
      res.status(404).json({ error: 'Member not found.' });
      return;
    }
    res.status(201).json({ note: created });
  });

  // ========== WEBSITE CUSTOMISATION EDITOR ==========
  app.get('/api/website', requireAuth, (_req, res) => {
    const state = loadStore();
    res.json({ website: state.website });
  });

  app.put('/api/website', requireAuth, requireAgency, (req: AuthedRequest, res) => {
    if (!req.body || typeof req.body !== 'object') {
      res.status(400).json({ error: 'Invalid website content payload.' });
      return;
    }
    const updated = mutateStore((state) => {
      const incoming = req.body;
      const incomingPromo = incoming.promoBanner && typeof incoming.promoBanner === 'object' ? incoming.promoBanner : {};
      const promoMode = ['timer', 'offer', 'both'].includes(incomingPromo.mode) ? incomingPromo.mode : state.website.promoBanner.mode;
      const promoDisplay = ['inline', 'popup'].includes(incomingPromo.displayStyle) ? incomingPromo.displayStyle : state.website.promoBanner.displayStyle;
      const promoCta = ['register', 'whatsapp', 'plans'].includes(incomingPromo.ctaAction) ? incomingPromo.ctaAction : state.website.promoBanner.ctaAction;

      state.website = {
        ...state.website,
        ...incoming,
        whatsappNumber: typeof incoming.whatsappNumber === 'string' && incoming.whatsappNumber.trim()
          ? incoming.whatsappNumber.trim().slice(0, 24)
          : state.website.whatsappNumber,
        heroImageUrl: safeUrl(incoming.heroImageUrl) || state.website.heroImageUrl,
        socialLinks: {
          instagram: safeUrl(incoming.socialLinks?.instagram ?? state.website.socialLinks.instagram),
          youtube: safeUrl(incoming.socialLinks?.youtube ?? state.website.socialLinks.youtube),
          facebook: safeUrl(incoming.socialLinks?.facebook ?? state.website.socialLinks.facebook),
        },
        sectionVisibility: {
          ...state.website.sectionVisibility,
          ...(incoming.sectionVisibility || {}),
        },
        promoBanner: {
          ...state.website.promoBanner,
          ...incomingPromo,
          enabled: typeof incomingPromo.enabled === 'boolean' ? incomingPromo.enabled : state.website.promoBanner.enabled,
          mode: promoMode,
          displayStyle: promoDisplay,
          ctaAction: promoCta,
          badgeText: typeof incomingPromo.badgeText === 'string' ? incomingPromo.badgeText.slice(0, 60) : state.website.promoBanner.badgeText,
          headline: typeof incomingPromo.headline === 'string' ? incomingPromo.headline.slice(0, 140) : state.website.promoBanner.headline,
          subtext: typeof incomingPromo.subtext === 'string' ? incomingPromo.subtext.slice(0, 320) : state.website.promoBanner.subtext,
          promoCode: typeof incomingPromo.promoCode === 'string' ? incomingPromo.promoCode.slice(0, 40) : state.website.promoBanner.promoCode,
          expiredMessage: typeof incomingPromo.expiredMessage === 'string' ? incomingPromo.expiredMessage.slice(0, 160) : state.website.promoBanner.expiredMessage,
          ctaLabel: typeof incomingPromo.ctaLabel === 'string' ? incomingPromo.ctaLabel.slice(0, 60) : state.website.promoBanner.ctaLabel,
          targetIsoDate: typeof incomingPromo.targetIsoDate === 'string' && !Number.isNaN(Date.parse(incomingPromo.targetIsoDate))
            ? new Date(incomingPromo.targetIsoDate).toISOString()
            : state.website.promoBanner.targetIsoDate,
          highlightPoints: Array.isArray(incomingPromo.highlightPoints)
            ? incomingPromo.highlightPoints.map((x: unknown) => String(x || '').trim().slice(0, 100)).filter(Boolean).slice(0, 6)
            : state.website.promoBanner.highlightPoints,
        },
        publishedAt: new Date().toISOString(),
      };
      pushNotification(state, 'admin', 'Website content published', 'Public A3FITNESS website updated by Agency Admin.');
      logActivity(state, req.user!.name, 'agency_admin', 'Published website changes', 'website', 'public-site', 'Updated homepage content, promo timer/offers, or contact settings');
      return state.website;
    });
    res.json({ website: updated });
  });

  // ========== BLOG MANAGEMENT (Agency Admin Write / Auth Read) ==========
  app.get('/api/blogs', requireAuth, (_req, res) => {
    const state = loadStore();
    const blogs = [...state.blogs].sort((a, b) =>
      (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt),
    );
    res.json({ blogs });
  });

  app.post('/api/blogs', requireAuth, requireAgency, (req: AuthedRequest, res) => {
    const parsed = blogPostSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete title, excerpt, and article content.', details: parsed.error.flatten() });
      return;
    }
    const created = mutateStore((state) => {
      const nowIso = new Date().toISOString();
      const d = parsed.data;
      const slug = buildUniqueBlogSlug(state, d.slug || d.title);
      const post: BlogPost = {
        id: nextId('blog'),
        title: d.title,
        slug,
        excerpt: d.excerpt,
        content: d.content,
        coverImageUrl: safeUrl(d.coverImageUrl) || state.website.heroImageUrl,
        authorName: d.authorName || req.user!.name || 'A3FITNESS Coaching Team',
        category: d.category || 'Fitness Guide',
        tags: (d.tags || []).map((t) => t.trim()).filter(Boolean),
        seoTitle: d.seoTitle || `${d.title.slice(0, 48)} | A3FITNESS`,
        seoDescription: d.seoDescription || d.excerpt.slice(0, 160),
        readTimeMinutes: estimateReadTime(d.content),
        status: d.status,
        publishedAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      state.blogs.unshift(post);
      logActivity(
        state,
        req.user!.name,
        'agency_admin',
        post.status === 'published' ? 'Published blog post' : 'Saved blog draft',
        'blog',
        post.id,
        `${post.title} (/blog/${post.slug})`,
      );
      return post;
    });
    res.status(201).json({ blog: created });
  });

  app.put('/api/blogs/:id', requireAuth, requireAgency, (req: AuthedRequest, res) => {
    const parsed = blogPostSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete title, excerpt, and article content.', details: parsed.error.flatten() });
      return;
    }
    const updated = mutateStore((state) => {
      const idx = state.blogs.findIndex((b) => b.id === req.params.id);
      if (idx === -1) return null;
      const existing = state.blogs[idx];
      const d = parsed.data;
      const nowIso = new Date().toISOString();
      const slug = buildUniqueBlogSlug(state, d.slug || d.title, existing.id);
      const nextPost: BlogPost = {
        ...existing,
        title: d.title,
        slug,
        excerpt: d.excerpt,
        content: d.content,
        coverImageUrl: safeUrl(d.coverImageUrl) || existing.coverImageUrl || state.website.heroImageUrl,
        authorName: d.authorName || existing.authorName || 'A3FITNESS Coaching Team',
        category: d.category || existing.category || 'Fitness Guide',
        tags: (d.tags || []).map((t) => t.trim()).filter(Boolean),
        seoTitle: d.seoTitle || `${d.title.slice(0, 48)} | A3FITNESS`,
        seoDescription: d.seoDescription || d.excerpt.slice(0, 160),
        readTimeMinutes: estimateReadTime(d.content),
        status: d.status,
        publishedAt:
          d.status === 'published' && existing.status !== 'published' ? nowIso : existing.publishedAt || nowIso,
        updatedAt: nowIso,
      };
      state.blogs[idx] = nextPost;
      logActivity(
        state,
        req.user!.name,
        'agency_admin',
        'Updated blog post',
        'blog',
        nextPost.id,
        `${nextPost.title} (${nextPost.status})`,
      );
      return nextPost;
    });
    if (!updated) {
      res.status(404).json({ error: 'Blog post not found.' });
      return;
    }
    res.json({ blog: updated });
  });

  app.delete('/api/blogs/:id', requireAuth, requireAgency, (req: AuthedRequest, res) => {
    const removed = mutateStore((state) => {
      const idx = state.blogs.findIndex((b) => b.id === req.params.id);
      if (idx === -1) return null;
      const [post] = state.blogs.splice(idx, 1);
      logActivity(state, req.user!.name, 'agency_admin', 'Deleted blog post', 'blog', post.id, post.title);
      return post;
    });
    if (!removed) {
      res.status(404).json({ error: 'Blog post not found.' });
      return;
    }
    res.json({ deleted: true, id: removed.id });
  });

  // ========== REPORTS ==========
  app.get('/api/reports', requireAuth, (req, res) => {
    const today = getISTDateString();
    const start = typeof req.query.start === 'string' && dateStrRegex.test(req.query.start) ? req.query.start : `${today.slice(0, 7)}-01`;
    const end = typeof req.query.end === 'string' && dateStrRegex.test(req.query.end) ? req.query.end : today;
    const state = loadStore();
    const enriched = getEnriched(state);

    const paymentsInRange = state.payments.filter((p) => p.paymentDate >= start && p.paymentDate <= end);
    const expensesInRange = state.expenses.filter((e) => e.date >= start && e.date <= end);
    const attendanceInRange = state.attendance.filter((a) => a.date >= start && a.date <= end);
    const registrationsInRange = enriched.filter((m) => m.registrationDate >= start && m.registrationDate <= end);
    const renewalsInRange = state.subscriptionHistory.filter(
      (s) => s.action === 'Renewed' && s.createdAt.slice(0, 10) >= start && s.createdAt.slice(0, 10) <= end,
    );

    const totalRevenue = paymentsInRange.reduce((s, p) => {
      if (p.status === 'Pending') return s;
      return s + (p.isRefund || p.status === 'Refunded' ? -Math.abs(p.amount) : p.amount);
    }, 0);
    const totalExpenses = expensesInRange.reduce((s, e) => s + e.amount, 0);

    const trainerPerformance = state.trainers.map((t) => {
      const assigned = enriched.filter((m) => m.assignedTrainerId === t.id);
      return {
        trainer: t.fullName,
        specialisation: t.specialisation,
        totalMembers: assigned.length,
        activeMembers: assigned.filter((m) => m.status === 'Active' || m.status === 'Expiring Soon').length,
        revenueGenerated: assigned.reduce((s, m) => s + m.amountPaid, 0),
        salary: t.salary,
      };
    });

    res.json({
      range: { start, end },
      summary: {
        totalRevenue: Math.round(totalRevenue),
        totalExpenses: Math.round(totalExpenses),
        netProfit: Math.round(totalRevenue - totalExpenses),
        registrationsCount: registrationsInRange.length,
        renewalsCount: renewalsInRange.length,
        attendancePresent: attendanceInRange.filter((a) => a.status === 'Present').length,
        attendanceAbsent: attendanceInRange.filter((a) => a.status === 'Absent').length,
        outstandingAmount: enriched.filter((m) => !m.cancelled).reduce((s, m) => s + m.remainingBalance, 0),
      },
      datasets: {
        payments: paymentsInRange,
        expenses: expensesInRange,
        pending: enriched.filter((m) => !m.cancelled && m.remainingBalance > 0),
        expired: enriched.filter((m) => m.status === 'Expired'),
        active: enriched.filter((m) => m.status === 'Active' || m.status === 'Expiring Soon'),
        registrations: registrationsInRange,
        renewals: renewalsInRange,
        attendance: attendanceInRange,
        trainers: trainerPerformance,
      },
    });
  });

  // ========== VITE / STATIC SERVING WITH DYNAMIC SEO ==========
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.get(['/', '/blog/:slug'], async (req, res, next) => {
      try {
        const indexPath = path.resolve(process.cwd(), 'index.html');
        const raw = fs.readFileSync(indexPath, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, raw);
        const state = loadStore();
        res.status(200).set({ 'Content-Type': 'text/html' }).end(injectSeoIntoHtml(transformed, req, state));
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    app.use(express.static(distDir, { index: false }));
    app.get(/^(?!\/api|\/uploads|\/robots\.txt|\/sitemap\.xml).*/, (req, res) => {
      if (!fs.existsSync(indexHtml)) {
        res.status(500).send('Frontend build not found. Run npm run build first.');
        return;
      }
      const raw = fs.readFileSync(indexHtml, 'utf8');
      const state = loadStore();
      res.status(200).set({ 'Content-Type': 'text/html' }).send(injectSeoIntoHtml(raw, req, state));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`A3FITNESS server listening on http://0.0.0.0:${PORT} (persistence: ${mode})`);
  });

  const shutdown = async () => {
    await flushStoreSync();
    server.close(() => process.exit(0));
  };
  process.on('SIGTERM', () => {
    void shutdown();
  });
  process.on('SIGINT', () => {
    void shutdown();
  });
}

startServer().catch((err) => {
  console.error('Failed to start A3FITNESS server:', err);
  process.exit(1);
});
