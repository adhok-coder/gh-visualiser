import type { GHComponent, GHDocument, GHParameter } from '@/lib/types/gh-schema';

export type WireAccessMode = 'item' | 'list' | 'tree';

export interface SymbolicTreeShape {
  /** 0 = single item, 1 = flat list {0}, >=2 = multi-branch tree {0;i;...} */
  depth: number;
  pathNotation: string;
  cardinality: 'single' | 'list' | 'tree';
  note?: string;
}

export interface DataTreeSimulation {
  /** Dynamic Fancy Wire access mode per wire ID */
  wireAccess: Record<string, WireAccessMode>;
  /** Human-readable symbolic preview per wire ID (shown on hover/select) */
  wirePreview: Record<string, string>;
  /** Per-parameter symbolic shape by param instanceGuid */
  paramShapes: Record<string, SymbolicTreeShape>;
  /** Multi-input branch-depth mismatch warnings per component ID */
  componentWarnings: Record<string, string>;
}

function shapeFromDepth(depth: number, note?: string): SymbolicTreeShape {
  const clamped = Math.max(0, Math.min(4, depth));
  if (clamped === 0) {
    return { depth: 0, pathNotation: '{0}[0]', cardinality: 'single', note };
  }
  if (clamped === 1) {
    return { depth: 1, pathNotation: '{0}[N]', cardinality: 'list', note };
  }
  const indices = Array.from({ length: clamped - 1 }, (_, i) => String.fromCharCode(105 + i)).join(';');
  return { depth: clamped, pathNotation: `{0;${indices}}`, cardinality: 'tree', note };
}

function applyModifiers(shape: SymbolicTreeShape, param: GHParameter): SymbolicTreeShape {
  let depth = shape.depth;
  const tags: string[] = [];

  if (param.flatten) {
    depth = Math.min(1, depth);
    tags.push('Flattened');
  } else if (param.graft) {
    depth = Math.max(2, depth + 1);
    tags.push('Grafted');
  }
  if (param.simplify && depth >= 2) tags.push('Simplified');
  if (param.reverse) tags.push('Reversed');

  if (tags.length === 0) return shape;
  return shapeFromDepth(depth, tags.join(' · '));
}

function isListGeneratingComponent(name: string): boolean {
  const n = name.toLowerCase();
  return (
    n.includes('series') ||
    n.includes('range') ||
    n.includes('divide') ||
    n.includes('random') ||
    n.includes('grid') ||
    n.includes('populate') ||
    n.includes('explode') ||
    n.includes('contour') ||
    n.includes('closest points') ||
    n.includes('cull') ||
    n.includes('split list') ||
    n.includes('sort')
  );
}

function baseDepthForComponent(comp: GHComponent): number {
  const kind = comp.embeddedData?.kind;
  if (kind === 'slider' || kind === 'toggle' || kind === 'swatch' || kind === 'button') {
    return 0;
  }
  if (kind === 'panel') {
    const lines = String(comp.embeddedData?.text ?? '')
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0);
    return lines.length > 1 ? 1 : 0;
  }
  const n = comp.name.toLowerCase();
  if (n === 'graft tree' || n === 'entwine' || n === 'flip matrix') return 2;
  if (n === 'flatten tree') return 1;
  if (isListGeneratingComponent(n)) return 1;
  return 0;
}

export function simulateDataTrees(doc: GHDocument): DataTreeSimulation {
  const compById = new Map(doc.components.map((c) => [c.instanceGuid, c]));
  const inDegree = new Map<string, number>();
  const outgoingByComp = new Map<string, string[]>();
  const incomingWiresByTargetParam = new Map<string, typeof doc.wires>();
  const incomingWiresByComp = new Map<string, typeof doc.wires>();

  for (const c of doc.components) {
    inDegree.set(c.instanceGuid, 0);
    outgoingByComp.set(c.instanceGuid, []);
    incomingWiresByComp.set(c.instanceGuid, []);
  }

  for (const w of doc.wires) {
    if (!compById.has(w.sourceComponentId) || !compById.has(w.targetComponentId)) continue;
    inDegree.set(w.targetComponentId, (inDegree.get(w.targetComponentId) ?? 0) + 1);
    outgoingByComp.get(w.sourceComponentId)?.push(w.targetComponentId);
    incomingWiresByComp.get(w.targetComponentId)?.push(w);
    const list = incomingWiresByTargetParam.get(w.targetParamId) ?? [];
    list.push(w);
    incomingWiresByTargetParam.set(w.targetParamId, list);
  }

  // Topological sort (Kahn) so upstream modifiers flow cleanly downstream
  const queue: string[] = [];
  for (const [id, deg] of inDegree) {
    if (deg === 0) queue.push(id);
  }
  const order: string[] = [];
  const visited = new Set<string>();
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    order.push(id);
    for (const nextId of outgoingByComp.get(id) ?? []) {
      const nextDeg = (inDegree.get(nextId) ?? 1) - 1;
      inDegree.set(nextId, nextDeg);
      if (nextDeg <= 0) queue.push(nextId);
    }
  }
  for (const c of doc.components) {
    if (!visited.has(c.instanceGuid)) order.push(c.instanceGuid);
  }

  const paramShapes: Record<string, SymbolicTreeShape> = {};
  const componentWarnings: Record<string, string> = {};

  for (const compId of order) {
    const comp = compById.get(compId);
    if (!comp) continue;

    let maxInputDepth = 0;
    const wiredInputDepths: Array<{ name: string; shape: SymbolicTreeShape }> = [];

    for (const inp of comp.inputs) {
      const wires = incomingWiresByTargetParam.get(inp.instanceGuid) ?? [];
      let rawDepth = inp.access === 'tree' ? 2 : inp.access === 'list' ? 1 : 0;

      if (wires.length > 0) {
        const srcMax = Math.max(
          ...wires.map((w) => paramShapes[w.sourceParamId]?.depth ?? 0),
        );
        // Merging multiple wires into one input creates a list/tree if not already
        rawDepth = wires.length > 1 ? Math.max(1, srcMax) : srcMax;
      }

      const modified = applyModifiers(shapeFromDepth(rawDepth), inp);
      paramShapes[inp.instanceGuid] = modified;

      if (wires.length > 0) {
        wiredInputDepths.push({ name: inp.nickName || inp.name, shape: modified });
        if (modified.depth > maxInputDepth) maxInputDepth = modified.depth;
      }
    }

    if (wiredInputDepths.length >= 2) {
      const uniqueDepths = new Set(wiredInputDepths.map((x) => x.shape.depth));
      if (uniqueDepths.size > 1) {
        const summary = wiredInputDepths
          .map((x) => `${x.name}:${x.shape.pathNotation}`)
          .join(' × ');
        componentWarnings[comp.instanceGuid] = `Longest-List / Principal lacing (${summary})`;
      }
    }

    const baseDepth = baseDepthForComponent(comp);
    const compName = comp.name.toLowerCase();
    let outDepth =
      compName === 'flatten tree'
        ? 1
        : compName === 'graft tree' || compName === 'entwine' || compName === 'flip matrix'
          ? Math.max(2, maxInputDepth + 1)
          : isListGeneratingComponent(compName)
            ? Math.max(1, maxInputDepth + (maxInputDepth > 0 ? 1 : 0))
            : Math.max(baseDepth, maxInputDepth);

    if (comp.outputs.length > 0 && comp.inputs.length === 0) {
      outDepth = baseDepth;
    }

    for (const out of comp.outputs) {
      const declaredMin = out.access === 'tree' ? 2 : out.access === 'list' ? 1 : 0;
      const baseShape = shapeFromDepth(Math.max(outDepth, declaredMin));
      paramShapes[out.instanceGuid] = applyModifiers(baseShape, out);
    }
  }

  const wireAccess: Record<string, WireAccessMode> = {};
  const wirePreview: Record<string, string> = {};

  for (const w of doc.wires) {
    const srcShape = paramShapes[w.sourceParamId] ?? shapeFromDepth(0);
    const tgtShape = paramShapes[w.targetParamId] ?? shapeFromDepth(0);
    const effectiveDepth = Math.max(srcShape.depth, tgtShape.depth);
    const mode: WireAccessMode =
      effectiveDepth >= 2 ? 'tree' : effectiveDepth === 1 ? 'list' : 'item';

    wireAccess[w.id] = mode;
    const modNote = [srcShape.note, tgtShape.note].filter(Boolean).join(' → ');
    wirePreview[w.id] =
      srcShape.pathNotation === tgtShape.pathNotation
        ? `${srcShape.pathNotation} (${mode})${modNote ? ` · ${modNote}` : ''}`
        : `${srcShape.pathNotation} → ${tgtShape.pathNotation} (${mode})${modNote ? ` · ${modNote}` : ''}`;
  }

  return { wireAccess, wirePreview, paramShapes, componentWarnings };
}
