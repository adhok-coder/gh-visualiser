'use client';

import { useState } from 'react';
import {
  X,
  ArrowRight,
  ArrowLeft,
  MessageSquare,
  Trash2,
  Send,
  Code2,
  SlidersHorizontal,
  FileText,
  FolderPlus,
  FolderKanban,
  Layers,
} from 'lucide-react';
import type { GHDocument } from '@/lib/types/gh-schema';
import { useViewerStore } from '@/store/useViewerStore';
import { GHComponentIcon } from '@/components/canvas/GHComponentIcon';

interface ComponentInspectorProps {
  document: GHDocument;
}

export default function ComponentInspector({ document }: ComponentInspectorProps) {
  const {
    selectedNodeId,
    selectNode,
    userComments,
    addComment,
    deleteComment,
    userGroups,
    addMembersToUserGroup,
    removeMemberFromUserGroup,
    openGroupModal,
    enterCluster,
  } = useViewerStore();
  const [commentText, setCommentText] = useState('');

  const component = document.components.find((c) => c.instanceGuid === selectedNodeId);
  if (!component) return null;

  const memberGroups = userGroups.filter((g) => g.memberIds.includes(component.instanceGuid));
  const availableGroups = userGroups.filter((g) => !g.memberIds.includes(component.instanceGuid));

  const compById = new Map(document.components.map((c) => [c.instanceGuid, c]));
  const incomingWires = document.wires.filter((w) => w.targetComponentId === component.instanceGuid);
  const outgoingWires = document.wires.filter((w) => w.sourceComponentId === component.instanceGuid);
  const comments = userComments[component.instanceGuid] ?? [];
  const embedded = component.embeddedData;

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    addComment(component.instanceGuid, commentText);
    setCommentText('');
  };

  return (
    <div className="p-4 space-y-5 text-sm">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-accent/15 text-accent font-semibold">
              {component.category}
            </span>
            {!component.isEnabled && (
              <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-neutral-700 text-neutral-300">
                Disabled
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 mt-1.5">
            <span className="p-1.5 rounded bg-background border border-border text-accent shrink-0">
              <GHComponentIcon name={component.name} category={component.category} className="w-4 h-4" />
            </span>
            <h2 className="text-base font-semibold break-words">{component.name}</h2>
          </div>
          {component.nickName && component.nickName !== component.name && (
            <p className="text-xs text-muted">Nickname: {component.nickName}</p>
          )}
        </div>
        <button
          onClick={() => selectNode(null)}
          className="p-1 rounded hover:bg-surface-hover text-muted hover:text-foreground shrink-0"
          title="Close inspector"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {component.description && (
        <p className="text-xs text-neutral-300 leading-relaxed bg-background/60 p-2.5 rounded-lg border border-border">
          {component.description}
        </p>
      )}

      {component.clusterDocument && (
        <button
          onClick={() =>
            enterCluster(
              component.nickName || component.name || 'Cluster',
              component.clusterDocument!,
            )
          }
          className="w-full py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          <Layers className="w-3.5 h-3.5" />
          Open Cluster Internals ({component.clusterDocument.components.length} components)
        </button>
      )}

      {/* Embedded Data */}
      {embedded?.kind === 'slider' && (
        <div className="p-3 rounded-lg bg-background/60 border border-border space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-200">
            <SlidersHorizontal className="w-3.5 h-3.5 text-accent" />
            Numeric Slider
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs font-mono pt-1">
            <div>
              <div className="text-[10px] text-muted">Min</div>
              <div>{String(embedded.min)}</div>
            </div>
            <div>
              <div className="text-[10px] text-muted">Value</div>
              <div className="text-accent font-semibold">{String(embedded.value)}</div>
            </div>
            <div>
              <div className="text-[10px] text-muted">Max</div>
              <div>{String(embedded.max)}</div>
            </div>
          </div>
        </div>
      )}

      {embedded?.kind === 'panel' && (
        <div className="p-3 rounded-lg bg-amber-950/20 border border-amber-800/30 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-amber-300">
            <FileText className="w-3.5 h-3.5" />
            Panel Text
          </div>
          <pre className="text-xs font-mono text-amber-100/90 whitespace-pre-wrap break-words max-h-48 overflow-y-auto">
            {String(embedded.text || '(empty)')}
          </pre>
        </div>
      )}

      {embedded?.kind === 'script' && (
        <div className="p-3 rounded-lg bg-purple-950/20 border border-purple-800/30 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-purple-300">
            <Code2 className="w-3.5 h-3.5" />
            Embedded Script
          </div>
          <pre className="text-[11px] font-mono text-neutral-200 whitespace-pre-wrap break-words max-h-56 overflow-y-auto bg-black/40 p-2 rounded">
            {String(embedded.code ?? '')}
          </pre>
        </div>
      )}

      {/* Inputs */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
          <ArrowRight className="w-3.5 h-3.5" />
          Inputs ({component.inputs.length})
        </h3>
        {component.inputs.length === 0 ? (
          <p className="text-xs text-muted">No input parameters.</p>
        ) : (
          <div className="space-y-1.5">
            {component.inputs.map((inp, idx) => {
              const sources = incomingWires.filter((w) => w.targetParamId === inp.instanceGuid);
              return (
                <div
                  key={inp.instanceGuid || idx}
                  className="p-2 rounded-lg bg-background/50 border border-border text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-neutral-200">
                      {inp.name}{' '}
                      <span className="text-muted font-normal">({inp.nickName})</span>
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface-hover text-muted">
                      {inp.access}
                    </span>
                  </div>
                  {sources.length > 0 && (
                    <div className="mt-1.5 space-y-1">
                      {sources.map((w) => {
                        const src = compById.get(w.sourceComponentId);
                        return (
                          <button
                            key={w.id}
                            onClick={() => selectNode(w.sourceComponentId)}
                            className="flex items-center gap-1 text-[11px] text-accent hover:underline"
                          >
                            <ArrowLeft className="w-3 h-3" />
                            from {src?.name ?? 'Unknown'}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Outputs */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
          <ArrowLeft className="w-3.5 h-3.5" />
          Outputs ({component.outputs.length})
        </h3>
        {component.outputs.length === 0 ? (
          <p className="text-xs text-muted">No output parameters.</p>
        ) : (
          <div className="space-y-1.5">
            {component.outputs.map((out, idx) => {
              const targets = outgoingWires.filter((w) => w.sourceParamId === out.instanceGuid);
              return (
                <div
                  key={out.instanceGuid || idx}
                  className="p-2 rounded-lg bg-background/50 border border-border text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-neutral-200">
                      {out.name}{' '}
                      <span className="text-muted font-normal">({out.nickName})</span>
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface-hover text-muted">
                      {out.access}
                    </span>
                  </div>
                  {targets.length > 0 && (
                    <div className="mt-1.5 space-y-1">
                      {targets.map((w) => {
                        const tgt = compById.get(w.targetComponentId);
                        return (
                          <button
                            key={w.id}
                            onClick={() => selectNode(w.targetComponentId)}
                            className="flex items-center gap-1 text-[11px] text-accent hover:underline"
                          >
                            <ArrowRight className="w-3 h-3" />
                            to {tgt?.name ?? 'Unknown'}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Comments Layer */}
      <div className="space-y-2.5 pt-2 border-t border-border">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
          <MessageSquare className="w-3.5 h-3.5 text-accent" />
          Understanding &amp; Comments ({comments.length})
        </h3>

        <form onSubmit={handleSubmitComment} className="flex gap-1.5">
          <input
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Add a note about this node..."
            className="flex-1 px-2.5 py-1.5 rounded-lg bg-background border border-border text-xs focus:outline-none focus:border-accent"
          />
          <button
            type="submit"
            disabled={!commentText.trim()}
            className="px-2.5 py-1.5 rounded-lg bg-accent text-background hover:bg-accent-muted disabled:opacity-40 transition-colors"
            title="Add comment"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>

        {comments.length > 0 && (
          <div className="space-y-2">
            {comments.map((cm) => (
              <div
                key={cm.id}
                className="p-2.5 rounded-lg bg-background/60 border border-border text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-muted">
                    {cm.author} · {new Date(cm.createdAt).toLocaleDateString()}
                  </span>
                  <button
                    onClick={() => deleteComment(component.instanceGuid, cm.id)}
                    className="text-muted hover:text-error"
                    title="Delete comment"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                <p className="text-neutral-200 whitespace-pre-wrap">{cm.text}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Semantic Groups */}
      <div className="space-y-2 pt-2 border-t border-border">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
            <FolderKanban className="w-3.5 h-3.5 text-accent" />
            Semantic Groups ({memberGroups.length})
          </h3>
          <button
            onClick={openGroupModal}
            className="text-[11px] flex items-center gap-1 text-accent hover:underline"
          >
            <FolderPlus className="w-3 h-3" />
            Group
          </button>
        </div>

        {memberGroups.map((g) => (
          <div
            key={g.id}
            className="px-2.5 py-1.5 rounded-lg bg-background/60 border border-border text-xs flex items-center justify-between gap-2"
          >
            <span className="font-medium text-accent truncate">{g.name}</span>
            <button
              onClick={() => removeMemberFromUserGroup(g.id, component.instanceGuid)}
              className="text-muted hover:text-error shrink-0"
              title="Remove component from group"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ))}

        {availableGroups.length > 0 && (
          <select
            value=""
            onChange={(e) => {
              if (e.target.value) addMembersToUserGroup(e.target.value, [component.instanceGuid]);
            }}
            className="w-full px-2.5 py-1.5 rounded-lg bg-background border border-border text-xs text-muted focus:outline-none focus:border-accent"
          >
            <option value="">+ Add to existing group...</option>
            {availableGroups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* GUID Footer */}
      <div className="pt-2 border-t border-border text-[10px] font-mono text-muted break-all">
        GUID: {component.instanceGuid}
      </div>
    </div>
  );
}
