import { NextResponse } from 'next/server';
import { clearSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST() {
  clearSession();
  return NextResponse.json({ ok: true });
}

export async function GET(request) {
  clearSession();
  return NextResponse.redirect(new URL('/login', request.url));
}
