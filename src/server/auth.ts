import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { AuthUser, UserRole } from '../shared/types.ts';
import { loadStore, mutateStore, nextId } from './store.ts';
import type { StoredUserRecord } from './seed.ts';

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, hexHash] = storedHash.split(':');
  if (!salt || !hexHash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hexHash, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function toPublicUser(u: StoredUserRecord): AuthUser {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    createdAt: u.createdAt,
  };
}

export function getEnvCredentials() {
  return {
    adminEmail: (process.env.AGENCY_ADMIN_EMAIL || 'admin@a3fitness.in').trim().toLowerCase(),
    adminPassword: process.env.AGENCY_ADMIN_PASSWORD || '',
    ownerEmail: (process.env.OWNER_EMAIL || 'owner@a3fitness.in').trim().toLowerCase(),
    ownerPassword: process.env.OWNER_PASSWORD || '',
  };
}

export function isSetupRequired(): boolean {
  const env = getEnvCredentials();
  if (env.adminPassword) return false;
  const store = loadStore();
  return !store.users.some((u) => u.role === 'agency_admin');
}

export function createSession(userId: string): string {
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashToken(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();

  mutateStore((state) => {
    // Prune expired sessions while inserting
    const nowIso = now.toISOString();
    state.sessions = state.sessions.filter((s) => s.expiresAt > nowIso);
    state.sessions.push({
      tokenHash,
      userId,
      createdAt: nowIso,
      expiresAt,
    });
  });

  return token;
}

export function revokeSession(token: string): void {
  const tokenHash = hashToken(token);
  mutateStore((state) => {
    state.sessions = state.sessions.filter((s) => s.tokenHash !== tokenHash);
  });
}

export function ensureEnvUser(role: UserRole, email: string, name: string, plainPassword: string): StoredUserRecord {
  return mutateStore((state) => {
    const existing = state.users.find((u) => u.role === role && u.email === email);
    if (existing) {
      return existing;
    }
    const created: StoredUserRecord = {
      id: nextId('usr'),
      email,
      name,
      role,
      passwordHash: hashPassword(plainPassword),
      createdAt: new Date().toISOString(),
    };
    state.users.push(created);
    return created;
  });
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
  authToken?: string;
}

export function getUserFromRequest(req: Request): { user: AuthUser; token: string } | null {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;

  const tokenHash = hashToken(token);
  const state = loadStore();
  const session = state.sessions.find((s) => s.tokenHash === tokenHash);
  if (!session || session.expiresAt <= new Date().toISOString()) return null;

  const user = state.users.find((u) => u.id === session.userId);
  if (!user) return null;
  return { user: toPublicUser(user), token };
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const found = getUserFromRequest(req);
  if (!found) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.user = found.user;
  req.authToken = found.token;
  next();
}

export function requireAgency(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.user.role !== 'agency_admin') {
    res.status(403).json({
      error: 'Restricted access: Owner + Trainer accounts can view records and add new members, but cannot modify or delete existing records or settings.',
    });
    return;
  }
  next();
}
