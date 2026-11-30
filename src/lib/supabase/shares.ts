import type { GHVisualiserBundle } from '@/lib/analysis/bundle';

export interface StoredShareRow {
  slug: string;
  file_name: string;
  title: string;
  bundle: GHVisualiserBundle;
  component_count: number;
  wire_count: number;
  created_at?: string;
  expires_at?: string;
}

function getSupabaseConfig(): { url: string; key: string } | null {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    '';
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    '';

  if (!url || !key) return null;
  return { url: url.replace(/\/+$/, ''), key };
}

function buildSupabaseHeaders(key: string, extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: key,
    ...extra,
  };
  if (key.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

export function isShareBackendConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

export async function createSharedDefinition(
  slug: string,
  bundle: GHVisualiserBundle,
  deleteTokenHash: string,
): Promise<{ slug: string; file_name: string; title: string; expires_at: string }> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    throw new Error(
      'Cloud share storage is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.',
    );
  }

  const res = await fetch(`${cfg.url}/rest/v1/rpc/create_shared_definition`, {
    method: 'POST',
    headers: buildSupabaseHeaders(cfg.key, {
      'Content-Type': 'application/json',
    }),
    body: JSON.stringify({
      p_slug: slug,
      p_file_name: bundle.fileName.slice(0, 255),
      p_title: (bundle.document.metadata?.name || bundle.fileName).slice(0, 255),
      p_bundle: bundle,
      p_component_count: bundle.document.components.length,
      p_wire_count: bundle.document.wires.length,
      p_delete_token_hash: deleteTokenHash,
    }),
    cache: 'no-store',
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase RPC insert failed (${res.status}): ${errText}`);
  }

  const rows = (await res.json()) as Array<{
    slug: string;
    file_name: string;
    title: string;
    expires_at: string;
  }>;
  return (
    rows[0] ?? {
      slug,
      file_name: bundle.fileName,
      title: bundle.document.metadata?.name || bundle.fileName,
      expires_at: new Date(Date.now() + 30 * 86400 * 1000).toISOString(),
    }
  );
}

export async function fetchSharedDefinition(slug: string): Promise<StoredShareRow | null> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    throw new Error('Cloud share storage is not configured.');
  }

  const res = await fetch(`${cfg.url}/rest/v1/rpc/get_shared_definition_by_slug`, {
    method: 'POST',
    headers: buildSupabaseHeaders(cfg.key, {
      'Content-Type': 'application/json',
    }),
    body: JSON.stringify({ p_slug: slug }),
    cache: 'no-store',
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase RPC query failed (${res.status}): ${errText}`);
  }

  const rows = (await res.json()) as StoredShareRow[];
  return rows[0] ?? null;
}

export async function deleteSharedDefinition(
  slug: string,
  deleteTokenHash: string,
): Promise<boolean> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    throw new Error('Cloud share storage is not configured.');
  }

  const res = await fetch(`${cfg.url}/rest/v1/rpc/delete_shared_definition`, {
    method: 'POST',
    headers: buildSupabaseHeaders(cfg.key, {
      'Content-Type': 'application/json',
    }),
    body: JSON.stringify({
      p_slug: slug,
      p_delete_token_hash: deleteTokenHash,
    }),
    cache: 'no-store',
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase RPC delete failed (${res.status}): ${errText}`);
  }

  return Boolean(await res.json());
}
