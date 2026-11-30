import Link from 'next/link';
import { ArrowLeft, FileText } from 'lucide-react';

export default function TermsPage() {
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
          <span className="text-xs text-muted">Last updated: November 2026</span>
        </div>

        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent">
            <FileText className="w-4 h-4" />
            Terms &amp; Conditions
          </div>
          <h1 className="text-3xl font-bold">GH Visualiser Terms &amp; Conditions</h1>
          <p className="text-sm text-muted">
            By using GH Visualiser, you agree to the following terms governing this academic research tool and web application.
          </p>
        </div>

        <section className="space-y-2 text-sm leading-relaxed text-neutral-300">
          <h2 className="text-lg font-semibold text-foreground">1. Purpose &amp; Scope</h2>
          <p>
            GH Visualiser is an academic thesis software tool developed to inspect, annotate, group, and statically analyze Grasshopper (<code>.gh</code> / <code>.ghx</code>) definition files without executing Rhino.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-neutral-300">
          <h2 className="text-lg font-semibold text-foreground">2. Intellectual Property</h2>
          <p>
            You retain 100% ownership and intellectual property rights over any Grasshopper definitions, scripts, comments, and semantic groups you inspect or share through the application. We claim no ownership over your uploaded content.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-neutral-300">
          <h2 className="text-lg font-semibold text-foreground">3. No Engineering Warranty (&ldquo;AS-IS&rdquo;)</h2>
          <p>
            GH Visualiser performs static inspection only and does not execute geometric kernels, structural solvers, or environmental simulations. Visualizations, topological summaries, diffs, and AI-exported JSON graphs are provided <strong>&ldquo;AS-IS&rdquo;</strong> without warranty of any kind and are not a substitute for running definitions in Rhinoceros/Grasshopper or obtaining professional AEC engineering sign-off.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-neutral-300">
          <h2 className="text-lg font-semibold text-foreground">4. Acceptable Use</h2>
          <p>
            You agree not to upload maliciously crafted decompression bombs, automated spam, unlawful content, or attempt to circumvent rate limits and API access controls. Shared links that violate these terms or exceed storage limits may be removed without notice.
          </p>
        </section>
      </div>
    </div>
  );
}
