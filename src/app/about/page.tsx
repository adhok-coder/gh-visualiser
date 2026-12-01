import Link from 'next/link';
import { ArrowLeft, Compass } from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-background text-foreground px-6 py-12">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-muted hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to GH Visualiser
          </Link>
          <span className="text-xs text-muted">Thesis Project · 2026</span>
        </div>

        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent">
            <Compass className="w-4 h-4" />
            About GH Visualiser
          </div>
          <h1 className="text-3xl font-bold">Zero-Install Grasshopper Graph Inspection</h1>
          <p className="text-sm text-muted">
            Created by Adhokshaja as an architectural computational design thesis prototype to make parametric definitions transparent, reviewable, and AI-readable without launching Rhino.
          </p>
        </div>

        <section className="space-y-2 text-sm leading-relaxed text-neutral-300">
          <h2 className="text-lg font-semibold text-foreground">Why It Exists</h2>
          <p>
            Grasshopper (<code>.gh</code>) files store computational geometry pipelines in compressed binary archives that normally require a Rhino license, matching third-party plugins, and several minutes of startup time just to verify inputs or review logic. GH Visualiser decodes raw Deflate binary streams and XML <code>.ghx</code> files directly inside your browser.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-neutral-300">
          <h2 className="text-lg font-semibold text-foreground">Core Capabilities</h2>
          <p>
            Built with Next.js, TypeScript, and React Flow, GH Visualiser renders native-bounds Grasshopper capsules, Fancy Wires, nested Cluster drilldown, static topological analysis (Critical Path, Hubs, Orphans, Cycles), version diffs, crisp PNG/PDF documentation reports, bidirectional Grasshopper clipboard copy/paste, and AI-ready JSON exports (<code>gh-visualiser/ai-graph/v1</code>).
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-neutral-300">
          <h2 className="text-lg font-semibold text-foreground">Open Source &amp; Architecture</h2>
          <p>
            All parsing runs locally by default with zero telemetry. Optional 30-day read-only share links are stored via row-level-isolated Supabase RPC endpoints. Full architecture documentation and parser stress benchmarks are published in the{' '}
            <a
              href="https://github.com/adhok-coder/gh-visualiser"
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent underline underline-offset-4"
            >
              GitHub repository
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
