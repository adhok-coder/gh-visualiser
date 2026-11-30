import type { GHDocument } from '@/lib/types/gh-schema';

export interface TopologyAnalysis {
  criticalPathNodeIds: string[];
  criticalPathWireIds: string[];
  orphanNodeIds: string[];
  hubNodeIds: string[];
  cycleNodeIds: string[];
  maxDepth: number;
  nodeMetrics: Record<
    string,
    {
      inDegree: number;
      outDegree: number;
      isCritical: boolean;
      isOrphan: boolean;
      isHub: boolean;
      inCycle: boolean;
    }
  >;
}

const IGNORED_ORPHAN_NAMES = new Set(['Bifocals', 'Scribble']);

export function analyzeTopology(doc: GHDocument): TopologyAnalysis {
  const nodeIds = doc.components.map((c) => c.instanceGuid);
  const compById = new Map(doc.components.map((c) => [c.instanceGuid, c]));

  const outAdj = new Map<string, Array<{ targetId: string; wireId: string }>>();
  const inDegree = new Map<string, number>();
  const outDegree = new Map<string, number>();

  for (const id of nodeIds) {
    outAdj.set(id, []);
    inDegree.set(id, 0);
    outDegree.set(id, 0);
  }

  for (const w of doc.wires) {
    if (!compById.has(w.sourceComponentId) || !compById.has(w.targetComponentId)) continue;
    if (w.sourceComponentId === w.targetComponentId) continue;
    outAdj.get(w.sourceComponentId)!.push({ targetId: w.targetComponentId, wireId: w.id });
    outDegree.set(w.sourceComponentId, (outDegree.get(w.sourceComponentId) ?? 0) + 1);
    inDegree.set(w.targetComponentId, (inDegree.get(w.targetComponentId) ?? 0) + 1);
  }

  // Kahn's topological sort
  const remainingIn = new Map(inDegree);
  const queue: string[] = [];
  for (const id of nodeIds) {
    if ((remainingIn.get(id) ?? 0) === 0) queue.push(id);
  }

  const topoOrder: string[] = [];
  while (queue.length > 0) {
    const u = queue.shift()!;
    topoOrder.push(u);
    for (const edge of outAdj.get(u) ?? []) {
      const deg = (remainingIn.get(edge.targetId) ?? 0) - 1;
      remainingIn.set(edge.targetId, deg);
      if (deg === 0) queue.push(edge.targetId);
    }
  }

  const visitedSet = new Set(topoOrder);
  const cycleNodeIds = nodeIds.filter((id) => !visitedSet.has(id));
  const cycleSet = new Set(cycleNodeIds);

  // Longest path DP on the DAG portion
  const dist = new Map<string, number>();
  const prevNode = new Map<string, { id: string; wireId: string } | null>();
  for (const id of topoOrder) {
    dist.set(id, 0);
    prevNode.set(id, null);
  }

  for (const u of topoOrder) {
    const d = dist.get(u) ?? 0;
    for (const edge of outAdj.get(u) ?? []) {
      if (!visitedSet.has(edge.targetId)) continue;
      const cand = d + 1;
      if (cand > (dist.get(edge.targetId) ?? 0)) {
        dist.set(edge.targetId, cand);
        prevNode.set(edge.targetId, { id: u, wireId: edge.wireId });
      }
    }
  }

  let bestEnd: string | null = null;
  let maxDepth = 0;
  for (const id of topoOrder) {
    const d = dist.get(id) ?? 0;
    if (d > maxDepth) {
      maxDepth = d;
      bestEnd = id;
    }
  }

  const criticalPathNodeIds: string[] = [];
  const criticalPathWireIds: string[] = [];
  let cursor = bestEnd;
  while (cursor) {
    criticalPathNodeIds.push(cursor);
    const prev = prevNode.get(cursor);
    if (prev) {
      criticalPathWireIds.push(prev.wireId);
      cursor = prev.id;
    } else {
      cursor = null;
    }
  }
  criticalPathNodeIds.reverse();
  criticalPathWireIds.reverse();

  const criticalSet = new Set(criticalPathNodeIds);
  const orphanNodeIds: string[] = [];
  const hubNodeIds: string[] = [];
  const nodeMetrics: TopologyAnalysis['nodeMetrics'] = {};

  for (const c of doc.components) {
    const id = c.instanceGuid;
    const ind = inDegree.get(id) ?? 0;
    const outd = outDegree.get(id) ?? 0;
    const isOrphan = ind === 0 && outd === 0 && !IGNORED_ORPHAN_NAMES.has(c.name);
    const isHub = ind + outd >= 5 || ind >= 4 || outd >= 4;

    if (isOrphan) orphanNodeIds.push(id);
    if (isHub) hubNodeIds.push(id);

    nodeMetrics[id] = {
      inDegree: ind,
      outDegree: outd,
      isCritical: criticalSet.has(id) && maxDepth > 0,
      isOrphan,
      isHub,
      inCycle: cycleSet.has(id),
    };
  }

  return {
    criticalPathNodeIds: maxDepth > 0 ? criticalPathNodeIds : [],
    criticalPathWireIds: maxDepth > 0 ? criticalPathWireIds : [],
    orphanNodeIds,
    hubNodeIds,
    cycleNodeIds,
    maxDepth,
    nodeMetrics,
  };
}
