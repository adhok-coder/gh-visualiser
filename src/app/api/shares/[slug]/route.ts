import { NextResponse } from 'next/server';
import {
  deleteSharedDefinition,
  fetchSharedDefinition,
  isShareBackendConfigured,
} from '@/lib/supabase/shares';
import { checkRateLimit, sha256Hex } from '@/lib/security/sanitize';

const SLUG_PATTERN = /^[a-zA-Z0-9_-]{8,32}$/;

function getClientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0]?.trim() || 'unknown';
  return request.headers.get('x-real-ip') || 'unknown';
}

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    if (!isShareBackendConfigured()) {
      return NextResponse.json(
        { error: 'Cloud share storage is not configured.' },
        { status: 503 },
      );
    }

    const ip = getClientIp(request);
    const rate = checkRateLimit(`share-get:${ip}`, 120, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please slow down.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } },
      );
    }

    const { slug } = await context.params;
    if (!SLUG_PATTERN.test(slug)) {
      return NextResponse.json({ error: 'Invalid share slug.' }, { status: 400 });
    }

    const row = await fetchSharedDefinition(slug);
    if (!row) {
      return NextResponse.json(
        { error: 'Shared definition not found or expired.' },
        { status: 404 },
      );
    }

    return NextResponse.json({
      slug: row.slug,
      fileName: row.file_name,
      title: row.title,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
      bundle: row.bundle,
    });
  } catch (err) {
    console.error('Fetch share error:', err);
    return NextResponse.json(
      { error: 'Failed to load shared definition.' },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    if (!isShareBackendConfigured()) {
      return NextResponse.json(
        { error: 'Cloud share storage is not configured.' },
        { status: 503 },
      );
    }

    const ip = getClientIp(request);
    const rate = checkRateLimit(`share-del:${ip}`, 30, 10 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } },
      );
    }

    const { slug } = await context.params;
    if (!SLUG_PATTERN.test(slug)) {
      return NextResponse.json({ error: 'Invalid share slug.' }, { status: 400 });
    }

    const token = request.headers.get('x-delete-token')?.trim() ?? '';
    if (!token || token.length < 16) {
      return NextResponse.json({ error: 'Missing delete token.' }, { status: 401 });
    }

    const hash = await sha256Hex(token);
    const deleted = await deleteSharedDefinition(slug, hash);
    if (!deleted) {
      return NextResponse.json(
        { error: 'Invalid delete token or share link not found.' },
        { status: 403 },
      );
    }

    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error('Delete share error:', err);
    return NextResponse.json(
      { error: 'Failed to delete shared definition.' },
      { status: 500 },
    );
  }
}
