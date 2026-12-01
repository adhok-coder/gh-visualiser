import { NextResponse, type NextRequest } from 'next/server';

const HOME_MARKDOWN = `# GH Visualiser

Browser-native viewer, topology analyser, version diff tool, and AI-graph bridge for Rhinoceros Grasshopper (\`.gh\` and \`.ghx\`) definitions — no Rhino installation required.

- **Live URL:** https://ghviz.vercel.app
- **Creator:** Adhokshaja (Thesis Project, 2026)
- **Source Code:** https://github.com/adhok-coder/gh-visualiser
- **Agent Instructions:** https://ghviz.vercel.app/llms.txt
- **Sitemap:** https://ghviz.vercel.app/sitemap.xml

## Core Capabilities
- **Client-Side Binary & XML Parser:** Parses raw-Deflate \`.gh\` and XML \`.ghx\` archives locally in the browser, including nested Cluster drilldown.
- **Interactive Canvas Editing:** Drag nodes, move entire groups via header labels, connect or disconnect wires, and copy/paste Grasshopper \`<Archive>\` XML directly with Rhino/Grasshopper.
- **Static Analyzers & AI Export:** Computes Critical Path, Hubs, Orphans, Cycles, version diffs, full-resolution PNG/PDF reports, and \`gh-visualiser/ai-graph/v1\` JSON.
- **Privacy-First Cloud Sharing:** Optional 30-day read-only links at \`/share/[id]\` with delete-token revocation ([Privacy Policy](https://ghviz.vercel.app/privacy), [Terms](https://ghviz.vercel.app/terms)).

## Key Pages
- \`/\` — Upload \`.gh\`, \`.ghx\`, or \`.ghvis.json\` files or open built-in samples (\`icosahedron-weave.gh\`, \`parametric-massing.gh\`, \`ladybug-sunpath.gh\`, \`wind-cluster-sample.gh\`).
- \`/viewer\` — Interactive Grasshopper graph inspector and export workspace.
- \`/about\` — Project background and technical architecture.
- \`/contact\` — Support, bug reporting, and maintainer contact.
`;

const KNOWN_MARKDOWN_PAGES: Record<string, string> = {
  '/': HOME_MARKDOWN,
  '/viewer': `# GH Visualiser — Interactive Canvas Workspace

Open a \`.gh\`, \`.ghx\`, or \`.ghvis.json\` file from https://ghviz.vercel.app/ (or paste Grasshopper XML with \`Ctrl+V\`) to inspect components, trace wires, run topology/diff checks, and export \`gh-visualiser/ai-graph/v1\` JSON or PDF/PNG reports.

See https://ghviz.vercel.app/llms.txt for agent guidance.`,
  '/about': `# About GH Visualiser

Created by Adhokshaja as a computational design thesis prototype enabling browser-native Grasshopper inspection without Rhino. Source: https://github.com/adhok-coder/gh-visualiser`,
  '/contact': `# Contact GH Visualiser

Maintainer: Adhokshaja (adhokshajakalal@gmail.com). Issues & source: https://github.com/adhok-coder/gh-visualiser/issues`,
  '/privacy': `# GH Visualiser Privacy Policy

All \`.gh\`, \`.ghx\`, and \`.ghvis.json\` parsing runs 100% locally in your browser unless you explicitly create a 30-day share link. Full text: https://ghviz.vercel.app/privacy`,
  '/terms': `# GH Visualiser Terms & Conditions

Provided as an open thesis tool for reviewing Grasshopper definitions. Full text: https://ghviz.vercel.app/terms`,
};

function wantsMarkdown(request: NextRequest): boolean {
  const accept = (request.headers.get('accept') ?? '').toLowerCase();
  return accept.includes('text/markdown');
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!wantsMarkdown(request)) {
    const res = NextResponse.next();
    res.headers.set('Vary', 'Accept');
    return res;
  }

  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const knownMd = KNOWN_MARKDOWN_PAGES[normalized];
  if (knownMd) {
    return new NextResponse(knownMd, {
      status: 200,
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        Vary: 'Accept',
        'Cache-Control': 'public, max-age=0, must-revalidate',
      },
    });
  }

  if (normalized.startsWith('/share/') && normalized.length > '/share/'.length) {
    const slug = normalized.slice('/share/'.length);
    return new NextResponse(
      `# Shared Grasshopper Definition (${slug})\n\nInteractive viewer: https://ghviz.vercel.app/share/${slug}\nJSON API: https://ghviz.vercel.app/api/shares/${slug}\nDocumentation: https://ghviz.vercel.app/llms.txt\n`,
      {
        status: 200,
        headers: {
          'Content-Type': 'text/markdown; charset=utf-8',
          Vary: 'Accept',
        },
      },
    );
  }

  return new NextResponse(
    `# 404 — Page Not Found\n\nThe requested path \`${pathname}\` does not exist on GH Visualiser (https://ghviz.vercel.app).\n\nAvailable resources:\n- Agent Guide: https://ghviz.vercel.app/llms.txt\n- Sitemap: https://ghviz.vercel.app/sitemap.xml\n- Homepage: https://ghviz.vercel.app/\n`,
    {
      status: 404,
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        Vary: 'Accept',
      },
    },
  );
}

export const config = {
  matcher: [
    '/',
    '/((?!api|_next/static|_next/image|samples|favicon\\.ico|icon\\.png|apple-icon\\.png|llms\\.txt|sitemap\\.xml|.*\\.(?:svg|png|jpg|jpeg|webp|ico|gh|ghx)$).*)',
  ],
};
