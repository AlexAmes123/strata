import { useRef, useState } from 'react';
import { X, Upload, Loader2, Github } from 'lucide-react';
import type { StrataDataset } from '@strata/core';
import { useStrataStore } from '../store/useStrataStore';
import { loadGitHubRepository, type GitHubLoadProgress } from '../data/githubLoader';

export function LoadRepoModal() {
  const isOpen = useStrataStore((s) => s.isLoadModalOpen);
  const setOpen = useStrataStore((s) => s.setLoadModalOpen);
  const setDataset = useStrataStore((s) => s.setDataset);

  const [repoInput, setRepoInput] = useState('vitejs/vite');
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<GitHubLoadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleLoadGitHub = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    setProgress({ phase: 'Connecting to GitHub…', done: 0, total: 50 });
    try {
      const ds = await loadGitHubRepository(repoInput, {
        token: token.trim() || undefined,
        maxCommits: 45,
        onProgress: setProgress,
      });
      setDataset(ds);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
      setProgress(null);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as StrataDataset;
      if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.parcels)) {
        throw new Error('This file is not a valid Strata survey JSON.');
      }
      setDataset(parsed);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse JSON file.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div className="instrument-panel w-full max-w-md rounded-xl p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#ece7dd]">Load a Repository</h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-md p-1 text-[#8b95a5] hover:bg-[#1e2530] hover:text-[#ece7dd] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleLoadGitHub} className="mt-4 space-y-3">
          <label className="block space-y-1.5 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-[#ece7dd]">
              <Github className="h-3.5 w-3.5 text-[#8b95a5]" />
              Public GitHub repository
            </span>
            <input
              type="text"
              value={repoInput}
              onChange={(e) => setRepoInput(e.target.value)}
              placeholder="owner/repo or https://github.com/owner/repo"
              className="w-full rounded-lg border border-[#262e3a] bg-[#0f1318] px-3 py-2 text-sm text-[#ece7dd] outline-none focus:border-[#d97736]"
              disabled={loading}
            />
          </label>

          <label className="block space-y-1.5 text-xs">
            <span className="text-[#8b95a5]">Optional GitHub token (avoids 60 req/hr limit)</span>
            <input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="ghp_..."
              className="w-full rounded-lg border border-[#262e3a] bg-[#0f1318] px-3 py-2 text-xs text-[#ece7dd] outline-none focus:border-[#d97736]"
              disabled={loading}
            />
          </label>

          {loading && progress && (
            <div className="space-y-1.5 rounded-lg border border-[#262e3a] bg-[#0f1318] p-2.5 text-xs text-[#ece7dd]">
              <div className="flex items-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#d97736]" />
                <span>
                  {progress.phase} ({progress.done}/{progress.total})
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1d2530]">
                <div
                  className="h-full bg-[#d97736] transition-all"
                  style={{ width: `${Math.min(100, (progress.done / Math.max(1, progress.total)) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <p className="rounded-lg border border-[#c73d2e]/40 bg-[#c73d2e]/10 px-3 py-2 text-xs text-[#f2c4bd]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !repoInput.trim()}
            className="w-full rounded-lg bg-[#d97736] py-2 text-sm font-medium text-[#0b0e12] transition hover:bg-[#e5884a] disabled:opacity-60 cursor-pointer"
          >
            {loading ? 'Surveying repository…' : 'Survey from GitHub'}
          </button>
        </form>

        <div className="my-4 flex items-center gap-3 text-[11px] text-[#8b95a5]">
          <div className="h-px flex-1 bg-[#262e3a]" />
          <span>or</span>
          <div className="h-px flex-1 bg-[#262e3a]" />
        </div>

        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#262e3a] bg-[#171c24] py-2 text-xs font-medium text-[#ece7dd] transition hover:border-[#d97736] cursor-pointer"
        >
          <Upload className="h-3.5 w-3.5 text-[#8b95a5]" />
          <span>Drop or open a strata.json file</span>
        </button>

        <p className="mt-3 text-center text-[11px] text-[#8b95a5]">
          For full local history with no rate limits, run{' '}
          <code className="rounded bg-[#1a2029] px-1.5 py-0.5 text-[#ece7dd]">npx strata .</code>
        </p>
      </div>
    </div>
  );
}
