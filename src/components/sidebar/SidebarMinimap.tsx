'use client';

import { MiniMap, useNodesInitialized, useViewport } from '@xyflow/react';
import { Map as MapIcon } from 'lucide-react';
import { useViewerStore } from '@/store/useViewerStore';

interface SidebarMinimapProps {
  width?: number;
}

export default function SidebarMinimap({ width = 294 }: SidebarMinimapProps) {
  const { minimapVisible, toggleMinimap, canvasTheme } = useViewerStore();
  const nodesInitialized = useNodesInitialized();
  const { zoom } = useViewport();
  const isClassic = canvasTheme === 'classic';
  const safeWidth = Math.max(160, Math.round(width));
  const ready = nodesInitialized && Number.isFinite(zoom) && zoom > 0;

  if (!minimapVisible) return null;

  return (
    <div className="p-3 border-b border-border space-y-2 shrink-0">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
          <MapIcon className="w-3.5 h-3.5 text-accent" />
          Canvas Minimap
        </span>
        <button
          onClick={toggleMinimap}
          className="text-[10px] text-muted hover:text-foreground"
          title="Hide Minimap"
        >
          Hide
        </button>
      </div>
      <div
        className="sidebar-minimap rounded-lg overflow-hidden border border-border"
        style={{ backgroundColor: isClassic ? '#e6e2d8' : '#141414', height: 132 }}
      >
        {ready ? (
          <MiniMap
            position="bottom-right"
            bgColor={isClassic ? '#e6e2d8' : '#141414'}
            nodeColor={(n) =>
              n.type === 'ghComponent' ? (isClassic ? '#4a4a4a' : '#4ade80') : 'transparent'
            }
            maskColor={isClassic ? 'rgba(180, 174, 160, 0.45)' : 'rgba(15, 15, 15, 0.7)'}
            pannable
            zoomable
            style={{ width: safeWidth, height: 132 }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[11px] text-muted">
            Initializing overview...
          </div>
        )}
      </div>
    </div>
  );
}
