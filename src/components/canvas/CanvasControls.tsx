'use client';

import { useRef, useState } from 'react';
import { getNodesBounds, getViewportForBounds, useReactFlow } from '@xyflow/react';
import { toPng } from 'html-to-image';
import {
  Search,
  Maximize2,
  Map as MapIcon,
  Layers,
  FolderPlus,
  Download,
  Copy,
  Check,
  X,
  Tag,
  Sun,
  Moon,
  RotateCcw,
  Image as ImageIcon,
  Printer,
  Share2,
  Activity,
  GitCompareArrows,
  Link2,
  ClipboardPaste,
} from 'lucide-react';
import { useViewerStore } from '@/store/useViewerStore';
import { buildAIExportJson } from '@/lib/analysis/ai-export';
import { buildAnnotatedBundle } from '@/lib/analysis/bundle';
import { parseGHFile, parseGHXFile } from '@/lib/parser';
import { isGrasshopperXmlClipboard, serializeDocumentToGhx } from '@/lib/parser/ghx-clipboard';
import { sanitizeDownloadName } from '@/lib/security/sanitize';
import type { GHDocument } from '@/lib/types/gh-schema';

interface CanvasControlsProps {
  document: GHDocument;
}

const GROUP_COLORS = [
  { label: 'Green', value: 'rgba(74, 222, 128, 0.20)' },
  { label: 'Blue', value: 'rgba(96, 165, 250, 0.20)' },
  { label: 'Amber', value: 'rgba(251, 191, 36, 0.22)' },
  { label: 'Purple', value: 'rgba(192, 132, 252, 0.20)' },
  { label: 'Rose', value: 'rgba(251, 113, 133, 0.20)' },
];

export function CanvasControls({ document }: CanvasControlsProps) {
  const { fitView, setCenter, getNode, getNodes } = useReactFlow();
  const {
    searchQuery,
    searchResults,
    setSearchQuery,
    categoryFilter,
    setCategoryFilter,
    minimapVisible,
    toggleMinimap,
    showAuthorGroups,
    toggleAuthorGroups,
    showUserGroups,
    toggleUserGroups,
    canvasTheme,
    toggleCanvasTheme,
    showLabels,
    toggleLabels,
    topologyOverlay,
    toggleTopologyOverlay,
    compareDocument,
    compareFileName,
    setCompareDocument,
    clearCompareDocument,
    selectedNodeId,
    selectedNodeIds,
    createUserGroup,
    addMembersToUserGroup,
    userComments,
    userGroups,
    nodePositions,
    fileName,
    resetNodePositions,
    groupModalOpen,
    openGroupModal,
    closeGroupModal,
    openPdfReport,
    selectNode,
  } = useViewerStore();

  const [matchCursor, setMatchCursor] = useState(0);
  const [groupMode, setGroupMode] = useState<'new' | 'existing'>('new');
  const [existingGroupId, setExistingGroupId] = useState('');
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [groupColor, setGroupColor] = useState(GROUP_COLORS[0].value);
  const [copiedJson, setCopiedJson] = useState(false);
  const [copiedGhx, setCopiedGhx] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pasteStatus, setPasteStatus] = useState<'idle' | 'error'>('idle');
  const [shareState, setShareState] = useState<'idle' | 'saving' | 'copied'>('idle');
  const [shareConfirmOpen, setShareConfirmOpen] = useState(false);
  const [lastShare, setLastShare] = useState<{
    url: string;
    slug: string;
    deleteToken: string;
    expiresAt: string;
  } | null>(null);
  const compareInputRef = useRef<HTMLInputElement>(null);

  const handleCompareFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const parsed = file.name.toLowerCase().endsWith('.ghx')
        ? parseGHXFile(new TextDecoder().decode(buf))
        : parseGHFile(buf);
      setCompareDocument(parsed, file.name);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to parse comparison file.');
    }
  };

  const effectiveSelectedIds =
    selectedNodeIds.length > 0
      ? selectedNodeIds
      : selectedNodeId
        ? [selectedNodeId]
        : [];

  const handleOpenGroupDialog = () => {
    if (effectiveSelectedIds.length === 0) return;
    setGroupMode('new');
    setExistingGroupId(userGroups[0]?.id ?? '');
    openGroupModal();
  };

  const categories = Array.from(new Set(document.components.map((c) => c.category))).sort();
  const hasMovedNodes = Object.keys(nodePositions).length > 0;

  const jumpToNextMatch = () => {
    if (searchResults.length === 0) return;
    const idx = matchCursor % searchResults.length;
    const targetId = searchResults[idx];
    const node = getNode(targetId);
    if (node) {
      setCenter(node.position.x + 50, node.position.y + 25, { zoom: 1.25, duration: 350 });
      selectNode(targetId);
    }
    setMatchCursor((idx + 1) % searchResults.length);
  };

  const handleDownloadJson = () => {
    const payload = buildAIExportJson(document, userComments, userGroups);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement('a');
    a.href = url;
    a.download = `${sanitizeDownloadName(document.metadata.name || 'definition')}.ai-graph.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyJson = async () => {
    const payload = buildAIExportJson(document, userComments, userGroups);
    await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2000);
  };

  const handleDownloadBundle = () => {
    const bundle = buildAnnotatedBundle(
      document,
      fileName || document.metadata.name || 'definition.gh',
      userComments,
      userGroups,
      nodePositions,
    );
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement('a');
    a.href = url;
    const base = sanitizeDownloadName(fileName || document.metadata.name || 'definition');
    a.download = `${base}.ghvis.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmShareLink = async () => {
    if (shareState === 'saving') return;
    setShareState('saving');
    try {
      const bundle = buildAnnotatedBundle(
        document,
        fileName || document.metadata.name || 'definition.gh',
        userComments,
        userGroups,
        nodePositions,
      );
      const res = await fetch('/api/shares', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bundle }),
      });
      const data = (await res.json()) as {
        slug?: string;
        url?: string;
        expiresAt?: string;
        deleteToken?: string;
        error?: string;
      };
      if (!res.ok || !data.url || !data.slug) {
        throw new Error(data.error || 'Could not create share link.');
      }
      const fullUrl = `${window.location.origin}${data.url}`;
      await navigator.clipboard.writeText(fullUrl).catch(() => {});
      setLastShare({
        url: fullUrl,
        slug: data.slug,
        deleteToken: data.deleteToken ?? '',
        expiresAt: data.expiresAt ?? '',
      });
      setShareState('copied');
      setTimeout(() => setShareState('idle'), 3000);
    } catch (err) {
      setShareState('idle');
      alert(err instanceof Error ? err.message : 'Failed to create share link.');
    }
  };

  const handleRevokeShareLink = async () => {
    if (!lastShare?.slug || !lastShare.deleteToken) return;
    try {
      const res = await fetch(`/api/shares/${encodeURIComponent(lastShare.slug)}`, {
        method: 'DELETE',
        headers: { 'x-delete-token': lastShare.deleteToken },
      });
      if (!res.ok) throw new Error('Failed to revoke share link.');
      setLastShare(null);
      setShareConfirmOpen(false);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not revoke link.');
    }
  };

  const captureCanvasPngDataUrl = async (): Promise<string | null> => {
    const viewportEl = window.document.querySelector('.react-flow__viewport') as HTMLElement | null;
    if (!viewportEl) return null;

    const nodes = getNodes();
    const bounds =
      nodes.length > 0 ? getNodesBounds(nodes) : { x: 0, y: 0, width: 1400, height: 900 };
    const pad = 80;
    const rawW = Math.max(800, bounds.width + pad * 2);
    const rawH = Math.max(500, bounds.height + pad * 2);
    const scale = Math.min(2.5, Math.max(1.2, 3200 / Math.max(rawW, rawH)));
    const imageWidth = Math.min(4800, Math.round(rawW * scale));
    const imageHeight = Math.min(3600, Math.round(rawH * scale));
    const viewport = getViewportForBounds(bounds, imageWidth, imageHeight, 0.2, 3, 0.06);

    return toPng(viewportEl, {
      backgroundColor: canvasTheme === 'classic' ? '#dbd6ca' : '#141414',
      width: imageWidth,
      height: imageHeight,
      pixelRatio: 2,
      style: {
        width: `${imageWidth}px`,
        height: `${imageHeight}px`,
        transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
      },
    });
  };

  const handleExportPng = async () => {
    if (exportingPng) return;
    setExportingPng(true);
    try {
      const dataUrl = await captureCanvasPngDataUrl();
      if (!dataUrl) return;
      const a = window.document.createElement('a');
      a.href = dataUrl;
      const base = sanitizeDownloadName(fileName || document.metadata.name || 'definition');
      a.download = `${base}.png`;
      a.click();
    } catch (err) {
      console.error('PNG export failed:', err);
    } finally {
      setExportingPng(false);
    }
  };

  const handleExportPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      let dataUrl: string | null = null;
      try {
        dataUrl = await captureCanvasPngDataUrl();
      } catch {
        dataUrl = null;
      }
      openPdfReport(dataUrl);
      setTimeout(() => {
        window.print();
      }, 220);
    } finally {
      setExportingPdf(false);
    }
  };

  const handleSubmitGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (effectiveSelectedIds.length === 0) return;

    if (groupMode === 'existing') {
      const targetGroupId = existingGroupId || userGroups[0]?.id;
      if (targetGroupId) addMembersToUserGroup(targetGroupId, effectiveSelectedIds);
      closeGroupModal();
      return;
    }

    if (!groupName.trim()) return;
    createUserGroup(groupName, groupDesc, groupColor, effectiveSelectedIds);
    setGroupName('');
    setGroupDesc('');
    closeGroupModal();
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 px-4 py-2 bg-surface/60 border-t border-border/70 gh-no-export">
        {/* Search */}
        <div className="flex items-center bg-background/80 border border-border rounded-md px-2.5 py-1 gap-2">
          <Search className="w-3.5 h-3.5 text-muted shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setMatchCursor(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') jumpToNextMatch();
            }}
            placeholder="Search components..."
            className="bg-transparent text-xs text-foreground placeholder:text-muted focus:outline-none w-36"
          />
          {searchQuery && (
            <>
              <button
                onClick={jumpToNextMatch}
                className="text-[11px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 hover:bg-amber-500/30"
                title="Jump to match (Enter)"
              >
                {searchResults.length} found
              </button>
              <button
                onClick={() => setSearchQuery('')}
                className="text-muted hover:text-foreground"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>

        {/* Category Filter */}
        <select
          value={categoryFilter ?? ''}
          onChange={(e) => setCategoryFilter(e.target.value || null)}
          className="bg-background/80 border border-border rounded-md px-2.5 py-1 text-xs text-foreground focus:outline-none"
          title="Filter by category"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <div className="h-4 w-px bg-border hidden sm:block" />

        {/* View toggles */}
        <div className="flex flex-wrap items-center gap-1">
          <button
            onClick={() => fitView({ padding: 0.15, duration: 350 })}
            className="px-2 py-1 rounded-md hover:bg-surface-hover text-muted hover:text-foreground transition-colors text-[11px] flex items-center gap-1"
            title="Zoom Extents (Fit All)"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Fit</span>
          </button>
          <button
            onClick={toggleMinimap}
            className={`px-2 py-1 rounded-md transition-colors text-[11px] flex items-center gap-1 ${
              minimapVisible ? 'bg-accent/15 text-accent' : 'text-muted hover:text-foreground hover:bg-surface-hover'
            }`}
            title="Toggle Minimap in sidebar"
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Minimap</span>
          </button>
          <button
            onClick={toggleLabels}
            className={`px-2 py-1 rounded-md text-[11px] flex items-center gap-1 transition-colors ${
              showLabels ? 'bg-accent/15 text-accent' : 'text-muted hover:text-foreground hover:bg-surface-hover'
            }`}
            title="Show Bifocals-style component names above capsules"
          >
            <Tag className="w-3 h-3" />
            Labels
          </button>
          <button
            onClick={toggleTopologyOverlay}
            className={`px-2 py-1 rounded-md text-[11px] flex items-center gap-1 transition-colors ${
              topologyOverlay ? 'bg-sky-500/20 text-sky-300' : 'text-muted hover:text-foreground hover:bg-surface-hover'
            }`}
            title="Highlight Critical Path, Hubs, and Unused/Orphan nodes"
          >
            <Activity className="w-3 h-3" />
            Topology
          </button>
          <input
            ref={compareInputRef}
            type="file"
            accept=".gh,.ghx"
            className="hidden"
            onChange={handleCompareFile}
          />
          {compareDocument ? (
            <div className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] bg-amber-500/20 text-amber-300 border border-amber-500/30">
              <GitCompareArrows className="w-3 h-3" />
              <span className="max-w-[100px] truncate">vs {compareFileName}</span>
              <button
                onClick={clearCompareDocument}
                className="hover:text-white"
                title="Exit Diff Mode"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => compareInputRef.current?.click()}
              className="px-2 py-1 rounded-md text-[11px] flex items-center gap-1 text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
              title="Compare against another .gh or .ghx version (Diff Mode)"
            >
              <GitCompareArrows className="w-3 h-3" />
              Diff
            </button>
          )}
          <button
            onClick={toggleCanvasTheme}
            className="px-2 py-1 rounded-md text-[11px] flex items-center gap-1 text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
            title="Switch between Grasshopper Classic and Dark canvas"
          >
            {canvasTheme === 'classic' ? (
              <>
                <Sun className="w-3 h-3 text-amber-300" />
                GH Classic
              </>
            ) : (
              <>
                <Moon className="w-3 h-3" />
                Dark
              </>
            )}
          </button>
          <button
            onClick={toggleAuthorGroups}
            className={`px-2 py-1 rounded-md text-[11px] flex items-center gap-1 transition-colors ${
              showAuthorGroups ? 'bg-white/10 text-foreground' : 'text-muted hover:text-foreground hover:bg-surface-hover'
            }`}
            title="Toggle original Grasshopper groups"
          >
            <Layers className="w-3 h-3" />
            Author Groups
          </button>
          <button
            onClick={toggleUserGroups}
            className={`px-2 py-1 rounded-md text-[11px] flex items-center gap-1 transition-colors ${
              showUserGroups ? 'bg-accent/15 text-accent' : 'text-muted hover:text-foreground hover:bg-surface-hover'
            }`}
            title="Toggle your semantic understanding groups"
          >
            User Groups
          </button>
          {hasMovedNodes && (
            <button
              onClick={resetNodePositions}
              className="px-2 py-1 rounded-md text-[11px] flex items-center gap-1 text-amber-300 hover:bg-amber-500/15 transition-colors"
              title="Reset moved components back to original .gh positions"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Layout
            </button>
          )}
        </div>

        <div className="h-4 w-px bg-border hidden sm:block" />

        {/* Group Selected button */}
        <button
          onClick={handleOpenGroupDialog}
          disabled={effectiveSelectedIds.length === 0}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
            effectiveSelectedIds.length > 0
              ? 'bg-accent text-background hover:bg-accent-muted cursor-pointer'
              : 'bg-background/60 border border-border text-muted opacity-65 cursor-not-allowed'
          }`}
          title={
            effectiveSelectedIds.length > 0
              ? 'Group selected components (Ctrl+G)'
              : 'Select one or more components first (Left-drag box or Shift+Click)'
          }
        >
          <FolderPlus className="w-3.5 h-3.5" />
          {effectiveSelectedIds.length > 0
            ? `Group (${effectiveSelectedIds.length})`
            : 'Group'}
        </button>

        {/* Export & Share */}
        <div className="flex items-center gap-1 ml-auto gh-no-export">
          <button
            onClick={() => setShareConfirmOpen(true)}
            disabled={shareState === 'saving'}
            className="px-2.5 py-1 rounded-md text-[11px] flex items-center gap-1 bg-accent/15 text-accent hover:bg-accent/25 border border-accent/30 transition-colors font-semibold disabled:opacity-50"
            title="Publish to cloud and copy shareable permalink"
          >
            {shareState === 'copied' ? (
              <Check className="w-3 h-3" />
            ) : (
              <Link2 className="w-3 h-3" />
            )}
            {shareState === 'saving'
              ? 'Sharing...'
              : shareState === 'copied'
                ? 'Link Copied!'
                : 'Share Link'}
          </button>
          <button
            onClick={handleDownloadBundle}
            className="px-2 py-1 rounded-md text-[11px] flex items-center gap-1 text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
            title="Save portable annotated file (.ghvis.json) to share offline"
          >
            <Share2 className="w-3 h-3" />
            Bundle
          </button>
          <button
            onClick={handleExportPng}
            disabled={exportingPng}
            className="px-2 py-1 rounded-md text-[11px] flex items-center gap-1 text-muted hover:text-foreground hover:bg-surface-hover transition-colors disabled:opacity-60"
            title="Download crisp full-resolution PNG snapshot of the canvas"
          >
            <ImageIcon className="w-3 h-3" />
            {exportingPng ? 'Exporting…' : 'PNG'}
          </button>
          <button
            onClick={handleExportPdf}
            disabled={exportingPdf}
            className="px-2 py-1 rounded-md text-[11px] flex items-center gap-1 text-muted hover:text-foreground hover:bg-surface-hover transition-colors disabled:opacity-60"
            title="Preview and Print / Save PDF documentation report"
          >
            <Printer className="w-3 h-3" />
            {exportingPdf ? 'Preparing…' : 'PDF'}
          </button>
          <button
            onClick={async () => {
              try {
                const xml = serializeDocumentToGhx(document, {
                  selectedIds: selectedNodeIds,
                  nodePositions,
                });
                await navigator.clipboard.writeText(xml);
                setCopiedGhx(true);
                setTimeout(() => setCopiedGhx(false), 1800);
              } catch {
                // Ignore clipboard permission errors
              }
            }}
            className="px-2 py-1 rounded-md text-[11px] flex items-center gap-1 text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
            title={
              selectedNodeIds.length > 0
                ? `Copy ${selectedNodeIds.length} selected component(s) for Grasshopper (Ctrl+V in Rhino/GH)`
                : 'Copy canvas as Grasshopper XML (Ctrl+V in Rhino/GH)'
            }
          >
            {copiedGhx ? <Check className="w-3 h-3 text-accent" /> : <Copy className="w-3 h-3" />}
            {copiedGhx ? 'Copied GH' : 'Copy GH'}
          </button>
          <button
            onClick={async () => {
              try {
                const text = await navigator.clipboard.readText();
                if (!isGrasshopperXmlClipboard(text)) {
                  setPasteStatus('error');
                  setTimeout(() => setPasteStatus('idle'), 2000);
                  return;
                }
                const pasted = parseGHXFile(text);
                useViewerStore.getState().setDocument(pasted, 'clipboard.ghx');
              } catch {
                setPasteStatus('error');
                setTimeout(() => setPasteStatus('idle'), 2000);
              }
            }}
            className={`px-2 py-1 rounded-md text-[11px] flex items-center gap-1 transition-colors ${
              pasteStatus === 'error'
                ? 'bg-red-500/15 text-red-400'
                : 'text-muted hover:text-foreground hover:bg-surface-hover'
            }`}
            title="Paste Grasshopper XML copied with Ctrl+C from Rhino/Grasshopper"
          >
            <ClipboardPaste className="w-3 h-3" />
            {pasteStatus === 'error' ? 'No GH XML' : 'Paste GH'}
          </button>
          <button
            onClick={handleCopyJson}
            className="px-2 py-1 rounded-md text-[11px] flex items-center gap-1 text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
            title="Copy structured JSON for AI agents"
          >
            {copiedJson ? <Check className="w-3 h-3 text-accent" /> : <Copy className="w-3 h-3" />}
            {copiedJson ? 'Copied' : 'AI JSON'}
          </button>
          <button
            onClick={handleDownloadJson}
            className="p-1 rounded-md text-[11px] text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
            title="Download structured AI JSON graph"
          >
            <Download className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Create / Add to Semantic Group Modal */}
      {groupModalOpen && effectiveSelectedIds.length > 0 && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitGroup}
            className="bg-surface border border-border rounded-xl p-5 w-full max-w-md space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                Group {effectiveSelectedIds.length} Component{effectiveSelectedIds.length > 1 ? 's' : ''}
              </h3>
              <button
                type="button"
                onClick={closeGroupModal}
                className="text-muted hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {userGroups.length > 0 && (
              <div className="flex gap-1 p-1 rounded-lg bg-background border border-border text-xs">
                <button
                  type="button"
                  onClick={() => setGroupMode('new')}
                  className={`flex-1 py-1.5 rounded-md font-medium transition-colors ${
                    groupMode === 'new' ? 'bg-accent text-background' : 'text-muted hover:text-foreground'
                  }`}
                >
                  New Group
                </button>
                <button
                  type="button"
                  onClick={() => setGroupMode('existing')}
                  className={`flex-1 py-1.5 rounded-md font-medium transition-colors ${
                    groupMode === 'existing' ? 'bg-accent text-background' : 'text-muted hover:text-foreground'
                  }`}
                >
                  Add to Existing
                </button>
              </div>
            )}

            {groupMode === 'existing' ? (
              <div className="space-y-1.5">
                <label className="text-xs text-muted">Choose Group</label>
                <select
                  value={existingGroupId || userGroups[0]?.id || ''}
                  onChange={(e) => setExistingGroupId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border text-sm focus:outline-none focus:border-accent"
                >
                  {userGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.memberIds.length} nodes)
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <label className="text-xs text-muted">Group Name</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="e.g., Facade Panel Subdivision"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-sm focus:outline-none focus:border-accent"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-muted">Your Understanding / Notes</label>
                  <textarea
                    rows={2}
                    value={groupDesc}
                    onChange={(e) => setGroupDesc(e.target.value)}
                    placeholder="Explain what this section of the definition does..."
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-sm focus:outline-none focus:border-accent resize-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-muted">Tint Color</label>
                  <div className="flex gap-2">
                    {GROUP_COLORS.map((c) => (
                      <button
                        key={c.label}
                        type="button"
                        onClick={() => setGroupColor(c.value)}
                        style={{ backgroundColor: c.value }}
                        className={`w-7 h-7 rounded-lg border-2 ${
                          groupColor === c.value ? 'border-accent' : 'border-border'
                        }`}
                        title={c.label}
                      />
                    ))}
                  </div>
                </div>
              </>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeGroupModal}
                className="px-3 py-1.5 rounded-lg text-xs border border-border hover:bg-surface-hover"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-accent text-background hover:bg-accent-muted"
              >
                {groupMode === 'existing' ? 'Add to Group' : 'Create Group'}
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Pre-Share Privacy & Link Management Modal */}
      {shareConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-surface border border-border rounded-xl p-5 w-full max-w-md space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <Link2 className="w-4 h-4 text-accent" />
                {lastShare ? 'Shared Permalink Active' : 'Publish Unlisted Share Link'}
              </h3>
              <button
                type="button"
                onClick={() => setShareConfirmOpen(false)}
                className="text-muted hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {lastShare ? (
              <div className="space-y-3 text-xs">
                <p className="text-muted">
                  Anyone with this unlisted link can inspect the definition, comments, and groups. Expires automatically in 30 days.
                </p>
                <div className="p-2.5 rounded-lg bg-background border border-border font-mono text-[11px] break-all select-all">
                  {lastShare.url}
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleRevokeShareLink}
                    className="px-3 py-1.5 rounded-lg text-xs border border-red-500/40 text-red-400 hover:bg-red-500/10"
                  >
                    Revoke / Delete Link
                  </button>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(lastShare.url)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-accent text-background hover:bg-accent-muted"
                  >
                    Copy Link
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <p className="text-neutral-300 leading-relaxed">
                  Creating a share link uploads the parsed component graph, your comments, and semantic groups to our Supabase database (30-day expiry) and generates an unlisted URL.
                </p>
                <p className="p-2.5 rounded-lg bg-amber-950/30 border border-amber-500/30 text-amber-200">
                  Do not publish confidential client definitions, embedded passwords, or sensitive local file paths. For offline sharing, use <strong>Bundle (.ghvis.json)</strong> instead.
                </p>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShareConfirmOpen(false)}
                    className="px-3 py-1.5 rounded-lg text-xs border border-border hover:bg-surface-hover"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmShareLink}
                    disabled={shareState === 'saving'}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-accent text-background hover:bg-accent-muted disabled:opacity-50"
                  >
                    {shareState === 'saving' ? 'Publishing...' : 'Publish & Copy Link'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
