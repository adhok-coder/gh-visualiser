'use client';

import { create } from 'zustand';
import type { GHDocument, GHComponent, GHParameter, GHWire } from '@/lib/types/gh-schema';

export interface UserComment {
  id: string;
  componentId: string;
  text: string;
  author: string;
  createdAt: string;
}

export interface UserGroup {
  id: string;
  name: string;
  description: string;
  color: string;
  memberIds: string[];
  createdAt: string;
}

export interface NodePosition {
  x: number;
  y: number;
}

export type ParamModifierKey = 'flatten' | 'graft' | 'simplify' | 'reverse';

export interface ComponentEditRecord {
  nickName?: string;
  isEnabled?: boolean;
  embeddedData?: Record<string, unknown>;
  paramModifiers?: Record<string, Partial<Record<ParamModifierKey, boolean>>>;
}

interface PersistedOverlay {
  comments: Record<string, UserComment[]>;
  groups: UserGroup[];
  positions: Record<string, NodePosition>;
  wires?: GHWire[];
  componentEdits?: Record<string, ComponentEditRecord>;
  deletedComponentIds?: string[];
}

function overlayKey(fileName: string): string {
  return `gh-visualiser-overlay:${fileName}`;
}

function loadOverlay(fileName: string): PersistedOverlay {
  if (typeof window === 'undefined' || !fileName) {
    return { comments: {}, groups: [], positions: {} };
  }
  try {
    const raw = localStorage.getItem(overlayKey(fileName));
    if (!raw) return { comments: {}, groups: [], positions: {} };
    const parsed = JSON.parse(raw) as Partial<PersistedOverlay>;
    return {
      comments: parsed.comments ?? {},
      groups: parsed.groups ?? [],
      positions: parsed.positions ?? {},
      wires: Array.isArray(parsed.wires) ? parsed.wires : undefined,
      componentEdits: parsed.componentEdits ?? undefined,
      deletedComponentIds: Array.isArray(parsed.deletedComponentIds)
        ? parsed.deletedComponentIds
        : undefined,
    };
  } catch {
    return { comments: {}, groups: [], positions: {} };
  }
}

function saveOverlay(fileName: string, overlay: PersistedOverlay): void {
  if (typeof window === 'undefined' || !fileName) return;
  try {
    localStorage.setItem(overlayKey(fileName), JSON.stringify(overlay));
  } catch {
    // Ignore storage quota errors
  }
}

function applyOverlayToDocument(doc: GHDocument, overlay: PersistedOverlay): GHDocument {
  const deletedSet = new Set(overlay.deletedComponentIds ?? []);
  const edits = overlay.componentEdits ?? {};
  const hasEdits = deletedSet.size > 0 || Object.keys(edits).length > 0 || overlay.wires !== undefined;
  if (!hasEdits) return doc;

  const applyParamMods = (
    params: GHParameter[],
    mods?: Record<string, Partial<Record<ParamModifierKey, boolean>>>,
  ) =>
    mods
      ? params.map((p) => {
          const pm = mods[p.instanceGuid];
          return pm ? { ...p, ...pm } : p;
        })
      : params;

  const nextComponents = doc.components
    .filter((c) => !deletedSet.has(c.instanceGuid))
    .map((c) => {
      const ed = edits[c.instanceGuid];
      if (!ed) return c;
      return {
        ...c,
        ...(ed.nickName !== undefined ? { nickName: ed.nickName } : {}),
        ...(ed.isEnabled !== undefined ? { isEnabled: ed.isEnabled } : {}),
        ...(ed.embeddedData !== undefined ? { embeddedData: ed.embeddedData } : {}),
        inputs: applyParamMods(c.inputs, ed.paramModifiers),
        outputs: applyParamMods(c.outputs, ed.paramModifiers),
      };
    });

  const baseWires = overlay.wires ?? doc.wires;
  const nextWires =
    deletedSet.size > 0
      ? baseWires.filter(
          (w) => !deletedSet.has(w.sourceComponentId) && !deletedSet.has(w.targetComponentId),
        )
      : baseWires;

  return {
    ...doc,
    components: nextComponents,
    wires: nextWires,
  };
}

interface ViewerState {
  document: GHDocument | null;
  fileName: string;
  selectedNodeId: string | null;
  selectedNodeIds: string[];
  searchQuery: string;
  searchResults: string[];
  categoryFilter: string | null;
  minimapVisible: boolean;
  sidebarOpen: boolean;
  showAuthorGroups: boolean;
  showUserGroups: boolean;
  canvasTheme: 'classic' | 'dark';
  showLabels: boolean;
  topologyOverlay: boolean;
  compareDocument: GHDocument | null;
  compareFileName: string;
  userComments: Record<string, UserComment[]>;
  userGroups: UserGroup[];
  nodePositions: Record<string, NodePosition>;
  wiresModified: boolean;
  componentEdits: Record<string, ComponentEditRecord>;
  deletedComponentIds: string[];
  groupModalOpen: boolean;
  pdfReportOpen: boolean;
  pdfCanvasImage: string | null;
  clusterPath: Array<{ name: string; doc: GHDocument }>;

  setDocument: (
    doc: GHDocument | null,
    fileName?: string,
    overrideOverlay?: {
      comments?: Record<string, UserComment[]>;
      groups?: UserGroup[];
      positions?: Record<string, NodePosition>;
    },
  ) => void;
  enterCluster: (name: string, doc: GHDocument) => void;
  exitToClusterIndex: (index: number) => void;
  selectNode: (id: string | null) => void;
  setSelectedNodeIds: (ids: string[]) => void;
  setSearchQuery: (query: string) => void;
  setCategoryFilter: (cat: string | null) => void;
  toggleMinimap: () => void;
  toggleSidebar: () => void;
  toggleAuthorGroups: () => void;
  toggleUserGroups: () => void;
  toggleCanvasTheme: () => void;
  toggleLabels: () => void;
  toggleTopologyOverlay: () => void;
  setCompareDocument: (doc: GHDocument, fileName: string) => void;
  clearCompareDocument: () => void;
  openGroupModal: () => void;
  closeGroupModal: () => void;
  openPdfReport: (canvasImage: string | null) => void;
  closePdfReport: () => void;

  setNodePosition: (id: string, pos: NodePosition) => void;
  setNodePositions: (updates: Record<string, NodePosition>) => void;
  resetNodePositions: () => void;

  connectWire: (
    sourceComponentId: string,
    sourceParamId: string,
    targetComponentId: string,
    targetParamId: string,
  ) => void;
  removeWires: (wireIds: string[]) => void;
  reconnectWire: (
    oldWireId: string,
    next: {
      sourceComponentId: string;
      sourceParamId: string;
      targetComponentId: string;
      targetParamId: string;
    },
  ) => void;
  removeComponents: (componentIds: string[]) => void;
  updateComponentEmbeddedData: (componentId: string, patch: Record<string, unknown>) => void;
  updateComponentMeta: (
    componentId: string,
    patch: { nickName?: string; isEnabled?: boolean },
  ) => void;
  toggleParamModifier: (
    componentId: string,
    paramId: string,
    isInput: boolean,
    modifier: ParamModifierKey,
  ) => void;

  addComment: (componentId: string, text: string, author?: string) => void;
  deleteComment: (componentId: string, commentId: string) => void;
  createUserGroup: (name: string, description: string, color: string, memberIds: string[]) => void;
  addMembersToUserGroup: (groupId: string, memberIds: string[]) => void;
  removeMemberFromUserGroup: (groupId: string, memberId: string) => void;
  deleteUserGroup: (groupId: string) => void;
}

function matchComponents(components: GHComponent[], query: string): string[] {
  if (!query.trim()) return [];
  const q = query.toLowerCase();
  return components
    .filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.nickName.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.subCategory.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q),
    )
    .map((c) => c.instanceGuid);
}

function buildOverlaySnapshot(s: ViewerState): PersistedOverlay {
  return {
    comments: s.userComments,
    groups: s.userGroups,
    positions: s.nodePositions,
    ...(s.wiresModified && s.document ? { wires: s.document.wires } : {}),
    ...(Object.keys(s.componentEdits).length > 0 ? { componentEdits: s.componentEdits } : {}),
    ...(s.deletedComponentIds.length > 0 ? { deletedComponentIds: s.deletedComponentIds } : {}),
  };
}

export const useViewerStore = create<ViewerState>((set, get) => {
  const mutateActiveDoc = (
    updater: (doc: GHDocument) => GHDocument | null,
    extra?: (s: ViewerState, nextDoc: GHDocument) => Partial<ViewerState>,
  ) => {
    const s = get();
    const isRoot = s.clusterPath.length === 0;
    const targetDoc = isRoot ? s.document : s.clusterPath[s.clusterPath.length - 1].doc;
    if (!targetDoc) return;
    const nextDoc = updater(targetDoc);
    if (!nextDoc) return;

    const patch: Partial<ViewerState> = isRoot
      ? { document: nextDoc }
      : {
          clusterPath: s.clusterPath.map((entry, idx) =>
            idx === s.clusterPath.length - 1 ? { ...entry, doc: nextDoc } : entry,
          ),
        };

    const extraPatch = extra ? extra(s, nextDoc) : {};
    const merged = { ...s, ...patch, ...extraPatch } as ViewerState;
    if (isRoot && s.fileName) {
      saveOverlay(s.fileName, buildOverlaySnapshot(merged));
    }
    set({ ...patch, ...extraPatch });
  };

  return {
    document: null,
    fileName: '',
    selectedNodeId: null,
    selectedNodeIds: [],
    searchQuery: '',
    searchResults: [],
    categoryFilter: null,
    minimapVisible: true,
    sidebarOpen: true,
    showAuthorGroups: true,
    showUserGroups: true,
    canvasTheme: 'classic',
    showLabels: false,
    topologyOverlay: false,
    compareDocument: null,
    compareFileName: '',
    userComments: {},
    userGroups: [],
    nodePositions: {},
    wiresModified: false,
    componentEdits: {},
    deletedComponentIds: [],
    groupModalOpen: false,
    pdfReportOpen: false,
    pdfCanvasImage: null,
    clusterPath: [],

    setDocument: (doc, fileName = '', overrideOverlay) => {
      const resolvedName = fileName || doc?.metadata.name || '';
      const overlay = overrideOverlay
        ? {
            comments: overrideOverlay.comments ?? {},
            groups: overrideOverlay.groups ?? [],
            positions: overrideOverlay.positions ?? {},
          }
        : loadOverlay(resolvedName);
      if (overrideOverlay && resolvedName) {
        saveOverlay(resolvedName, overlay);
      }
      const hydratedDoc = doc ? applyOverlayToDocument(doc, overlay) : null;
      set({
        document: hydratedDoc,
        fileName: resolvedName,
        selectedNodeId: null,
        selectedNodeIds: [],
        searchQuery: '',
        searchResults: [],
        categoryFilter: null,
        userComments: overlay.comments,
        userGroups: overlay.groups,
        nodePositions: overlay.positions,
        wiresModified: Boolean(overlay.wires),
        componentEdits: overlay.componentEdits ?? {},
        deletedComponentIds: overlay.deletedComponentIds ?? [],
        clusterPath: [],
        compareDocument: null,
        compareFileName: '',
      });
    },

    enterCluster: (name, doc) =>
      set((s) => ({
        clusterPath: [...s.clusterPath, { name, doc }],
        selectedNodeId: null,
        selectedNodeIds: [],
        searchQuery: '',
        searchResults: [],
        categoryFilter: null,
      })),

    exitToClusterIndex: (index) =>
      set((s) => ({
        clusterPath: index < 0 ? [] : s.clusterPath.slice(0, index + 1),
        selectedNodeId: null,
        selectedNodeIds: [],
        searchQuery: '',
        searchResults: [],
        categoryFilter: null,
      })),

    selectNode: (id) => set({ selectedNodeId: id }),

    setSelectedNodeIds: (ids) => set({ selectedNodeIds: ids }),

    setSearchQuery: (query) => {
      const doc = get().document;
      const results = doc ? matchComponents(doc.components, query) : [];
      set({ searchQuery: query, searchResults: results });
    },

    setCategoryFilter: (cat) => set({ categoryFilter: cat }),

    toggleMinimap: () => set((s) => ({ minimapVisible: !s.minimapVisible })),

    toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),

    toggleAuthorGroups: () => set((s) => ({ showAuthorGroups: !s.showAuthorGroups })),

    toggleUserGroups: () => set((s) => ({ showUserGroups: !s.showUserGroups })),

    toggleCanvasTheme: () =>
      set((s) => ({ canvasTheme: s.canvasTheme === 'classic' ? 'dark' : 'classic' })),

    toggleLabels: () => set((s) => ({ showLabels: !s.showLabels })),

    toggleTopologyOverlay: () => set((s) => ({ topologyOverlay: !s.topologyOverlay })),

    setCompareDocument: (doc, fileName) =>
      set({ compareDocument: doc, compareFileName: fileName, selectedNodeId: null }),

    clearCompareDocument: () => set({ compareDocument: null, compareFileName: '' }),

    openGroupModal: () => set({ groupModalOpen: true }),
    closeGroupModal: () => set({ groupModalOpen: false }),
    openPdfReport: (canvasImage) => set({ pdfReportOpen: true, pdfCanvasImage: canvasImage }),
    closePdfReport: () => set({ pdfReportOpen: false }),

    setNodePosition: (id, pos) => {
      const s = get();
      const nextPositions = { ...s.nodePositions, [id]: pos };
      saveOverlay(s.fileName, { ...buildOverlaySnapshot(s), positions: nextPositions });
      set({ nodePositions: nextPositions });
    },

    setNodePositions: (updates) => {
      const s = get();
      const nextPositions = { ...s.nodePositions, ...updates };
      saveOverlay(s.fileName, { ...buildOverlaySnapshot(s), positions: nextPositions });
      set({ nodePositions: nextPositions });
    },

    resetNodePositions: () => {
      const s = get();
      saveOverlay(s.fileName, { ...buildOverlaySnapshot(s), positions: {} });
      set({ nodePositions: {} });
    },

    connectWire: (sourceComponentId, sourceParamId, targetComponentId, targetParamId) => {
      if (!sourceComponentId || !targetComponentId || !sourceParamId || !targetParamId) return;
      if (sourceComponentId === targetComponentId) return;
      mutateActiveDoc(
        (doc) => {
          const exists = doc.wires.some(
            (w) =>
              w.sourceComponentId === sourceComponentId &&
              w.sourceParamId === sourceParamId &&
              w.targetComponentId === targetComponentId &&
              w.targetParamId === targetParamId,
          );
          if (exists) return null;
          return {
            ...doc,
            wires: [
              ...doc.wires,
              {
                id: `${sourceParamId}->${targetParamId}`,
                sourceComponentId,
                sourceParamId,
                targetComponentId,
                targetParamId,
              },
            ],
          };
        },
        (s) => (s.clusterPath.length === 0 ? { wiresModified: true } : {}),
      );
    },

    removeWires: (wireIds) => {
      if (wireIds.length === 0) return;
      const removeSet = new Set(wireIds);
      mutateActiveDoc(
        (doc) => ({
          ...doc,
          wires: doc.wires.filter((w) => !removeSet.has(w.id)),
        }),
        (s) => (s.clusterPath.length === 0 ? { wiresModified: true } : {}),
      );
    },

    reconnectWire: (oldWireId, next) => {
      if (next.sourceComponentId === next.targetComponentId) return;
      mutateActiveDoc(
        (doc) => {
          const filtered = doc.wires.filter((w) => w.id !== oldWireId);
          const newId = `${next.sourceParamId}->${next.targetParamId}`;
          const dup = filtered.some((w) => w.id === newId);
          return {
            ...doc,
            wires: dup ? filtered : [...filtered, { id: newId, ...next }],
          };
        },
        (s) => (s.clusterPath.length === 0 ? { wiresModified: true } : {}),
      );
    },

    removeComponents: (componentIds) => {
      if (componentIds.length === 0) return;
      const removeSet = new Set(componentIds);
      mutateActiveDoc(
        (doc) => ({
          ...doc,
          components: doc.components.filter((c) => !removeSet.has(c.instanceGuid)),
          wires: doc.wires.filter(
            (w) => !removeSet.has(w.sourceComponentId) && !removeSet.has(w.targetComponentId),
          ),
        }),
        (s) => ({
          ...(s.selectedNodeId && removeSet.has(s.selectedNodeId) ? { selectedNodeId: null } : {}),
          selectedNodeIds: s.selectedNodeIds.filter((id) => !removeSet.has(id)),
          ...(s.clusterPath.length === 0
            ? {
                deletedComponentIds: Array.from(
                  new Set([...s.deletedComponentIds, ...componentIds]),
                ),
                wiresModified: true,
              }
            : {}),
        }),
      );
    },

    updateComponentEmbeddedData: (componentId, patch) => {
      let nextEmbedded: Record<string, unknown> | undefined;
      mutateActiveDoc(
        (doc) => ({
          ...doc,
          components: doc.components.map((c) => {
            if (c.instanceGuid !== componentId) return c;
            nextEmbedded = { ...(c.embeddedData ?? {}), ...patch };
            return { ...c, embeddedData: nextEmbedded };
          }),
        }),
        (s) =>
          s.clusterPath.length === 0 && nextEmbedded
            ? {
                componentEdits: {
                  ...s.componentEdits,
                  [componentId]: {
                    ...s.componentEdits[componentId],
                    embeddedData: nextEmbedded,
                  },
                },
              }
            : {},
      );
    },

    updateComponentMeta: (componentId, patch) => {
      mutateActiveDoc(
        (doc) => ({
          ...doc,
          components: doc.components.map((c) =>
            c.instanceGuid === componentId ? { ...c, ...patch } : c,
          ),
        }),
        (s) =>
          s.clusterPath.length === 0
            ? {
                componentEdits: {
                  ...s.componentEdits,
                  [componentId]: {
                    ...s.componentEdits[componentId],
                    ...patch,
                  },
                },
              }
            : {},
      );
    },

    toggleParamModifier: (componentId, paramId, isInput, modifier) => {
      let nextParamMods: Partial<Record<ParamModifierKey, boolean>> | undefined;
      mutateActiveDoc(
        (doc) => ({
          ...doc,
          components: doc.components.map((c) => {
            if (c.instanceGuid !== componentId) return c;
            const mapParams = (params: GHParameter[]) =>
              params.map((p) => {
                if (p.instanceGuid !== paramId) return p;
                const nextVal = !Boolean(p[modifier]);
                const nextParam: GHParameter = {
                  ...p,
                  [modifier]: nextVal,
                  ...(modifier === 'flatten' && nextVal ? { graft: false } : {}),
                  ...(modifier === 'graft' && nextVal ? { flatten: false } : {}),
                };
                nextParamMods = {
                  flatten: nextParam.flatten,
                  graft: nextParam.graft,
                  simplify: nextParam.simplify,
                  reverse: nextParam.reverse,
                };
                return nextParam;
              });
            return {
              ...c,
              inputs: isInput ? mapParams(c.inputs) : c.inputs,
              outputs: isInput ? c.outputs : mapParams(c.outputs),
            };
          }),
        }),
        (s) => {
          if (s.clusterPath.length !== 0 || !nextParamMods) return {};
          const prevCompEdit = s.componentEdits[componentId] ?? {};
          return {
            componentEdits: {
              ...s.componentEdits,
              [componentId]: {
                ...prevCompEdit,
                paramModifiers: {
                  ...(prevCompEdit.paramModifiers ?? {}),
                  [paramId]: nextParamMods,
                },
              },
            },
          };
        },
      );
    },

    addComment: (componentId, text, author = 'Reviewer') => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const s = get();
      const existing = s.userComments[componentId] ?? [];
      const nextComments: Record<string, UserComment[]> = {
        ...s.userComments,
        [componentId]: [
          ...existing,
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            componentId,
            text: trimmed,
            author,
            createdAt: new Date().toISOString(),
          },
        ],
      };
      saveOverlay(s.fileName, { ...buildOverlaySnapshot(s), comments: nextComments });
      set({ userComments: nextComments });
    },

    deleteComment: (componentId, commentId) => {
      const s = get();
      const filtered = (s.userComments[componentId] ?? []).filter((c) => c.id !== commentId);
      const nextComments = { ...s.userComments };
      if (filtered.length === 0) {
        delete nextComments[componentId];
      } else {
        nextComments[componentId] = filtered;
      }
      saveOverlay(s.fileName, { ...buildOverlaySnapshot(s), comments: nextComments });
      set({ userComments: nextComments });
    },

    createUserGroup: (name, description, color, memberIds) => {
      if (!name.trim() || memberIds.length === 0) return;
      const s = get();
      const nextGroups: UserGroup[] = [
        ...s.userGroups,
        {
          id: `ug-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: name.trim(),
          description: description.trim(),
          color,
          memberIds: Array.from(new Set(memberIds)),
          createdAt: new Date().toISOString(),
        },
      ];
      saveOverlay(s.fileName, { ...buildOverlaySnapshot(s), groups: nextGroups });
      set({ userGroups: nextGroups });
    },

    addMembersToUserGroup: (groupId, memberIds) => {
      if (memberIds.length === 0) return;
      const s = get();
      const nextGroups = s.userGroups.map((g) =>
        g.id === groupId
          ? { ...g, memberIds: Array.from(new Set([...g.memberIds, ...memberIds])) }
          : g,
      );
      saveOverlay(s.fileName, { ...buildOverlaySnapshot(s), groups: nextGroups });
      set({ userGroups: nextGroups });
    },

    removeMemberFromUserGroup: (groupId, memberId) => {
      const s = get();
      const nextGroups = s.userGroups
        .map((g) =>
          g.id === groupId
            ? { ...g, memberIds: g.memberIds.filter((id) => id !== memberId) }
            : g,
        )
        .filter((g) => g.memberIds.length > 0);
      saveOverlay(s.fileName, { ...buildOverlaySnapshot(s), groups: nextGroups });
      set({ userGroups: nextGroups });
    },

    deleteUserGroup: (groupId) => {
      const s = get();
      const nextGroups = s.userGroups.filter((g) => g.id !== groupId);
      saveOverlay(s.fileName, { ...buildOverlaySnapshot(s), groups: nextGroups });
      set({ userGroups: nextGroups });
    },
  };
});
