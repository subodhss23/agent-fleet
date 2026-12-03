import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { googleConfigured, setOAuthState } from '@/lib/auth';
import { publicOrigin } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const origin = publicOrigin(request);
  if (!googleConfigured()) {
    return NextResponse.redirect(origin + '/login?error=google_not_configured');
  }
  const state = crypto.randomBytes(18).toString('hex');
  setOAuthState(state);
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: origin + '/api/auth/google/callback',
    response_type: 'code',
    scope: 'openid email profile',
    state,
    access_type: 'offline',
    prompt: 'select_account'
  });
  return NextResponse.redirect('https://accounts.google.com/o/oauth2/v2/auth?' + params.toString());
}
