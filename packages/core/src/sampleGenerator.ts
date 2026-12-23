import { buildStrataDataset } from './metrics.js';
import type { RawCommit, RawFileChange, RawTag, StrataDataset } from './types.js';

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface RepoBlueprint {
  repoName: string;
  seed: number;
  startTimestamp: number;
  spanDays: number;
  commitCount: number;
  authors: string[];
  files: string[];
  hotspots: string[];
  monoliths: Array<{ prefix: string; owner: string }>;
  fossils: string[];
  faults: Array<{ at: number; label: string; scope: string }>;
  tags: Array<{ name: string; at: number }>;
  messages: string[];
}

function generateFromBlueprint(bp: RepoBlueprint): StrataDataset {
  const rng = createRng(bp.seed);
  const commits: RawCommit[] = [];
  const spanSeconds = bp.spanDays * 86400;

  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];
  const hashOf = (i: number): string =>
    ((bp.seed * 2654435761 + i * 2246822519) >>> 0).toString(16).padStart(8, '0') +
    ((bp.seed + i * 97) >>> 0).toString(16).padStart(4, '0');

  for (let i = 0; i < bp.commitCount; i++) {
    const progress = i / Math.max(1, bp.commitCount - 1);
    const jitter = (rng() - 0.5) * 0.008;
    const timestamp = Math.round(
      bp.startTimestamp + Math.max(0, Math.min(1, progress + jitter)) * spanSeconds,
    );

    const fault = bp.faults.find((f) => Math.abs(progress - f.at) < 0.006);
    const files: RawFileChange[] = [];
    let author = pick(bp.authors);
    let message = pick(bp.messages);

    if (fault) {
      const impacted = bp.files.filter((f) => f.startsWith(fault.scope) || rng() < 0.35);
      for (const path of impacted.slice(0, 18)) {
        files.push({
          path,
          insertions: 80 + Math.floor(rng() * 260),
          deletions: 60 + Math.floor(rng() * 240),
        });
      }
      message = fault.label;
    } else {
      // Ensure every file is born at some reasonable point
      const changeCount = 1 + Math.floor(rng() * 4);
      const chosen = new Set<string>();

      for (let c = 0; c < changeCount; c++) {
        let candidate: string;
        const r = rng();
        if (r < 0.28 && bp.hotspots.length > 0) {
          candidate = pick(bp.hotspots);
        } else if (r < 0.38 && progress < 0.28 && bp.fossils.length > 0) {
          candidate = pick(bp.fossils);
        } else {
          candidate = pick(bp.files);
          if (progress > 0.45 && bp.fossils.includes(candidate) && rng() < 0.9) {
            candidate = pick(bp.hotspots);
          }
        }
        chosen.add(candidate);
      }

      for (const path of chosen) {
        const isHot = bp.hotspots.includes(path);
        const ins = (isHot ? 28 : 8) + Math.floor(rng() * (isHot ? 140 : 65));
        const del = (isHot ? 18 : 3) + Math.floor(rng() * (isHot ? 95 : 40));
        files.push({ path, insertions: ins, deletions: del });
      }

      const firstPath = files[0]?.path ?? '';
      const monolith = bp.monoliths.find((m) => firstPath.startsWith(m.prefix));
      if (monolith && rng() < 0.9) {
        author = monolith.owner;
      }
    }

    commits.push({
      hash: hashOf(i),
      author,
      timestamp,
      message,
      files,
    });
  }

  // Guarantee all blueprint files appear at least once early-to-mid
  bp.files.forEach((path, idx) => {
    const exists = commits.some((c) => c.files.some((f) => f.path === path));
    if (!exists) {
      const progress = bp.fossils.includes(path) ? 0.05 : 0.1 + (idx / bp.files.length) * 0.5;
      commits.push({
        hash: hashOf(bp.commitCount + idx),
        author: pick(bp.authors),
        timestamp: Math.round(bp.startTimestamp + progress * spanSeconds),
        message: `Initialize ${path.split('/').pop()}`,
        files: [{ path, insertions: 45 + Math.floor(rng() * 120), deletions: 0 }],
      });
    }
  });

  const tags: RawTag[] = bp.tags.map((t, idx) => ({
    name: t.name,
    timestamp: Math.round(bp.startTimestamp + t.at * spanSeconds),
    hash: hashOf(9000 + idx),
  }));

  return buildStrataDataset(commits, tags, {
    repoName: bp.repoName,
    source: 'sample',
    maxEpochs: 64,
    maxParcels: 180,
  });
}

const FLUX_ENGINE_BLUEPRINT: RepoBlueprint = {
  repoName: 'flux-engine',
  seed: 4201,
  startTimestamp: 1682899200, // 2023-05-01
  spanDays: 820,
  commitCount: 420,
  authors: ['Maya Lin', 'Devon Brooks', 'Sora Takahashi', 'Liam Patel', 'Hannah Novak', 'Owen Reyes'],
  files: [
    'src/scheduler/pipeline.rs',
    'src/scheduler/work_queue.rs',
    'src/scheduler/barrier.rs',
    'src/scheduler/frame_graph.rs',
    'src/scheduler/async_pool.rs',
    'src/renderer/device.rs',
    'src/renderer/swapchain.rs',
    'src/renderer/command_buf.rs',
    'src/renderer/pass_shadow.rs',
    'src/renderer/pass_deferred.rs',
    'src/renderer/pass_bloom.rs',
    'src/renderer/bindless.rs',
    'src/renderer/shader_cache.rs',
    'src/renderer/mesh_batch.rs',
    'src/math/quat.rs',
    'src/math/mat4.rs',
    'src/math/vec3.rs',
    'src/math/frustum.rs',
    'src/math/spline.rs',
    'src/assets/gltf_loader.rs',
    'src/assets/texture_atlas.rs',
    'src/assets/pack_format.rs',
    'src/assets/hot_reload.rs',
    'src/physics/broadphase.rs',
    'src/physics/narrowphase.rs',
    'src/physics/solver.rs',
    'src/physics/ragdoll.rs',
    'shaders/pbr.wgsl',
    'shaders/strata_lighting.wgsl',
    'shaders/cull_compute.wgsl',
    'shaders/tonemap.wgsl',
    'web/viewer/Viewport.tsx',
    'web/viewer/Inspector.tsx',
    'web/viewer/SceneTree.tsx',
    'web/viewer/Timeline.tsx',
    'web/viewer/hooks.ts',
    'web/bridge/wasm_init.ts',
    'web/bridge/rpc.ts',
    'web/styles/theme.css',
    'tools/cli/main.rs',
    'tools/cli/bake.rs',
    'tools/cli/profile.rs',
    'tools/bench/frame_time.py',
    'tools/bench/report.py',
    'docs/architecture.md',
    'docs/render_graph.md',
    'docs/getting_started.md',
    'Cargo.toml',
    'package.json',
    'README.md',
    '.github/workflows/ci.yml',
  ],
  hotspots: [
    'src/scheduler/pipeline.rs',
    'src/renderer/frame_graph.rs',
    'src/renderer/pass_deferred.rs',
    'src/renderer/command_buf.rs',
    'src/scheduler/work_queue.rs',
  ],
  monoliths: [
    { prefix: 'src/physics/', owner: 'Devon Brooks' },
    { prefix: 'tools/bench/', owner: 'Sora Takahashi' },
  ],
  fossils: ['src/math/quat.rs', 'src/math/mat4.rs', 'src/math/vec3.rs', 'src/assets/pack_format.rs'],
  faults: [
    { at: 0.36, label: 'refactor: migrate render graph to bindless descriptors', scope: 'src/renderer/' },
    { at: 0.74, label: 'feat!: v3 async frame scheduler rewrite', scope: 'src/scheduler/' },
  ],
  tags: [
    { name: 'v0.1', at: 0.06 },
    { name: 'v1.0', at: 0.25 },
    { name: 'v2.0', at: 0.38 },
    { name: 'v2.4', at: 0.56 },
    { name: 'v3.0', at: 0.76 },
    { name: 'v3.2', at: 0.94 },
  ],
  messages: [
    'Tune pipeline barrier synchronization',
    'Reduce transient allocation in frame graph',
    'Fix shadow cascade seam on steep terrain',
    'Add telemetry markers for GPU pass timings',
    'Simplify bind group layout hashing',
    'Batch uniform buffer uploads per frame',
    'Handle swapchain resize on HiDPI displays',
    'Improve glTF normal tangent generation',
    'Cache compiled shader variants by feature key',
    'Document compute culling dispatch budget',
  ],
};

const ATLAS_UI_BLUEPRINT: RepoBlueprint = {
  repoName: 'atlas-ui',
  seed: 7331,
  startTimestamp: 1693526400, // 2023-09-01
  spanDays: 680,
  commitCount: 380,
  authors: ['Claire Moreau', 'Tariq Hassan', 'Noah Lindqvist', 'Priya Nair', 'Ben Ortiz'],
  files: [
    'packages/core/Button.tsx',
    'packages/core/Dialog.tsx',
    'packages/core/Select.tsx',
    'packages/core/Combobox.tsx',
    'packages/core/Tooltip.tsx',
    'packages/core/Popover.tsx',
    'packages/core/Tabs.tsx',
    'packages/core/Slider.tsx',
    'packages/core/DataGrid.tsx',
    'packages/core/CommandBar.tsx',
    'packages/core/focusTrap.ts',
    'packages/core/useOverlay.ts',
    'packages/tokens/colors.json',
    'packages/tokens/spacing.json',
    'packages/tokens/typography.json',
    'packages/tokens/elevation.json',
    'packages/tokens/compiler.ts',
    'packages/tokens/themes.css',
    'packages/icons/build.mjs',
    'packages/icons/manifest.json',
    'packages/icons/Icon.tsx',
    'packages/motion/spring.ts',
    'packages/motion/choreograph.ts',
    'packages/motion/useReducedMotion.ts',
    'packages/styles/reset.css',
    'packages/styles/layers.css',
    'packages/styles/primitives.css',
    'apps/docs/src/App.tsx',
    'apps/docs/src/Playground.tsx',
    'apps/docs/src/Search.tsx',
    'apps/docs/src/Sidebar.tsx',
    'apps/docs/src/docs.css',
    'apps/docs/index.html',
    'apps/docs/content/intro.mdx',
    'apps/docs/content/tokens.mdx',
    'apps/docs/content/a11y.mdx',
    'scripts/release.sh',
    'scripts/check-bundle.mjs',
    'package.json',
    'README.md',
  ],
  hotspots: [
    'packages/core/DataGrid.tsx',
    'packages/core/Combobox.tsx',
    'packages/core/Dialog.tsx',
    'packages/tokens/compiler.ts',
  ],
  monoliths: [{ prefix: 'packages/tokens/', owner: 'Claire Moreau' }],
  fossils: ['packages/styles/reset.css', 'packages/tokens/spacing.json', 'packages/icons/build.mjs'],
  faults: [
    { at: 0.48, label: 'refactor!: unify overlay positioning on floating-ui', scope: 'packages/core/' },
  ],
  tags: [
    { name: 'v0.1', at: 0.08 },
    { name: 'v1.0', at: 0.3 },
    { name: 'v1.5', at: 0.5 },
    { name: 'v2.0', at: 0.72 },
    { name: 'v2.4', at: 0.92 },
  ],
  messages: [
    'Refine keyboard roving tabindex in Combobox',
    'Add column pinning support to DataGrid',
    'Align CSS layer order across themes',
    'Update high-contrast token contrast ratios',
    'Fix Dialog scroll lock on Safari iOS',
    'Trim bundle overhead in focusTrap helper',
    'Add live prop table to Playground',
    'Improve Tooltip flip offset calculation',
    'Publish updated docs accessibility guide',
  ],
};

const CHRONICLE_DB_BLUEPRINT: RepoBlueprint = {
  repoName: 'chronicle-db',
  seed: 9091,
  startTimestamp: 1659312000, // 2022-08-01
  spanDays: 1050,
  commitCount: 310,
  authors: ['Elena Vance', 'Marcus Chen', 'Jonas Berg', 'Amira Saleh'],
  files: [
    'storage/wal.go',
    'storage/segment.go',
    'storage/compactor.go',
    'storage/memtable.go',
    'storage/bloom.go',
    'storage/checksum.go',
    'storage/manifest.go',
    'storage/page_cache.c',
    'storage/mmap_unix.c',
    'index/btree.go',
    'index/posting.go',
    'index/inverted.go',
    'index/skiplist.go',
    'query/lexer.go',
    'query/parser.go',
    'query/planner.go',
    'query/executor.go',
    'query/aggregate.go',
    'query/time_window.go',
    'raft/node.go',
    'raft/log.go',
    'raft/snapshot.go',
    'raft/transport.go',
    'api/grpc_server.go',
    'api/http_server.go',
    'api/metrics.go',
    'cmd/chronicle/main.go',
    'cmd/chronicle/repair.go',
    'bench/ingest.py',
    'bench/latency.py',
    'scripts/soak.sh',
    'docs/storage_format.md',
    'docs/replication.md',
    'Makefile',
    'README.md',
  ],
  hotspots: ['storage/wal.go', 'storage/compactor.go', 'query/planner.go', 'raft/node.go'],
  monoliths: [
    { prefix: 'raft/', owner: 'Marcus Chen' },
    { prefix: 'storage/page_cache', owner: 'Elena Vance' },
  ],
  fossils: ['storage/checksum.go', 'storage/mmap_unix.c', 'index/skiplist.go', 'docs/storage_format.md'],
  faults: [
    { at: 0.41, label: 'refactor!: zero-copy WAL segment compaction engine', scope: 'storage/' },
    { at: 0.81, label: 'feat!: vectorized time-window query executor', scope: 'query/' },
  ],
  tags: [
    { name: 'v0.5', at: 0.14 },
    { name: 'v1.0', at: 0.35 },
    { name: 'v1.4', at: 0.58 },
    { name: 'v2.0', at: 0.83 },
  ],
  messages: [
    'Guard WAL fsync batching against partial tail writes',
    'Optimize bloom filter bit-packing alignment',
    'Add backpressure gauge to compactor queue',
    'Reduce planner heap allocations for range scans',
    'Fix Raft snapshot chunk retry timeout',
    'Export segment tombstones metric',
    'Harden page cache eviction under write spikes',
    'Add repair CLI check for manifest CRC mismatch',
  ],
};

export interface SampleCatalogEntry {
  id: string;
  label: string;
  tagline: string;
  build: () => StrataDataset;
}

export const SAMPLE_REPOS: readonly SampleCatalogEntry[] = [
  {
    id: 'flux-engine',
    label: 'flux-engine',
    tagline: 'Rust / WGSL / TS graphics engine · 2 tectonic faults',
    build: () => generateFromBlueprint(FLUX_ENGINE_BLUEPRINT),
  },
  {
    id: 'atlas-ui',
    label: 'atlas-ui',
    tagline: 'TypeScript design system · token monolith',
    build: () => generateFromBlueprint(ATLAS_UI_BLUEPRINT),
  },
  {
    id: 'chronicle-db',
    label: 'chronicle-db',
    tagline: 'Go / C storage engine · deep bedrock & WAL rewrite',
    build: () => generateFromBlueprint(CHRONICLE_DB_BLUEPRINT),
  },
] as const;

export function getSampleDataset(id: string): StrataDataset {
  const entry = SAMPLE_REPOS.find((r) => r.id === id) ?? SAMPLE_REPOS[0];
  return entry.build();
}
