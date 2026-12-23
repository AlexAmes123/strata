import { detectLanguage, LANGUAGES } from './languages.js';
import { squarify } from './treemap.js';
import type {
  AuthorShare,
  BuildDatasetOptions,
  CommitBrief,
  DirectorySummary,
  EpochInfo,
  FileParcel,
  LanguageSummary,
  RawCommit,
  RawTag,
  StrataDataset,
} from './types.js';

interface FileAccumulator {
  path: string;
  directory: string;
  totalCommits: number;
  totalInsertions: number;
  totalDeletions: number;
  estimatedLoc: number;
  birthEpoch: number;
  lastActiveEpoch: number;
  authorCommits: Map<string, number>;
  epochActivityRaw: number[];
  epochNetLoc: number[];
  commits: CommitBrief[];
}

function getTopDirectory(filePath: string): string {
  const parts = filePath.split('/').filter(Boolean);
  return parts.length <= 1 ? '(root)' : parts[0];
}

function sampleRepresentativeCommits(commits: CommitBrief[], limit = 40): CommitBrief[] {
  if (commits.length <= limit) return [...commits];
  const result: CommitBrief[] = [];
  const step = (commits.length - 1) / (limit - 1);
  for (let i = 0; i < limit; i++) {
    result.push(commits[Math.round(i * step)]);
  }
  return result;
}

export function buildStrataDataset(
  inputCommits: RawCommit[],
  inputTags: RawTag[],
  options: BuildDatasetOptions,
): StrataDataset {
  const commits = [...inputCommits].sort((a, b) => a.timestamp - b.timestamp);
  const maxEpochs = Math.max(4, options.maxEpochs ?? 64);
  const maxParcels = Math.max(8, options.maxParcels ?? 240);

  if (commits.length === 0) {
    const now = Math.floor(Date.now() / 1000);
    return {
      version: 1,
      repoName: options.repoName,
      source: options.source,
      generatedAt: new Date().toISOString(),
      summary: {
        totalCommits: 0,
        totalFiles: 0,
        totalAuthors: 0,
        epochCount: 0,
        firstCommitAt: now,
        lastCommitAt: now,
        faultCount: 0,
        hotspotCount: 0,
        languages: [],
      },
      epochs: [],
      parcels: [],
      directories: [],
    };
  }

  const epochCount = Math.min(
    maxEpochs,
    Math.max(12, Math.min(commits.length, Math.ceil(commits.length / 4))),
  );

  const firstCommitAt = commits[0].timestamp;
  const lastCommitAt = commits[commits.length - 1].timestamp;
  const timeSpan = Math.max(1, lastCommitAt - firstCommitAt);

  const epochs: EpochInfo[] = Array.from({ length: epochCount }, (_, index) => ({
    index,
    startTime: Math.round(firstCommitAt + (index / epochCount) * timeSpan),
    endTime: Math.round(firstCommitAt + ((index + 1) / epochCount) * timeSpan),
    commitCount: 0,
    insertions: 0,
    deletions: 0,
    faultScore: 0,
    tags: [],
  }));

  // Track largest commit per epoch for concise fault labels
  const epochTopCommit: Array<{ churn: number; message: string } | null> = Array(
    epochCount,
  ).fill(null);
  const epochFilesTouched: Array<Set<string>> = Array.from(
    { length: epochCount },
    () => new Set<string>(),
  );

  const allAuthors = new Set<string>();
  const fileMap = new Map<string, FileAccumulator>();

  const toEpochIndex = (timestamp: number, commitIdx: number): number => {
    if (lastCommitAt === firstCommitAt) {
      return Math.min(epochCount - 1, Math.floor((commitIdx / commits.length) * epochCount));
    }
    const ratio = (timestamp - firstCommitAt) / timeSpan;
    return Math.min(epochCount - 1, Math.max(0, Math.floor(ratio * epochCount)));
  };

  for (let i = 0; i < commits.length; i++) {
    const commit = commits[i];
    const epochIndex = toEpochIndex(commit.timestamp, i);
    const epoch = epochs[epochIndex];
    const author = commit.author.trim() || 'Unknown';
    allAuthors.add(author);
    epoch.commitCount += 1;

    let commitChurn = 0;

    for (const change of commit.files) {
      if (!change.path) continue;
      // Carry rename history forward when possible
      if (change.renamedFrom && fileMap.has(change.renamedFrom) && !fileMap.has(change.path)) {
        const existing = fileMap.get(change.renamedFrom)!;
        fileMap.delete(change.renamedFrom);
        existing.path = change.path;
        existing.directory = getTopDirectory(change.path);
        fileMap.set(change.path, existing);
      }

      const ins = Math.max(0, change.insertions || 0);
      const del = Math.max(0, change.deletions || 0);
      commitChurn += ins + del;
      epoch.insertions += ins;
      epoch.deletions += del;
      epochFilesTouched[epochIndex].add(change.path);

      let acc = fileMap.get(change.path);
      if (!acc) {
        acc = {
          path: change.path,
          directory: getTopDirectory(change.path),
          totalCommits: 0,
          totalInsertions: 0,
          totalDeletions: 0,
          estimatedLoc: 0,
          birthEpoch: epochIndex,
          lastActiveEpoch: epochIndex,
          authorCommits: new Map(),
          epochActivityRaw: new Array(epochCount).fill(0),
          epochNetLoc: new Array(epochCount).fill(0),
          commits: [],
        };
        fileMap.set(change.path, acc);
      }

      acc.totalCommits += 1;
      acc.totalInsertions += ins;
      acc.totalDeletions += del;
      acc.estimatedLoc = Math.max(8, acc.estimatedLoc + ins - Math.round(del * 0.72));
      acc.birthEpoch = Math.min(acc.birthEpoch, epochIndex);
      acc.lastActiveEpoch = Math.max(acc.lastActiveEpoch, epochIndex);
      acc.authorCommits.set(author, (acc.authorCommits.get(author) ?? 0) + 1);
      acc.epochActivityRaw[epochIndex] += 1 + Math.log1p(ins + del) * 0.65;
      acc.epochNetLoc[epochIndex] += ins - del;
      acc.commits.push({
        hash: commit.hash.slice(0, 8),
        author,
        timestamp: commit.timestamp,
        message: commit.message,
        insertions: ins,
        deletions: del,
        epochIndex,
      });
    }

    const prevTop = epochTopCommit[epochIndex];
    if (!prevTop || commitChurn > prevTop.churn) {
      epochTopCommit[epochIndex] = {
        churn: commitChurn,
        message: commit.message.slice(0, 72),
      };
    }
  }

  // Collapse excess minor files into per-directory "…other" aggregates
  let accumulators = Array.from(fileMap.values());
  if (accumulators.length > maxParcels) {
    accumulators.sort(
      (a, b) =>
        b.totalCommits * 3 +
        Math.log1p(b.estimatedLoc) -
        (a.totalCommits * 3 + Math.log1p(a.estimatedLoc)),
    );
    const kept = accumulators.slice(0, maxParcels - 12);
    const overflow = accumulators.slice(maxParcels - 12);
    const buckets = new Map<string, FileAccumulator>();

    for (const file of overflow) {
      const key = `${file.directory}/…other`;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = {
          path: key,
          directory: file.directory,
          totalCommits: 0,
          totalInsertions: 0,
          totalDeletions: 0,
          estimatedLoc: 0,
          birthEpoch: file.birthEpoch,
          lastActiveEpoch: file.lastActiveEpoch,
          authorCommits: new Map(),
          epochActivityRaw: new Array(epochCount).fill(0),
          epochNetLoc: new Array(epochCount).fill(0),
          commits: [],
        };
        buckets.set(key, bucket);
      }
      bucket.totalCommits += file.totalCommits;
      bucket.totalInsertions += file.totalInsertions;
      bucket.totalDeletions += file.totalDeletions;
      bucket.estimatedLoc += file.estimatedLoc;
      bucket.birthEpoch = Math.min(bucket.birthEpoch, file.birthEpoch);
      bucket.lastActiveEpoch = Math.max(bucket.lastActiveEpoch, file.lastActiveEpoch);
      for (const [author, count] of file.authorCommits) {
        bucket.authorCommits.set(author, (bucket.authorCommits.get(author) ?? 0) + count);
      }
      for (let e = 0; e < epochCount; e++) {
        bucket.epochActivityRaw[e] += file.epochActivityRaw[e];
        bucket.epochNetLoc[e] += file.epochNetLoc[e];
      }
      bucket.commits.push(...file.commits);
    }

    accumulators = [...kept, ...buckets.values()];
  }

  // Compute tectonic fault scores per epoch
  const epochIntensities = epochs.map((epoch, idx) => {
    const lineChurn = epoch.insertions + epoch.deletions;
    const breadth = epochFilesTouched[idx].size;
    return Math.log1p(lineChurn) * (1 + breadth * 0.08);
  });
  const meanIntensity =
    epochIntensities.reduce((sum, v) => sum + v, 0) / Math.max(1, epochIntensities.length);
  const variance =
    epochIntensities.reduce((sum, v) => sum + (v - meanIntensity) ** 2, 0) /
    Math.max(1, epochIntensities.length);
  const stdIntensity = Math.sqrt(variance) || 1;

  let faultCount = 0;
  for (let i = 0; i < epochCount; i++) {
    const zScore = (epochIntensities[i] - meanIntensity) / stdIntensity;
    const rawScore = Math.max(0, Math.min(1, (zScore - 0.35) / 2.2));
    epochs[i].faultScore = Number(rawScore.toFixed(3));
    if (epochs[i].faultScore >= 0.55) {
      faultCount += 1;
      epochs[i].faultLabel = epochTopCommit[i]?.message || 'Major refactor wave';
    }
  }

  // Attach tags to nearest epoch
  const sortedTags = [...inputTags].sort((a, b) => a.timestamp - b.timestamp);
  for (const tag of sortedTags) {
    if (!tag.name) continue;
    const idx = toEpochIndex(tag.timestamp, 0);
    if (!epochs[idx].tags.includes(tag.name)) {
      epochs[idx].tags.push(tag.name);
    }
  }

  // Group by directory for hierarchical squarified treemap
  const dirGroups = new Map<string, FileAccumulator[]>();
  for (const acc of accumulators) {
    const list = dirGroups.get(acc.directory) ?? [];
    list.push(acc);
    dirGroups.set(acc.directory, list);
  }

  const fileWeight = (acc: FileAccumulator): number =>
    Math.max(1, Math.log1p(acc.estimatedLoc) * 2.2 + Math.log1p(acc.totalCommits) * 3.1);

  const dirItems = Array.from(dirGroups.entries()).map(([name, files]) => ({
    id: name,
    weight: files.reduce((sum, f) => sum + fileWeight(f), 0),
  }));

  const dirPlacements = squarify(dirItems, { x: 0, z: 0, w: 1, d: 1 });
  const directories: DirectorySummary[] = [];
  const rectByPath = new Map<string, { x: number; z: number; w: number; d: number }>();

  for (const dirPlace of dirPlacements) {
    const files = dirGroups.get(dirPlace.id) ?? [];
    directories.push({
      name: dirPlace.id,
      rect: dirPlace.rect,
      fileCount: files.length,
    });
    const filePlacements = squarify(
      files.map((f) => ({ id: f.path, weight: fileWeight(f) })),
      dirPlace.rect,
    );
    for (const fp of filePlacements) {
      rectByPath.set(fp.id, fp.rect);
    }
  }

  // Compute global churn normalization using log-scaling
  const rawChurns = accumulators.map((acc) => {
    const recency = 0.6 + 0.4 * (acc.lastActiveEpoch / Math.max(1, epochCount - 1));
    return (
      Math.log1p(acc.totalCommits * 4 + (acc.totalInsertions + acc.totalDeletions) * 0.12) * recency
    );
  });
  const minChurn = Math.min(...rawChurns);
  const maxChurn = Math.max(...rawChurns);
  const churnRange = Math.max(1e-5, maxChurn - minChurn);

  const languageCounts = new Map<number, number>();
  let hotspotCount = 0;

  const parcels: FileParcel[] = accumulators.map((acc, id) => {
    const lang = detectLanguage(acc.path);
    languageCounts.set(lang.id, (languageCounts.get(lang.id) ?? 0) + 1);

    const churnScore = Number(((rawChurns[id] - minChurn) / churnRange).toFixed(3));
    if (churnScore >= 0.72) hotspotCount += 1;

    const sortedAuthors = Array.from(acc.authorCommits.entries()).sort((a, b) => b[1] - a[1]);
    const topCommits = sortedAuthors[0]?.[1] ?? 0;
    const rawShare = acc.totalCommits > 0 ? topCommits / acc.totalCommits : 0;
    const busFactorRisk = Number(
      (acc.totalCommits <= 1 ? rawShare * 0.45 : rawShare).toFixed(3),
    );
    const authorShares: AuthorShare[] = sortedAuthors.slice(0, 6).map(([author, count]) => ({
      author,
      commits: count,
      share: Number((count / Math.max(1, acc.totalCommits)).toFixed(3)),
    }));

    const ageSinceActive = (epochCount - 1 - acc.lastActiveEpoch) / Math.max(1, epochCount - 1);
    const birthAge = (epochCount - 1 - acc.birthEpoch) / Math.max(1, epochCount - 1);
    const fossilScore = Number(
      Math.max(0, Math.min(1, ageSinceActive * 0.72 + birthAge * 0.28)).toFixed(3),
    );

    const maxAct = Math.max(1e-5, ...acc.epochActivityRaw);
    const epochActivity = acc.epochActivityRaw.map((v) => Number((v / maxAct).toFixed(3)));

    let cumulative = 0;
    const rawCum: number[] = [];
    for (let e = 0; e < epochCount; e++) {
      if (e < acc.birthEpoch) {
        rawCum.push(0);
      } else {
        const delta = Math.max(0.08, acc.epochActivityRaw[e]);
        const compaction = acc.epochNetLoc[e] < -60 ? 0.94 : 1.0;
        cumulative = cumulative * compaction + delta;
        rawCum.push(cumulative);
      }
    }
    const maxCum = Math.max(1e-5, ...rawCum);
    const epochCumulativeHeight = rawCum.map((v) => Number((v / maxCum).toFixed(3)));

    return {
      id,
      path: acc.path,
      directory: acc.directory,
      language: lang.name,
      languageId: lang.id,
      rect: rectByPath.get(acc.path) ?? { x: 0, z: 0, w: 0.05, d: 0.05 },
      birthEpoch: acc.birthEpoch,
      lastActiveEpoch: acc.lastActiveEpoch,
      totalCommits: acc.totalCommits,
      totalInsertions: acc.totalInsertions,
      totalDeletions: acc.totalDeletions,
      estimatedLoc: acc.estimatedLoc,
      churnScore,
      busFactorRisk,
      primaryAuthor: sortedAuthors[0]?.[0] ?? 'Unknown',
      authorShares,
      fossilScore,
      epochActivity,
      epochCumulativeHeight,
      recentCommits: sampleRepresentativeCommits(acc.commits, 40).reverse(),
    };
  });

  const languages: LanguageSummary[] = Array.from(languageCounts.entries())
    .map(([langId, count]) => {
      const spec = LANGUAGES[langId] ?? LANGUAGES[11];
      return { id: spec.id, name: spec.name, color: spec.color, count };
    })
    .sort((a, b) => b.count - a.count);

  return {
    version: 1,
    repoName: options.repoName,
    source: options.source,
    generatedAt: new Date().toISOString(),
    summary: {
      totalCommits: commits.length,
      totalFiles: parcels.length,
      totalAuthors: allAuthors.size,
      epochCount,
      firstCommitAt,
      lastCommitAt,
      faultCount,
      hotspotCount,
      languages,
    },
    epochs,
    parcels,
    directories,
  };
}
