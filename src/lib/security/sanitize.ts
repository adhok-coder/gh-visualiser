import type { GHVisualiserBundle } from '@/lib/analysis/bundle';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_COMPONENTS = 2500;
const MAX_WIRES = 10000;
const MAX_GROUPS = 1000;
const MAX_COMMENTS_PER_NODE = 50;
const MAX_COMMENT_LENGTH = 2000;

// ponytail: per-instance sliding-window rate limiter; upgrade to Upstash Redis for multi-region strictness.
const rateLimitStore = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests = 15,
  windowMs = 10 * 60 * 1000,
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const timestamps = (rateLimitStore.get(key) ?? []).filter((t) => t > cutoff);

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateLimitStore.set(key, timestamps);
    return { allowed: false, retryAfterSeconds };
  }

  timestamps.push(now);
  rateLimitStore.set(key, timestamps);

  // Prevent unbounded map growth under heavy IP churn
  if (rateLimitStore.size > 2000) {
    for (const [k, list] of rateLimitStore) {
      if (list.every((t) => t <= cutoff)) rateLimitStore.delete(k);
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function stripControlChars(input: string, maxLen: number): string {
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').slice(0, maxLen);
}

export function sanitizeDownloadName(raw: string, fallback = 'definition'): string {
  const cleaned = raw
    .replace(/\.(gh|ghx|ghvis\.json)$/i, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, 80);
  return cleaned || fallback;
}

export function stripDangerousKeys<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripDangerousKeys(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(k)) continue;
      clean[k] = stripDangerousKeys(v);
    }
    return clean as T;
  }
  return value;
}

export function sanitizeBundle(rawBundle: GHVisualiserBundle): GHVisualiserBundle {
  const safe = stripDangerousKeys(rawBundle);

  if (
    !safe ||
    safe.schema !== 'gh-visualiser/bundle/v1' ||
    !safe.document ||
    !Array.isArray(safe.document.components) ||
    !Array.isArray(safe.document.wires)
  ) {
    throw new Error('Invalid GH Visualiser bundle payload.');
  }

  if (safe.document.components.length > MAX_COMPONENTS) {
    throw new Error(`Definition exceeds maximum component limit (${MAX_COMPONENTS}).`);
  }
  if (safe.document.wires.length > MAX_WIRES) {
    throw new Error(`Definition exceeds maximum wire limit (${MAX_WIRES}).`);
  }
  if (Array.isArray(safe.document.groups) && safe.document.groups.length > MAX_GROUPS) {
    throw new Error(`Definition exceeds maximum group limit (${MAX_GROUPS}).`);
  }

  const cleanComments: GHVisualiserBundle['comments'] = {};
  if (safe.comments && typeof safe.comments === 'object') {
    for (const [compId, list] of Object.entries(safe.comments)) {
      if (!Array.isArray(list)) continue;
      cleanComments[stripControlChars(compId, 80)] = list
        .slice(0, MAX_COMMENTS_PER_NODE)
        .map((cm) => ({
          id: stripControlChars(String(cm.id ?? ''), 64),
          componentId: stripControlChars(String(cm.componentId ?? compId), 80),
          text: stripControlChars(String(cm.text ?? ''), MAX_COMMENT_LENGTH),
          author: stripControlChars(String(cm.author ?? 'Reviewer'), 64),
          createdAt: stripControlChars(String(cm.createdAt ?? ''), 40),
        }))
        .filter((cm) => cm.text.trim().length > 0);
    }
  }

  const cleanGroups: GHVisualiserBundle['groups'] = Array.isArray(safe.groups)
    ? safe.groups.slice(0, MAX_GROUPS).map((g) => ({
        id: stripControlChars(String(g.id ?? ''), 64),
        name: stripControlChars(String(g.name ?? 'Group'), 120),
        description: stripControlChars(String(g.description ?? ''), 1000),
        color: stripControlChars(String(g.color ?? 'rgba(74, 222, 128, 0.20)'), 64),
        memberIds: Array.isArray(g.memberIds)
          ? g.memberIds.slice(0, MAX_COMPONENTS).map((id) => stripControlChars(String(id), 80))
          : [],
        createdAt: stripControlChars(String(g.createdAt ?? ''), 40),
      }))
    : [];

  return {
    schema: 'gh-visualiser/bundle/v1',
    fileName: stripControlChars(String(safe.fileName || 'definition.gh'), 255),
    exportedAt: stripControlChars(String(safe.exportedAt || new Date().toISOString()), 40),
    document: {
      ...safe.document,
      metadata: {
        name: stripControlChars(String(safe.document.metadata?.name ?? 'Untitled'), 255),
        description: stripControlChars(String(safe.document.metadata?.description ?? ''), 2000),
        dateCreated: stripControlChars(String(safe.document.metadata?.dateCreated ?? ''), 40),
        archiveVersion: stripControlChars(String(safe.document.metadata?.archiveVersion ?? '0.2.2'), 32),
      },
    },
    comments: cleanComments,
    groups: cleanGroups,
    positions: safe.positions && typeof safe.positions === 'object' ? safe.positions : {},
  };
}

export async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
