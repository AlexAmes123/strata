import { spawn } from 'node:child_process';
import path from 'node:path';
import type { RawCommit, RawFileChange, RawTag } from '@strata/core';

export const COMMIT_MARKER = '===STRATA_COMMIT===';

export function parseRenamePath(rawPath: string): { path: string; renamedFrom?: string } {
  const trimmed = rawPath.trim();
  const braceMatch = trimmed.match(/^(.*)\{([^{}]+)\s*=>\s*([^{}]+)\}(.*)$/);
  if (braceMatch) {
    const [, prefix, oldPart, newPart, suffix] = braceMatch;
    const from = `${prefix}${oldPart.trim()}${suffix}`.replace(/\/+/g, '/');
    const to = `${prefix}${newPart.trim()}${suffix}`.replace(/\/+/g, '/');
    return { path: to, renamedFrom: from };
  }

  const arrowIdx = trimmed.indexOf(' => ');
  if (arrowIdx !== -1) {
    const from = trimmed.slice(0, arrowIdx).trim();
    const to = trimmed.slice(arrowIdx + 4).trim();
    return { path: to, renamedFrom: from };
  }

  return { path: trimmed };
}

export function parseGitLogOutput(rawLog: string): RawCommit[] {
  const blocks = rawLog.split(COMMIT_MARKER);
  const commits: RawCommit[] = [];

  for (const block of blocks) {
    const lines = block
      .split(/\r?\n/)
      .map((l) => l.trimEnd())
      .filter((l, idx, arr) => !(idx === 0 && l === '') && !(idx === arr.length - 1 && l === ''));

    // Find first non-empty line
    const start = lines.findIndex((l) => l.length > 0);
    if (start === -1) continue;

    const hash = lines[start]?.trim();
    const author = lines[start + 1]?.trim();
    const email = lines[start + 2]?.trim();
    const tsRaw = lines[start + 3]?.trim();
    const message = lines[start + 4]?.trim() ?? '';

    const timestamp = Number(tsRaw);
    if (!hash || !Number.isFinite(timestamp)) continue;

    const files: RawFileChange[] = [];
    for (let i = start + 5; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;
      const parts = line.split('\t');
      if (parts.length < 3) continue;
      const insRaw = parts[0].trim();
      const delRaw = parts[1].trim();
      const filePart = parts.slice(2).join('\t');
      if (!filePart) continue;

      const insertions = insRaw === '-' ? 0 : Math.max(0, Number.parseInt(insRaw, 10) || 0);
      const deletions = delRaw === '-' ? 0 : Math.max(0, Number.parseInt(delRaw, 10) || 0);
      const { path: filePath, renamedFrom } = parseRenamePath(filePart);
      if (!filePath) continue;

      files.push({
        path: filePath,
        insertions,
        deletions,
        ...(renamedFrom ? { renamedFrom } : {}),
      });
    }

    commits.push({
      hash,
      author: author || 'Unknown',
      ...(email ? { email } : {}),
      timestamp,
      message,
      files,
    });
  }

  return commits;
}

function runGit(repoPath: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn('git', args, {
      cwd: repoPath,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    child.stdout.on('data', (chunk: Buffer) => stdoutChunks.push(chunk));
    child.stderr.on('data', (chunk: Buffer) => stderrChunks.push(chunk));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) {
        resolve(Buffer.concat(stdoutChunks).toString('utf8'));
      } else {
        const stderr = Buffer.concat(stderrChunks).toString('utf8').trim();
        reject(new Error(stderr || `git exited with code ${code}`));
      }
    });
  });
}

function deriveRepoName(remoteUrl: string, repoPath: string): string {
  const trimmed = remoteUrl.trim();
  if (trimmed) {
    const match = trimmed.match(/[:/]([^/:]+\/[^/]+?)(?:\.git)?$/);
    if (match?.[1]) return match[1];
  }
  return path.basename(path.resolve(repoPath)) || 'repository';
}

export async function extractGitRepo(
  repoPath: string,
  options?: { maxCommits?: number },
): Promise<{ commits: RawCommit[]; tags: RawTag[]; repoName: string }> {
  const resolved = path.resolve(repoPath);
  const maxCommits = options?.maxCommits ?? 5000;

  const logArgs = [
    'log',
    '--no-merges',
    '--numstat',
    '--reverse',
    `--max-count=${maxCommits}`,
    `--format=${COMMIT_MARKER}%n%H%n%an%n%ae%n%at%n%s`,
  ];

  const [rawLog, rawTags, remoteUrl] = await Promise.all([
    runGit(resolved, logArgs),
    runGit(resolved, [
      'tag',
      '--sort=creatordate',
      '--format=%(refname:short)\t%(creatordate:unix)\t%(objectname:short)',
    ]).catch(() => ''),
    runGit(resolved, ['remote', 'get-url', 'origin']).catch(() => ''),
  ]);

  const commits = parseGitLogOutput(rawLog);
  const tags: RawTag[] = rawTags
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [name, tsRaw, hash] = line.split('\t');
      return {
        name: name?.trim() ?? '',
        timestamp: Number.parseInt(tsRaw ?? '', 10) || 0,
        hash: hash?.trim() ?? '',
      };
    })
    .filter((t) => t.name && t.timestamp > 0);

  const repoName = deriveRepoName(remoteUrl, resolved);
  return { commits, tags, repoName };
}
