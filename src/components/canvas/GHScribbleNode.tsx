'use client';

import { memo } from 'react';
import type { NodeProps, Node } from '@xyflow/react';

export interface GHScribbleNodeData extends Record<string, unknown> {
  text: string;
  fontSize: number;
  color: string;
}

export type GHScribbleFlowNode = Node<GHScribbleNodeData, 'ghScribble'>;

function GHScribbleNodeInner({ data }: NodeProps<GHScribbleFlowNode>) {
  return (
    <div
      style={{
        fontSize: Math.min(24, Math.max(12, data.fontSize || 14)),
        color: data.color || '#d4d4d4',
      }}
      className="pointer-events-auto cursor-grab active:cursor-grabbing font-medium whitespace-pre-wrap max-w-[360px] px-2 py-1 rounded bg-black/20"
    >
      {data.text}
    </div>
  );
}

export const GHScribbleNode = memo(GHScribbleNodeInner);
