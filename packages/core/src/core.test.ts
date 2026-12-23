import test from 'node:test';
import assert from 'node:assert/strict';
import {
  squarify,
  buildStrataDataset,
  getSampleDataset,
  SAMPLE_REPOS,
  type RawCommit,
} from './index.js';

test('squarify produces valid non-overlapping rectangles conserving area', () => {
  const items = [
    { id: 'a', weight: 40 },
    { id: 'b', weight: 25 },
    { id: 'c', weight: 20 },
    { id: 'd', weight: 10 },
    { id: 'e', weight: 5 },
  ];
  const placements = squarify(items, { x: 0, z: 0, w: 1, d: 1 });
  assert.equal(placements.length, items.length);

  let totalArea = 0;
  for (const p of placements) {
    assert.ok(p.rect.w > 0, `${p.id} width must be positive`);
    assert.ok(p.rect.d > 0, `${p.id} depth must be positive`);
    assert.ok(p.rect.x >= -1e-6 && p.rect.x + p.rect.w <= 1 + 1e-6, `${p.id} x out of bounds`);
    assert.ok(p.rect.z >= -1e-6 && p.rect.z + p.rect.d <= 1 + 1e-6, `${p.id} z out of bounds`);
    totalArea += p.rect.w * p.rect.d;
  }
  assert.ok(Math.abs(totalArea - 1) < 1e-4, `Expected area ~1, got ${totalArea}`);
});

test('buildStrataDataset detects hotspots, bus-factor monoliths, renames, tags, and faults', () => {
  const base = 1700000000;
  const commits: RawCommit[] = [];

  for (let i = 0; i < 24; i++) {
    commits.push({
      hash: `c${i.toString(16).padStart(7, '0')}`,
      author: i % 2 === 0 ? 'Alice' : 'Bob',
      timestamp: base + i * 3600,
      message: `routine change ${i}`,
      files: [
        { path: 'src/hot.ts', insertions: 40, deletions: 25 },
        { path: 'src/old.ts', insertions: i === 0 ? 120 : 0, deletions: 0 },
      ].filter((f) => f.insertions > 0 || f.deletions > 0),
    });
  }

  // Monolith owned exclusively by Carol
  for (let i = 0; i < 8; i++) {
    commits.push({
      hash: `m${i.toString(16).padStart(7, '0')}`,
      author: 'Carol',
      timestamp: base + (24 + i) * 3600,
      message: `solo module ${i}`,
      files: [{ path: 'solo/engine.rs', insertions: 30, deletions: 5 }],
    });
  }

  // Rename old.ts -> legacy.ts
  commits.push({
    hash: 'ren00001',
    author: 'Alice',
    timestamp: base + 33 * 3600,
    message: 'rename old module',
    files: [{ path: 'src/legacy.ts', renamedFrom: 'src/old.ts', insertions: 2, deletions: 2 }],
  });

  // Tectonic refactor spike
  commits.push({
    hash: 'fault001',
    author: 'Alice',
    timestamp: base + 34 * 3600,
    message: 'refactor!: massive rewrite',
    files: Array.from({ length: 12 }, (_, k) => ({
      path: `src/mod${k}.ts`,
      insertions: 300,
      deletions: 250,
    })),
  });

  const dataset = buildStrataDataset(
    commits,
    [{ name: 'v1.0', timestamp: base + 12 * 3600, hash: 'tag001' }],
    { repoName: 'test-repo', source: 'cli', maxEpochs: 16 },
  );

  assert.equal(dataset.repoName, 'test-repo');
  assert.ok(dataset.epochs.some((e) => e.tags.includes('v1.0')));
  assert.ok(dataset.summary.faultCount >= 1, 'Expected at least one fault detected');

  const hot = dataset.parcels.find((p) => p.path === 'src/hot.ts');
  const solo = dataset.parcels.find((p) => p.path === 'solo/engine.rs');
  const legacy = dataset.parcels.find((p) => p.path === 'src/legacy.ts');
  assert.ok(hot && hot.churnScore > 0.5, 'Expected src/hot.ts to have high churn');
  assert.ok(solo && solo.busFactorRisk === 1, 'Expected solo/engine.rs to have busFactorRisk 1');
  assert.ok(legacy && legacy.totalCommits === 2, 'Expected rename to preserve commit history');
});

test('all sample datasets generate deterministically with valid metrics', () => {
  for (const sample of SAMPLE_REPOS) {
    const a = getSampleDataset(sample.id);
    const b = getSampleDataset(sample.id);
    assert.equal(a.repoName, sample.id);
    assert.equal(a.summary.totalCommits, b.summary.totalCommits);
    assert.equal(a.parcels.length, b.parcels.length);
    assert.ok(a.parcels.length > 20);
    assert.ok(a.summary.faultCount >= 1);
  }
});
