import type { GHComponent, GHDocument } from '@/lib/types/gh-schema';
import type { UserComment, UserGroup } from '@/store/useViewerStore';

export interface GraphAnalysisSummary {
  totalComponents: number;
  totalWires: number;
  totalAuthorGroups: number;
  totalUserGroups: number;
  totalComments: number;
  categoryCounts: Array<{ category: string; count: number }>;
  entryInputs: GHComponent[];
  terminalOutputs: GHComponent[];
  plainEnglishSummary: string;
}

export function analyzeDocument(
  doc: GHDocument,
  userComments: Record<string, UserComment[]> = {},
  userGroups: UserGroup[] = [],
): GraphAnalysisSummary {
  const inDegree = new Map<string, number>();
  const outDegree = new Map<string, number>();
  const catMap = new Map<string, number>();

  for (const c of doc.components) {
    inDegree.set(c.instanceGuid, 0);
    outDegree.set(c.instanceGuid, 0);
    catMap.set(c.category, (catMap.get(c.category) ?? 0) + 1);
  }

  for (const w of doc.wires) {
    outDegree.set(w.sourceComponentId, (outDegree.get(w.sourceComponentId) ?? 0) + 1);
    inDegree.set(w.targetComponentId, (inDegree.get(w.targetComponentId) ?? 0) + 1);
  }

  const entryInputs = doc.components.filter(
    (c) => (inDegree.get(c.instanceGuid) ?? 0) === 0 && (outDegree.get(c.instanceGuid) ?? 0) > 0,
  );
  const terminalOutputs = doc.components.filter(
    (c) => (outDegree.get(c.instanceGuid) ?? 0) === 0 && (inDegree.get(c.instanceGuid) ?? 0) > 0,
  );

  const categoryCounts = Array.from(catMap.entries())
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  const totalComments = Object.values(userComments).reduce((sum, list) => sum + list.length, 0);

  const sliders = doc.components.filter((c) => c.embeddedData?.kind === 'slider');
  const scripts = doc.components.filter((c) => c.embeddedData?.kind === 'script');
  const topCats = categoryCounts
    .slice(0, 3)
    .map((x) => `${x.category} (${x.count})`)
    .join(', ');

  const parts: string[] = [
    `This definition contains ${doc.components.length} components connected by ${doc.wires.length} wires across ${doc.groups.length} author group${doc.groups.length === 1 ? '' : 's'}.`,
  ];
  if (sliders.length > 0 || entryInputs.length > 0) {
    parts.push(
      `It has ${entryInputs.length} entry input${entryInputs.length === 1 ? '' : 's'} (including ${sliders.length} numeric slider${sliders.length === 1 ? '' : 's'}) and ${terminalOutputs.length} terminal output${terminalOutputs.length === 1 ? '' : 's'}.`,
    );
  }
  if (topCats) {
    parts.push(`Primary component categories: ${topCats}.`);
  }
  if (scripts.length > 0) {
    parts.push(`Contains ${scripts.length} embedded script component${scripts.length === 1 ? '' : 's'}.`);
  }

  return {
    totalComponents: doc.components.length,
    totalWires: doc.wires.length,
    totalAuthorGroups: doc.groups.length,
    totalUserGroups: userGroups.length,
    totalComments,
    categoryCounts,
    entryInputs,
    terminalOutputs,
    plainEnglishSummary: parts.join(' '),
  };
}

export function buildAIExportJson(
  doc: GHDocument,
  userComments: Record<string, UserComment[]>,
  userGroups: UserGroup[],
) {
  const analysis = analyzeDocument(doc, userComments, userGroups);
  const compById = new Map(doc.components.map((c) => [c.instanceGuid, c]));
  const paramNameById = new Map<string, string>();

  for (const c of doc.components) {
    for (const p of [...c.inputs, ...c.outputs]) {
      paramNameById.set(p.instanceGuid, p.name);
    }
  }

  return {
    schema: 'gh-visualiser/ai-graph/v1',
    metadata: doc.metadata,
    summary: analysis.plainEnglishSummary,
    stats: {
      components: analysis.totalComponents,
      wires: analysis.totalWires,
      authorGroups: analysis.totalAuthorGroups,
      userGroups: analysis.totalUserGroups,
      comments: analysis.totalComments,
      categories: analysis.categoryCounts,
    },
    nodes: doc.components.map((c) => ({
      id: c.instanceGuid,
      name: c.name,
      nickName: c.nickName,
      category: c.category,
      isEnabled: c.isEnabled,
      description: c.description || undefined,
      embeddedData: c.embeddedData,
      inputs: c.inputs.map((p) => p.name),
      outputs: c.outputs.map((p) => p.name),
      comments: (userComments[c.instanceGuid] ?? []).map((cm) => cm.text),
    })),
    connections: doc.wires.map((w) => {
      const src = compById.get(w.sourceComponentId);
      const tgt = compById.get(w.targetComponentId);
      const srcParam = paramNameById.get(w.sourceParamId) ?? 'Output';
      const tgtParam = paramNameById.get(w.targetParamId) ?? 'Input';
      return {
        from: src?.nickName || src?.name || w.sourceComponentId,
        fromParam: srcParam,
        to: tgt?.nickName || tgt?.name || w.targetComponentId,
        toParam: tgtParam,
        description: `${src?.name ?? 'Unknown'}.${srcParam} -> ${tgt?.name ?? 'Unknown'}.${tgtParam}`,
      };
    }),
    authorGroups: doc.groups.map((g) => ({
      name: g.nickName || g.name,
      memberCount: g.memberGuids.length,
      members: g.memberGuids.map((id) => compById.get(id)?.name ?? id),
    })),
    userUnderstandingGroups: userGroups.map((g) => ({
      name: g.name,
      description: g.description,
      members: g.memberIds.map((id) => compById.get(id)?.name ?? id),
    })),
  };
}
