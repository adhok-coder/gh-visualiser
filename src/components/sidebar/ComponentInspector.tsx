'use client';

import { useMemo, useState } from 'react';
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
  Power,
  Unplug,
  ToggleLeft,
  Palette,
  ListChecks,
  AlertTriangle,
} from 'lucide-react';
import type { GHComponent, GHDocument, GHParameter, GHWire } from '@/lib/types/gh-schema';
import { simulateDataTrees } from '@/lib/analysis/data-tree';
import { useViewerStore, type ParamModifierKey } from '@/store/useViewerStore';
import { GHComponentIcon } from '@/components/canvas/GHComponentIcon';

interface ComponentInspectorProps {
  document: GHDocument;
}

const MODIFIER_BUTTONS: Array<{ key: ParamModifierKey; label: string; title: string }> = [
  { key: 'flatten', label: '↓', title: 'Flatten' },
  { key: 'graft', label: '↑', title: 'Graft' },
  { key: 'simplify', label: 'S', title: 'Simplify' },
  { key: 'reverse', label: 'R', title: 'Reverse' },
];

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
    updateComponentEmbeddedData,
    updateComponentMeta,
    toggleParamModifier,
    removeWires,
    removeComponents,
  } = useViewerStore();
  const [commentText, setCommentText] = useState('');
  const treeSim = useMemo(() => simulateDataTrees(document), [document]);

  const component = document.components.find((c) => c.instanceGuid === selectedNodeId);
  if (!component) return null;
  const lacingWarning = treeSim.componentWarnings[component.instanceGuid];

  const memberGroups = userGroups.filter((g) => g.memberIds.includes(component.instanceGuid));
  const availableGroups = userGroups.filter((g) => !g.memberIds.includes(component.instanceGuid));

  const compById = new Map(document.components.map((c) => [c.instanceGuid, c]));
  const incomingWires = document.wires.filter((w) => w.targetComponentId === component.instanceGuid);
  const outgoingWires = document.wires.filter((w) => w.sourceComponentId === component.instanceGuid);
  const comments = userComments[component.instanceGuid] ?? [];
  const embedded = component.embeddedData;

  const updateEmbedded = (patch: Record<string, unknown>) =>
    updateComponentEmbeddedData(component.instanceGuid, patch);

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    addComment(component.instanceGuid, commentText);
    setCommentText('');
  };

  const renderParamList = (
    params: GHParameter[],
    isInput: boolean,
    wires: GHWire[],
  ) => {
    if (params.length === 0) {
      return (
        <p className="text-xs text-muted">
          {isInput ? 'No input parameters.' : 'No output parameters.'}
        </p>
      );
    }

    return (
      <div className="space-y-1.5">
        {params.map((param, idx) => {
          const linkedWires = wires.filter((w) =>
            isInput ? w.targetParamId === param.instanceGuid : w.sourceParamId === param.instanceGuid,
          );
          return (
            <div
              key={param.instanceGuid || idx}
              className="p-2 rounded-lg bg-background/50 border border-border text-xs space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-neutral-200 truncate">
                  {param.name}{' '}
                  <span className="text-muted font-normal">({param.nickName})</span>
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface-hover text-muted shrink-0">
                  {treeSim.paramShapes[param.instanceGuid]?.pathNotation ?? param.access} ·{' '}
                  {treeSim.paramShapes[param.instanceGuid]?.cardinality ?? param.access}
                </span>
              </div>

              <div className="flex items-center gap-1">
                {MODIFIER_BUTTONS.map((m) => {
                  const active = Boolean(param[m.key]);
                  return (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() =>
                        toggleParamModifier(
                          component.instanceGuid,
                          param.instanceGuid,
                          isInput,
                          m.key,
                        )
                      }
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors ${
                        active
                          ? 'bg-indigo-600 border-indigo-500 text-white'
                          : 'bg-surface border-border text-muted hover:text-foreground'
                      }`}
                      title={`${m.title} (${active ? 'On' : 'Off'})`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>

              {linkedWires.length > 0 && (
                <div className="space-y-1">
                  {linkedWires.map((w) => {
                    const peer: GHComponent | undefined = compById.get(
                      isInput ? w.sourceComponentId : w.targetComponentId,
                    );
                    return (
                      <div key={w.id} className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            selectNode(isInput ? w.sourceComponentId : w.targetComponentId)
                          }
                          className="flex items-center gap-1 text-[11px] text-accent hover:underline truncate"
                        >
                          {isInput ? <ArrowLeft className="w-3 h-3 shrink-0" /> : <ArrowRight className="w-3 h-3 shrink-0" />}
                          <span className="truncate">
                            {isInput ? 'from' : 'to'} {peer?.name ?? 'Unknown'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => removeWires([w.id])}
                          className="text-muted hover:text-error p-0.5 rounded shrink-0"
                          title="Disconnect wire"
                        >
                          <Unplug className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="p-4 space-y-5 text-sm">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-accent/15 text-accent font-semibold">
              {component.category}
            </span>
            <button
              type="button"
              onClick={() =>
                updateComponentMeta(component.instanceGuid, { isEnabled: !component.isEnabled })
              }
              className={`inline-flex items-center gap-1 text-[10px] uppercase px-2 py-0.5 rounded border transition-colors ${
                component.isEnabled
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25'
                  : 'bg-neutral-700/70 border-neutral-600 text-neutral-300 hover:bg-neutral-700'
              }`}
              title="Toggle component Enabled / Disabled"
            >
              <Power className="w-2.5 h-2.5" />
              {component.isEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded bg-background border border-border text-accent shrink-0">
              <GHComponentIcon name={component.name} category={component.category} className="w-4 h-4" />
            </span>
            <h2 className="text-base font-semibold break-words">{component.name}</h2>
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-muted shrink-0">Nickname:</span>
            <input
              type="text"
              value={component.nickName}
              onChange={(e) =>
                updateComponentMeta(component.instanceGuid, { nickName: e.target.value })
              }
              className="flex-1 min-w-0 px-2 py-0.5 rounded bg-background border border-border text-xs text-foreground focus:outline-none focus:border-accent"
            />
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => removeComponents([component.instanceGuid])}
            className="p-1 rounded hover:bg-red-500/15 text-muted hover:text-error"
            title="Delete component from canvas"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => selectNode(null)}
            className="p-1 rounded hover:bg-surface-hover text-muted hover:text-foreground"
            title="Close inspector"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {component.description && (
        <p className="text-xs text-neutral-300 leading-relaxed bg-background/60 p-2.5 rounded-lg border border-border">
          {component.description}
        </p>
      )}

      {lacingWarning && (
        <div className="p-2.5 rounded-lg bg-amber-950/30 border border-amber-700/40 text-[11px] text-amber-200 flex items-start gap-2">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
          <span>{lacingWarning}</span>
        </div>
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

      {/* Interactive Slider Editor */}
      {embedded?.kind === 'slider' && (
        <div className="p-3 rounded-lg bg-background/60 border border-border space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-200">
            <SlidersHorizontal className="w-3.5 h-3.5 text-accent" />
            Numeric Slider
          </div>
          <input
            type="range"
            min={Number(embedded.min ?? 0)}
            max={Number(embedded.max ?? 1)}
            step={
              Number(embedded.digits ?? 2) > 0
                ? Number((1 / 10 ** Math.min(4, Number(embedded.digits ?? 2))).toFixed(4))
                : 1
            }
            value={Number(embedded.value ?? 0)}
            onChange={(e) => updateEmbedded({ value: Number(e.target.value) })}
            className="w-full accent-[#4ade80] cursor-pointer"
          />
          <div className="grid grid-cols-3 gap-2 text-xs font-mono">
            <label className="space-y-0.5">
              <div className="text-[10px] text-muted">Min</div>
              <input
                type="number"
                step="any"
                value={Number(embedded.min ?? 0)}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v)) updateEmbedded({ min: v });
                }}
                className="w-full px-1.5 py-1 rounded bg-background border border-border text-xs focus:outline-none focus:border-accent"
              />
            </label>
            <label className="space-y-0.5">
              <div className="text-[10px] text-muted">Value</div>
              <input
                type="number"
                step="any"
                value={Number(embedded.value ?? 0)}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v)) updateEmbedded({ value: v });
                }}
                className="w-full px-1.5 py-1 rounded bg-background border border-accent/50 text-accent font-semibold text-xs focus:outline-none focus:border-accent"
              />
            </label>
            <label className="space-y-0.5">
              <div className="text-[10px] text-muted">Max</div>
              <input
                type="number"
                step="any"
                value={Number(embedded.max ?? 1)}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v)) updateEmbedded({ max: v });
                }}
                className="w-full px-1.5 py-1 rounded bg-background border border-border text-xs focus:outline-none focus:border-accent"
              />
            </label>
          </div>
        </div>
      )}

      {/* Interactive Boolean Toggle */}
      {embedded?.kind === 'toggle' && (
        <div className="p-3 rounded-lg bg-background/60 border border-border flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-200">
            <ToggleLeft className="w-4 h-4 text-accent" />
            Boolean Toggle
          </div>
          <button
            type="button"
            onClick={() => updateEmbedded({ value: !Boolean(embedded.value) })}
            className={`px-3 py-1 rounded-md text-xs font-bold uppercase border transition-colors ${
              embedded.value
                ? 'bg-emerald-600 border-emerald-500 text-white'
                : 'bg-neutral-800 border-neutral-600 text-neutral-200 hover:bg-neutral-700'
            }`}
          >
            {embedded.value ? 'True' : 'False'}
          </button>
        </div>
      )}

      {/* Interactive Value List */}
      {embedded?.kind === 'valueList' && (
        <div className="p-3 rounded-lg bg-background/60 border border-border space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-200">
            <ListChecks className="w-3.5 h-3.5 text-accent" />
            Value List
          </div>
          {Array.isArray(embedded.items) && embedded.items.length > 0 ? (
            <select
              value={Number(embedded.selectedIndex ?? 0)}
              onChange={(e) => {
                const idx = Number(e.target.value);
                const list = embedded.items as Array<{ name: string; expression?: string }>;
                updateEmbedded({
                  selectedIndex: idx,
                  items: list.map((it, i) => ({ ...it, selected: i === idx })),
                });
              }}
              className="w-full px-2 py-1.5 rounded bg-background border border-border text-xs text-foreground focus:outline-none focus:border-accent"
            >
              {(embedded.items as Array<{ name: string; expression?: string }>).map((it, i) => (
                <option key={`${it.name}-${i}`} value={i}>
                  {it.name} {it.expression ? `(${it.expression})` : ''}
                </option>
              ))}
            </select>
          ) : (
            <p className="text-xs text-muted">No list items parsed from file.</p>
          )}
        </div>
      )}

      {/* Interactive Colour Swatch */}
      {embedded?.kind === 'swatch' && (
        <div className="p-3 rounded-lg bg-background/60 border border-border flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-200">
            <Palette className="w-4 h-4 text-accent" />
            Colour Swatch
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-muted">
              {String(embedded.color ?? '#ffffff')}
            </span>
            <input
              type="color"
              value={String(embedded.color ?? '#ffffff')}
              onChange={(e) => updateEmbedded({ color: e.target.value })}
              className="w-8 h-6 rounded border border-border cursor-pointer bg-transparent p-0"
            />
          </div>
        </div>
      )}

      {/* Interactive Panel Editor */}
      {embedded?.kind === 'panel' && (
        <div className="p-3 rounded-lg bg-amber-950/20 border border-amber-800/30 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-amber-300">
            <FileText className="w-3.5 h-3.5" />
            Panel Text
          </div>
          <textarea
            rows={4}
            value={String(embedded.text ?? '')}
            onChange={(e) => updateEmbedded({ text: e.target.value })}
            placeholder="Enter panel text..."
            className="w-full text-xs font-mono text-amber-100/95 bg-black/35 border border-amber-800/40 rounded p-2 focus:outline-none focus:border-amber-500 resize-y"
          />
        </div>
      )}

      {/* Editable Script */}
      {embedded?.kind === 'script' && (
        <div className="p-3 rounded-lg bg-purple-950/20 border border-purple-800/30 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-purple-300">
            <Code2 className="w-3.5 h-3.5" />
            Embedded Script
          </div>
          <textarea
            rows={7}
            value={String(embedded.code ?? '')}
            onChange={(e) => updateEmbedded({ code: e.target.value })}
            spellCheck={false}
            className="w-full text-[11px] font-mono text-neutral-200 bg-black/45 border border-purple-800/40 rounded p-2 focus:outline-none focus:border-purple-400 resize-y"
          />
        </div>
      )}

      {/* Inputs */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
          <ArrowRight className="w-3.5 h-3.5" />
          Inputs ({component.inputs.length})
        </h3>
        {renderParamList(component.inputs, true, incomingWires)}
      </div>

      {/* Outputs */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
          <ArrowLeft className="w-3.5 h-3.5" />
          Outputs ({component.outputs.length})
        </h3>
        {renderParamList(component.outputs, false, outgoingWires)}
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
