'use client';

import { memo, useState, useRef } from 'react';
import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import { MessageSquare } from 'lucide-react';
import type { GHComponent, GHParameter } from '@/lib/types/gh-schema';
import type { DiffStatus } from '@/lib/analysis/diff';
import { useViewerStore } from '@/store/useViewerStore';
import { GHComponentIcon } from './GHComponentIcon';

export type TopologyTag = 'critical' | 'hub' | 'orphan' | 'cycle';

export interface GHComponentNodeData extends Record<string, unknown> {
  component: GHComponent;
  commentCount: number;
  isSearchMatch: boolean;
  isDimmed: boolean;
  showLabels: boolean;
  topologyTag?: TopologyTag | null;
  diffStatus?: DiffStatus | null;
}

export type GHComponentFlowNode = Node<GHComponentNodeData, 'ghComponent'>;

function formatParamModifiers(p: GHParameter): string {
  const flags: string[] = [];
  if (p.flatten) flags.push('↓');
  if (p.graft) flags.push('↑');
  if (p.simplify) flags.push('S');
  if (p.reverse) flags.push('R');
  return flags.join('');
}

function roundToDigits(val: number, digits: number): number {
  const factor = 10 ** Math.max(0, Math.min(6, Math.round(digits)));
  return Math.round(val * factor) / factor;
}

function GHComponentNodeInner({ data, selected }: NodeProps<GHComponentFlowNode>) {
  const {
    component,
    commentCount,
    isSearchMatch,
    isDimmed,
    showLabels,
    topologyTag,
    diffStatus,
  } = data;
  const embedded = component.embeddedData;
  const w = Math.max(component.bounds.width || 80, 30);
  const h = Math.max(component.bounds.height || 28, 16);

  const [editingSliderVal, setEditingSliderVal] = useState(false);
  const [sliderDraft, setSliderDraft] = useState('');
  const [editingPanel, setEditingPanel] = useState(false);
  const [panelDraft, setPanelDraft] = useState('');
  const railRef = useRef<HTMLDivElement>(null);

  const updateEmbedded = (patch: Record<string, unknown>) => {
    useViewerStore.getState().updateComponentEmbeddedData(component.instanceGuid, patch);
  };

  const diffRing =
    diffStatus === 'added'
      ? 'ring-2 ring-emerald-500 shadow-[0_0_0_3px_rgba(34,197,94,0.3)]'
      : diffStatus === 'modified'
        ? 'ring-2 ring-amber-500 shadow-[0_0_0_3px_rgba(245,158,11,0.3)]'
        : diffStatus === 'removed'
          ? 'ring-2 ring-red-500 shadow-[0_0_0_3px_rgba(239,68,68,0.3)]'
          : '';

  const topoRing =
    !diffRing && topologyTag === 'cycle'
      ? 'ring-2 ring-red-500'
      : !diffRing && topologyTag === 'hub'
        ? 'ring-2 ring-orange-500'
        : !diffRing && topologyTag === 'critical'
          ? 'ring-2 ring-sky-500'
          : !diffRing && topologyTag === 'orphan'
            ? 'ring-2 ring-purple-400/80 opacity-65'
            : '';

  const ringClass = isSearchMatch
    ? 'ring-2 ring-amber-500 shadow-[0_0_0_3px_rgba(245,158,11,0.35)]'
    : diffRing || topoRing || (selected ? 'ring-2 ring-[#2aa81e]' : '');

  const diffDim = diffStatus === 'unchanged' ? 'opacity-35' : diffStatus === 'removed' ? 'opacity-75' : '';

  const commonWrapper = `group relative select-none transition-opacity ${
    !component.isEnabled ? 'opacity-55' : ''
  } ${isDimmed ? 'opacity-20' : diffDim}`;

  const statusBadge =
    diffStatus && diffStatus !== 'unchanged' ? (
      <div
        className={`absolute -top-3 left-0 z-20 px-1 py-[0.5px] rounded text-[7.5px] font-bold uppercase tracking-wider text-white shadow pointer-events-none ${
          diffStatus === 'added'
            ? 'bg-emerald-600'
            : diffStatus === 'modified'
              ? 'bg-amber-600'
              : 'bg-red-600'
        }`}
      >
        {diffStatus}
      </div>
    ) : topologyTag ? (
      <div
        className={`absolute -top-3 left-0 z-20 px-1 py-[0.5px] rounded text-[7.5px] font-bold uppercase tracking-wider text-white shadow pointer-events-none ${
          topologyTag === 'cycle'
            ? 'bg-red-600'
            : topologyTag === 'hub'
              ? 'bg-orange-600'
              : topologyTag === 'critical'
                ? 'bg-sky-600'
                : 'bg-purple-600'
        }`}
      >
        {topologyTag === 'orphan' ? 'unused' : topologyTag}
      </div>
    ) : null;

  const commentBadge = (
    <>
      {statusBadge}
      {commentCount > 0 && (
        <div
          className="absolute -top-2.5 -right-2 z-20 inline-flex items-center gap-0.5 px-1 py-0.2 rounded-full bg-emerald-600 text-white text-[9px] font-bold shadow"
          title={`${commentCount} comment(s)`}
        >
          <MessageSquare className="w-2.5 h-2.5" />
          {commentCount}
        </div>
      )}
    </>
  );

  const floatingLabel = (
    <div
      className={`pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 z-30 whitespace-nowrap px-1.5 py-0.5 rounded bg-neutral-900/90 text-white text-[9px] font-medium shadow transition-opacity ${
        showLabels ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
      }`}
    >
      {component.name}
    </div>
  );

  // ── 1. Relay (pill inline on wire) ──────────────────────────────────────
  if (component.name === 'Relay') {
    const inp = component.inputs[0];
    const out = component.outputs[0];
    return (
      <div className={commonWrapper} style={{ width: w, height: h }} title="Relay">
        {floatingLabel}
        {commentBadge}
        <div
          className={`w-full h-full rounded-full border flex items-center justify-center shadow-sm ${
            selected
              ? 'bg-[#48c938] border-[#1f6b17] text-black'
              : 'bg-[#353535] border-[#141414] text-neutral-200'
          } ${ringClass}`}
        >
          <span className="text-[8px] font-bold tracking-tighter">•••</span>
        </div>
        {inp && (
          <Handle
            type="target"
            position={Position.Left}
            id={inp.instanceGuid || 'in-0'}
            style={{ top: '50%' }}
            className="!w-1.5 !h-1.5 !bg-[#4a4a4a] !border-0 !-left-0.5"
          />
        )}
        {out && (
          <Handle
            type="source"
            position={Position.Right}
            id={out.instanceGuid || 'out-0'}
            style={{ top: '50%' }}
            className="!w-1.5 !h-1.5 !bg-[#4a4a4a] !border-0 !-right-0.5"
          />
        )}
      </div>
    );
  }

  // ── 2. Interactive Number Slider ────────────────────────────────────────
  if (embedded?.kind === 'slider') {
    const min = Number(embedded.min ?? 0);
    const max = Number(embedded.max ?? 1);
    const val = Number(embedded.value ?? 0);
    const digits = Number(embedded.digits ?? 2);
    const pct = max > min ? Math.min(100, Math.max(0, ((val - min) / (max - min)) * 100)) : 50;
    const label = component.nickName || component.name.replace('Number Slider', 'Slider');
    const out = component.outputs[0];

    const updateFromClientX = (clientX: number) => {
      const rect = railRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0 || max <= min) return;
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      const next = roundToDigits(min + ratio * (max - min), digits);
      updateEmbedded({ value: next });
    };

    const commitSliderDraft = () => {
      const parsed = Number(sliderDraft);
      if (Number.isFinite(parsed)) {
        updateEmbedded({ value: parsed });
      }
      setEditingSliderVal(false);
    };

    return (
      <div
        className={commonWrapper}
        style={{ width: Math.max(w, 120), height: Math.max(h, 22) }}
        title={`${component.name}: ${val} [${min}..${max}] — Drag rail or double-click value`}
      >
        {floatingLabel}
        {commentBadge}
        <div
          className={`w-full h-full rounded-[3px] border flex items-center overflow-hidden shadow-sm text-[10px] ${
            selected ? 'bg-[#a8f09c] border-[#267a1c]' : 'bg-[#ededed] border-[#4a4a4a]'
          } ${ringClass}`}
        >
          {label && (
            <div className="px-1.5 h-full flex items-center bg-black/5 border-r border-black/15 text-neutral-800 font-medium truncate max-w-[40%]">
              {label}
            </div>
          )}
          <div
            ref={railRef}
            onPointerDown={(e) => {
              e.stopPropagation();
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              updateFromClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (e.buttons !== 1) return;
              e.stopPropagation();
              updateFromClientX(e.clientX);
            }}
            className="nodrag nopan flex-1 h-full relative flex items-center px-2 cursor-ew-resize"
          >
            <div className="w-full h-[2px] bg-neutral-400 rounded relative pointer-events-none">
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-white border border-neutral-700 shadow"
                style={{ left: `${pct}%` }}
              />
            </div>
          </div>
          {editingSliderVal ? (
            <input
              type="number"
              step="any"
              autoFocus
              value={sliderDraft}
              onChange={(e) => setSliderDraft(e.target.value)}
              onBlur={commitSliderDraft}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitSliderDraft();
                if (e.key === 'Escape') setEditingSliderVal(false);
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className="nodrag nopan w-12 px-1 py-0.5 text-[9.5px] font-mono bg-white text-black border border-neutral-500 rounded outline-none"
            />
          ) : (
            <button
              type="button"
              onDoubleClick={(e) => {
                e.stopPropagation();
                setSliderDraft(String(val));
                setEditingSliderVal(true);
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className="nodrag nopan px-1.5 font-mono text-[9.5px] font-semibold text-neutral-900 shrink-0 hover:bg-black/10 rounded cursor-text"
              title="Double-click to type value"
            >
              {Number.isInteger(val) ? val : val.toFixed(Math.min(3, Math.max(1, digits)))}
            </button>
          )}
        </div>
        {out && (
          <Handle
            type="source"
            position={Position.Right}
            id={out.instanceGuid || 'out-0'}
            style={{ top: '50%' }}
            className="!w-2 !h-2 !rounded-full !bg-[#e5e5e5] !border !border-[#333] !-right-1"
          />
        )}
      </div>
    );
  }

  // ── 3. Interactive Boolean Toggle ───────────────────────────────────────
  if (embedded?.kind === 'toggle') {
    const val = Boolean(embedded.value);
    const out = component.outputs[0];
    const label = component.nickName || 'Toggle';

    return (
      <div
        className={commonWrapper}
        style={{ width: Math.max(w, 96), height: Math.max(h, 24) }}
        title={`${component.name}: ${val ? 'True' : 'False'} — Click switch to toggle`}
      >
        {floatingLabel}
        {commentBadge}
        <div
          className={`w-full h-full rounded-[4px] border flex items-center justify-between gap-1 px-1.5 shadow-sm text-[10px] ${
            selected ? 'bg-[#a8f09c] border-[#267a1c]' : 'bg-[#d8d8d8] border-[#3a3a3a]'
          } ${ringClass}`}
        >
          <span className="font-medium text-neutral-800 truncate">{label}</span>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              updateEmbedded({ value: !val });
            }}
            className={`nodrag nopan px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wide border transition-colors shrink-0 ${
              val
                ? 'bg-[#2ea820] border-[#1f6b17] text-white'
                : 'bg-[#2e2e2e] border-[#171717] text-neutral-200 hover:bg-[#3f3f3f]'
            }`}
          >
            {val ? 'True' : 'False'}
          </button>
        </div>
        {out && (
          <Handle
            type="source"
            position={Position.Right}
            id={out.instanceGuid || 'out-0'}
            style={{ top: '50%' }}
            className="!w-2 !h-2 !rounded-full !bg-[#e5e5e5] !border !border-[#333] !-right-1"
          />
        )}
      </div>
    );
  }

  // ── 4. Interactive Value List ───────────────────────────────────────────
  if (embedded?.kind === 'valueList') {
    const items = Array.isArray(embedded.items)
      ? (embedded.items as Array<{ name: string; expression?: string }>)
      : [];
    const selectedIndex = Number(embedded.selectedIndex ?? 0);
    const out = component.outputs[0];

    return (
      <div
        className={commonWrapper}
        style={{ width: Math.max(w, 120), height: Math.max(h, 24) }}
        title={`${component.name} — Select value`}
      >
        {floatingLabel}
        {commentBadge}
        <div
          className={`w-full h-full rounded-[4px] border flex items-center justify-between gap-1 px-1.5 shadow-sm text-[10px] ${
            selected ? 'bg-[#a8f09c] border-[#267a1c]' : 'bg-[#d8d8d8] border-[#3a3a3a]'
          } ${ringClass}`}
        >
          <span className="font-medium text-neutral-800 truncate max-w-[40%]">
            {component.nickName || 'List'}
          </span>
          {items.length > 0 ? (
            <select
              value={selectedIndex}
              onPointerDown={(e) => e.stopPropagation()}
              onChange={(e) => {
                e.stopPropagation();
                const idx = Number(e.target.value);
                updateEmbedded({
                  selectedIndex: idx,
                  items: items.map((it, i) => ({ ...it, selected: i === idx })),
                });
              }}
              className="nodrag nopan flex-1 min-w-0 bg-white border border-neutral-500 rounded px-1 py-0.5 text-[9.5px] font-medium text-neutral-900 outline-none"
            >
              {items.map((it, i) => (
                <option key={`${it.name}-${i}`} value={i}>
                  {it.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-[9px] text-neutral-600 truncate">No items</span>
          )}
        </div>
        {out && (
          <Handle
            type="source"
            position={Position.Right}
            id={out.instanceGuid || 'out-0'}
            style={{ top: '50%' }}
            className="!w-2 !h-2 !rounded-full !bg-[#e5e5e5] !border !border-[#333] !-right-1"
          />
        )}
      </div>
    );
  }

  // ── 5. Interactive Colour Swatch ────────────────────────────────────────
  if (embedded?.kind === 'swatch') {
    const color = String(embedded.color ?? '#ffffff');
    const out = component.outputs[0];

    return (
      <div
        className={commonWrapper}
        style={{ width: Math.max(w, 64), height: Math.max(h, 24) }}
        title={`${component.name}: ${color}`}
      >
        {floatingLabel}
        {commentBadge}
        <div
          className={`w-full h-full rounded-[4px] border p-0.5 flex items-center gap-1 shadow-sm ${
            selected ? 'bg-[#a8f09c] border-[#267a1c]' : 'bg-[#d4d4d4] border-[#3a3a3a]'
          } ${ringClass}`}
        >
          <input
            type="color"
            value={color}
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) => updateEmbedded({ color: e.target.value })}
            className="nodrag nopan w-full h-full rounded-[2px] cursor-pointer border border-black/20 p-0 bg-transparent"
          />
        </div>
        {out && (
          <Handle
            type="source"
            position={Position.Right}
            id={out.instanceGuid || 'out-0'}
            style={{ top: '50%' }}
            className="!w-2 !h-2 !rounded-full !bg-[#e5e5e5] !border !border-[#333] !-right-1"
          />
        )}
      </div>
    );
  }

  // ── 6. Interactive Button ───────────────────────────────────────────────
  if (embedded?.kind === 'button') {
    const pressed = Boolean(embedded.pressed);
    const out = component.outputs[0];
    return (
      <div
        className={commonWrapper}
        style={{ width: Math.max(w, 72), height: Math.max(h, 24) }}
        title={`${component.name} — Click to trigger`}
      >
        {floatingLabel}
        {commentBadge}
        <div
          className={`w-full h-full rounded-[4px] border p-[2px] flex items-center shadow-sm ${
            selected ? 'bg-[#6be05a] border-[#1f6b17]' : 'bg-[#cfcfcf] border-[#383838]'
          } ${ringClass}`}
        >
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              updateEmbedded({ pressed: true });
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              updateEmbedded({ pressed: false });
            }}
            onPointerLeave={() => {
              if (pressed) updateEmbedded({ pressed: false });
            }}
            className={`nodrag nopan w-full h-full rounded-[2px] text-[10px] font-semibold border transition-all ${
              pressed
                ? 'bg-[#2ea820] border-[#1f6b17] text-white translate-y-[0.5px]'
                : 'bg-[#f4f4f4] border-neutral-500 text-neutral-900 hover:bg-white'
            }`}
          >
            {component.nickName || 'Button'}
          </button>
        </div>
        {out && (
          <Handle
            type="source"
            position={Position.Right}
            id={out.instanceGuid || 'out-0'}
            style={{ top: '50%' }}
            className="!w-2 !h-2 !rounded-full !bg-[#e5e5e5] !border !border-[#333] !-right-1"
          />
        )}
      </div>
    );
  }

  // ── 7. Interactive Panel (classic GH yellow sticky-note panel) ──────────
  if (embedded?.kind === 'panel') {
    const inp = component.inputs[0];
    const out = component.outputs[0];
    const showHeader = Boolean(component.nickName && component.nickName !== 'Panel');
    const text = String(embedded.text ?? '');

    const commitPanel = () => {
      updateEmbedded({ text: panelDraft });
      setEditingPanel(false);
    };

    return (
      <div
        className={commonWrapper}
        style={{ width: Math.max(w, 60), height: Math.max(h, 28) }}
        title={`${component.nickName || 'Panel'}: ${text} — Double-click to edit`}
      >
        {floatingLabel}
        {commentBadge}
        <div
          onDoubleClick={(e) => {
            e.stopPropagation();
            setPanelDraft(text);
            setEditingPanel(true);
          }}
          className={`w-full h-full rounded-[2px] border flex flex-col overflow-hidden shadow-sm ${
            selected ? 'bg-[#c5f5b8] border-[#267a1c]' : 'bg-[#fff29c] border-[#b8a228]'
          } ${ringClass}`}
        >
          {showHeader && (
            <div className="px-1.5 py-[1px] bg-black/10 border-b border-black/10 text-[9px] font-semibold text-neutral-800 truncate shrink-0">
              {component.nickName}
            </div>
          )}
          {editingPanel ? (
            <textarea
              autoFocus
              value={panelDraft}
              onChange={(e) => setPanelDraft(e.target.value)}
              onBlur={commitPanel}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') commitPanel();
                if (e.key === 'Escape') setEditingPanel(false);
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className="nodrag nopan w-full flex-1 px-1.5 py-0.5 font-mono text-[9.5px] leading-tight text-neutral-900 bg-white/85 resize-none outline-none"
            />
          ) : (
            <div className="px-1.5 py-0.5 font-mono text-[9.5px] leading-tight text-neutral-900 whitespace-pre-wrap break-words overflow-hidden flex-1 cursor-text">
              {text || 'empty'}
            </div>
          )}
        </div>
        {inp && (
          <Handle
            type="target"
            position={Position.Left}
            id={inp.instanceGuid || 'in-0'}
            style={{ top: '50%' }}
            className="!w-2 !h-2 !rounded-full !bg-[#e5e5e5] !border !border-[#333] !-left-1"
          />
        )}
        {out && (
          <Handle
            type="source"
            position={Position.Right}
            id={out.instanceGuid || 'out-0'}
            style={{ top: '50%' }}
            className="!w-2 !h-2 !rounded-full !bg-[#e5e5e5] !border !border-[#333] !-right-1"
          />
        )}
      </div>
    );
  }

  // ── 8. Standalone Parameter (Point, Curve, Geometry, Data, etc.) ────────
  const isStandaloneParam =
    component.inputs.length <= 1 &&
    component.outputs.length === 1 &&
    component.outputs[0].instanceGuid === component.instanceGuid;

  if (isStandaloneParam) {
    const inp = component.inputs[0];
    const out = component.outputs[0];
    const label = component.nickName || component.name;
    const mod = formatParamModifiers(out);

    return (
      <div
        className={commonWrapper}
        style={{ width: Math.max(w, 44), height: Math.max(h, 24) }}
        title={`${component.name} (${label})`}
      >
        {floatingLabel}
        {commentBadge}
        <div
          className={`w-full h-full rounded-[4px] border p-[2px] flex items-center justify-center shadow-sm ${
            selected ? 'bg-[#6be05a] border-[#1f6b17]' : 'bg-[#cfcfcf] border-[#383838]'
          } ${ringClass}`}
        >
          <div
            className={`w-full h-full rounded-[2px] flex items-center justify-center gap-1 px-1.5 text-[10px] font-semibold truncate ${
              selected ? 'bg-[#215c1b] text-white' : 'bg-[#2c2c2c] text-white'
            }`}
          >
            <GHComponentIcon
              name={component.name}
              category={component.category}
              className="w-3 h-3 shrink-0 opacity-90"
            />
            <span className="truncate">
              {label}
              {mod ? ` ${mod}` : ''}
            </span>
          </div>
        </div>
        {inp && (
          <Handle
            type="target"
            position={Position.Left}
            id={inp.instanceGuid || 'in-0'}
            style={{ top: '50%' }}
            className="!w-2 !h-2 !rounded-full !bg-[#e5e5e5] !border !border-[#333] !-left-1"
          />
        )}
        {out && (
          <Handle
            type="source"
            position={Position.Right}
            id={out.instanceGuid || 'out-0'}
            style={{ top: '50%' }}
            className="!w-2 !h-2 !rounded-full !bg-[#e5e5e5] !border !border-[#333] !-right-1"
          />
        )}
      </div>
    );
  }

  // ── 9. Standard Grasshopper 3-Column Capsule ────────────────────────────
  const coreLabel = component.nickName || component.name;
  const minH = Math.max(h, Math.max(component.inputs.length, component.outputs.length, 1) * 16);
  const isCluster = Boolean(component.clusterDocument);

  return (
    <div
      className={commonWrapper}
      style={{ width: Math.max(w, 56), height: minH }}
      title={
        isCluster
          ? `${component.nickName || 'Cluster'} (${component.clusterDocument!.components.length} inner components) — Double-click to open`
          : `${component.name}${component.description ? ` — ${component.description}` : ''}`
      }
    >
      {floatingLabel}
      {commentBadge}
      {isCluster && (
        <div className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 z-20 whitespace-nowrap px-1.5 py-[1px] rounded bg-indigo-600 text-white text-[8px] font-bold shadow pointer-events-none">
          Cluster ({component.clusterDocument!.components.length})
        </div>
      )}
      <div
        className={`w-full h-full rounded-[4px] border flex items-stretch overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_1px_3px_rgba(0,0,0,0.25)] ${
          selected
            ? 'bg-[#7be86b] border-[#1f6b17]'
            : isCluster
              ? 'bg-[#c4c8e0] border-[#3c3f66] border-dashed'
              : 'bg-[#d4d4d4] border-[#3a3a3a]'
        } ${ringClass}`}
      >
        {component.inputs.length > 0 && (
          <div className="flex flex-col justify-around py-[2px] pl-1 pr-0.5 min-w-[14px] max-w-[34%] relative">
            {component.inputs.map((inp, idx) => {
              const mod = formatParamModifiers(inp);
              return (
                <div
                  key={inp.instanceGuid || idx}
                  className="text-[9px] leading-none font-medium text-neutral-900 truncate"
                  title={`${inp.name} (${inp.access}${mod ? ` ${mod}` : ''})`}
                >
                  {inp.nickName || inp.name}
                  {mod && <span className="text-[8px] font-bold text-indigo-700 ml-0.5">{mod}</span>}
                </div>
              );
            })}
          </div>
        )}

        <div
          className={`flex-1 my-[2px] mx-[1px] rounded-[2px] flex flex-col items-center justify-center gap-0.5 px-1 min-w-[24px] overflow-hidden ${
            selected ? 'bg-[#1e6018] text-white' : 'bg-[#303030] text-neutral-100'
          }`}
        >
          <GHComponentIcon
            name={component.name}
            category={component.category}
            className="w-3.5 h-3.5 shrink-0 opacity-90"
          />
          {minH >= 32 && (
            <span className="text-[8.5px] font-semibold tracking-tight leading-none text-center break-words line-clamp-1 max-w-full">
              {coreLabel}
            </span>
          )}
        </div>

        {component.outputs.length > 0 && (
          <div className="flex flex-col justify-around py-[2px] pr-1 pl-0.5 min-w-[14px] max-w-[34%] text-right relative">
            {component.outputs.map((out, idx) => {
              const mod = formatParamModifiers(out);
              return (
                <div
                  key={out.instanceGuid || idx}
                  className="text-[9px] leading-none font-medium text-neutral-900 truncate"
                  title={`${out.name} (${out.access}${mod ? ` ${mod}` : ''})`}
                >
                  {mod && <span className="text-[8px] font-bold text-indigo-700 mr-0.5">{mod}</span>}
                  {out.nickName || out.name}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {component.inputs.map((inp, idx) => (
        <Handle
          key={inp.instanceGuid || `in-${idx}`}
          type="target"
          position={Position.Left}
          id={inp.instanceGuid || `in-${idx}`}
          style={{
            top: `${((idx + 0.5) / component.inputs.length) * 100}%`,
          }}
          className="!w-[7px] !h-[7px] !rounded-full !bg-[#e5e5e5] !border !border-[#333] !-left-[3.5px]"
        />
      ))}

      {component.outputs.map((out, idx) => (
        <Handle
          key={out.instanceGuid || `out-${idx}`}
          type="source"
          position={Position.Right}
          id={out.instanceGuid || `out-${idx}`}
          style={{
            top: `${((idx + 0.5) / component.outputs.length) * 100}%`,
          }}
          className="!w-[7px] !h-[7px] !rounded-full !bg-[#e5e5e5] !border !border-[#333] !-right-[3.5px]"
        />
      ))}
    </div>
  );
}

export const GHComponentNode = memo(GHComponentNodeInner);
