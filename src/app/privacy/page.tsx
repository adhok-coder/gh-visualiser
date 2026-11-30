import Link from 'next/link';
import { ArrowLeft, Shield } from 'lucide-react';

export default function PrivacyPolicyPage() {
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
            <Shield className="w-4 h-4" />
            Privacy Policy
          </div>
          <h1 className="text-3xl font-bold">GH Visualiser Privacy Policy</h1>
          <p className="text-sm text-muted">
            GH Visualiser is designed with a local-first architecture so your Grasshopper definitions stay under your control.
          </p>
        </div>

        <section className="space-y-2 text-sm leading-relaxed text-neutral-300">
          <h2 className="text-lg font-semibold text-foreground">1. Local-Only File Processing (Default Mode)</h2>
          <p>
            When you open a <code>.gh</code>, <code>.ghx</code>, or <code>.ghvis.json</code> file on GH Visualiser, decompression, XML/binary parsing, topological analysis, and diff comparisons run 100% locally inside your web browser. Files opened for local viewing are not transmitted to or stored on any server.
          </p>
          <p>
            Your node comments, semantic understanding groups, and repositioned node coordinates are saved only in your browser&apos;s <code>localStorage</code> and <code>sessionStorage</code>. Clearing your browser site data removes them immediately.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-neutral-300">
          <h2 className="text-lg font-semibold text-foreground">2. Cloud Share Links (Opt-In)</h2>
          <p>
            Only when you explicitly confirm and click <strong>Publish &amp; Copy Link</strong> does GH Visualiser upload the parsed graph JSON, comments, semantic groups, and node positions to our cloud database (Supabase, hosted in the <code>ap-south-1</code> region) to generate an unlisted <code>/share/[slug]</code> permalink.
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Unlisted share links expire automatically after <strong>30 days</strong>.</li>
            <li>Direct bulk listing of shared definitions is disabled at the database level; entries can only be retrieved by their exact 12-character slug.</li>
            <li>You receive a revocation token upon publishing and may delete a shared link immediately via the <strong>Revoke / Delete Link</strong> action.</li>
          </ul>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-neutral-300">
          <h2 className="text-lg font-semibold text-foreground">3. Server Logs, Rate Limiting &amp; Cookies</h2>
          <p>
            GH Visualiser does not use advertising trackers, third-party analytics cookies, or user profiling. Our API routes temporarily process request IP addresses in memory solely for anti-abuse rate limiting on share link creation and lookup.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-neutral-300">
          <h2 className="text-lg font-semibold text-foreground">4. Sensitive Content Notice</h2>
          <p>
            Grasshopper files sometimes embed local file paths, script blocks, or panel text. Review your definition before generating a public unlisted link, or use the offline <strong>Bundle (.ghvis.json)</strong> export for confidential projects.
          </p>
        </section>
      </div>
    </div>
  );
}
