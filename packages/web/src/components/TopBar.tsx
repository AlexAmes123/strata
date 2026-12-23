import { useState, type RefObject } from 'react';
import { Camera, Film, FolderGit2, Layers, ChevronDown } from 'lucide-react';
import { SAMPLE_REPOS, type LensMode } from '@strata/core';
import { useStrataStore } from '../store/useStrataStore';

const LENS_LABELS: Record<LensMode, string> = {
  mineral: 'Mineral / Language',
  churn: 'Magma Churn',
  busFactor: 'Bus Factor',
  fossil: 'Fossil Age',
};

interface TopBarProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
}

export function TopBar({ canvasRef }: TopBarProps) {
  const dataset = useStrataStore((s) => s.dataset);
  const localDataset = useStrataStore((s) => s.localDataset);
  const activeLens = useStrataStore((s) => s.activeLens);
  const isExportingClip = useStrataStore((s) => s.isExportingClip);
  const selectSample = useStrataStore((s) => s.selectSample);
  const setDataset = useStrataStore((s) => s.setDataset);
  const setLoadModalOpen = useStrataStore((s) => s.setLoadModalOpen);
  const triggerTurntable = useStrataStore((s) => s.triggerTurntable);

  const [menuOpen, setMenuOpen] = useState(false);

  const exportSurveyPng = () => {
    const webgl = canvasRef.current;
    if (!webgl) return;

    const footerHeight = 76;
    const out = document.createElement('canvas');
    out.width = webgl.width;
    out.height = webgl.height + footerHeight;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0b0e12';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(webgl, 0, 0);

    // Survey footer strip
    ctx.fillStyle = '#12161d';
    ctx.fillRect(0, webgl.height, out.width, footerHeight);
    ctx.fillStyle = '#262e3a';
    ctx.fillRect(0, webgl.height, out.width, 1);

    ctx.fillStyle = '#d97736';
    ctx.font = '600 13px ui-sans-serif, -apple-system, sans-serif';
    ctx.fillText('STRATA GEOLOGICAL SURVEY', 28, webgl.height + 28);

    ctx.fillStyle = '#ece7dd';
    ctx.font = '600 18px ui-sans-serif, -apple-system, sans-serif';
    ctx.fillText(dataset.repoName, 28, webgl.height + 54);

    const statsText = `${dataset.summary.totalCommits} commits  ·  ${dataset.summary.totalFiles} parcels  ·  ${dataset.summary.faultCount} faults  ·  ${dataset.summary.hotspotCount} hotspots  ·  ${LENS_LABELS[activeLens]}`;
    ctx.fillStyle = '#8b95a5';
    ctx.font = '500 13px ui-sans-serif, -apple-system, sans-serif';
    const metrics = ctx.measureText(statsText);
    ctx.fillText(statsText, out.width - metrics.width - 28, webgl.height + 44);

    const link = document.createElement('a');
    link.download = `strata-${dataset.repoName.replace(/[^a-z0-9-_]/gi, '_')}.png`;
    link.href = out.toDataURL('image/png');
    link.click();
  };

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-3 p-4">
      {/* Left: Brand + Repo Selector */}
      <div className="pointer-events-auto flex items-center gap-2.5">
        <div className="instrument-panel flex items-center gap-2 rounded-lg px-3 py-2">
          <Layers className="h-4 w-4 text-[#d97736]" />
          <span className="text-sm font-semibold tracking-wide text-[#ece7dd]">Strata</span>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="instrument-panel flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[#ece7dd] transition hover:border-[#d97736]/70 cursor-pointer"
          >
            <FolderGit2 className="h-3.5 w-3.5 text-[#8b95a5]" />
            <span className="font-medium">{dataset.repoName}</span>
            <span className="rounded bg-[#1e2530] px-1.5 py-0.5 text-[11px] text-[#8b95a5]">
              {dataset.source}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-[#8b95a5]" />
          </button>

          {menuOpen && (
            <div className="instrument-panel absolute left-0 mt-2 w-72 overflow-hidden rounded-lg p-1.5 shadow-2xl">
              {localDataset && (
                <button
                  type="button"
                  onClick={() => {
                    setDataset(localDataset);
                    setMenuOpen(false);
                  }}
                  className="flex w-full flex-col rounded-md px-2.5 py-2 text-left transition hover:bg-[#1e2530] cursor-pointer"
                >
                  <span className="text-sm font-medium text-[#ece7dd]">{localDataset.repoName}</span>
                  <span className="text-xs text-[#d97736]">Local CLI repository</span>
                </button>
              )}
              {SAMPLE_REPOS.map((repo) => (
                <button
                  key={repo.id}
                  type="button"
                  onClick={() => {
                    selectSample(repo.id);
                    setMenuOpen(false);
                  }}
                  className={`flex w-full flex-col rounded-md px-2.5 py-2 text-left transition hover:bg-[#1e2530] cursor-pointer ${
                    dataset.repoName === repo.id && dataset.source === 'sample'
                      ? 'bg-[#1a2029]'
                      : ''
                  }`}
                >
                  <span className="text-sm font-medium text-[#ece7dd]">{repo.label}</span>
                  <span className="text-xs text-[#8b95a5]">{repo.tagline}</span>
                </button>
              ))}
              <div className="my-1 border-t border-[#262e3a]" />
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setLoadModalOpen(true);
                }}
                className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm font-medium text-[#d97736] transition hover:bg-[#1e2530] cursor-pointer"
              >
                <span>Load GitHub URL or JSON…</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right: Concise Survey Readout + Export */}
      <div className="pointer-events-auto flex items-center gap-2">
        <div className="instrument-panel hidden items-center gap-4 rounded-lg px-3.5 py-2 text-xs md:flex">
          <div className="flex items-baseline gap-1.5">
            <span className="font-semibold text-[#ece7dd] tabular-nums">
              {dataset.summary.totalCommits.toLocaleString()}
            </span>
            <span className="text-[#8b95a5]">commits</span>
          </div>
          <div className="h-3 w-px bg-[#262e3a]" />
          <div className="flex items-baseline gap-1.5">
            <span className="font-semibold text-[#ece7dd] tabular-nums">
              {dataset.summary.totalFiles}
            </span>
            <span className="text-[#8b95a5]">parcels</span>
          </div>
          <div className="h-3 w-px bg-[#262e3a]" />
          <div className="flex items-baseline gap-1.5">
            <span className="font-semibold text-[#d97736] tabular-nums">
              {dataset.summary.faultCount}
            </span>
            <span className="text-[#8b95a5]">faults</span>
          </div>
          <div className="h-3 w-px bg-[#262e3a]" />
          <div className="flex items-baseline gap-1.5">
            <span className="font-semibold text-[#ece7dd] tabular-nums">
              {dataset.summary.hotspotCount}
            </span>
            <span className="text-[#8b95a5]">hotspots</span>
          </div>
        </div>

        <button
          type="button"
          onClick={exportSurveyPng}
          className="instrument-panel flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[#ece7dd] transition hover:border-[#d97736]/70 cursor-pointer"
          title="Save PNG survey card"
        >
          <Camera className="h-3.5 w-3.5 text-[#8b95a5]" />
          <span>PNG</span>
        </button>

        <button
          type="button"
          onClick={triggerTurntable}
          disabled={isExportingClip}
          className="instrument-panel flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[#ece7dd] transition hover:border-[#d97736]/70 disabled:opacity-60 cursor-pointer"
          title="Record 5.5s 360° turntable WebM clip"
        >
          <Film className={`h-3.5 w-3.5 ${isExportingClip ? 'text-[#d97736]' : 'text-[#8b95a5]'}`} />
          <span>{isExportingClip ? 'Recording…' : 'Clip'}</span>
        </button>
      </div>
    </header>
  );
}
