import { NextResponse } from 'next/server';
import { demoLogin, googleConfigured } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    // On a private deployment with real OAuth, do not leave an open demo door.
    const allow = !googleConfigured() || process.env.ALLOW_DEMO_LOGIN === '1';
    if (!allow) {
      return NextResponse.json(
        { ok: false, error: 'AF-4031', message: 'Demo login is disabled on this deployment. Use Google sign-in.' },
        { status: 403 }
      );
    }
    const user = demoLogin();
    return NextResponse.json({ ok: true, user: { id: user.id, name: user.name, email: user.email, plan: user.plan } });
  } catch (e) {
    console.error('AF demo login failed', e);
    return NextResponse.json({ ok: false, error: 'AF-5001', message: 'Could not create the demo session.' }, { status: 500 });
  }
}
