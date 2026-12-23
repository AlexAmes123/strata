# Strata

**A 3D geological core-sampler for Git repositories.**

Strata transforms commit history into an interactive cutaway rock block: sibling directories form surface terrain parcels, commits deposit sedimentary layers upward from bedrock to `HEAD`, major refactors crack across epochs as tectonic fault lines, and high-churn hotspots glow like rising magma.

---

## Features

- **Core-Sample Drilling:** Hover over any file parcel and click to physically extract a cylindrical 3D core sample out of the terrain, leaving a bore-hole behind. Inspect its stratigraphic layers, author ownership, bus-factor risk, and commit history in the side drawer.
- **Four Analytical Lenses:**
  - **Mineral / Language** — stratified rock bands colored by programming language.
  - **Magma Churn** — volcanic basalt veined with glowing magma on repeatedly rewritten hotspot files.
  - **Bus Factor** — highlights fragile single-author monoliths against collaborative modules.
  - **Fossil Age** — dark ancient bedrock with amber bands for untouched legacy code vs. fresh sandstone for recent commits.
- **Cross-Section Slicer:** Drag the X and Z sliders to cut cleanly through the rock block and inspect internal sedimentary strata.
- **Time-Lapse Deposition:** Scrub or play history from Commit #1 to `HEAD`, with clickable release-tag elevation markers along the geological mast.
- **Tectonic Fault Detection:** Automatically surfaces major refactor waves across epochs.
- **Export:** Capture a labeled **PNG survey card** or record a smooth 360° **WebM turntable clip** directly from the browser.
- **Zero-Backend Hybrid Mode:** Try built-in sample repos or load public GitHub URLs in the browser — or run the fast local CLI against any repo with zero rate limits.

---

## Quickstart

Requires **Node.js 22+**.

```bash
npm install
npm run build
npm test
```

### Run against any local Git repository

```bash
node packages/cli/dist/bin.js /path/to/your-repo
```

This parses `git log` in seconds with zero native dependencies and opens the local 3D viewer at `http://127.0.0.1:4173`.

### Run the web viewer directly

```bash
npm run dev
```

---

## CLI Options

| Flag | Default | Description |
| --- | --- | --- |
| `--epochs <n>` | `64` | Vertical time buckets along the depth axis |
| `--max-commits <n>` | `5000` | Maximum commits to scan |
| `--max-parcels <n>` | `240` | Maximum file parcels displayed on the map |
| `--out <file.json>` | — | Export a `strata.json` dataset and exit |
| `--port <n>` | `4173` | Local viewer HTTP port |
| `--no-open` | `false` | Do not automatically open the browser |

---

## Architecture

```text
strata/
├── packages/
│   ├── core/   # Pure TypeScript schema, squarified treemap, metrics, sample generator
│   ├── cli/    # Zero-native-dep `git log` parser, JSON exporter & local HTTP server
│   └── web/    # React 19 + Vite + React Three Fiber + custom GLSL strata shaders
└── .github/workflows/deploy.yml   # GitHub Pages deployment workflow
```
