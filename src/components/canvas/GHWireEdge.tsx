'use client';

import { memo } from 'react';
import { getBezierPath, type EdgeProps } from '@xyflow/react';

export interface GHWireEdgeData extends Record<string, unknown> {
  access?: 'item' | 'list' | 'tree';
  canvasTheme?: 'classic' | 'dark';
  isCritical?: boolean;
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
  const [edgePath] = getBezierPath({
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

  const outerStroke = selected
    ? '#2ea820'
    : isCritical
      ? '#0284c7'
      : isClassic
        ? '#3a3a3a'
        : '#94a3b8';
  const innerCoreColor = isClassic ? '#dbd6ca' : '#141414';

  // Grasshopper "Fancy Wires":
  // - item: single solid curve
  // - list: double-line curve (thick outer stroke + thin inner background core)
  // - tree: dashed double-line curve
  if (access === 'list' || access === 'tree') {
    const dash = access === 'tree' ? '7 4' : undefined;
    return (
      <>
        <path
          id={id}
          d={edgePath}
          fill="none"
          stroke={outerStroke}
          strokeWidth={selected ? 4.6 : 3.8}
          strokeDasharray={dash}
          strokeLinecap="round"
        />
        <path
          d={edgePath}
          fill="none"
          stroke={selected ? '#a8f59d' : innerCoreColor}
          strokeWidth={1.3}
          strokeDasharray={dash}
          strokeLinecap="round"
        />
      </>
    );
  }

  return (
    <path
      id={id}
      d={edgePath}
      fill="none"
      stroke={outerStroke}
      strokeWidth={selected ? 2.5 : 1.7}
      strokeLinecap="round"
    />
  );
}

export const GHWireEdge = memo(GHWireEdgeInner);
