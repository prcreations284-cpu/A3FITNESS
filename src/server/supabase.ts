import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { DatabaseState } from './seed.ts';

const STATE_TABLE = 'a3fitness_state';
const STATE_ROW_ID = 'primary';

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey = '';

function readConfig() {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const bucket = (process.env.SUPABASE_STORAGE_BUCKET || 'a3fitness-media').trim() || 'a3fitness-media';
  const validUrl = /^https?:\/\/.+/i.test(url);
  return { url, serviceRoleKey, bucket, configured: Boolean(validUrl && serviceRoleKey) };
}

export function isSupabaseConfigured(): boolean {
  return readConfig().configured;
}

export function getStorageBucketName(): string {
  return readConfig().bucket;
}

function getClient(): SupabaseClient | null {
  const cfg = readConfig();
  if (!cfg.configured) return null;
  const key = `${cfg.url}|${cfg.serviceRoleKey.slice(0, 8)}`;
  if (!cachedClient || cachedConfigKey !== key) {
    cachedClient = createClient(cfg.url, cfg.serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedConfigKey = key;
  }
  return cachedClient;
}

export async function loadStateFromSupabase(): Promise<{
  found: boolean;
  data: DatabaseState | null;
  error?: string;
}> {
  const client = getClient();
  if (!client) return { found: false, data: null, error: 'Supabase not configured' };

  const { data, error } = await client
    .from(STATE_TABLE)
    .select('data')
    .eq('id', STATE_ROW_ID)
    .maybeSingle();

  if (error) {
    return { found: false, data: null, error: error.message };
  }
  if (!data || !data.data) {
    return { found: false, data: null };
  }
  return { found: true, data: data.data as DatabaseState };
}

export async function saveStateToSupabase(state: DatabaseState): Promise<{ ok: boolean; error?: string }> {
  const client = getClient();
  if (!client) return { ok: false, error: 'Supabase not configured' };

  const { error } = await client.from(STATE_TABLE).upsert(
    {
      id: STATE_ROW_ID,
      data: state,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' },
  );

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function uploadMediaToSupabase(
  filename: string,
  buffer: Buffer,
  contentType: string,
): Promise<{ url: string | null; error?: string }> {
  const client = getClient();
  if (!client) return { url: null, error: 'Supabase not configured' };

  const bucket = getStorageBucketName();
  const { error } = await client.storage.from(bucket).upload(filename, buffer, {
    contentType,
    upsert: true,
    cacheControl: '31536000',
  });

  if (error) {
    return { url: null, error: error.message };
  }

  const { data } = client.storage.from(bucket).getPublicUrl(filename);
  return { url: data.publicUrl || null };
}
