import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  createInitialSeedState,
  INITIAL_SEO_BLOGS,
  INITIAL_WEBSITE_CONTENT,
  type DatabaseState,
} from './seed.ts';
import {
  isSupabaseConfigured,
  loadStateFromSupabase,
  saveStateToSupabase,
} from './supabase.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'a3fitness-db.json');

let memoryState: DatabaseState | null = null;
let persistenceMode: 'supabase' | 'local' = 'local';
let pendingSyncPromise: Promise<void> = Promise.resolve();
let queuedSnapshot: DatabaseState | null = null;
let syncInFlight = false;
let supabaseTablePending = false;
let lastRetryCheckMs = 0;

function isMissingTableError(msg: string | undefined): boolean {
  if (!msg) return false;
  return /could not find the table|relation .* does not exist|schema cache/i.test(msg);
}

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function hydrateDefaults(parsed: DatabaseState): DatabaseState {
  parsed.users = Array.isArray(parsed.users) ? parsed.users : [];
  parsed.sessions = Array.isArray(parsed.sessions) ? parsed.sessions : [];
  parsed.plans = Array.isArray(parsed.plans) ? parsed.plans : [];
  parsed.trainers = Array.isArray(parsed.trainers) ? parsed.trainers : [];
  parsed.members = Array.isArray(parsed.members) ? parsed.members : [];
  parsed.subscriptionHistory = Array.isArray(parsed.subscriptionHistory) ? parsed.subscriptionHistory : [];
  parsed.payments = Array.isArray(parsed.payments) ? parsed.payments : [];
  parsed.expenses = Array.isArray(parsed.expenses) ? parsed.expenses : [];
  parsed.attendance = Array.isArray(parsed.attendance) ? parsed.attendance : [];
  parsed.weightRecords = Array.isArray(parsed.weightRecords) ? parsed.weightRecords : [];
  parsed.communications = Array.isArray(parsed.communications) ? parsed.communications : [];
  parsed.notifications = Array.isArray(parsed.notifications) ? parsed.notifications : [];
  parsed.activityLogs = Array.isArray(parsed.activityLogs) ? parsed.activityLogs : [];
  parsed.enquiries = Array.isArray(parsed.enquiries) ? parsed.enquiries : [];
  parsed.counters = {
    memberSeq: typeof parsed.counters?.memberSeq === 'number' ? parsed.counters.memberSeq : 1000,
    receiptSeq: typeof parsed.counters?.receiptSeq === 'number' ? parsed.counters.receiptSeq : 5000,
  };
  parsed.website = {
    ...INITIAL_WEBSITE_CONTENT,
    ...(parsed.website || {}),
    whatsappNumber: parsed.website?.whatsappNumber || INITIAL_WEBSITE_CONTENT.whatsappNumber,
    promoBanner: {
      ...INITIAL_WEBSITE_CONTENT.promoBanner,
      ...(parsed.website?.promoBanner || {}),
    },
    sectionVisibility: {
      ...INITIAL_WEBSITE_CONTENT.sectionVisibility,
      ...(parsed.website?.sectionVisibility || {}),
    },
    socialLinks: {
      ...INITIAL_WEBSITE_CONTENT.socialLinks,
      ...(parsed.website?.socialLinks || {}),
    },
  };
  if (!Array.isArray(parsed.blogs)) {
    parsed.blogs = INITIAL_SEO_BLOGS.map((b) => ({ ...b }));
  }
  return parsed;
}

function readLocalFile(): DatabaseState | null {
  ensureDir(DATA_DIR);
  if (!fs.existsSync(DB_FILE)) return null;
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as DatabaseState;
    if (parsed && Array.isArray(parsed.members) && Array.isArray(parsed.plans)) {
      return hydrateDefaults(parsed);
    }
  } catch (err) {
    console.error('Failed to read local store:', err);
  }
  return null;
}

function writeLocalFile(state: DatabaseState): void {
  try {
    ensureDir(DATA_DIR);
    const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmpFile, DB_FILE);
  } catch (err) {
    console.error('Failed to write local cache file:', err);
  }
}

function enqueueSupabaseSync(state: DatabaseState): void {
  if (!isSupabaseConfigured()) return;
  queuedSnapshot = structuredClone(state);
  if (syncInFlight) return;
  syncInFlight = true;

  pendingSyncPromise = (async () => {
    try {
      while (queuedSnapshot) {
        const snapshot = queuedSnapshot;
        queuedSnapshot = null;
        const result = await saveStateToSupabase(snapshot);
        if (!result.ok) {
          if (isMissingTableError(result.error)) {
            persistenceMode = 'local';
            supabaseTablePending = true;
            lastRetryCheckMs = Date.now();
            console.warn(
              'Supabase table public.a3fitness_state not found yet — run supabase/schema.sql in your Supabase SQL Editor.',
            );
          } else {
            console.error('Supabase sync failed:', result.error);
          }
        } else {
          persistenceMode = 'supabase';
          supabaseTablePending = false;
        }
      }
    } catch (err) {
      console.error('Unexpected Supabase sync error:', err);
    } finally {
      syncInFlight = false;
    }
  })();
}

export function getPersistenceMode(): 'supabase' | 'local' {
  return persistenceMode;
}

function applyOneTimeMigrations(state: DatabaseState): boolean {
  let changed = false;
  if (!Array.isArray(state.schemaMigrations)) {
    state.schemaMigrations = [];
  }
  if (!state.schemaMigrations.includes('monthly-plan-2000')) {
    const monthly = state.plans.find(
      (p) => p.id === 'plan-monthly' || (p.durationDays === 30 && /monthly/i.test(p.name)),
    );
    if (monthly && monthly.price === 2500) {
      monthly.price = 2000;
      monthly.updatedAt = new Date().toISOString();
    }
    const offerBlog = state.blogs.find((b) => b.id === 'blog-a3fitness-opening-offer-first-100');
    if (offerBlog && offerBlog.content.includes('Monthly Membership: ₹2,500')) {
      offerBlog.content = offerBlog.content.replace(
        'Monthly Membership: ₹2,500',
        'Monthly Membership: ₹2,000',
      );
      offerBlog.updatedAt = new Date().toISOString();
    }
    state.schemaMigrations.push('monthly-plan-2000');
    changed = true;
  }
  return changed;
}

export async function initStore(): Promise<'supabase' | 'local'> {
  if (isSupabaseConfigured()) {
    const remote = await loadStateFromSupabase();
    if (!remote.error) {
      persistenceMode = 'supabase';
      supabaseTablePending = false;
      if (remote.found && remote.data && Array.isArray(remote.data.members) && Array.isArray(remote.data.plans)) {
        memoryState = hydrateDefaults(remote.data);
        const migrated = applyOneTimeMigrations(memoryState);
        writeLocalFile(memoryState);
        if (migrated) {
          const saved = await saveStateToSupabase(memoryState);
          if (!saved.ok) {
            console.error('Failed to persist monthly-plan-2000 migration to Supabase:', saved.error);
          }
        }
        return 'supabase';
      }
      // First run on a clean Supabase database: migrate local data if present, else seed cleanly
      const existingLocal = readLocalFile();
      memoryState = existingLocal ? hydrateDefaults(existingLocal) : createInitialSeedState();
      applyOneTimeMigrations(memoryState);
      writeLocalFile(memoryState);
      const seeded = await saveStateToSupabase(memoryState);
      if (!seeded.ok) {
        if (isMissingTableError(seeded.error)) {
          supabaseTablePending = true;
          lastRetryCheckMs = Date.now();
          console.warn(
            'Supabase table public.a3fitness_state not found yet — run supabase/schema.sql in your Supabase SQL Editor to enable cloud persistence.',
          );
        } else {
          console.error('Initial Supabase save failed:', seeded.error);
        }
        persistenceMode = 'local';
      }
      return persistenceMode;
    }

    if (isMissingTableError(remote.error)) {
      supabaseTablePending = true;
      lastRetryCheckMs = Date.now();
      console.warn(
        'Supabase connected, waiting for table public.a3fitness_state. Run supabase/schema.sql once in your Supabase SQL Editor to persist all data.',
      );
    } else {
      console.error('Supabase connection failed:', remote.error);
    }
  }

  persistenceMode = 'local';
  const local = readLocalFile();
  if (local) {
    memoryState = local;
    if (applyOneTimeMigrations(memoryState)) {
      writeLocalFile(memoryState);
    }
  } else {
    memoryState = createInitialSeedState();
    applyOneTimeMigrations(memoryState);
    writeLocalFile(memoryState);
  }
  return 'local';
}

export async function flushStoreSync(): Promise<void> {
  await pendingSyncPromise;
}

export function loadStore(): DatabaseState {
  if (memoryState) return memoryState;
  const local = readLocalFile();
  if (local) {
    memoryState = local;
    return memoryState;
  }
  memoryState = createInitialSeedState();
  writeLocalFile(memoryState);
  return memoryState;
}

export function saveStore(state: DatabaseState): void {
  memoryState = state;
  writeLocalFile(state);
  if (persistenceMode === 'supabase') {
    enqueueSupabaseSync(state);
  } else if (supabaseTablePending && isSupabaseConfigured() && Date.now() - lastRetryCheckMs > 15_000) {
    lastRetryCheckMs = Date.now();
    enqueueSupabaseSync(state);
  }
}

export function mutateStore<T>(fn: (state: DatabaseState) => T): T {
  const state = loadStore();
  const result = fn(state);
  saveStore(state);
  return result;
}

export function nextId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export function nextMemberCode(state: DatabaseState): string {
  state.counters.memberSeq += 1;
  return `A3F-${state.counters.memberSeq}`;
}

export function nextReceiptNumber(state: DatabaseState): string {
  state.counters.receiptSeq += 1;
  const year = new Date().getUTCFullYear();
  return `A3F-RCP-${year}-${state.counters.receiptSeq}`;
}
