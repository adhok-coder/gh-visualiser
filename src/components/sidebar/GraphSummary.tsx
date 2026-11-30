'use client';

import { useMemo } from 'react';
import {
  Sparkles,
  Layers,
  FolderKanban,
  Trash2,
  SlidersHorizontal,
  FileText,
  Activity,
  GitCompareArrows,
} from 'lucide-react';
import type { GHDocument } from '@/lib/types/gh-schema';
import { useViewerStore } from '@/store/useViewerStore';
import { analyzeDocument } from '@/lib/analysis/ai-export';
import { analyzeTopology } from '@/lib/analysis/topology';
import { diffDocuments } from '@/lib/analysis/diff';

interface GraphSummaryProps {
  document: GHDocument;
}

export default function GraphSummary({ document }: GraphSummaryProps) {
  const {
    userComments,
    userGroups,
    deleteUserGroup,
    categoryFilter,
    setCategoryFilter,
    selectNode,
    setSelectedNodeIds,
    topologyOverlay,
    compareDocument,
    compareFileName,
    clearCompareDocument,
  } = useViewerStore();

  const summary = useMemo(
    () => analyzeDocument(document, userComments, userGroups),
    [document, userComments, userGroups],
  );

  const topology = useMemo(
    () => (topologyOverlay ? analyzeTopology(compareDocument ?? document) : null),
    [topologyOverlay, document, compareDocument],
  );

  const diffResult = useMemo(
    () => (compareDocument ? diffDocuments(document, compareDocument) : null),
    [document, compareDocument],
  );

  const compMap = useMemo(
    () => new Map((compareDocument ?? document).components.map((c) => [c.instanceGuid, c])),
    [document, compareDocument],
  );

  return (
    <div className="p-4 space-y-5 text-sm">
      {/* Version Diff Summary */}
      {diffResult && (
        <div className="p-3 rounded-lg bg-amber-950/20 border border-amber-500/30 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <GitCompareArrows className="w-3.5 h-3.5" />
              Diff vs {compareFileName}
            </span>
            <button
              onClick={clearCompareDocument}
              className="text-[11px] text-muted hover:text-foreground"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center text-xs">
            <div className="p-1.5 rounded bg-emerald-500/15 text-emerald-300 font-semibold">
              +{diffResult.added.length} Added
            </div>
            <div className="p-1.5 rounded bg-amber-500/15 text-amber-300 font-semibold">
              ~{diffResult.modified.length} Mod
            </div>
            <div className="p-1.5 rounded bg-red-500/15 text-red-300 font-semibold">
              -{diffResult.removed.length} Rem
            </div>
          </div>
          {[...diffResult.modified, ...diffResult.added, ...diffResult.removed].length > 0 ? (
            <div className="space-y-1 max-h-44 overflow-y-auto">
              {[...diffResult.modified, ...diffResult.added, ...diffResult.removed].map((entry) => (
                <button
                  key={`${entry.status}-${entry.instanceGuid}`}
                  onClick={() => selectNode(entry.instanceGuid)}
                  className="w-full text-left px-2 py-1.5 rounded bg-background/60 hover:bg-surface-hover border border-border text-xs space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium truncate">{entry.name}</span>
                    <span
                      className={`text-[9px] uppercase font-bold ${
                        entry.status === 'added'
                          ? 'text-emerald-400'
                          : entry.status === 'modified'
                            ? 'text-amber-400'
                            : 'text-red-400'
                      }`}
                    >
                      {entry.status}
                    </span>
                  </div>
                  <div className="text-[10px] text-muted truncate">
                    {entry.reasons.join(' · ')}
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted">No logical differences detected.</p>
          )}
        </div>
      )}

      {/* Topological Analysis */}
      {topology && (
        <div className="p-3 rounded-lg bg-sky-950/20 border border-sky-500/30 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" />
              Topology Analysis
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center text-xs">
            <button
              onClick={() => setSelectedNodeIds(topology.criticalPathNodeIds)}
              className="p-1.5 rounded bg-sky-500/15 text-sky-300 hover:bg-sky-500/25"
              title="Click to select Critical Path"
            >
              <div className="font-semibold">{topology.criticalPathNodeIds.length}</div>
              <div className="text-[10px]">Critical</div>
            </button>
            <button
              onClick={() => setSelectedNodeIds(topology.hubNodeIds)}
              className="p-1.5 rounded bg-orange-500/15 text-orange-300 hover:bg-orange-500/25"
              title="Click to select Bottleneck Hubs"
            >
              <div className="font-semibold">{topology.hubNodeIds.length}</div>
              <div className="text-[10px]">Hubs</div>
            </button>
            <button
              onClick={() => setSelectedNodeIds(topology.orphanNodeIds)}
              className="p-1.5 rounded bg-purple-500/15 text-purple-300 hover:bg-purple-500/25"
              title="Click to select Unused/Orphan nodes"
            >
              <div className="font-semibold">{topology.orphanNodeIds.length}</div>
              <div className="text-[10px]">Unused</div>
            </button>
          </div>
          {topology.hubNodeIds.length > 0 && (
            <div className="space-y-1 max-h-28 overflow-y-auto">
              <div className="text-[10px] uppercase text-muted">High-Traffic Hubs</div>
              {topology.hubNodeIds.slice(0, 6).map((id) => {
                const c = compMap.get(id);
                const m = topology.nodeMetrics[id];
                return (
                  <button
                    key={id}
                    onClick={() => selectNode(id)}
                    className="w-full text-left px-2 py-1 rounded bg-background/60 hover:bg-surface-hover text-[11px] flex justify-between"
                  >
                    <span className="truncate">{c?.nickName || c?.name || id}</span>
                    <span className="text-orange-300 font-mono">
                      {m.inDegree}→{m.outDegree}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Quick-Glance Verification */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent">
          <Sparkles className="w-3.5 h-3.5" />
          Quick-Glance Summary
        </div>
        <h2 className="font-semibold text-base leading-snug">{document.metadata.name}</h2>
        {document.metadata.description && (
          <p className="text-xs text-muted">{document.metadata.description}</p>
        )}
        <p className="text-xs text-neutral-300 leading-relaxed bg-background/60 p-3 rounded-lg border border-border">
          {summary.plainEnglishSummary}
        </p>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="p-2.5 rounded-lg bg-background/50 border border-border">
          <div className="text-muted text-[10px]">Components</div>
          <div className="text-lg font-semibold">{summary.totalComponents}</div>
        </div>
        <div className="p-2.5 rounded-lg bg-background/50 border border-border">
          <div className="text-muted text-[10px]">Wires</div>
          <div className="text-lg font-semibold">{summary.totalWires}</div>
        </div>
        <div className="p-2.5 rounded-lg bg-background/50 border border-border">
          <div className="text-muted text-[10px]">Author Groups</div>
          <div className="text-lg font-semibold">{summary.totalAuthorGroups}</div>
        </div>
        <div className="p-2.5 rounded-lg bg-background/50 border border-border">
          <div className="text-muted text-[10px]">Notes / User Groups</div>
          <div className="text-lg font-semibold text-accent">
            {summary.totalComments} / {summary.totalUserGroups}
          </div>
        </div>
      </div>

      {/* Category Breakdown */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
            Categories
          </h3>
          {categoryFilter && (
            <button
              onClick={() => setCategoryFilter(null)}
              className="text-[11px] text-accent hover:underline"
            >
              Reset filter
            </button>
          )}
        </div>
        <div className="space-y-1.5">
          {summary.categoryCounts.map(({ category, count }) => {
            const pct = Math.round((count / Math.max(1, summary.totalComponents)) * 100);
            const active = categoryFilter === category;
            return (
              <button
                key={category}
                onClick={() => setCategoryFilter(active ? null : category)}
                className={`w-full text-left p-1.5 rounded-md transition-colors ${
                  active ? 'bg-accent/15 border border-accent/40' : 'hover:bg-surface-hover'
                }`}
              >
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium">{category}</span>
                  <span className="text-muted">{count}</span>
                </div>
                <div className="h-1.5 rounded-full bg-background overflow-hidden">
                  <div
                    className="h-full bg-accent/80 rounded-full"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Key Entry Inputs */}
      {summary.entryInputs.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Entry Inputs ({summary.entryInputs.length})
          </h3>
          <div className="space-y-1 max-h-40 overflow-y-auto">
            {summary.entryInputs.slice(0, 15).map((c) => (
              <button
                key={c.instanceGuid}
                onClick={() => selectNode(c.instanceGuid)}
                className="w-full text-left px-2.5 py-1.5 rounded-md bg-background/50 hover:bg-surface-hover border border-border text-xs flex items-center justify-between gap-2"
              >
                <span className="truncate">{c.nickName || c.name}</span>
                {c.embeddedData?.kind === 'slider' && (
                  <span className="font-mono text-accent text-[11px]">
                    {String(c.embeddedData.value)}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* User Semantic Groups */}
      <div className="space-y-2 pt-2 border-t border-border">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
          <FolderKanban className="w-3.5 h-3.5 text-accent" />
          Your Understanding Groups ({userGroups.length})
        </h3>
        {userGroups.length === 0 ? (
          <p className="text-xs text-muted">
            Drag a selection box on the canvas to select multiple nodes and group them by your understanding.
          </p>
        ) : (
          <div className="space-y-2">
            {userGroups.map((ug) => (
              <div
                key={ug.id}
                onClick={() => setSelectedNodeIds(ug.memberIds)}
                className="p-2.5 rounded-lg bg-background/60 hover:bg-surface-hover border border-border text-xs space-y-1 cursor-pointer transition-colors"
                title="Click to select all components in this group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-accent">{ug.name}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteUserGroup(ug.id);
                    }}
                    className="text-muted hover:text-error"
                    title="Delete group"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                {ug.description && <p className="text-neutral-300">{ug.description}</p>}
                <p className="text-[10px] text-muted">{ug.memberIds.length} components</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Author Groups */}
      {document.groups.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-border">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5" />
            Author Groups ({document.groups.length})
          </h3>
          <div className="space-y-1">
            {document.groups.map((g) => (
              <div
                key={g.instanceGuid}
                className="px-2.5 py-1.5 rounded-md bg-background/50 border border-border text-xs flex items-center justify-between gap-2"
              >
                <span className="truncate">{g.nickName || g.name}</span>
                <span className="text-[10px] text-muted">{g.memberGuids.length}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Archive info */}
      <div className="pt-2 border-t border-border text-[11px] text-muted flex items-center gap-1.5">
        <FileText className="w-3.5 h-3.5" />
        Archive v{document.metadata.archiveVersion || '0.2.2'}
      </div>
    </div>
  );
}
