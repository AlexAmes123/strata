# Contributing to Strata

Thank you for checking out Strata! Contributions—bug fixes, new geological lenses, shader improvements, and parser edge cases—are welcome.

## Prerequisites

- **Node.js 22+** (uses built-in `node --test`)
- **Git**

## Workspace Layout

```text
strata/
├── packages/
│   ├── core/   # Pure TypeScript schema, squarified treemap, metrics, sample generator
│   ├── cli/    # Zero-native-dep `git log` parser, JSON exporter & local HTTP server
│   └── web/    # React 19 + Vite + React Three Fiber + custom GLSL strata shaders
└── docs/screenshots/
```

## Local Development

```bash
npm install
npm run build
npm test
npm run dev
```

To test the local CLI against any repository on your machine:

```bash
node packages/cli/dist/bin.js /path/to/repo
```

## Pull Request Checklist

- Keep changes focused and scoped to the issue or feature.
- Add or update unit tests in `packages/core/src/core.test.ts` or `packages/cli/src/gitParser.test.ts` when changing parsing or metrics logic.
- Run `npm run build && npm test` and confirm both exit cleanly.
- If changing visuals or shaders, verify across all four lenses (`Mineral`, `Magma Churn`, `Bus Factor`, `Fossil Age`) and cross-section slicing.
