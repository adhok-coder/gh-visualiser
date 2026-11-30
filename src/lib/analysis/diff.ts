import type { GHComponent, GHDocument } from '@/lib/types/gh-schema';

export type DiffStatus = 'added' | 'removed' | 'modified' | 'unchanged';

export interface ComponentDiffEntry {
  instanceGuid: string;
  name: string;
  nickName: string;
  status: DiffStatus;
  reasons: string[];
  baseComponent?: GHComponent;
  compareComponent?: GHComponent;
}

export interface DocumentDiffResult {
  added: ComponentDiffEntry[];
  removed: ComponentDiffEntry[];
  modified: ComponentDiffEntry[];
  unchangedCount: number;
  byId: Record<string, ComponentDiffEntry>;
}

function stableInputSignature(c: GHComponent): string {
  return JSON.stringify(
    c.inputs.map((inp) => ({
      name: inp.name,
      access: inp.access,
      sources: [...inp.sourceGuids].sort(),
    })),
  );
}

function detectModificationReasons(base: GHComponent, next: GHComponent): string[] {
  const reasons: string[] = [];

  if (base.name !== next.name || base.nickName !== next.nickName) {
    reasons.push(`Renamed (${base.nickName || base.name} → ${next.nickName || next.name})`);
  }
  if (base.isEnabled !== next.isEnabled) {
    reasons.push(next.isEnabled ? 'Re-enabled' : 'Disabled');
  }

  const baseEmb = JSON.stringify(base.embeddedData ?? null);
  const nextEmb = JSON.stringify(next.embeddedData ?? null);
  if (baseEmb !== nextEmb) {
    if (base.embeddedData?.kind === 'slider' && next.embeddedData?.kind === 'slider') {
      reasons.push(`Slider value (${String(base.embeddedData.value)} → ${String(next.embeddedData.value)})`);
    } else if (base.embeddedData?.kind === 'panel' && next.embeddedData?.kind === 'panel') {
      reasons.push('Panel text updated');
    } else if (base.embeddedData?.kind === 'script' && next.embeddedData?.kind === 'script') {
      reasons.push('Script code changed');
    } else {
      reasons.push('Embedded data changed');
    }
  }

  if (stableInputSignature(base) !== stableInputSignature(next)) {
    reasons.push('Input wiring / parameters changed');
  }

  return reasons;
}

export function diffDocuments(baseDoc: GHDocument, compareDoc: GHDocument): DocumentDiffResult {
  const baseMap = new Map(baseDoc.components.map((c) => [c.instanceGuid, c]));
  const compareMap = new Map(compareDoc.components.map((c) => [c.instanceGuid, c]));

  const added: ComponentDiffEntry[] = [];
  const removed: ComponentDiffEntry[] = [];
  const modified: ComponentDiffEntry[] = [];
  const byId: Record<string, ComponentDiffEntry> = {};
  let unchangedCount = 0;

  for (const next of compareDoc.components) {
    const base = baseMap.get(next.instanceGuid);
    if (!base) {
      const entry: ComponentDiffEntry = {
        instanceGuid: next.instanceGuid,
        name: next.name,
        nickName: next.nickName,
        status: 'added',
        reasons: ['Added in new version'],
        compareComponent: next,
      };
      added.push(entry);
      byId[next.instanceGuid] = entry;
      continue;
    }

    const reasons = detectModificationReasons(base, next);
    if (reasons.length > 0) {
      const entry: ComponentDiffEntry = {
        instanceGuid: next.instanceGuid,
        name: next.name,
        nickName: next.nickName,
        status: 'modified',
        reasons,
        baseComponent: base,
        compareComponent: next,
      };
      modified.push(entry);
      byId[next.instanceGuid] = entry;
    } else {
      unchangedCount++;
      byId[next.instanceGuid] = {
        instanceGuid: next.instanceGuid,
        name: next.name,
        nickName: next.nickName,
        status: 'unchanged',
        reasons: [],
        baseComponent: base,
        compareComponent: next,
      };
    }
  }

  for (const base of baseDoc.components) {
    if (!compareMap.has(base.instanceGuid)) {
      const entry: ComponentDiffEntry = {
        instanceGuid: base.instanceGuid,
        name: base.name,
        nickName: base.nickName,
        status: 'removed',
        reasons: ['Removed from new version'],
        baseComponent: base,
      };
      removed.push(entry);
      byId[base.instanceGuid] = entry;
    }
  }

  return {
    added,
    removed,
    modified,
    unchangedCount,
    byId,
  };
}
