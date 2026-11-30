"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, FileCode } from "lucide-react";
import ViewerWorkspace from "@/components/viewer/ViewerWorkspace";
import type { GHVisualiserBundle } from "@/lib/analysis/bundle";
import { useViewerStore } from "@/store/useViewerStore";

function SharedDefinitionContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const slug = params?.id ?? "";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [displayFileName, setDisplayFileName] = useState("Shared Definition");
  const { document, setDocument } = useViewerStore();

  useEffect(() => {
    let cancelled = false;
    if (!slug) return;

    const loadShared = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/shares/${encodeURIComponent(slug)}`, {
          cache: "no-store",
        });
        const payload = (await res.json()) as {
          error?: string;
          fileName?: string;
          bundle?: GHVisualiserBundle;
        };

        if (!res.ok || !payload.bundle) {
          throw new Error(payload.error || "Shared definition could not be loaded.");
        }

        if (!cancelled) {
          const name = payload.bundle.fileName || payload.fileName || "Shared Definition";
          setDisplayFileName(name);
          setDocument(payload.bundle.document, `share:${slug}`, {
            comments: payload.bundle.comments,
            groups: payload.bundle.groups,
            positions: payload.bundle.positions,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load share link.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadShared();
    return () => {
      cancelled = true;
    };
  }, [slug, setDocument]);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 mx-auto border-2 border-accent border-t-transparent rounded-full animate-spin" />
          <p className="text-muted">Loading shared Grasshopper definition...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-screen flex items-center justify-center bg-background px-4">
        <div className="text-center space-y-4 max-w-md">
          <div className="w-12 h-12 mx-auto rounded-full bg-error/10 flex items-center justify-center">
            <FileCode className="w-6 h-6 text-error" />
          </div>
          <h2 className="text-xl font-semibold">Share Link Unavailable</h2>
          <p className="text-muted text-sm">{error}</p>
          <button
            onClick={() => router.push("/")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-hover transition-colors text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            Open a local file
          </button>
        </div>
      </div>
    );
  }

  if (!document) return null;

  return (
    <ViewerWorkspace
      document={document}
      displayFileName={displayFileName}
      isSharedView
    />
  );
}

export default function SharedDefinitionPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen flex items-center justify-center bg-background">
          <div className="w-10 h-10 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <SharedDefinitionContent />
    </Suspense>
  );
}
