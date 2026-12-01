'use client';

import { useMemo, useCallback, useEffect, useRef } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  BackgroundVariant,
  SelectionMode,
  useNodesState,
  type Node,
  type Edge,
  type Connection,
  type OnNodeDrag,
  type OnSelectionChangeParams,
} from '@xyflow/react';
import type { GHBounds, GHComponent, GHDocument } from '@/lib/types/gh-schema';
import { useViewerStore, type NodePosition } from '@/store/useViewerStore';
import { analyzeTopology } from '@/lib/analysis/topology';
import { diffDocuments } from '@/lib/analysis/diff';
import { GHComponentNode, type GHComponentFlowNode, type TopologyTag } from './GHComponentNode';
import { GHGroupNode, type GHGroupFlowNode } from './GHGroupNode';
import { GHScribbleNode, type GHScribbleFlowNode } from './GHScribbleNode';
import { GHWireEdge } from './GHWireEdge';

interface GHCanvasProps {
  document: GHDocument;
}

const nodeTypes = {
  ghComponent: GHComponentNode,
  ghGroup: GHGroupNode,
  ghScribble: GHScribbleNode,
};

const edgeTypes = {
  ghWire: GHWireEdge,
};

type AnyFlowNode = GHComponentFlowNode | GHGroupFlowNode | GHScribbleFlowNode;

function computeBoundsForMembers(
  memberIds: string[],
  compMap: Map<string, GHComponent>,
  getPos: (c: GHComponent) => NodePosition,
  topPadding = 18,
): GHBounds | undefined {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let count = 0;

  for (const id of memberIds) {
    const c = compMap.get(id);
    if (!c) continue;
    count++;
    const pos = getPos(c);
    minX = Math.min(minX, pos.x);
    minY = Math.min(minY, pos.y);
    maxX = Math.max(maxX, pos.x + Math.max(c.bounds.width, 40));
    maxY = Math.max(maxY, pos.y + Math.max(c.bounds.height, 20));
  }
  if (count === 0) return undefined;
  const pad = 12;
  return {
    x: minX - pad,
    y: minY - pad - topPadding,
    width: maxX - minX + pad * 2,
    height: maxY - minY + pad * 2 + topPadding,
  };
}

export default function GHCanvas({ document }: GHCanvasProps) {
  const {
    selectedNodeId,
    selectedNodeIds,
    selectNode,
    setSelectedNodeIds,
    searchResults,
    categoryFilter,
    showAuthorGroups,
    showUserGroups,
    canvasTheme,
    showLabels,
    topologyOverlay,
    compareDocument,
    userComments,
    userGroups,
    nodePositions,
    setNodePositions,
    openGroupModal,
    enterCluster,
  } = useViewerStore();

  // Ctrl+G / Cmd+G shortcut to group selected components
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        if (selectedNodeIds.length > 0 || selectedNodeId) {
          e.preventDefault();
          openGroupModal();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedNodeIds, selectedNodeId, openGroupModal]);

  const isClassic = canvasTheme === 'classic';
  const searchSet = useMemo(() => new Set(searchResults), [searchResults]);

  // Active canvas document switches to compareDocument when Diff Mode is active
  const renderDoc = compareDocument ?? document;

  const diffResult = useMemo(
    () => (compareDocument ? diffDocuments(document, compareDocument) : null),
    [document, compareDocument],
  );

  const topology = useMemo(
    () => (topologyOverlay ? analyzeTopology(renderDoc) : null),
    [topologyOverlay, renderDoc],
  );

  const criticalWireSet = useMemo(
    () => new Set(topology?.criticalPathWireIds ?? []),
    [topology],
  );

  const compMap = useMemo(
    () => new Map(renderDoc.components.map((c) => [c.instanceGuid, c])),
    [renderDoc.components],
  );

  const getComponentPosition = useCallback(
    (c: GHComponent): NodePosition =>
      nodePositions[c.instanceGuid] ?? { x: c.bounds.x, y: c.bounds.y },
    [nodePositions],
  );

  // Build parameter access map so Fancy Wires show item vs list vs tree
  const paramAccessMap = useMemo(() => {
    const map = new Map<string, 'item' | 'list' | 'tree'>();
    for (const c of renderDoc.components) {
      for (const p of [...c.inputs, ...c.outputs]) {
        if (p.instanceGuid) map.set(p.instanceGuid, p.access);
      }
    }
    return map;
  }, [renderDoc.components]);

  const computedNodes: AnyFlowNode[] = useMemo(() => {
    const list: AnyFlowNode[] = [];

    // 1. Author groups (dynamically wrap member positions)
    if (showAuthorGroups) {
      for (const g of renderDoc.groups) {
        const bounds =
          computeBoundsForMembers(g.memberGuids, compMap, getComponentPosition, 14) ?? g.bounds;
        if (!bounds) continue;
        list.push({
          id: `author-group-${g.instanceGuid}`,
          type: 'ghGroup',
          position: { x: bounds.x, y: bounds.y },
          selectable: false,
          draggable: true,
          dragHandle: '.gh-group-drag-handle',
          zIndex: -20,
          data: {
            label: g.nickName || g.name,
            color: g.color,
            kind: 'author',
            width: bounds.width,
            height: bounds.height,
            canvasTheme,
          },
        });
      }
    }

    // 2. User semantic groups
    if (showUserGroups) {
      for (const ug of userGroups) {
        const bounds = computeBoundsForMembers(ug.memberIds, compMap, getComponentPosition, 18);
        if (!bounds) continue;
        list.push({
          id: `user-group-${ug.id}`,
          type: 'ghGroup',
          position: { x: bounds.x, y: bounds.y },
          selectable: false,
          draggable: true,
          dragHandle: '.gh-group-drag-handle',
          zIndex: -10,
          data: {
            label: ug.name,
            description: ug.description,
            color: ug.color,
            kind: 'user',
            width: bounds.width,
            height: bounds.height,
            canvasTheme,
          },
        });
      }
    }

    // 3. Scribble annotations
    for (const ann of renderDoc.annotations) {
      list.push({
        id: `scribble-${ann.instanceGuid}`,
        type: 'ghScribble',
        position: ann.position,
        selectable: false,
        draggable: false,
        zIndex: -5,
        data: {
          text: ann.text,
          fontSize: ann.fontSize,
          color: isClassic ? '#262626' : ann.color,
        },
      });
    }

    const resolveTopologyTag = (id: string): TopologyTag | null => {
      if (!topology) return null;
      const m = topology.nodeMetrics[id];
      if (!m) return null;
      if (m.inCycle) return 'cycle';
      if (m.isHub) return 'hub';
      if (m.isCritical) return 'critical';
      if (m.isOrphan) return 'orphan';
      return null;
    };

    // 4. Draggable component nodes
    for (const c of renderDoc.components) {
      const commentCount = (userComments[c.instanceGuid] ?? []).length;
      const isDimmed = categoryFilter !== null && c.category !== categoryFilter;
      const pos = getComponentPosition(c);
      list.push({
        id: c.instanceGuid,
        type: 'ghComponent',
        position: pos,
        draggable: true,
        zIndex: 2,
        data: {
          component: c,
          commentCount,
          isSearchMatch: searchSet.has(c.instanceGuid),
          isDimmed,
          showLabels,
          topologyTag: resolveTopologyTag(c.instanceGuid),
          diffStatus: diffResult?.byId[c.instanceGuid]?.status ?? null,
        },
      });
    }

    // 5. Ghost removed nodes when Diff Mode is active
    if (diffResult) {
      for (const rem of diffResult.removed) {
        const c = rem.baseComponent;
        if (!c) continue;
        list.push({
          id: c.instanceGuid,
          type: 'ghComponent',
          position: { x: c.bounds.x, y: c.bounds.y },
          draggable: false,
          zIndex: 2,
          data: {
            component: c,
            commentCount: 0,
            isSearchMatch: searchSet.has(c.instanceGuid),
            isDimmed: false,
            showLabels,
            topologyTag: null,
            diffStatus: 'removed',
          },
        });
      }
    }

    return list;
  }, [
    renderDoc.groups,
    renderDoc.annotations,
    renderDoc.components,
    showAuthorGroups,
    showUserGroups,
    userGroups,
    compMap,
    getComponentPosition,
    userComments,
    categoryFilter,
    searchSet,
    canvasTheme,
    isClassic,
    showLabels,
    topology,
    diffResult,
  ]);

  const [nodes, setNodes, onNodesChange] = useNodesState<AnyFlowNode>(computedNodes);

  // Sync external store updates (comments, groups, search, filter, reset layout)
  // while preserving React Flow's measured dimensions & selection state.
  useEffect(() => {
    setNodes((prev) => {
      const prevMap = new Map(prev.map((n) => [n.id, n]));
      return computedNodes.map((nextNode) => {
        const old = prevMap.get(nextNode.id);
        if (!old) return nextNode;
        return {
          ...nextNode,
          selected: old.selected,
          measured: old.measured,
        };
      });
    });
  }, [computedNodes, setNodes]);

  const edges: Edge[] = useMemo(
    () =>
      renderDoc.wires.map((w) => {
        const isHighlighted =
          selectedNodeId === w.sourceComponentId || selectedNodeId === w.targetComponentId;
        const isCritical = topologyOverlay && criticalWireSet.has(w.id);
        const srcAccess = paramAccessMap.get(w.sourceParamId) ?? 'item';
        const tgtAccess = paramAccessMap.get(w.targetParamId) ?? 'item';
        const access =
          srcAccess === 'tree' || tgtAccess === 'tree'
            ? 'tree'
            : srcAccess === 'list' || tgtAccess === 'list'
              ? 'list'
              : 'item';

        return {
          id: w.id,
          type: 'ghWire',
          source: w.sourceComponentId,
          sourceHandle: w.sourceParamId,
          target: w.targetComponentId,
          targetHandle: w.targetParamId,
          selected: isHighlighted,
          zIndex: isHighlighted || isCritical ? 10 : 1,
          data: { access, canvasTheme, isCritical },
        };
      }),
    [renderDoc.wires, selectedNodeId, paramAccessMap, canvasTheme, topologyOverlay, criticalWireSet],
  );

  const groupMembersMap = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const g of renderDoc.groups) {
      map.set(`author-group-${g.instanceGuid}`, g.memberGuids);
    }
    for (const ug of userGroups) {
      map.set(`user-group-${ug.id}`, ug.memberIds);
    }
    return map;
  }, [renderDoc.groups, userGroups]);

  const groupDragRef = useRef<{
    groupId: string;
    startGroupPos: NodePosition;
    memberStarts: Record<string, NodePosition>;
  } | null>(null);

  const handleNodeDragStart: OnNodeDrag<AnyFlowNode> = useCallback(
    (_event, node) => {
      if (node.type !== 'ghGroup') {
        groupDragRef.current = null;
        return;
      }
      const memberIds = groupMembersMap.get(node.id) ?? [];
      const memberStarts: Record<string, NodePosition> = {};
      for (const id of memberIds) {
        const comp = compMap.get(id);
        if (comp) {
          memberStarts[id] = getComponentPosition(comp);
        }
      }
      groupDragRef.current = {
        groupId: node.id,
        startGroupPos: { x: node.position.x, y: node.position.y },
        memberStarts,
      };
    },
    [groupMembersMap, compMap, getComponentPosition],
  );

  const handleNodeDrag: OnNodeDrag<AnyFlowNode> = useCallback(
    (_event, node) => {
      const drag = groupDragRef.current;
      if (!drag || node.type !== 'ghGroup' || drag.groupId !== node.id) return;
      const dx = node.position.x - drag.startGroupPos.x;
      const dy = node.position.y - drag.startGroupPos.y;
      setNodes((prev) =>
        prev.map((n) => {
          const start = drag.memberStarts[n.id];
          if (!start) return n;
          return { ...n, position: { x: start.x + dx, y: start.y + dy } };
        }),
      );
    },
    [setNodes],
  );

  // Persist moved node positions only when drag ends — keeps dragging 60fps smooth
  const handleNodeDragStop: OnNodeDrag<AnyFlowNode> = useCallback(
    (_event, node, draggedNodes) => {
      const drag = groupDragRef.current;
      if (drag && node.type === 'ghGroup' && drag.groupId === node.id) {
        const dx = node.position.x - drag.startGroupPos.x;
        const dy = node.position.y - drag.startGroupPos.y;
        const updates: Record<string, NodePosition> = {};
        for (const [id, start] of Object.entries(drag.memberStarts)) {
          updates[id] = { x: start.x + dx, y: start.y + dy };
        }
        groupDragRef.current = null;
        if (Object.keys(updates).length > 0) {
          setNodePositions(updates);
        }
        return;
      }

      const updates: Record<string, NodePosition> = {};
      for (const n of draggedNodes) {
        if (n.type === 'ghComponent') {
          updates[n.id] = { x: n.position.x, y: n.position.y };
        }
      }
      if (Object.keys(updates).length > 0) {
        setNodePositions(updates);
      }
    },
    [setNodePositions],
  );

  const handleNodeClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      if (node.type === 'ghComponent') {
        selectNode(node.id);
      }
    },
    [selectNode],
  );

  const handleNodeDoubleClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      if (node.type !== 'ghComponent') return;
      const comp = compMap.get(node.id);
      if (comp?.clusterDocument) {
        enterCluster(comp.nickName || comp.name || 'Cluster', comp.clusterDocument);
      }
    },
    [compMap, enterCluster],
  );

  const handlePaneClick = useCallback(() => {
    selectNode(null);
    setSelectedNodeIds([]);
  }, [selectNode, setSelectedNodeIds]);

  const handleSelectionChange = useCallback(
    ({ nodes: selNodes }: OnSelectionChangeParams) => {
      const ids = selNodes
        .filter((n) => n.type === 'ghComponent')
        .map((n) => n.id);
      setSelectedNodeIds(ids);
      if (ids.length === 1) {
        selectNode(ids[0]);
      }
    },
    [setSelectedNodeIds, selectNode],
  );

  const connectWire = useViewerStore((s) => s.connectWire);
  const removeWires = useViewerStore((s) => s.removeWires);

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (
        connection.source &&
        connection.sourceHandle &&
        connection.target &&
        connection.targetHandle
      ) {
        connectWire(
          connection.source,
          connection.sourceHandle,
          connection.target,
          connection.targetHandle,
        );
      }
    },
    [connectWire],
  );

  const handleEdgesDelete = useCallback(
    (deletedEdges: Edge[]) => {
      removeWires(deletedEdges.map((e) => e.id));
    },
    [removeWires],
  );

  return (
    <div
      className="w-full h-full relative"
      style={{ backgroundColor: isClassic ? '#dbd6ca' : '#141414' }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <ReactFlow
        className={isClassic ? 'gh-canvas-classic' : 'gh-canvas-dark'}
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        nodesDraggable={true}
        nodesConnectable={true}
        elementsSelectable={true}
        deleteKeyCode={['Backspace', 'Delete']}
        selectionOnDrag={true}
        panOnDrag={[1, 2]}
        zoomOnScroll={true}
        panOnScroll={false}
        zoomOnPinch={true}
        zoomOnDoubleClick={false}
        selectionMode={SelectionMode.Partial}
        onNodesChange={onNodesChange}
        onNodeDragStart={handleNodeDragStart}
        onNodeDrag={handleNodeDrag}
        onNodeDragStop={handleNodeDragStop}
        onNodeClick={handleNodeClick}
        onNodeDoubleClick={handleNodeDoubleClick}
        onPaneClick={handlePaneClick}
        onSelectionChange={handleSelectionChange}
        onConnect={handleConnect}
        onEdgesDelete={handleEdgesDelete}
        fitView
        fitViewOptions={{ padding: 0.12 }}
        minZoom={0.05}
        maxZoom={3}
        style={{ backgroundColor: isClassic ? '#dbd6ca' : '#141414' }}
      >
        <Controls position="bottom-left" showInteractive={false} />
        <Background
          variant={BackgroundVariant.Lines}
          gap={24}
          size={1}
          bgColor={isClassic ? '#dbd6ca' : '#141414'}
          color={isClassic ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.04)'}
          style={{ zIndex: -50 }}
        />
      </ReactFlow>

      {/* Authentic Grasshopper navigation hint */}
      <div className="absolute bottom-3 left-14 z-10 pointer-events-none hidden md:block">
        <div className="px-2.5 py-1 rounded-md bg-surface/90 border border-border text-[11px] text-muted shadow">
          Drag nodes or group labels to move · Drag ports to connect · Click wire + Del to disconnect · Right/Middle-drag to pan · Ctrl+G to group
        </div>
      </div>
    </div>
  );
}
