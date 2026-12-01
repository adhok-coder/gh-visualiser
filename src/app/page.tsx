"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  Upload,
  Eye,
  MessageSquare,
  Share2,
  Code2,
  Zap,
  ArrowRight,
  Sparkles,
} from "lucide-react";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)));
  }
  return btoa(parts.join(""));
}

const SAMPLE_FILES = [
  {
    label: "Icosahedron Weave",
    ext: ".gh",
    path: "/samples/icosahedron-weave.gh",
  },
  {
    label: "Parametric Massing",
    ext: ".gh",
    path: "/samples/parametric-massing.gh",
  },
  {
    label: "Ladybug Sunpath",
    ext: ".gh",
    path: "/samples/ladybug-sunpath.gh",
  },
  {
    label: "Wind + Cluster",
    ext: ".gh",
    path: "/samples/wind-cluster-sample.gh",
  },
];

const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      name: "GH Visualiser",
      applicationCategory: "DesignApplication",
      operatingSystem: "Web Browser",
      url: "https://ghviz.vercel.app",
      description:
        "Browser-native Grasshopper (.gh/.ghx) graph visualiser, topology analyser, version diff tool, and AI-graph bridge.",
      keywords: [
        "Grasshopper viewer",
        "Grasshopper .gh online viewer",
        "Rhino Grasshopper visualiser",
        "parametric design",
      ],
      author: {
        "@type": "Person",
        name: "Adhokshaja",
      },
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
    },
    {
      "@type": "Organization",
      name: "GH Visualiser",
      url: "https://ghviz.vercel.app",
      sameAs: ["https://github.com/adhok-coder/gh-visualiser"],
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "technical support",
        email: "adhokshajakalal@gmail.com",
        url: "https://ghviz.vercel.app/contact",
      },
      address: {
        "@type": "PostalAddress",
        addressCountry: "IN",
      },
    },
  ],
};

export default function HomePage() {
  const router = useRouter();
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleFile = useCallback(
    async (file: File) => {
      const lower = file.name.toLowerCase();
      if (
        !lower.endsWith(".gh") &&
        !lower.endsWith(".ghx") &&
        !lower.endsWith(".json")
      ) {
        alert("Please upload a .gh, .ghx, or .ghvis.json file");
        return;
      }

      if (file.size > MAX_UPLOAD_BYTES) {
        alert("File exceeds the 10 MB client safety limit.");
        return;
      }

      setIsLoading(true);
      try {
        const buffer = await file.arrayBuffer();
        const base64 = arrayBufferToBase64(buffer);

        sessionStorage.setItem("gh-file-data", base64);
        sessionStorage.setItem("gh-file-name", file.name);
        sessionStorage.setItem(
          "gh-file-type",
          lower.endsWith(".json") ? "bundle" : lower.endsWith(".ghx") ? "ghx" : "gh"
        );

        router.push("/viewer");
      } catch (err) {
        console.error(err);
        alert("Failed to read file. If the file is over 4MB, try a smaller definition.");
        setIsLoading(false);
      }
    },
    [router]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  return (
    <div className="min-h-screen flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
      />
      {/* Header */}
      <header className="border-b border-border px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Image
            src="/gh-icon.png"
            alt="GH Visualiser logo"
            width={36}
            height={36}
            className="w-9 h-9 shrink-0"
            priority
          />
          <h1 className="text-lg font-semibold">GH Visualiser</h1>
          <span className="text-xs px-2 py-0.5 rounded-full bg-accent/10 text-accent border border-accent/20">
            Thesis Prototype
          </span>
        </div>
        <span className="text-xs text-muted">No Rhino Required</span>
      </header>

      {/* Hero */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-14">
        <div className="max-w-3xl text-center space-y-5">
          <h2 className="text-4xl md:text-5xl font-bold tracking-tight">
            View Grasshopper definitions
            <br />
            <span className="text-accent">without Rhino</span>
          </h2>
          <p className="text-base md:text-lg text-muted max-w-xl mx-auto">
            Drop any <code className="text-foreground">.gh</code> or{" "}
            <code className="text-foreground">.ghx</code> file to inspect its
            components, wires, and groups — then comment, regroup by your
            understanding, or export structured JSON for AI agents.
          </p>
        </div>

        {/* Upload Zone */}
        <div
          className={`mt-10 w-full max-w-xl border-2 border-dashed rounded-xl p-10 text-center transition-all cursor-pointer ${
            isDragging
              ? "border-accent bg-accent/5 scale-[1.02]"
              : "border-border hover:border-muted bg-surface/40"
          } ${isLoading ? "opacity-50 pointer-events-none" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => document.getElementById("file-input")?.click()}
        >
          <input
            id="file-input"
            type="file"
            accept=".gh,.ghx,.json"
            className="hidden"
            onChange={handleFileInput}
          />
          {isLoading ? (
            <div className="space-y-3">
              <div className="w-10 h-10 mx-auto border-2 border-accent border-t-transparent rounded-full animate-spin" />
              <p className="text-muted">Reading Grasshopper file...</p>
            </div>
          ) : (
            <>
              <Upload
                className={`w-10 h-10 mx-auto mb-3 ${
                  isDragging ? "text-accent" : "text-muted"
                }`}
              />
              <p className="text-foreground font-medium">
                Drop your .gh, .ghx, or .ghvis.json file here
              </p>
              <p className="text-sm text-muted mt-1">
                100% client-side parsing · nothing leaves your browser
              </p>
            </>
          )}
        </div>

        {/* Sample files */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <span className="text-xs text-muted flex items-center gap-1 mr-1">
            <Sparkles className="w-3.5 h-3.5 text-accent" />
            Try a sample:
          </span>
          {SAMPLE_FILES.map((sample) => (
            <button
              key={sample.path}
              onClick={() =>
                router.push(`/viewer?sample=${encodeURIComponent(sample.path)}`)
              }
              className="px-3 py-1.5 rounded-lg text-xs bg-surface border border-border hover:border-accent/50 hover:bg-surface-hover transition-colors flex items-center gap-1.5"
            >
              <span>{sample.label}</span>
              <span className="text-[10px] font-mono text-accent">
                {sample.ext}
              </span>
            </button>
          ))}
        </div>

        {/* Features */}
        <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-5 max-w-4xl w-full">
          {[
            {
              icon: Eye,
              title: "Instant Preview",
              desc: "See every component, wire, slider value, panel text, and script on an interactive canvas.",
            },
            {
              icon: MessageSquare,
              title: "Comment & Regroup",
              desc: "Add notes to any node and draw semantic groups based on your understanding — saved locally.",
            },
            {
              icon: Code2,
              title: "AI-Ready JSON",
              desc: "Export a clean graph JSON with natural-language wire descriptions for LLM agents.",
            },
            {
              icon: Zap,
              title: "No Rhino Needed",
              desc: "Zero install, zero license. Directly parses compressed binary .gh archives in the browser.",
            },
            {
              icon: ArrowRight,
              title: "Quick Verification",
              desc: "Glance at the summary and entry inputs to confirm you have the right file before sending.",
            },
            {
              icon: Share2,
              title: "Non-Destructive Layer",
              desc: "Your annotations and custom groups sit in an overlay layer without altering the original file.",
            },
          ].map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="p-5 rounded-xl border border-border bg-surface hover:bg-surface-hover transition-colors"
            >
              <Icon className="w-5 h-5 text-accent mb-3" />
              <h3 className="font-medium mb-1">{title}</h3>
              <p className="text-sm text-muted">{desc}</p>
            </div>
          ))}
        </div>

        <footer className="mt-16 text-center text-xs text-muted flex flex-wrap items-center justify-center gap-3">
          <span>GH Visualiser · Thesis Project · Created by Adhokshaja · 2026</span>
          <span>·</span>
          <Link href="/about" className="hover:text-foreground underline underline-offset-4">
            About
          </Link>
          <span>·</span>
          <Link href="/contact" className="hover:text-foreground underline underline-offset-4">
            Contact
          </Link>
          <span>·</span>
          <Link href="/privacy" className="hover:text-foreground underline underline-offset-4">
            Privacy Policy
          </Link>
          <span>·</span>
          <Link href="/terms" className="hover:text-foreground underline underline-offset-4">
            Terms &amp; Conditions
          </Link>
        </footer>
      </main>
    </div>
  );
}
