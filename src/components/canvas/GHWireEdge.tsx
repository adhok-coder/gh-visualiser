'use client';

import { memo, useState } from 'react';
import { EdgeLabelRenderer, getBezierPath, type EdgeProps } from '@xyflow/react';
import { X } from 'lucide-react';
import { useViewerStore } from '@/store/useViewerStore';

export interface GHWireEdgeData extends Record<string, unknown> {
  access?: 'item' | 'list' | 'tree';
  canvasTheme?: 'classic' | 'dark';
  isCritical?: boolean;
  isHighlighted?: boolean;
  treePreview?: string;
}

function GHWireEdgeInner({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  selected,
  data,
}: EdgeProps) {
  const [hovered, setHovered] = useState(false);
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    curvature: 0.45,
  });

  const edgeData = data as GHWireEdgeData | undefined;
  const access = edgeData?.access ?? 'item';
  const isClassic = (edgeData?.canvasTheme ?? 'classic') === 'classic';
  const isCritical = Boolean(edgeData?.isCritical);
  const isHighlighted = Boolean(edgeData?.isHighlighted);
  const active = Boolean(selected || isHighlighted);

  const outerStroke = selected
    ? '#dc2626'
    : active
      ? '#2ea820'
      : isCritical
        ? '#0284c7'
        : isClassic
          ? '#3a3a3a'
          : '#94a3b8';
  const innerCoreColor = isClassic ? '#dbd6ca' : '#141414';
  const dash = access === 'tree' ? '7 4' : undefined;

  return (
    <>
      <g
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <path
          d={edgePath}
          fill="none"
          stroke="transparent"
          strokeWidth={16}
          className="react-flow__edge-interaction cursor-pointer"
        />
        {access === 'list' || access === 'tree' ? (
          <>
            <path
              id={id}
              d={edgePath}
              fill="none"
              stroke={outerStroke}
              strokeWidth={active ? 4.6 : 3.8}
              strokeDasharray={dash}
              strokeLinecap="round"
            />
            <path
              d={edgePath}
              fill="none"
              stroke={selected ? '#fecaca' : active ? '#a8f59d' : innerCoreColor}
              strokeWidth={1.3}
              strokeDasharray={dash}
              strokeLinecap="round"
            />
          </>
        ) : (
          <path
            id={id}
            d={edgePath}
            fill="none"
            stroke={outerStroke}
            strokeWidth={active ? 2.6 : 1.7}
            strokeLinecap="round"
          />
        )}
      </g>

      {(selected || hovered) && (
        <EdgeLabelRenderer>
          <div
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            }}
            className="nodrag nopan pointer-events-auto absolute z-40 flex items-center gap-1"
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
          >
            {edgeData?.treePreview && (
              <span className="px-1.5 py-0.5 rounded bg-neutral-900/95 text-neutral-100 text-[9px] font-mono border border-white/15 shadow whitespace-nowrap">
                {String(edgeData.treePreview)}
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                useViewerStore.getState().removeWires([id]);
              }}
              className="w-4 h-4 rounded-full bg-red-600 hover:bg-red-500 text-white shadow-md flex items-center justify-center border border-white/80 transition-transform hover:scale-110"
              title="Disconnect wire (or select wire and press Delete)"
            >
              <X className="w-2.5 h-2.5" />
            </button>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export const GHWireEdge = memo(GHWireEdgeInner);
