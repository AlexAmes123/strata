import { Play, Pause, Scissors } from 'lucide-react';
import type { LensMode } from '@strata/core';
import { useStrataStore } from '../store/useStrataStore';

const LENSES: Array<{
  id: LensMode;
  label: string;
  swatch: string;
}> = [
  {
    id: 'mineral',
    label: 'Mineral',
    swatch: 'linear-gradient(135deg, #d97736 0%, #4e9a8f 50%, #4b7a9b 100%)',
  },
  {
    id: 'churn',
    label: 'Magma Churn',
    swatch: 'linear-gradient(135deg, #1b1f26 0%, #d9461a 55%, #ffd166 100%)',
  },
  {
    id: 'busFactor',
    label: 'Bus Factor',
    swatch: 'linear-gradient(135deg, #458f87 0%, #c2a34f 52%, #c73d2e 100%)',
  },
  {
    id: 'fossil',
    label: 'Fossil Age',
    swatch: 'linear-gradient(135deg, #2b2e35 0%, #b8873d 55%, #d6ccb5 100%)',
  },
];

function formatEpochDate(unix: number | undefined): string {
  if (!unix) return '—';
  const d = new Date(unix * 1000);
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function BottomDock() {
  const dataset = useStrataStore((s) => s.dataset);
  const activeLens = useStrataStore((s) => s.activeLens);
  const timeProgress = useStrataStore((s) => s.timeProgress);
  const isPlaying = useStrataStore((s) => s.isPlaying);
  const sliceX = useStrataStore((s) => s.sliceX);
  const sliceZ = useStrataStore((s) => s.sliceZ);
  const hoveredParcelId = useStrataStore((s) => s.hoveredParcelId);

  const setActiveLens = useStrataStore((s) => s.setActiveLens);
  const setTimeProgress = useStrataStore((s) => s.setTimeProgress);
  const togglePlaying = useStrataStore((s) => s.togglePlaying);
  const setSliceX = useStrataStore((s) => s.setSliceX);
  const setSliceZ = useStrataStore((s) => s.setSliceZ);

  const epochCount = Math.max(1, dataset.epochs.length);
  const currentEpochIdx = Math.min(
    epochCount - 1,
    Math.max(0, Math.floor(timeProgress * epochCount - 0.001)),
  );
  const currentEpoch = dataset.epochs[currentEpochIdx];
  const hoveredParcel =
    hoveredParcelId !== null ? dataset.parcels[hoveredParcelId] ?? null : null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2.5 p-4">
      {/* Hover Telemetry Readout */}
      {hoveredParcel && (
        <div className="instrument-panel flex flex-wrap items-center gap-3 rounded-lg px-3.5 py-2 text-xs shadow-xl">
          <span className="font-medium text-[#ece7dd]">{hoveredParcel.path}</span>
          <span className="text-[#8b95a5]">{hoveredParcel.language}</span>
          <span className="text-[#8b95a5] tabular-nums">{hoveredParcel.totalCommits} commits</span>
          <span className="text-[#d97736] tabular-nums">
            churn {Math.round(hoveredParcel.churnScore * 100)}%
          </span>
          <span className="text-[#8b95a5] tabular-nums">
            bus risk {Math.round(hoveredParcel.busFactorRisk * 100)}%
          </span>
          <span className="border-l border-[#262e3a] pl-2.5 text-[#ece7dd]/80">
            Click to drill core
          </span>
        </div>
      )}

      {/* Main Control Dock */}
      <div className="pointer-events-auto instrument-panel flex max-w-full flex-wrap items-center justify-center gap-4 rounded-xl px-4 py-2.5 shadow-2xl">
        {/* 4 Analytical Lenses */}
        <div className="flex items-center gap-1.5" role="group" aria-label="Analytical lenses">
          {LENSES.map((lens) => {
            const active = activeLens === lens.id;
            return (
              <button
                key={lens.id}
                type="button"
                onClick={() => setActiveLens(lens.id)}
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                  active
                    ? 'border-[#d97736] bg-[#d97736]/15 text-[#ece7dd]'
                    : 'border-transparent bg-transparent text-[#8b95a5] hover:bg-[#1a2029] hover:text-[#ece7dd]'
                }`}
              >
                <span
                  className="h-3 w-3 rounded-sm border border-white/15"
                  style={{ background: lens.swatch }}
                />
                <span>{lens.label}</span>
              </button>
            );
          })}
        </div>

        <div className="hidden h-5 w-px bg-[#262e3a] sm:block" />

        {/* Time-lapse deposition scrubber */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={togglePlaying}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-[#262e3a] bg-[#171c24] text-[#ece7dd] transition hover:border-[#d97736] hover:text-[#d97736] cursor-pointer"
            title={isPlaying ? 'Pause time-lapse' : 'Play deposition time-lapse'}
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>

          <div className="flex flex-col gap-0.5">
            <div className="flex items-center justify-between gap-3 text-[11px]">
              <span className="text-[#ece7dd] tabular-nums">
                {formatEpochDate(currentEpoch?.endTime)}
              </span>
              {currentEpoch?.tags?.[0] && (
                <span className="rounded bg-[#d97736]/20 px-1 text-[10px] font-medium text-[#d97736]">
                  {currentEpoch.tags[0]}
                </span>
              )}
            </div>
            <input
              type="range"
              min={0.04}
              max={1}
              step={0.005}
              value={timeProgress}
              onChange={(e) => setTimeProgress(Number(e.target.value))}
              className="strata-slider w-32 sm:w-40"
              aria-label="Timeline epoch scrubber"
            />
          </div>
        </div>

        <div className="hidden h-5 w-px bg-[#262e3a] md:block" />

        {/* Cross-section X / Z slicers */}
        <div className="flex items-center gap-3">
          <Scissors className="h-3.5 w-3.5 text-[#8b95a5]" />
          <label className="flex items-center gap-1.5 text-[11px] text-[#8b95a5]">
            <span>X</span>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.01}
              value={sliceX}
              onChange={(e) => setSliceX(Number(e.target.value))}
              className="strata-slider w-16 sm:w-20"
              aria-label="Cross-section slice X"
            />
          </label>
          <label className="flex items-center gap-1.5 text-[11px] text-[#8b95a5]">
            <span>Z</span>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.01}
              value={sliceZ}
              onChange={(e) => setSliceZ(Number(e.target.value))}
              className="strata-slider w-16 sm:w-20"
              aria-label="Cross-section slice Z"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
