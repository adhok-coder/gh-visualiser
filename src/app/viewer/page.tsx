"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, FileCode } from "lucide-react";
import ViewerWorkspace from "@/components/viewer/ViewerWorkspace";
import { parseGHFile, parseGHXFile } from "@/lib/parser";
import { parseAnnotatedBundle } from "@/lib/analysis/bundle";
import { useViewerStore } from "@/store/useViewerStore";
import type { GHDocument } from "@/lib/types/gh-schema";

function ViewerContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sampleParam = searchParams.get("sample");

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [displayFileName, setDisplayFileName] = useState("Definition");
  const { document, setDocument } = useViewerStore();

  useEffect(() => {
    let cancelled = false;

    const loadFile = async () => {
      setLoading(true);
      setError(null);

      try {
        let bytes: Uint8Array;
        let fileName: string;
        let fileType: string;

        if (sampleParam) {
          const res = await fetch(sampleParam);
          if (!res.ok) throw new Error(`Could not load sample file (${res.status})`);
          const buf = await res.arrayBuffer();
          bytes = new Uint8Array(buf);
          fileName = sampleParam.split("/").pop() || "sample.gh";
          fileType = fileName.toLowerCase().endsWith(".json")
            ? "bundle"
            : fileName.toLowerCase().endsWith(".ghx")
              ? "ghx"
              : "gh";
        } else {
          const base64 = sessionStorage.getItem("gh-file-data");
          const storedName = sessionStorage.getItem("gh-file-name");
          const storedType = sessionStorage.getItem("gh-file-type");

          if (!base64 || !storedName) {
            router.replace("/");
            return;
          }

          const binaryString = atob(base64);
          bytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          fileName = storedName;
          fileType = storedType || "gh";
        }

        if (fileType === "bundle") {
          const text = new TextDecoder().decode(bytes);
          const bundle = parseAnnotatedBundle(text);
          if (!cancelled) {
            setDisplayFileName(bundle.fileName);
            setDocument(bundle.document, bundle.fileName, {
              comments: bundle.comments,
              groups: bundle.groups,
              positions: bundle.positions,
            });
          }
        } else {
          let parsed: GHDocument;
          if (fileType === "ghx") {
            const text = new TextDecoder().decode(bytes);
            parsed = parseGHXFile(text);
          } else {
            parsed = parseGHFile(bytes.buffer as ArrayBuffer);
          }

          if (!parsed.metadata.name || parsed.metadata.name === "Untitled Definition") {
            parsed.metadata.name = fileName.replace(/\.(gh|ghx)$/i, "");
          }

          if (!cancelled) {
            setDisplayFileName(fileName);
            setDocument(parsed, fileName);
          }
        }
      } catch (err) {
        console.error("Parse error:", err);
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to parse the Grasshopper file."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadFile();
    return () => {
      cancelled = true;
    };
  }, [router, sampleParam, setDocument]);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 mx-auto border-2 border-accent border-t-transparent rounded-full animate-spin" />
          <p className="text-muted">Parsing Grasshopper definition...</p>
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
          <h2 className="text-xl font-semibold">Parse Error</h2>
          <p className="text-muted text-sm">{error}</p>
          <button
            onClick={() => router.push("/")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-hover transition-colors text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            Try another file
          </button>
        </div>
      </div>
    );
  }

  if (!document) return null;

  return <ViewerWorkspace document={document} displayFileName={displayFileName} />;
}

export default function ViewerPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen flex items-center justify-center bg-background">
          <div className="w-10 h-10 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <ViewerContent />
    </Suspense>
  );
}
