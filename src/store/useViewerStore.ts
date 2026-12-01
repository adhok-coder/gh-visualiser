'use client';

import { create } from 'zustand';
import type { GHDocument, GHComponent } from '@/lib/types/gh-schema';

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

interface PersistedOverlay {
  comments: Record<string, UserComment[]>;
  groups: UserGroup[];
  positions: Record<string, NodePosition>;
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
    // ignore storage quota errors
  }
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
  groupModalOpen: boolean;
  pdfReportOpen: boolean;
  pdfCanvasImage: string | null;
  clusterPath: Array<{ name: string; doc: GHDocument }>;

  setDocument: (
    doc: GHDocument | null,
    fileName?: string,
    overrideOverlay?: Partial<PersistedOverlay>,
  ) => void;
  enterCluster: (name: string, doc: GHDocument) => void;
  exitToClusterIndex: (index: number) => void;
  selectNode: (id: string | null) => void;
  setSelectedNodeIds: (ids: string[]) => void;
  setSearchQuery: (query: string) => void;
  setCategoryFilter: (cat: string | null) => void;
  toggleMinimap: () => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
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

export const useViewerStore = create<ViewerState>((set, get) => ({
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
    set({
      document: doc,
      fileName: resolvedName,
      selectedNodeId: null,
      selectedNodeIds: [],
      searchQuery: '',
      searchResults: [],
      categoryFilter: null,
      userComments: overlay.comments,
      userGroups: overlay.groups,
      nodePositions: overlay.positions,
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

  toggleMinimap: () =>
    set((s) => ({
      minimapVisible: !s.minimapVisible,
      sidebarOpen: !s.minimapVisible ? true : s.sidebarOpen,
    })),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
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
    const { userComments, userGroups, nodePositions, fileName } = get();
    const nextPositions = { ...nodePositions, [id]: pos };
    saveOverlay(fileName, { comments: userComments, groups: userGroups, positions: nextPositions });
    set({ nodePositions: nextPositions });
  },

  setNodePositions: (updates) => {
    const { userComments, userGroups, nodePositions, fileName } = get();
    const nextPositions = { ...nodePositions, ...updates };
    saveOverlay(fileName, { comments: userComments, groups: userGroups, positions: nextPositions });
    set({ nodePositions: nextPositions });
  },

  resetNodePositions: () => {
    const { userComments, userGroups, fileName } = get();
    saveOverlay(fileName, { comments: userComments, groups: userGroups, positions: {} });
    set({ nodePositions: {} });
  },

  connectWire: (sourceComponentId, sourceParamId, targetComponentId, targetParamId) => {
    if (!sourceComponentId || !targetComponentId || !sourceParamId || !targetParamId) return;
    if (sourceComponentId === targetComponentId) return;
    const { document, clusterPath } = get();
    const targetDoc =
      clusterPath.length > 0 ? clusterPath[clusterPath.length - 1].doc : document;
    if (!targetDoc) return;
    const exists = targetDoc.wires.some(
      (w) =>
        w.sourceComponentId === sourceComponentId &&
        w.sourceParamId === sourceParamId &&
        w.targetComponentId === targetComponentId &&
        w.targetParamId === targetParamId,
    );
    if (exists) return;

    const newWire = {
      id: `${sourceParamId}->${targetParamId}`,
      sourceComponentId,
      sourceParamId,
      targetComponentId,
      targetParamId,
    };
    const nextDoc: GHDocument = {
      ...targetDoc,
      wires: [...targetDoc.wires, newWire],
    };
    if (clusterPath.length > 0) {
      const nextStack = clusterPath.map((entry, idx) =>
        idx === clusterPath.length - 1 ? { ...entry, doc: nextDoc } : entry,
      );
      set({ clusterPath: nextStack });
    } else {
      set({ document: nextDoc });
    }
  },

  removeWires: (wireIds) => {
    if (wireIds.length === 0) return;
    const { document, clusterPath } = get();
    const targetDoc =
      clusterPath.length > 0 ? clusterPath[clusterPath.length - 1].doc : document;
    if (!targetDoc) return;
    const removeSet = new Set(wireIds);
    const nextDoc: GHDocument = {
      ...targetDoc,
      wires: targetDoc.wires.filter((w) => !removeSet.has(w.id)),
    };
    if (clusterPath.length > 0) {
      const nextStack = clusterPath.map((entry, idx) =>
        idx === clusterPath.length - 1 ? { ...entry, doc: nextDoc } : entry,
      );
      set({ clusterPath: nextStack });
    } else {
      set({ document: nextDoc });
    }
  },

  addComment: (componentId, text, author = 'Reviewer') => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const { userComments, userGroups, nodePositions, fileName } = get();
    const existing = userComments[componentId] ?? [];
    const nextComments: Record<string, UserComment[]> = {
      ...userComments,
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
    saveOverlay(fileName, { comments: nextComments, groups: userGroups, positions: nodePositions });
    set({ userComments: nextComments });
  },

  deleteComment: (componentId, commentId) => {
    const { userComments, userGroups, nodePositions, fileName } = get();
    const filtered = (userComments[componentId] ?? []).filter((c) => c.id !== commentId);
    const nextComments = { ...userComments };
    if (filtered.length === 0) {
      delete nextComments[componentId];
    } else {
      nextComments[componentId] = filtered;
    }
    saveOverlay(fileName, { comments: nextComments, groups: userGroups, positions: nodePositions });
    set({ userComments: nextComments });
  },

  createUserGroup: (name, description, color, memberIds) => {
    if (!name.trim() || memberIds.length === 0) return;
    const { userComments, userGroups, nodePositions, fileName } = get();
    const nextGroups: UserGroup[] = [
      ...userGroups,
      {
        id: `ug-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: name.trim(),
        description: description.trim(),
        color,
        memberIds: Array.from(new Set(memberIds)),
        createdAt: new Date().toISOString(),
      },
    ];
    saveOverlay(fileName, { comments: userComments, groups: nextGroups, positions: nodePositions });
    set({ userGroups: nextGroups });
  },

  addMembersToUserGroup: (groupId, memberIds) => {
    if (memberIds.length === 0) return;
    const { userComments, userGroups, nodePositions, fileName } = get();
    const nextGroups = userGroups.map((g) =>
      g.id === groupId
        ? { ...g, memberIds: Array.from(new Set([...g.memberIds, ...memberIds])) }
        : g,
    );
    saveOverlay(fileName, { comments: userComments, groups: nextGroups, positions: nodePositions });
    set({ userGroups: nextGroups });
  },

  removeMemberFromUserGroup: (groupId, memberId) => {
    const { userComments, userGroups, nodePositions, fileName } = get();
    const nextGroups = userGroups
      .map((g) =>
        g.id === groupId
          ? { ...g, memberIds: g.memberIds.filter((id) => id !== memberId) }
          : g,
      )
      .filter((g) => g.memberIds.length > 0);
    saveOverlay(fileName, { comments: userComments, groups: nextGroups, positions: nodePositions });
    set({ userGroups: nextGroups });
  },

  deleteUserGroup: (groupId) => {
    const { userComments, userGroups, nodePositions, fileName } = get();
    const nextGroups = userGroups.filter((g) => g.id !== groupId);
    saveOverlay(fileName, { comments: userComments, groups: nextGroups, positions: nodePositions });
    set({ userGroups: nextGroups });
  },
}));
