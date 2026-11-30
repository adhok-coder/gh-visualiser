import { NextResponse } from 'next/server';
import type { GHVisualiserBundle } from '@/lib/analysis/bundle';
import { createSharedDefinition, isShareBackendConfigured } from '@/lib/supabase/shares';
import { checkRateLimit, sanitizeBundle, sha256Hex } from '@/lib/security/sanitize';

const MAX_PAYLOAD_BYTES = 4 * 1024 * 1024;

function getClientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0]?.trim() || 'unknown';
  return request.headers.get('x-real-ip') || 'unknown';
}

export async function POST(request: Request) {
  try {
    if (!isShareBackendConfigured()) {
      return NextResponse.json(
        {
          error:
            'Cloud sharing is not configured yet. Use "Bundle" (.ghvis.json) or configure Supabase environment variables.',
        },
        { status: 503 },
      );
    }

    const ip = getClientIp(request);
    const rate = checkRateLimit(`share-post:${ip}`, 15, 10 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Rate limit exceeded. Try again in ${rate.retryAfterSeconds}s.` },
        {
          status: 429,
          headers: { 'Retry-After': String(rate.retryAfterSeconds) },
        },
      );
    }

    const raw = await request.text();
    if (raw.length > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        { error: 'Definition exceeds 4 MB share limit.' },
        { status: 413 },
      );
    }

    let body: { bundle?: GHVisualiserBundle };
    try {
      body = JSON.parse(raw) as { bundle?: GHVisualiserBundle };
    } catch {
      return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
    }
    if (!body?.bundle) {
      return NextResponse.json({ error: 'Missing bundle payload.' }, { status: 400 });
    }

    const safeBundle = sanitizeBundle(body.bundle);
    const slug = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    const deleteToken = crypto.randomUUID().replace(/-/g, '');
    const deleteTokenHash = await sha256Hex(deleteToken);

    const saved = await createSharedDefinition(slug, safeBundle, deleteTokenHash);

    return NextResponse.json(
      {
        slug: saved.slug,
        url: `/share/${saved.slug}`,
        expiresAt: saved.expires_at,
        deleteToken,
      },
      { status: 201 },
    );
  } catch (err) {
    console.error('Create share error:', err);
    const msg = err instanceof Error ? err.message : '';
    const isClientError = msg.startsWith('Invalid') || msg.startsWith('Definition exceeds');
    return NextResponse.json(
      { error: isClientError ? msg : 'Failed to create share link.' },
      { status: isClientError ? 400 : 500 },
    );
  }
}
