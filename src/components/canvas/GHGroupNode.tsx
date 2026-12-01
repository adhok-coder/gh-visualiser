'use client';

import { memo } from 'react';
import type { NodeProps, Node } from '@xyflow/react';

export interface GHGroupNodeData extends Record<string, unknown> {
  label: string;
  description?: string;
  color: string;
  kind: 'author' | 'user';
  width: number;
  height: number;
  canvasTheme?: 'classic' | 'dark';
}

export type GHGroupFlowNode = Node<GHGroupNodeData, 'ghGroup'>;

function GHGroupNodeInner({ data }: NodeProps<GHGroupFlowNode>) {
  const isUser = data.kind === 'user';
  const isClassic = (data.canvasTheme ?? 'classic') === 'classic';

  return (
    <div
      style={{
        width: data.width,
        height: data.height,
        backgroundColor: data.color,
        borderColor: isUser
          ? '#16a34a'
          : isClassic
            ? 'rgba(0,0,0,0.22)'
            : 'rgba(255,255,255,0.18)',
      }}
      className={`rounded-2xl pointer-events-none relative ${
        isUser ? 'border-2 border-dashed' : 'border border-dashed'
      }`}
    >
      <div
        className="gh-group-drag-handle pointer-events-auto cursor-grab active:cursor-grabbing px-2 pt-1 min-h-[22px] inline-flex items-center gap-1.5"
        title="Drag label to move entire group"
      >
        <span
          className={`text-[10px] font-semibold px-1.5 py-0.2 rounded ${
            isUser
              ? 'bg-emerald-600 text-white'
              : isClassic
                ? 'text-neutral-800 bg-white/45'
                : 'bg-black/45 text-neutral-100'
          }`}
        >
          {isUser ? 'Note Group: ' : ''}
          {data.label || 'Group'}
        </span>
        {data.description && (
          <span
            className={`text-[10px] px-1.5 py-0.2 rounded truncate max-w-[260px] ${
              isClassic ? 'text-neutral-700 bg-white/40' : 'text-neutral-300 bg-black/40'
            }`}
          >
            {data.description}
          </span>
        )}
      </div>
    </div>
  );
}

export const GHGroupNode = memo(GHGroupNodeInner);
