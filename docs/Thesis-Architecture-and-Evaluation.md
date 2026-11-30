# GH Visualiser — Technical Architecture & Empirical Evaluation

## 1. Research Territory & Problem Statement

Visual Programming Languages (VPLs) such as **Grasshopper 3D** (for Rhinoceros) are central to algorithmic design, structural form-finding, and environmental performance workflows in Architecture, Engineering, and Construction (AEC). Despite their ubiquity, sharing, reviewing, and verifying `.gh` definitions creates persistent socio-technical bottlenecks:

1. **Software & Cold-Start Barrier:** Inspecting even a small `.gh` file requires launching Rhino and Grasshopper (cold start, licensed workstation, installed third-party plugins).
2. **The "Black Box" & Knowledge-Loss Problem:** Unannotated node-wire graphs—especially nested **Clusters**—become opaque silos during multidisciplinary handoffs or staff turnover.
3. **Opaque Binary Versioning:** Standard `.gh` files are compressed binary archives, making `git diff` or quick version verification impossible without opening Rhino.
4. **AI Agent Opacity:** LLM-based assistants cannot directly inspect binary `.gh` archives without an intermediate structured graph representation.

**Contribution Statement:**
*GH Visualiser contributes a zero-install, browser-native `.gh`/`.ghx` binary and XML parser, a Grasshopper-faithful interactive canvas, a non-destructive semantic annotation and grouping overlay, static topological/diff analyzers, and an AI-ready graph export schema (`gh-visualiser/ai-graph/v1`)—enabling human reviewers and AI agents to read, verify, and document parametric logic without executing Rhino.*

---

## 2. System Architecture

```mermaid
flowchart TD
    Upload["File Dropzone (.gh / .ghx / .ghvis.json)"] --> Parser["Client-Side GH Parser (TS + pako + fast-xml-parser)"]
    Parser --> Graph["GHDocument (Components, Wires, Groups, Scribbles, Clusters)"]
    Graph --> Canvas["Interactive Grasshopper Canvas (@xyflow/react)"]
    Graph --> Topo["Topological Analyzer (Critical Path, Hubs, Orphans, Cycles)"]
    Graph --> Diff["Version Diff Engine (Added / Removed / Modified)"]
    Graph --> AI["AI Graph JSON Export (gh-visualiser/ai-graph/v1)"]
    Canvas --> Overlay["Non-Destructive Overlay (Comments, Semantic Groups, Positions)"]
    Overlay --> Bundle["Portable .ghvis.json / PNG / PDF Report"]
    Overlay --> Cloud["Cloud Share API (/api/shares -> Supabase)"]
```

### 2.1 Technology Stack Rationale
- **Next.js (App Router) + TypeScript:** Strict schema typing across the binary parser, graph analyzers, and React components; built-in API routes for `/api/shares` and `/share/[id]`.
- **`@xyflow/react` + Zustand:** Hardware-accelerated pan/zoom canvas with custom node capsules, custom Fancy Wire SVG paths, and docked sidebar Minimap.
- **`pako` + `fast-xml-parser`:** Pure client-side decompression and XML parsing so user `.gh` files are parsed locally in milliseconds without uploading proprietary Rhino models unless the user explicitly clicks **Share Link**.

---

## 3. Binary `.gh` & `.ghx` Parser Methodology

Inspection of production `.gh` files against `GH_IO.dll` established that `.gh` archives are **raw Deflate streams** (no zlib/gzip header wrapper) encoding a hierarchical `GH_Chunk` / `GH_Item` tree:

- **Chunk Layout:** `[7-bit length UTF-8 Name][int32 Index][int32 ItemCount][int32 ChunkCount][Items...][SubChunks...]`
- **Item Layout:** `[7-bit length UTF-8 Name][int32 Index][int32 TypeCode][Typed Payload]`
- **Wire Resolution:** Wires are not independent records; each input parameter stores `Source` GUID references pointing to an output parameter's `InstanceGuid`. The parser builds a global parameter-owner lookup table—including standalone parameters (`Number Slider`, `Panel`, `Relay`, `Point`, `Curve`, `Geometry`) whose `Container` acts directly as the parameter—and resolves explicit directed `GHWire` edges.
- **Recursive Cluster Extraction:** `Cluster` components store a nested raw-Deflate archive inside a `ClusterDocument` `gh_bytearray` item (`type_code = 20`). The parser recursively inflates and parses this inner archive into `component.clusterDocument`, enabling browser-based drilldown into previously opaque Clusters.

---

## 4. Authentic Visual & Static Analysis Features

1. **Exact-Bounds Grasshopper Capsules & Fancy Wires:** Nodes render at their `.gh` `Bounds` (`width × height`) with category/component icons (`GHComponentIcon`), native slider tracks, yellow sticky-note panels, inline relay pills, and `item` (single), `list` (double-line), and `tree` (dashed double-line) bezier wires.
2. **Grasshopper Canvas Navigation:** Right/Middle-drag panning, scroll-wheel cursor zoom, left-drag selection marquee, draggable node repositioning with **Reset Layout**, and toggleable **GH Classic** / **Dark** themes.
3. **Non-Destructive Understanding Layer:** Reviewers add per-node comments and `Ctrl+G` semantic understanding groups stored independently of the original `.gh` file (persisted locally, exported as `.ghvis.json`, printed as PDF reports, or published to `/share/[id]`).
4. **Topological Analysis:** Runs Kahn's topological sort and longest-path dynamic programming to highlight the **Critical Path**, **High-Traffic Hubs**, **Unused/Orphan Nodes**, and **Cycles**.
5. **Version Diff Mode:** Compares two `.gh`/`.ghx` versions by `InstanceGuid` to surface **Added**, **Removed**, and **Modified** logic (slider value changes, panel edits, script diffs, rewired inputs).

---

## 5. Empirical Parser Benchmark (Observed Verification Results)

The TypeScript parser (`parseGHFile` / `parseGHXFile`) and static analyzers (`analyzeTopology`, `diffDocuments`, `buildAIExportJson`) were stress-tested across two independent real-world corpora:

| Corpus | Files Tested | Valid Files Parsed | Parse Success Rate | Components | Wires | Nested Clusters | Notes |
|---|---:|---:|---:|---:|---:|---:|---|
| Local AEC Portfolio (`.gh` / `.ghx`) | 104 | 104 / 104 | **100%** | 5,595 | 6,535 | 5 | Zero failures |
| McNeel Discourse Grasshopper Forum | 75 | 74 / 74 valid | **100% of valid** | 4,516 | 5,380 | 25 | 1 forum file (`224033_42_Bali.gh`) was 927 KB of `0x00` null bytes; flagged cleanly |
| **Combined Total** | **179** | **178 / 178 valid** | **100% of valid** | **10,111** | **11,915** | **30** | Automated regression suite in `tests/parser.check.mjs` |
