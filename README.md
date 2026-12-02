# GH Visualiser

**Browser-native viewer, static topology analyser, version diff engine, and AI-graph bridge for Rhinoceros Grasshopper (`.gh` and `.ghx`) definitions — no Rhino installation required.**

[![Live App](https://img.shields.io/badge/Live%20App-ghviz.vercel.app-16a34a?style=flat-square)](https://ghviz.vercel.app)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](./LICENSE)
<!-- Replace with your minted Zenodo DOI badge after tagging v1.0.0:
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.XXXXXXX.svg)](https://doi.org/10.5281/zenodo.XXXXXXX)
-->

- **Live Deployment:** [https://ghviz.vercel.app](https://ghviz.vercel.app)
- **Source Repository:** [https://github.com/adhok-coder/gh-visualiser](https://github.com/adhok-coder/gh-visualiser)
- **Technical Report:** [docs/Thesis-Architecture-and-Evaluation.md](./docs/Thesis-Architecture-and-Evaluation.md)
- **LaTeX Manuscript:** [docs/paper/main.tex](./docs/paper/main.tex)
- **User Study Protocol:** [docs/User-Study-Protocol.md](./docs/User-Study-Protocol.md)

---

## Core Capabilities

- **100% Client-Side `.gh` & `.ghx` Parsing:** Decodes raw-Deflate binary `.gh` archives (`pako`) and XML `.ghx` files (`fast-xml-parser`) directly in the browser without uploading proprietary Rhino definitions.
- **Recursive Nested Cluster Drilldown:** Extracts compressed inner `ClusterDocument` definitions (`gh_bytearray`, `type_code = 20`) up to 5 levels deep for breadcrumb inspection.
- **Grasshopper-Faithful Interactive Canvas (`@xyflow/react`):** Renders native-bounds capsules, Fancy Wires (item, list, tree), Author Groups, Scribbles, interactive port-to-port wire connecting (`connectWire`), wire deletion (`Delete`/`Backspace`), and smooth group-wide dragging via group header bars.
- **Bidirectional Grasshopper Clipboard (`Copy GH` / `Paste GH`):** Press `Ctrl+V` (or click **Paste GH**) to load Grasshopper `<Archive>` XML copied from Rhino, or click **Copy GH** to serialize active/selected nodes, slider/panel values, and edited wires back into `<Archive>` XML for direct `Ctrl+V` pasting onto a Grasshopper canvas.
- **Static Topological Analysis & Version Diff:** Computes Kahn-based DAG Longest Critical Path, high-degree Hubs, Orphans, and Cycles (`analyzeTopology`), plus component-level `Added` / `Removed` / `Modified` version diffs (`diffDocuments`).
- **Non-Destructive Collaboration & Exports:** Add semantic understanding groups (`Ctrl+G`) and parameter comments without mutating source `.gh` files; export full-resolution PNG diagrams (up to `4800×3600` at `pixelRatio: 2`), printable PDF documentation reports, portable `.ghvis.json` bundles (`gh-visualiser/bundle/v1`), AI-ready JSON graphs (`gh-visualiser/ai-graph/v1`), or optional 30-day read-only `/share/[id]` links backed by RLS-isolated Supabase RPCs.

---

## Verification & Benchmark Summary

Tested across two real-world definition corpora (`179` files total, `178 / 178` valid files parsed; `1` corrupted forum file of 927 KB `0x00` null bytes flagged cleanly):

| Corpus | Files Tested | Valid Parsed | Components | Wires | Nested Clusters |
|---|---:|---:|---:|---:|---:|
| Local AEC Portfolio | 104 | 104 / 104 | 5,595 | 6,535 | 5 |
| McNeel Discourse Forum | 75 | 74 / 74 valid | 4,516 | 5,380 | 25 |
| **Combined Total** | **179** | **178 / 178 valid** | **10,111** | **11,915** | **30** |

The bundled regression suite (`npm test`) verifies `icosahedron-weave.gh`, `parametric-massing.gh`, `ladybug-sunpath.gh`, `wind-cluster-sample.gh`, topological analysis, version diffing, bundle round-tripping, and security sanitization.

---

## Local Development & Reproduction

### Prerequisites
- Node.js `>= 20` and `npm`

### Install, Test, Lint, & Build

```bash
git clone https://github.com/adhok-coder/gh-visualiser.git
cd gh-visualiser
npm install

# Run parser, topology, diff, bundle, and security regression checks
npm test

# Lint and build production bundle
npm run lint
npm run build

# Start local dev server (http://localhost:3000)
npm run dev
```

*(Optional)* Cloud sharing (`/api/shares`, `/share/[id]`) requires Supabase environment variables in `.env.local`; all local parsing, analysis, PNG/PDF export, AI JSON export, `.ghvis.json` bundle export, and `Copy GH` / `Paste GH` work offline without Supabase.

---

## Citation

If you reference GH Visualiser in academic work, please cite the software metadata in [CITATION.cff](./CITATION.cff):

```bibtex
@software{adhokshaja2026ghvisualiser,
  author       = {Adhokshaja},
  title        = {{GH Visualiser}: Browser-Native Inspection, Topological Analysis, and AI-Graph Bridging for Grasshopper Definitions},
  year         = {2026},
  version      = {1.0.0},
  url          = {https://ghviz.vercel.app},
  license      = {MIT}
}
```

## License

Released under the [MIT License](./LICENSE).
