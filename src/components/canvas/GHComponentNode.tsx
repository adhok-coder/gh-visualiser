'use client';

import { memo } from 'react';
import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import { MessageSquare } from 'lucide-react';
import type { GHComponent } from '@/lib/types/gh-schema';
import type { DiffStatus } from '@/lib/analysis/diff';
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

  const statusBadge = diffStatus && diffStatus !== 'unchanged' ? (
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

  // ── 2. Number Slider (authentic GH horizontal slider capsule) ───────────
  if (embedded?.kind === 'slider') {
    const min = Number(embedded.min ?? 0);
    const max = Number(embedded.max ?? 1);
    const val = Number(embedded.value ?? 0);
    const pct = max > min ? Math.min(100, Math.max(0, ((val - min) / (max - min)) * 100)) : 50;
    const label = component.nickName || component.name.replace('Number Slider', 'Slider');
    const out = component.outputs[0];

    return (
      <div
        className={commonWrapper}
        style={{ width: w, height: Math.max(h, 20) }}
        title={`${component.name}: ${val} [${min}..${max}]`}
      >
        {floatingLabel}
        {commentBadge}
        <div
          className={`w-full h-full rounded-[3px] border flex items-center overflow-hidden shadow-sm text-[10px] ${
            selected
              ? 'bg-[#a8f09c] border-[#267a1c]'
              : 'bg-[#ededed] border-[#4a4a4a]'
          } ${ringClass}`}
        >
          {label && (
            <div className="px-1.5 h-full flex items-center bg-black/5 border-r border-black/15 text-neutral-800 font-medium truncate max-w-[44%]">
              {label}
            </div>
          )}
          <div className="flex-1 h-full relative flex items-center px-2">
            {/* Slider rail */}
            <div className="w-full h-[2px] bg-neutral-400 rounded relative">
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-white border border-neutral-700 shadow"
                style={{ left: `${pct}%` }}
              />
            </div>
          </div>
          <div className="px-1.5 font-mono text-[9.5px] font-semibold text-neutral-900 shrink-0">
            {Number.isInteger(val) ? val : val.toFixed(2)}
          </div>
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

  // ── 3. Panel (classic GH yellow sticky-note panel) ──────────────────────
  if (embedded?.kind === 'panel') {
    const inp = component.inputs[0];
    const out = component.outputs[0];
    const showHeader = Boolean(component.nickName && component.nickName !== 'Panel');
    const text = String(embedded.text ?? '');

    return (
      <div
        className={commonWrapper}
        style={{ width: Math.max(w, 36), height: Math.max(h, 22) }}
        title={`${component.nickName || 'Panel'}: ${text}`}
      >
        {floatingLabel}
        {commentBadge}
        <div
          className={`w-full h-full rounded-[2px] border flex flex-col overflow-hidden shadow-sm ${
            selected
              ? 'bg-[#c5f5b8] border-[#267a1c]'
              : 'bg-[#fff29c] border-[#b8a228]'
          } ${ringClass}`}
        >
          {showHeader && (
            <div className="px-1.5 py-[1px] bg-black/10 border-b border-black/10 text-[9px] font-semibold text-neutral-800 truncate shrink-0">
              {component.nickName}
            </div>
          )}
          <div className="px-1.5 py-0.5 font-mono text-[9.5px] leading-tight text-neutral-900 whitespace-pre-wrap break-words overflow-hidden flex-1">
            {text || 'empty'}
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

  // ── 4. Standalone Parameter (Point, Curve, Geometry, Data, etc.) ────────
  const isStandaloneParam =
    component.inputs.length <= 1 &&
    component.outputs.length === 1 &&
    component.outputs[0].instanceGuid === component.instanceGuid;

  if (isStandaloneParam) {
    const inp = component.inputs[0];
    const out = component.outputs[0];
    const label = component.nickName || component.name;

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
            selected
              ? 'bg-[#6be05a] border-[#1f6b17]'
              : 'bg-[#cfcfcf] border-[#383838]'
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
            <span className="truncate">{label}</span>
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

  // ── 5. Standard Grasshopper 3-Column Capsule ────────────────────────────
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
        {/* Left Inputs Column */}
        {component.inputs.length > 0 && (
          <div className="flex flex-col justify-around py-[2px] pl-1 pr-0.5 min-w-[14px] max-w-[34%] relative">
            {component.inputs.map((inp, idx) => (
              <div
                key={inp.instanceGuid || idx}
                className="text-[9px] leading-none font-medium text-neutral-900 truncate"
                title={`${inp.name} (${inp.access})`}
              >
                {inp.nickName || inp.name}
              </div>
            ))}
          </div>
        )}

        {/* Center Dark Capsule Core (Icon + NickName) */}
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

        {/* Right Outputs Column */}
        {component.outputs.length > 0 && (
          <div className="flex flex-col justify-around py-[2px] pr-1 pl-0.5 min-w-[14px] max-w-[34%] text-right relative">
            {component.outputs.map((out, idx) => (
              <div
                key={out.instanceGuid || idx}
                className="text-[9px] leading-none font-medium text-neutral-900 truncate"
                title={`${out.name} (${out.access})`}
              >
                {out.nickName || out.name}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Left Input Handles aligned to parameter rows */}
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

      {/* Right Output Handles aligned to parameter rows */}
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
