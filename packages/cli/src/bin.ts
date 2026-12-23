#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { buildStrataDataset } from '@strata/core';
import { extractGitRepo } from './gitParser.js';
import { startStrataServer } from './server.js';

interface CliOptions {
  repoPath: string;
  epochs: number;
  maxCommits: number;
  maxParcels: number;
  out?: string;
  port: number;
  open: boolean;
  help: boolean;
}

function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    repoPath: '.',
    epochs: 64,
    maxCommits: 5000,
    maxParcels: 240,
    port: 4173,
    open: true,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      opts.help = true;
    } else if (arg === '--no-open') {
      opts.open = false;
    } else if (arg === '--epochs' && argv[i + 1]) {
      opts.epochs = Math.max(8, Number.parseInt(argv[++i], 10) || 64);
    } else if (arg === '--max-commits' && argv[i + 1]) {
      opts.maxCommits = Math.max(10, Number.parseInt(argv[++i], 10) || 5000);
    } else if (arg === '--max-parcels' && argv[i + 1]) {
      opts.maxParcels = Math.max(12, Number.parseInt(argv[++i], 10) || 240);
    } else if (arg === '--out' && argv[i + 1]) {
      opts.out = argv[++i];
    } else if (arg === '--port' && argv[i + 1]) {
      opts.port = Number.parseInt(argv[++i], 10) || 4173;
    } else if (!arg.startsWith('-')) {
      opts.repoPath = arg;
    }
  }

  return opts;
}

function printHelp(): void {
  console.log(`strata — 3D geological core-sampler for Git repositories

Usage:
  strata [repoPath] [options]

Options:
  --epochs <n>        Time buckets along the vertical axis (default: 64)
  --max-commits <n>   Maximum commits to scan (default: 5000)
  --max-parcels <n>   Maximum file parcels on the map (default: 240)
  --out <file.json>   Write strata JSON and exit without starting server
  --port <n>          Local viewer port (default: 4173)
  --no-open           Do not automatically open the browser
  -h, --help          Show this help message`);
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  const startedAt = performance.now();
  const { commits, tags, repoName } = await extractGitRepo(opts.repoPath, {
    maxCommits: opts.maxCommits,
  });

  const dataset = buildStrataDataset(commits, tags, {
    repoName,
    source: 'cli',
    maxEpochs: opts.epochs,
    maxParcels: opts.maxParcels,
  });

  const elapsedMs = Math.round(performance.now() - startedAt);
  console.log(
    `Strata survey complete: ${dataset.repoName} (${dataset.summary.totalCommits} commits, ${dataset.summary.totalFiles} parcels, ${dataset.summary.faultCount} faults, ${dataset.summary.hotspotCount} hotspots) in ${elapsedMs}ms`,
  );

  if (opts.out) {
    const outPath = path.resolve(opts.out);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(dataset, null, 2), 'utf8');
    console.log(`Wrote survey dataset to ${outPath}`);
    return;
  }

  await startStrataServer(dataset, { port: opts.port, open: opts.open });
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`strata error: ${message}`);
  process.exit(1);
});
