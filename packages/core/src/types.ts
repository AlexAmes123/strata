export type LensMode = 'mineral' | 'churn' | 'busFactor' | 'fossil';

export interface RawFileChange {
  path: string;
  insertions: number;
  deletions: number;
  renamedFrom?: string;
}

export interface RawCommit {
  hash: string;
  author: string;
  email?: string;
  timestamp: number;
  message: string;
  files: RawFileChange[];
}

export interface RawTag {
  name: string;
  timestamp: number;
  hash: string;
}

export interface EpochInfo {
  index: number;
  startTime: number;
  endTime: number;
  commitCount: number;
  insertions: number;
  deletions: number;
  faultScore: number;
  faultLabel?: string;
  tags: string[];
}

export interface CommitBrief {
  hash: string;
  author: string;
  timestamp: number;
  message: string;
  insertions: number;
  deletions: number;
  epochIndex: number;
}

export interface Rect {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface AuthorShare {
  author: string;
  commits: number;
  share: number;
}

export interface FileParcel {
  id: number;
  path: string;
  directory: string;
  language: string;
  languageId: number;
  rect: Rect;
  birthEpoch: number;
  lastActiveEpoch: number;
  totalCommits: number;
  totalInsertions: number;
  totalDeletions: number;
  estimatedLoc: number;
  churnScore: number;
  busFactorRisk: number;
  primaryAuthor: string;
  authorShares: AuthorShare[];
  fossilScore: number;
  epochActivity: number[];
  epochCumulativeHeight: number[];
  recentCommits: CommitBrief[];
}

export interface LanguageSummary {
  id: number;
  name: string;
  color: string;
  count: number;
}

export interface DirectorySummary {
  name: string;
  rect: Rect;
  fileCount: number;
}

export interface StrataSummary {
  totalCommits: number;
  totalFiles: number;
  totalAuthors: number;
  epochCount: number;
  firstCommitAt: number;
  lastCommitAt: number;
  faultCount: number;
  hotspotCount: number;
  languages: LanguageSummary[];
}

export interface StrataDataset {
  version: 1;
  repoName: string;
  source: 'cli' | 'github' | 'sample';
  generatedAt: string;
  summary: StrataSummary;
  epochs: EpochInfo[];
  parcels: FileParcel[];
  directories: DirectorySummary[];
}

export interface BuildDatasetOptions {
  repoName: string;
  source: 'cli' | 'github' | 'sample';
  maxEpochs?: number;
  maxParcels?: number;
}
