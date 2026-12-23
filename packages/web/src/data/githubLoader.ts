import { buildStrataDataset, type RawCommit, type RawTag, type StrataDataset } from '@strata/core';

export interface GitHubLoadProgress {
  phase: string;
  done: number;
  total: number;
}

export function parseGitHubRepoInput(input: string): { owner: string; repo: string } {
  const cleaned = input.trim().replace(/\/+$/, '');
  const urlMatch = cleaned.match(/github\.com\/([^/\s]+)\/([^/\s#?]+)/i);
  if (urlMatch) {
    return { owner: urlMatch[1], repo: urlMatch[2].replace(/\.git$/i, '') };
  }
  const shortMatch = cleaned.match(/^([^/\s]+)\/([^/\s]+)$/);
  if (shortMatch) {
    return { owner: shortMatch[1], repo: shortMatch[2].replace(/\.git$/i, '') };
  }
  throw new Error('Enter a GitHub repository URL or owner/repo (for example: vitejs/vite).');
}

interface GitHubCommitListItem {
  sha: string;
  commit: {
    author?: { name?: string; date?: string };
    message: string;
  };
  author?: { login?: string } | null;
}

interface GitHubCommitDetail {
  sha: string;
  files?: Array<{
    filename: string;
    previous_filename?: string;
    additions?: number;
    deletions?: number;
  }>;
}

interface GitHubTagItem {
  name: string;
  commit?: { sha?: string };
}

export async function loadGitHubRepository(
  repoInput: string,
  options?: {
    token?: string;
    maxCommits?: number;
    onProgress?: (progress: GitHubLoadProgress) => void;
  },
): Promise<StrataDataset> {
  const { owner, repo } = parseGitHubRepoInput(repoInput);
  const maxCommits = Math.min(80, Math.max(15, options?.maxCommits ?? 50));
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (options?.token?.trim()) {
    headers.Authorization = `Bearer ${options.token.trim()}`;
  }

  const fetchJson = async <T,>(url: string): Promise<T> => {
    const res = await fetch(url, { headers });
    if (res.status === 403 || res.status === 429) {
      throw new Error(
        'GitHub API rate limit reached. Add a personal access token or run `npx strata .` locally.',
      );
    }
    if (!res.ok) {
      throw new Error(`GitHub API error (${res.status}) while loading ${owner}/${repo}.`);
    }
    return (await res.json()) as T;
  };

  options?.onProgress?.({ phase: 'Reading commit history…', done: 0, total: maxCommits });

  const [commitList, rawTags] = await Promise.all([
    fetchJson<GitHubCommitListItem[]>(
      `https://api.github.com/repos/${owner}/${repo}/commits?per_page=${maxCommits}`,
    ),
    fetchJson<GitHubTagItem[]>(
      `https://api.github.com/repos/${owner}/${repo}/tags?per_page=25`,
    ).catch(() => [] as GitHubTagItem[]),
  ]);

  const commits: RawCommit[] = [];
  const total = commitList.length;
  const concurrency = 6;

  for (let i = 0; i < total; i += concurrency) {
    const batch = commitList.slice(i, i + concurrency);
    const details = await Promise.all(
      batch.map((item) =>
        fetchJson<GitHubCommitDetail>(
          `https://api.github.com/repos/${owner}/${repo}/commits/${item.sha}`,
        ).catch(() => ({ sha: item.sha, files: [] })),
      ),
    );

    for (let j = 0; j < batch.length; j++) {
      const item = batch[j];
      const detail = details[j];
      const dateStr = item.commit.author?.date;
      const timestamp = dateStr ? Math.floor(new Date(dateStr).getTime() / 1000) : Math.floor(Date.now() / 1000);
      commits.push({
        hash: item.sha,
        author: item.commit.author?.name || item.author?.login || 'Unknown',
        timestamp,
        message: (item.commit.message || '').split('\n')[0],
        files: (detail.files ?? []).map((f) => ({
          path: f.filename,
          insertions: f.additions ?? 0,
          deletions: f.deletions ?? 0,
          ...(f.previous_filename ? { renamedFrom: f.previous_filename } : {}),
        })),
      });
    }

    options?.onProgress?.({
      phase: 'Sampling file strata…',
      done: Math.min(total, i + concurrency),
      total,
    });
  }

  const commitTsBySha = new Map(commits.map((c) => [c.hash, c.timestamp]));
  const tags: RawTag[] = rawTags
    .map((t) => {
      const sha = t.commit?.sha ?? '';
      return {
        name: t.name,
        hash: sha.slice(0, 8),
        timestamp: commitTsBySha.get(sha) ?? 0,
      };
    })
    .filter((t) => t.timestamp > 0);

  return buildStrataDataset(commits, tags, {
    repoName: `${owner}/${repo}`,
    source: 'github',
    maxEpochs: 48,
    maxParcels: 180,
  });
}
