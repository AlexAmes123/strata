# Changelog

All notable changes to Strata are documented in this file.

## [0.1.0] - 2026-12-23

### Added
- **`@strata/core`**: Pure TypeScript data schema, deterministic squarified treemap layout, mineral language palette, geological metrics engine (churn, bus-factor risk, fossil age, tectonic fault detection), and 3 built-in deterministic sample repositories (`flux-engine`, `atlas-ui`, `chronicle-db`).
- **`@strata/cli`**: Zero-native-dependency `git log --numstat` streaming parser with rename and binary file support, JSON exporter (`--out`), and local preview server auto-opening the 3D viewer.
- **`@strata/web`**: Interactive React 19 + React Three Fiber 3D cutaway viewer powered by custom GLSL strata shaders and GPU DataTextures.
  - Core-sample drilling with animated cylindrical extraction, bore-hole cutout, and stratigraphic inspector drawer.
  - Four switchable analytical lenses: `Mineral`, `Magma Churn`, `Bus Factor`, and `Fossil Age`.
  - Interactive X/Z cross-section slicing planes and time-lapse deposition scrubber with clickable release-tag markers.
  - Live public GitHub URL loader (with optional PAT support) and drag-and-drop `strata.json` loading.
  - Built-in PNG survey card and 360° WebM turntable clip exporters.
- **CI & Deployment**: GitHub Actions workflows for build/test CI and automatic GitHub Pages deployment.
