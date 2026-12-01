# GH Visualiser — Technical Report: Architecture, Security, & Empirical Evaluation

**Author:** Adhokshaja  
**Live Deployment:** https://ghviz.vercel.app  
**Source Repository:** https://github.com/adhok-coder/gh-visualiser  
**Documentation Companion:** [User Study Protocol](./User-Study-Protocol.md)

---

## 1. Research Territory & Problem Statement

Visual Programming Languages (VPLs) such as **Grasshopper 3D** (for Rhinoceros) are foundational to parametric form-finding, environmental simulation, and computational engineering workflows across Architecture, Engineering, and Construction (AEC). However, inspecting, verifying, and handing off `.gh` definitions introduces persistent socio-technical bottlenecks:

1. **Software & Cold-Start Barrier:** Even checking which parameters a `.gh` definition exposes requires launching Rhino and Grasshopper on a licensed workstation with matching third-party plugins installed.
2. **The "Black Box" & Knowledge-Loss Problem:** Unannotated node-wire graphs—particularly nested **Clusters**—become opaque silos during multidisciplinary coordination and staff turnover.
3. **Opaque Binary Versioning:** Production `.gh` files are raw-Deflate compressed binary archives, preventing standard `git diff` review or lightweight inspection outside Rhino.
4. **AI Agent Opacity:** LLM-based assistants cannot directly inspect binary `.gh` files without an intermediate, semantically structured graph schema.

### Contribution Statement
*GH Visualiser contributes (1) a zero-install, browser-native binary `.gh` and XML `.ghx` parser with recursive Cluster extraction, (2) a Grasshopper-faithful interactive canvas supporting wire editing, group-wide dragging, and bidirectional Grasshopper clipboard (`Ctrl+C`/`Ctrl+V`) round-tripping, (3) non-destructive semantic grouping, annotation, topological analysis, and version diffing, and (4) a hardened, privacy-preserving cloud sharing architecture (`https://ghviz.vercel.app`) backed by `gh-visualiser/ai-graph/v1` and `gh-visualiser/bundle/v1` export formats.*

---

## 2. System Architecture & Technology Stack

```mermaid
flowchart TD
    Upload["Dropzone / Sample Loader (.gh, .ghx, .ghvis.json) or Ctrl+V Paste GH"] --> Parser["Client-Side Parser (TypeScript + pako + fast-xml-parser)"]
    Parser --> Graph["GHDocument (Components, Wires, Groups, Scribbles, Clusters)"]
    Graph --> Canvas["Interactive Canvas (@xyflow/react + Wire Connect/Delete + Group Drag)"]
    Graph --> Topo["Topological Analyzer (Critical Path, Hubs, Orphans, Cycles)"]
    Graph --> Diff["Version Diff Engine (Added / Removed / Modified)"]
    Graph --> Export["AI JSON, GHX Clipboard Copy, Full-Res PNG, Printable PDF Report"]
    Canvas --> Overlay["Non-Destructive Overlay (Comments, Semantic Groups, Custom Positions)"]
    Overlay --> Bundle["Portable .ghvis.json Bundle"]
    Overlay --> Cloud["Hardened Share API (/api/shares -> Supabase RPC + RLS)"]
```

### 2.1 Technology Evaluation & Stack Rationale

| Layer | Chosen Stack | Primary Rationale | Tradeoffs / Alternatives Considered |
|---|---|---|---|
| **Application Framework** | Next.js (App Router) + TypeScript | Unified strict typing across parser, analyzers, React UI, and serverless API routes (`/api/shares`, `/share/[id]`). | Pure client SPA avoids server routes but cannot host short `/share/[id]` SSR metadata or server-enforced API rate limiting. |
| **Canvas Rendering** | `@xyflow/react` + Zustand | Hardware-accelerated pan/zoom, custom Grasshopper capsules, Fancy Wire Bezier SVG paths, and interactive handle wiring/group drag hooks. | Raw HTML5 Canvas or WebGL offers higher particle throughput at 5,000+ nodes but loses crisp DOM typography and native React UI integration. |
| **Binary & XML Parsing** | `pako` + `fast-xml-parser` | Pure client-side parsing ensures proprietary Rhino/AEC models never leave the user's browser unless explicitly shared. | Server-side `Rhino.Compute` / Python (`ghhops`) requires Rhino licensing and uploads user intellectual property by default. |
| **Cloud Persistence** | Supabase (PostgreSQL, `ap-south-1`) | Managed PostgreSQL JSONB storage with Row-Level Security (RLS) and `SECURITY DEFINER` RPC isolation + 30-day TTL. | Stateless URL hash encoding avoids a database altogether but fails browser URL length limits (~2–8 KB) on real `.gh` bundles. |

---

## 3. Methodology: Parsing, Interactive Editing, & Clipboard Round-Tripping

### 3.1 Binary `.gh` & `.ghx` Parsing
Inspection against Grasshopper's `GH_IO` archive format established that `.gh` files are **raw Deflate streams** (without zlib/gzip wrappers) encoding a nested `GH_Chunk` / `GH_Item` hierarchy:
- **Chunk Header:** `[7-bit length UTF-8 Name][int32 Index][int32 ItemCount][int32 ChunkCount][Items...][SubChunks...]`
- **Wire Resolution:** Input parameters record `Source` GUID references pointing to upstream output `InstanceGuid`s. The parser constructs a global parameter-owner map—covering multi-port components and single-parameter nodes (`Number Slider`, `Panel`, `Relay`, geometry params)—to resolve directed `GHWire` edges.
- **Recursive Cluster Extraction:** Nested `Cluster` components store compressed inner definitions inside `ClusterDocument` `gh_bytearray` items (`type_code = 20`), parsed recursively into `component.clusterDocument` for browser breadcrumb drilldown.

### 3.2 Interactive Graph Manipulation & Grasshopper Clipboard Sync
To support collaborative review and quick iterative adjustments outside Rhino:
1. **Interactive Wiring (`GHCanvas` & `useViewerStore`):** Reviewers drag from any output handle to any input handle (`connectWire`) or select any wire and press `Delete`/`Backspace` (`removeWires`). Topology, AI JSON exports, bundles, and clipboard exports update dynamically.
2. **Group-Wide Dragging (`GHGroupNode`):** Dragging the `.gh-group-drag-handle` label bar on any Author Group or Semantic Note Group translates all member components and connected wires smoothly in real time while preserving interior click-selection and port wiring.
3. **Bidirectional Grasshopper Clipboard (`src/lib/parser/ghx-clipboard.ts`):** Because Grasshopper's native `Ctrl+C` / `Ctrl+V` uses plain UTF-8 `<Archive>` XML on the system clipboard:
   - **Grasshopper → GH Visualiser:** `Paste GH` or pressing `Ctrl+V` on the canvas detects `<Archive>` XML and parses pasted nodes directly into the viewer.
   - **GH Visualiser → Grasshopper:** `Copy GH` serializes the active or selected nodes, positions, slider/panel values, and edited wires back into `<Archive>` GHX XML for direct `Ctrl+V` pasting onto a Grasshopper canvas. *(Known limitation: internalized binary geometry inside `.gh` parameters is not preserved across normalized `GHDocument` round-tripping.)*

### 3.3 Visual Reporting & Exports
- **Full-Resolution PNG (`CanvasControls`):** Uses React Flow's `getNodesBounds` and `getViewportForBounds` on `.react-flow__viewport` (up to `4800×3600` at `pixelRatio: 2`) rather than screen-clipped DOM capture, keeping component labels and ports sharp regardless of screen zoom.
- **Printable PDF Report (`PrintReport` + `@media print`):** Generates a light-mode report preview embedding the high-resolution canvas diagram alongside summary metrics, entry inputs/sliders, semantic groups, reviewer comments, and a full component inventory table.

---

## 4. Security, Privacy, & Compliance Architecture

All parsing, topological analysis, and local exports execute **100% client-side** with zero telemetry. Cloud sharing and web delivery are hardened across four layers:

| Layer | Implemented Controls |
|---|---|
| **HTTP Security Headers** (`next.config.ts`) | `poweredByHeader: false`, `Content-Security-Policy` (`default-src 'self'`, `connect-src 'self' https://*.supabase.co`, `frame-ancestors 'none'`), `Strict-Transport-Security` (`max-age=63072000; includeSubDomains; preload`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`. |
| **Parser DoS Protections** | `10 MB` upload cap, `25 MB` Deflate decompression cap (`binary-reader.ts`), `64`-level chunk recursion cap, `processEntities: false` XML hardening against XXE (`xml-reader.ts`), and `5`-level Cluster recursion limit (`graph-builder.ts`). |
| **API & Input Hardening** (`/api/shares`) | `4 MB` payload cap, strict JSON validation (`400` on malformed JSON, generic `500` errors), `__proto__`/`constructor`/`prototype` key stripping (`sanitizeBundle`), bounded sliding-window rate limits (`POST`: 15/10m, `GET`: 120/1m, `DELETE`: 30/10m), pre-share confirmation modal, and sanitized download filenames. |
| **Database Isolation & Legal** | Supabase `shared_definitions` direct `SELECT` locked down via RLS (`[]`); access flows solely through `SECURITY DEFINER` RPCs (`create_shared_definition`, `get_shared_definition_by_slug`, `delete_shared_definition`) with `30`-day TTL and SHA-256 `deleteToken` revocation. Legal disclosures published at `/privacy` and `/terms`. |

---

## 5. Observed Verification & Benchmark Results

### 5.1 Real-World Parser Stress Benchmarks
The TypeScript parser (`parseGHFile` / `parseGHXFile`) and analyzers were evaluated against two independent real-world definition corpora:

| Corpus | Files Tested | Valid Files Parsed | Parse Success Rate | Components | Wires | Nested Clusters | Notes |
|---|---:|---:|---:|---:|---:|---:|---|
| Local AEC Portfolio (`.gh` / `.ghx`) | 104 | 104 / 104 | **100%** | 5,595 | 6,535 | 5 | Zero failures |
| McNeel Discourse Grasshopper Forum | 75 | 74 / 74 valid | **100% of valid** | 4,516 | 5,380 | 25 | 1 forum file (`224033_42_Bali.gh`) contained 927 KB of `0x00` null bytes; flagged cleanly |
| **Combined Total** | **179** | **178 / 178 valid** | **100% of valid** | **10,111** | **11,915** | **30** | Continuous regression suite in `tests/parser.check.mjs` |

Current bundled sample regression suite (`npm test` after latest feature additions):
- `icosahedron-weave.gh`: `29` components, `32` wires, `31` groups
- `parametric-massing.gh`: `40` components, `28` wires, `0` groups
- `ladybug-sunpath.gh`: `42` components, `54` wires, `12` groups
- `wind-cluster-sample.gh`: `160` components, nested Cluster `MeshPlane` (`7` inner components)

### 5.2 Production Security & Threat Verification
- **Dependency Audit:** `npm audit` reported `0` vulnerabilities.
- **Endpoint Validation (`https://ghviz.vercel.app`):** Verified `HTTP 200` on `/`, `/viewer`, `/privacy`, and `/terms` with all CSP/HSTS/XFO security headers present; confirmed `400` on malformed JSON / invalid slugs, `401` on missing `x-delete-token`, `404` on unknown slugs, and full E2E `POST 201 -> GET 200 (with __proto__ stripped) -> DELETE 200 -> GET 404` against live Supabase.
- **VirusTotal URL Scan (`2026-11-30T03:40:20Z`):** Across `93` security engines on `https://gh-visualiser.vercel.app`, **`57`** marked clean/harmless (including Google Safe Browsing, Phishtank, OpenPhish, Kaspersky, BitDefender, ESET), **`35`** were unrated, **`0`** suspicious, and **`1`** heuristic blacklist flag (`LevelBlue`: `"phishing"`, characteristic of shared newly-provisioned `*.vercel.app` subdomains).

---

## 6. AI-Agentic Input & Concept Evaluation

### 6.1 Concept Evaluation: GH Visualiser as an Agent-Ready Parametric Input Bridge
In AI-assisted AEC workflows, large language models and autonomous coding agents cannot directly parse raw Deflate `.gh` binaries or infer logic from disconnected `InstanceGuid` strings. GH Visualiser addresses this concept gap in two directions:
- **Structured Agent Context (`gh-visualiser/ai-graph/v1`):** `buildAIExportJson` ([ai-export.ts](../src/lib/analysis/ai-export.ts)) converts binary/XML Grasshopper files into deterministic, LLM-friendly JSON containing:
  - `summary`: plain-English overview of component count, wire count, entry inputs, sliders, terminal outputs, top categories, and script nodes.
  - `nodes`: resolved component names, nicknames, categories, enabled states, `inputs`/`outputs`, `embeddedData` (slider ranges/values, panel text, expressions), and human review `comments`.
  - `connections`: denormalized edge descriptions (`from.fromParam -> to.toParam`) resolving cryptic parameter GUIDs into readable dataflow paths.
  - `authorGroups` & `userUnderstandingGroups`: semantic sub-graph boundaries with reviewer descriptions.
- **Bidirectional Agent-to-Grasshopper Loop:** Combined with `serializeDocumentToGhx` (`Copy GH`) and `Paste GH`, an AI agent or human reviewer can inspect topology, propose parameter/wiring adjustments in structured form, and copy clean `<Archive>` GHX XML back onto a live Grasshopper canvas.
- **Current Concept Gap:** While the app outputs copyable/downloadable `ai-graph/v1` JSON interactively in the browser, it does not yet expose a headless HTTP/MCP tool endpoint or URL-addressable JSON serializer for shared definitions (`/api/shares/[slug]?format=ai-graph`).

### 6.2 Live Website Agent-Readiness Audit (`Is Agentic`)
An automated technical audit of **https://ghviz.vercel.app** via `npx is-agentic https://ghviz.vercel.app --json` (`scanned_at: 2026-12-01T09:57:51.949Z`, [Is Agentic Report](https://is-agentic.com/scan/ghviz.vercel.app)) scored the deployed web application at **`68 / 100`** (*"Important blockers remain"*):

| Audit Tier | Earned / Available | Passing / Total | Key Observations |
|---|---:|---:|---|
| **Essential** | `60 / 80` | `4 / 6` | Clean `404` status (partial: no Markdown body on `Accept: text/markdown`); homepage fails `markdown-negotiation-vary` (`Accept: text/markdown` returns HTML without `Vary: Accept`). |
| **Recommended** | `6.7 / 20` | `2 / 9` | Privacy page (`/privacy`) verified; missing `/llms.txt` agent instructions, `SoftwareApplication` JSON-LD, `/sitemap.xml`, canonical/`og:image`/`og:type` metadata, and `/about` + `/contact` trust pages. |
| **Bonus** | `+1` | `4` positive signals | Additive machine-readability signals detected. |

**Prioritized Remediation Path (to raise site agent-readiness above 90/100):**
1. Add Next.js Routing Middleware supporting `Accept: text/markdown` (returning concise Markdown overview + `Vary: Accept`) on `/` and `404` responses.
2. Publish `/llms.txt` documenting when AI agents should invoke GH Visualiser (`ai-graph/v1` schema, `/share/[id]` inspection, Grasshopper XML clipboard format).
3. Add `SoftwareApplication` JSON-LD, `/sitemap.xml`, `<link rel="canonical">`, `og:image`/`og:type`, and `/about` + `/contact` pages.

---

## 7. Human User Study Status & Next Steps

Empirical human-subjects evaluation has **not yet been conducted**; no participant timing, comprehension, or System Usability Scale (SUS) metrics have been fabricated or recorded. All evaluation tasks (T1–T3), counterbalancing rules (`A -> B` vs. `B -> A` for Rhino 8 + Grasshopper vs. `https://ghviz.vercel.app`), the 10-item SUS instrument, and semi-structured interview prompts are finalized in [User-Study-Protocol.md](./User-Study-Protocol.md) for `n = 8–12` AEC participants. Once sessions are executed, raw participant results will be appended here to test **RQ1** (verification speed), **RQ2** (comprehension accuracy), and **RQ3** (SUS & collaborative usability).
