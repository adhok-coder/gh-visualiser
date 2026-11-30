import type { GHDocument } from '@/lib/types/gh-schema';
import type { NodePosition, UserComment, UserGroup } from '@/store/useViewerStore';

export interface GHVisualiserBundle {
  schema: 'gh-visualiser/bundle/v1';
  fileName: string;
  exportedAt: string;
  document: GHDocument;
  comments: Record<string, UserComment[]>;
  groups: UserGroup[];
  positions: Record<string, NodePosition>;
}

export function buildAnnotatedBundle(
  document: GHDocument,
  fileName: string,
  comments: Record<string, UserComment[]>,
  groups: UserGroup[],
  positions: Record<string, NodePosition>,
): GHVisualiserBundle {
  return {
    schema: 'gh-visualiser/bundle/v1',
    fileName,
    exportedAt: new Date().toISOString(),
    document,
    comments,
    groups,
    positions,
  };
}

export function parseAnnotatedBundle(rawText: string): GHVisualiserBundle {
  const parsed = JSON.parse(rawText) as Partial<GHVisualiserBundle>;
  if (
    parsed.schema !== 'gh-visualiser/bundle/v1' ||
    !parsed.document ||
    !Array.isArray(parsed.document.components)
  ) {
    throw new Error('Invalid .ghvis.json bundle file.');
  }
  return {
    schema: 'gh-visualiser/bundle/v1',
    fileName: parsed.fileName || parsed.document.metadata?.name || 'annotated.gh',
    exportedAt: parsed.exportedAt || new Date().toISOString(),
    document: parsed.document,
    comments: parsed.comments ?? {},
    groups: parsed.groups ?? [],
    positions: parsed.positions ?? {},
  };
}
