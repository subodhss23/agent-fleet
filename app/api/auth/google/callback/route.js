import { NextResponse } from 'next/server';
import { clearOAuthState, googleConfigured, loginWithProfile, readOAuthState } from '@/lib/auth';
import { publicOrigin } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const origin = publicOrigin(request);
  if (!googleConfigured()) {
    return NextResponse.redirect(origin + '/login?error=google_not_configured');
  }
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const expected = readOAuthState();
  clearOAuthState();

  if (!code || !state || !expected || state !== expected) {
    return NextResponse.redirect(origin + '/login?error=oauth_failed');
  }

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: origin + '/api/auth/google/callback',
        grant_type: 'authorization_code'
      })
    });
    const token = await tokenRes.json();
    if (!tokenRes.ok || !token.access_token) throw new Error(token.error_description || 'token exchange failed');
    const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: 'Bearer ' + token.access_token }
    });
    const profile = await profileRes.json();
    if (!profileRes.ok || !profile.email) throw new Error('profile fetch failed');
    loginWithProfile({ email: profile.email, name: profile.name || profile.email, avatar: (profile.name || 'U').slice(0, 2).toUpperCase() });
    return NextResponse.redirect(origin + '/deck');
  } catch (e) {
    console.error('AF Google OAuth failed', e.message);
    return NextResponse.redirect(origin + '/login?error=oauth_failed');
  }
}
