import { NextResponse } from 'next/server';
import { getSessionUser } from './auth';

export function publicOrigin(request) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '');
  const proto = request.headers.get('x-forwarded-proto');
  const host = request.headers.get('x-forwarded-host');
  if (proto && host) return proto + '://' + host;
  return new URL(request.url).origin;
}

export async function currentUser() {
  try {
    return await getSessionUser();
  } catch (e) {
    return null;
  }
}

export function unauthorized() {
  return NextResponse.json({ ok: false, error: 'AF-4010', message: 'Sign in to continue.' }, { status: 401 });
}

export function bad(message, code = 'AF-4000', status = 400) {
  return NextResponse.json({ ok: false, error: code, message }, { status });
}

export function ok(data) {
  return NextResponse.json({ ok: true, ...data });
}

export function serverError(e) {
  console.error('AF API error', e);
  return NextResponse.json({ ok: false, error: 'AF-5000', message: 'The engine dropped that one. Check the server log.' }, { status: 500 });
}
