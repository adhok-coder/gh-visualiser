import Link from 'next/link';
import { ArrowLeft, Mail } from 'lucide-react';

export default function ContactPage() {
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
          <span className="text-xs text-muted">Support &amp; Research Inquiries</span>
        </div>

        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent">
            <Mail className="w-4 h-4" />
            Contact
          </div>
          <h1 className="text-3xl font-bold">Contact GH Visualiser</h1>
          <p className="text-sm text-muted">
            Questions about the parser, thesis research collaboration, security disclosures, or shared link takedowns can be sent through the channels below.
          </p>
        </div>

        <section className="space-y-2 text-sm leading-relaxed text-neutral-300">
          <h2 className="text-lg font-semibold text-foreground">Creator &amp; Maintainer</h2>
          <p>
            GH Visualiser is created and maintained by <strong>Adhokshaja</strong>. For direct inquiries, academic evaluation feedback, or data-removal requests related to shared definitions, email{' '}
            <a
              href="mailto:adhokshajakalal@gmail.com"
              className="text-accent underline underline-offset-4"
            >
              adhokshajakalal@gmail.com
            </a>
            .
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-neutral-300">
          <h2 className="text-lg font-semibold text-foreground">Bug Reports &amp; Feature Requests</h2>
          <p>
            If a specific <code>.gh</code> or <code>.ghx</code> component fails to parse cleanly, or if you encounter canvas layout or clipboard issues, please open an issue on{' '}
            <a
              href="https://github.com/adhok-coder/gh-visualiser/issues"
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent underline underline-offset-4"
            >
              GitHub Issues (adhok-coder/gh-visualiser)
            </a>
            .
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-neutral-300">
          <h2 className="text-lg font-semibold text-foreground">Revoking Shared Links</h2>
          <p>
            Each published permalink issues a private delete token inside your browser session for instant self-service revocation, and all shared links automatically expire after 30 days. See our{' '}
            <Link href="/privacy" className="text-accent underline underline-offset-4">
              Privacy Policy
            </Link>{' '}
            for details.
          </p>
        </section>
      </div>
    </div>
  );
}
