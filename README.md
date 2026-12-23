# Strata

**A 3D geological core-sampler for Git repositories.**

[![CI](https://github.com/AlexAmes123/strata/actions/workflows/ci.yml/badge.svg)](https://github.com/AlexAmes123/strata/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/demo-GitHub%20Pages-d97736)](https://alexames123.github.io/strata/)
[![License: MIT](https://img.shields.io/badge/license-MIT-4e9a8f)](./LICENSE)
[![Node 22+](https://img.shields.io/badge/node-22%2B-5c6773)](https://nodejs.org/)

Strata transforms a repository's commit history into an interactive cutaway rock block: sibling directories form surface terrain parcels, commits deposit sedimentary layers upward from bedrock to `HEAD`, major refactor waves fracture across epochs as tectonic fault lines, and repeatedly rewritten hotspot files glow like rising magma.

**[Try the Live Web Demo](https://alexames123.github.io/strata/)** — zero install required, with built-in sample repos, live GitHub URL loading, and drag-and-drop `strata.json` support.

![Strata 3D geological survey — Mineral lens view of flux-engine](docs/screenshots/strata-hero-mineral.png)

---

## How to Read the Geological Block

| Visual Element | Meaning |
| --- | --- |
| **Surface footprint (X / Z)** | Every rectangular parcel is a file (or small grouped directory tail). Sibling files sit together in neighboring directory provinces, laid out via a deterministic squarified treemap. |
| **Elevation (Y)** | Taller plateaus represent larger, more actively developed files; lower valleys are smaller or quieter modules. |
| **Sedimentary bands (bottom → top)** | Time flowing from the oldest scanned commits (**bedrock**) up to **`HEAD`** at the surface. Clickable release-tag markers sit along the elevation mast. |
| **Amber/dark fracture lines** | **Tectonic faults** — epochs where an unusually large wave of insertions, deletions, or multi-file refactors hit the repo at once. |
| **Churn score (0–100%)** | Combines commit frequency, log-scaled line turnover (`insertions + deletions`), and recency to spotlight brittle or heavily iterated hotspots. |

---

## Feature Showcase

### Drill a Core Sample
Hover the drilling reticle over any parcel and click to physically extract a cylindrical 3D core sample out of the terrain, leaving a bore-hole behind. Inspect its stratigraphic layers, author ownership breakdown, bus-factor warning, and commit history in the side drawer.

![Drilling a 3D cylindrical core sample with the Stratigraphic Core Drawer open](docs/screenshots/strata-core-drilled.png)

### Magma Churn & Cross-Section Slicer
Switch to **Magma Churn** to render calm code as dark volcanic basalt and repeatedly rewritten hotspots as glowing orange/gold magma veins. Drag the **X / Z slice sliders** to cut cleanly through the rock block and inspect internal sedimentary strata.

![Magma Churn lens sliced along the X axis revealing internal hotspot strata](docs/screenshots/strata-magma-sliced.png)

### Bus Factor Monoliths
Switch to **Bus Factor** to spot knowledge-silo risk immediately: collaborative files render in calm teal, while parcels owned heavily by a single author shift to ochre and crimson.

![Bus Factor lens highlighting ownership concentration across modules](docs/screenshots/strata-bus-factor.png)

---

## Quickstart

### 1. Live Web Demo (no install)
Open **[alexames123.github.io/strata](https://alexames123.github.io/strata/)**, explore the built-in sample repos (`flux-engine`, `atlas-ui`, `chronicle-db`), paste any public GitHub URL, or drop in a `strata.json`.

### 2. Local CLI (full history, zero rate limits)
Requires **Node.js 22+**.

```bash
git clone https://github.com/AlexAmes123/strata.git
cd strata
npm install
npm run build
npm test

# Survey any local Git repository and open the 3D viewer
node packages/cli/dist/bin.js /path/to/your-repo
```

### 3. Run the web viewer in dev mode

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
| `-h, --help` | — | Show CLI help |

---

## Architecture & 60 FPS Shader Pipeline

```text
strata/
├── packages/
│   ├── core/   # Pure TypeScript schema, squarified treemap, metrics, sample generator
│   ├── cli/    # Zero-native-dep `git log` parser, JSON exporter & local HTTP server
│   └── web/    # React 19 + Vite + React Three Fiber + custom GLSL strata shaders
├── docs/screenshots/
└── .github/
    ├── workflows/ci.yml       # Build & test CI
    ├── workflows/deploy.yml   # GitHub Pages deployment
    └── ISSUE_TEMPLATE/
```

Rather than creating thousands of individual Three.js meshes per commit × file, `@strata/core` packs commit history into adaptive epoch buckets and `@strata/web` uploads them as compact GPU `DataTexture`s sampled by a custom GLSL shader (`strataMaterial.ts`). This enables crisp procedural sedimentary banding, live cross-section clipping planes, physical bore-hole cutouts, animated magma veins, and smooth frame rates in a single merged draw call.

---

## Export Options

- **PNG Survey Card:** Composites the live WebGL frame with a scientific survey footer strip showing repo name, active lens, commit/parcel/fault/hotspot counts.
- **Turntable Clip:** Captures a smooth 5.5-second 360° camera orbit as a downloadable `.webm` video.

---

## Roadmap

- Directory-level core sampling (drill an entire folder province at once)
- Custom colorblind-friendly lens presets
- Self-contained single-file HTML report export from the CLI (`--html`)
- Side-by-side diff view comparing two release tags

---

## Contributing

Contributions are welcome — see [CONTRIBUTING.md](./CONTRIBUTING.md) and [CHANGELOG.md](./CHANGELOG.md).

## License

MIT © 2026 [Alex Ames](https://github.com/AlexAmes123) — see [LICENSE](./LICENSE).
