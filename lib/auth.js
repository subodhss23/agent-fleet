// Session auth. Google OAuth when configured; a one-click demo identity otherwise.
// Sessions are HTTP-only, signed cookies; no JWT library, no client-side user state.

import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { findUserByEmail, getUser, upsertUser } from './store';

const COOKIE = 'af_session';
const STATE_COOKIE = 'af_oauth_state';
const SECRET = process.env.AUTH_SECRET || 'agent-fleet-dev-secret-change-me-2026';
const MAX_AGE = 60 * 60 * 24 * 14;

function sign(value) {
  return crypto.createHmac('sha256', SECRET).update(value).digest('base64url');
}

export function createSessionToken(userId) {
  const payload = Buffer.from(JSON.stringify({ u: userId, exp: Date.now() + MAX_AGE * 1000 })).toString('base64url');
  return payload + '.' + sign(payload);
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = sign(payload);
  if (!sig || sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.u || !data.exp || data.exp < Date.now()) return null;
    return data.u;
  } catch (e) {
    return null;
  }
}

export function setSession(userId) {
  cookies().set(COOKIE, createSessionToken(userId), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE
  });
}

export function clearSession() {
  cookies().set(COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 });
}

export function setOAuthState(state) {
  cookies().set(STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 600
  });
}

export function readOAuthState() {
  return cookies().get(STATE_COOKIE)?.value || null;
}

export function clearOAuthState() {
  cookies().set(STATE_COOKIE, '', { path: '/', maxAge: 0 });
}

export function googleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export async function getSessionUser() {
  // Local demo/screenshot bypass. Disabled in production unless explicitly forced.
  const auto = process.env.NODE_ENV !== 'production' ? process.env.AF_AUTO_LOGIN_EMAIL : null;
  if (auto) {
    const existing = findUserByEmail(auto);
    if (existing) return existing;
    return upsertUser({ email: auto, name: 'Demo Pilot' });
  }
  const token = cookies().get(COOKIE)?.value;
  const userId = verifySessionToken(token);
  if (!userId) return null;
  return getUser(userId);
}

export function demoLogin() {
  const existing = findUserByEmail('demo@agentfleet.dev');
  const user = existing || upsertUser({ email: 'demo@agentfleet.dev', name: 'Demo Pilot', avatar: 'DP' });
  setSession(user.id);
  return user;
}

export function loginWithProfile(profile) {
  const user = upsertUser(profile);
  setSession(user.id);
  return user;
}

export { COOKIE, STATE_COOKIE, MAX_AGE };
