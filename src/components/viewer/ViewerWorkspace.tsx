"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronRight,
  FileCode,
  Layers,
  PanelRightClose,
  PanelRightOpen,
  Upload,
} from "lucide-react";
import { ReactFlowProvider } from "@xyflow/react";
import dynamic from "next/dynamic";
import { useViewerStore } from "@/store/useViewerStore";
import { parseGHXFile } from "@/lib/parser";
import { isGrasshopperXmlClipboard } from "@/lib/parser/ghx-clipboard";
import type { GHDocument } from "@/lib/types/gh-schema";

const GHCanvas = dynamic(
  () => import("@/components/canvas/GHCanvas"),
  { ssr: false }
);
const CanvasControls = dynamic(
  () => import("@/components/canvas/CanvasControls").then((m) => m.CanvasControls),
  { ssr: false }
);
const SidebarMinimap = dynamic(
  () => import("@/components/sidebar/SidebarMinimap"),
  { ssr: false }
);
const ComponentInspector = dynamic(
  () => import("@/components/sidebar/ComponentInspector"),
  { ssr: false }
);
const GraphSummary = dynamic(
  () => import("@/components/sidebar/GraphSummary"),
  { ssr: false }
);
const PrintReport = dynamic(
  () => import("@/components/export/PrintReport"),
  { ssr: false }
);

const MIN_SIDEBAR_WIDTH = 240;
const MAX_SIDEBAR_WIDTH = 640;

interface ViewerWorkspaceProps {
  document: GHDocument;
  displayFileName: string;
  isSharedView?: boolean;
}

export default function ViewerWorkspace({
  document,
  displayFileName,
  isSharedView = false,
}: ViewerWorkspaceProps) {
  const router = useRouter();
  const [sidebarWidth, setSidebarWidth] = useState(320);
  const [isResizing, setIsResizing] = useState(false);
  const dragStartRef = useRef<{ startX: number; startWidth: number } | null>(null);

  const {
    selectedNodeId,
    sidebarOpen,
    toggleSidebar,
    compareDocument,
    clusterPath,
    exitToClusterIndex,
  } = useViewerStore();

  const handleResizeStart = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      dragStartRef.current = { startX: e.clientX, startWidth: sidebarWidth };
      setIsResizing(true);
    },
    [sidebarWidth],
  );

  useEffect(() => {
    if (!isResizing) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (!dragStartRef.current) return;
      const delta = dragStartRef.current.startX - e.clientX;
      const maxAllowed = Math.min(MAX_SIDEBAR_WIDTH, window.innerWidth - 260);
      const next = Math.max(
        MIN_SIDEBAR_WIDTH,
        Math.min(maxAllowed, dragStartRef.current.startWidth + delta),
      );
      setSidebarWidth(next);
    };

    const handlePointerUp = () => {
      dragStartRef.current = null;
      setIsResizing(false);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [isResizing]);

  // Allow Ctrl+V anywhere on the canvas (outside text inputs) to paste Grasshopper XML
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      const text = e.clipboardData?.getData("text/plain") ?? "";
      if (!isGrasshopperXmlClipboard(text)) return;
      e.preventDefault();
      try {
        const pasted = parseGHXFile(text);
        useViewerStore.getState().setDocument(pasted, "clipboard.ghx");
      } catch {
        // Ignore malformed clipboard XML
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, []);

  const activeDoc =
    clusterPath.length > 0 ? clusterPath[clusterPath.length - 1].doc : document;

  return (
    <ReactFlowProvider>
      <div
        className={`h-screen flex flex-col bg-background print:hidden ${
          isResizing ? "select-none cursor-col-resize" : ""
        }`}
      >
        {/* Unified Sticky Header */}
        <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur shrink-0">
          <div className="h-11 px-4 flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => router.push("/")}
                className="text-muted hover:text-foreground transition-colors shrink-0"
                title="Back to upload"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="w-px h-5 bg-border shrink-0" />
              <div className="flex items-center gap-2 min-w-0">
                <FileCode className="w-4 h-4 text-accent shrink-0" />
                <button
                  onClick={() => exitToClusterIndex(-1)}
                  className={`text-sm font-medium truncate ${
                    clusterPath.length > 0 ? "text-muted hover:text-foreground" : ""
                  }`}
                >
                  {displayFileName}
                </button>
                {isSharedView && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent/15 text-accent border border-accent/25 shrink-0">
                    Shared Link
                  </span>
                )}
              </div>

              {clusterPath.map((entry, idx) => (
                <div key={`${entry.name}-${idx}`} className="flex items-center gap-1.5 min-w-0">
                  <ChevronRight className="w-3.5 h-3.5 text-muted shrink-0" />
                  <button
                    onClick={() => exitToClusterIndex(idx)}
                    className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/30 truncate"
                  >
                    <Layers className="w-3 h-3 shrink-0" />
                    {entry.name}
                  </button>
                </div>
              ))}

              <span className="text-xs text-muted hidden sm:inline shrink-0">
                {activeDoc.components.length} components ·{" "}
                {activeDoc.wires.length} wires ·{" "}
                {activeDoc.groups.length} groups
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={toggleSidebar}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-surface border border-border hover:bg-surface-hover transition-colors"
                title={sidebarOpen ? "Retract sidebar" : "Expand sidebar"}
              >
                {sidebarOpen ? (
                  <>
                    <PanelRightClose className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Hide Panel</span>
                  </>
                ) : (
                  <>
                    <PanelRightOpen className="w-3.5 h-3.5 text-accent" />
                    <span className="hidden sm:inline">Show Panel</span>
                  </>
                )}
              </button>
              <button
                onClick={() => router.push("/")}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-surface border border-border hover:bg-surface-hover transition-colors shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                Open another
              </button>
            </div>
          </div>

          <CanvasControls document={activeDoc} />
        </header>

        {/* Main Workspace */}
        <div className="flex-1 flex overflow-hidden min-h-0">
          <div className="flex-1 relative min-w-0">
            <GHCanvas key={`level-${clusterPath.length}`} document={activeDoc} />

            {!sidebarOpen && (
              <button
                onClick={toggleSidebar}
                className="absolute top-3 right-3 z-20 p-2 rounded-lg bg-surface/95 border border-border hover:bg-surface-hover text-foreground shadow-lg transition-colors"
                title="Expand sidebar (Inspector, Summary & Minimap)"
              >
                <PanelRightOpen className="w-4 h-4 text-accent" />
              </button>
            )}
          </div>

          {sidebarOpen && (
            <>
              <div
                onPointerDown={handleResizeStart}
                className={`w-1.5 shrink-0 cursor-col-resize border-l border-border transition-colors ${
                  isResizing ? "bg-accent" : "bg-surface hover:bg-accent/60"
                }`}
                title="Drag to resize sidebar"
              />

              <aside
                style={{ width: sidebarWidth }}
                className="flex flex-col bg-surface shrink-0 overflow-hidden"
              >
                <SidebarMinimap width={sidebarWidth - 26} />

                <div className="flex-1 overflow-y-auto">
                  {selectedNodeId ? (
                    <ComponentInspector document={compareDocument ?? activeDoc} />
                  ) : (
                    <GraphSummary document={activeDoc} />
                  )}
                </div>
              </aside>
            </>
          )}
        </div>
      </div>

      <PrintReport document={activeDoc} fileName={displayFileName} />
    </ReactFlowProvider>
  );
}
