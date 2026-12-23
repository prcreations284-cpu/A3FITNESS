import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createInitialSeedState, INITIAL_SEO_BLOGS, INITIAL_WEBSITE_CONTENT, type DatabaseState } from './seed.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'a3fitness-db.json');

let memoryState: DatabaseState | null = null;

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function loadStore(): DatabaseState {
  if (memoryState) return memoryState;
  ensureDir(DATA_DIR);
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseState;
      if (parsed && Array.isArray(parsed.members) && Array.isArray(parsed.plans)) {
        // Hydrate newly added website defaults without overwriting saved edits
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
        memoryState = parsed;
        return memoryState;
      }
    } catch (err) {
      console.error('Failed to read local store; initializing fresh seed state.', err);
    }
  }
  memoryState = createInitialSeedState();
  saveStore(memoryState);
  return memoryState;
}

export function saveStore(state: DatabaseState): void {
  ensureDir(DATA_DIR);
  const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
  memoryState = state;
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
