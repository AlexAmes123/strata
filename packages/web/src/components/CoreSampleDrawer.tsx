import { useEffect } from 'react';
import { X, AlertTriangle, GitCommitHorizontal, Users } from 'lucide-react';
import { LANGUAGES } from '@strata/core';
import { useStrataStore } from '../store/useStrataStore';

function formatShortDate(unix: number): string {
  return new Date(unix * 1000).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function CoreSampleDrawer() {
  const dataset = useStrataStore((s) => s.dataset);
  const drilledParcelId = useStrataStore((s) => s.drilledParcelId);
  const selectedEpochIndex = useStrataStore((s) => s.selectedEpochIndex);
  const drillParcel = useStrataStore((s) => s.drillParcel);
  const setSelectedEpochIndex = useStrataStore((s) => s.setSelectedEpochIndex);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && drilledParcelId !== null) {
        drillParcel(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drilledParcelId, drillParcel]);

  if (drilledParcelId === null) return null;
  const parcel = dataset.parcels[drilledParcelId];
  if (!parcel) return null;

  const langSpec = LANGUAGES[parcel.languageId] ?? LANGUAGES[11];
  const isHighBusRisk = parcel.busFactorRisk >= 0.8 && parcel.totalCommits >= 2;
  const filteredCommits =
    selectedEpochIndex !== null
      ? parcel.recentCommits.filter((c) => Math.abs(c.epochIndex - selectedEpochIndex) <= 1)
      : parcel.recentCommits;

  return (
    <aside className="instrument-panel fixed top-16 right-4 bottom-24 z-30 flex w-[340px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl shadow-2xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-[#262e3a] px-4 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: langSpec.color }}
            />
            <span className="truncate text-sm font-semibold text-[#ece7dd]" title={parcel.path}>
              {parcel.path.split('/').pop()}
            </span>
          </div>
          <p className="mt-0.5 truncate text-xs text-[#8b95a5]" title={parcel.path}>
            {parcel.path}
          </p>
        </div>
        <button
          type="button"
          onClick={() => drillParcel(null)}
          className="rounded-md p-1 text-[#8b95a5] transition hover:bg-[#1e2530] hover:text-[#ece7dd] cursor-pointer"
          title="Retract core sample (Esc)"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3.5">
        {/* Metrics summary */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg border border-[#262e3a] bg-[#0f1318] p-2.5">
            <div className="text-[11px] text-[#8b95a5]">Commits</div>
            <div className="mt-0.5 text-sm font-semibold text-[#ece7dd] tabular-nums">
              {parcel.totalCommits}
            </div>
          </div>
          <div className="rounded-lg border border-[#262e3a] bg-[#0f1318] p-2.5">
            <div className="text-[11px] text-[#8b95a5]">Est. LOC</div>
            <div className="mt-0.5 text-sm font-semibold text-[#ece7dd] tabular-nums">
              {parcel.estimatedLoc.toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg border border-[#262e3a] bg-[#0f1318] p-2.5">
            <div className="text-[11px] text-[#8b95a5]">Churn</div>
            <div className="mt-0.5 text-sm font-semibold text-[#d97736] tabular-nums">
              {Math.round(parcel.churnScore * 100)}%
            </div>
          </div>
        </div>

        {/* Bus Factor Alert */}
        {isHighBusRisk && (
          <div className="flex items-start gap-2 rounded-lg border border-[#c73d2e]/45 bg-[#c73d2e]/10 p-2.5 text-xs text-[#f2c4bd]">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e05d4e]" />
            <div>
              Single-author monolith: <strong>{parcel.primaryAuthor}</strong> owns{' '}
              {Math.round(parcel.busFactorRisk * 100)}% of commits.
            </div>
          </div>
        )}

        {/* Interactive Stratigraphic Core Column */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-[#ece7dd]">Stratigraphic column</span>
            {selectedEpochIndex !== null && (
              <button
                type="button"
                onClick={() => setSelectedEpochIndex(null)}
                className="text-[11px] text-[#d97736] hover:underline cursor-pointer"
              >
                Show all layers
              </button>
            )}
          </div>
          <div className="flex h-7 w-full overflow-hidden rounded-md border border-[#262e3a] bg-[#0f1318]">
            {parcel.epochActivity.map((act, idx) => {
              const isSelected = selectedEpochIndex === idx;
              const isFault = (dataset.epochs[idx]?.faultScore ?? 0) >= 0.55;
              const alpha = Math.max(0.14, act);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedEpochIndex(isSelected ? null : idx)}
                  title={`Epoch ${idx + 1}${isFault ? ' · tectonic fault' : ''}`}
                  className={`h-full flex-1 transition cursor-pointer ${
                    isSelected ? 'ring-2 ring-inset ring-[#ece7dd]' : ''
                  }`}
                  style={{
                    backgroundColor: isFault ? '#f5b85b' : langSpec.color,
                    opacity: act > 0 ? alpha : 0.08,
                  }}
                />
              );
            })}
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-[#8b95a5]">
            <span>Bedrock (birth)</span>
            <span>Surface (HEAD)</span>
          </div>
        </div>

        {/* Author Ownership */}
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[#ece7dd]">
            <Users className="h-3.5 w-3.5 text-[#8b95a5]" />
            <span>Author ownership</span>
          </div>
          <div className="space-y-1.5">
            {parcel.authorShares.slice(0, 4).map((a) => (
              <div key={a.author} className="space-y-0.5 text-xs">
                <div className="flex items-center justify-between text-[#ece7dd]">
                  <span className="truncate">{a.author}</span>
                  <span className="text-[#8b95a5] tabular-nums">
                    {Math.round(a.share * 100)}% ({a.commits})
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1b222c]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(4, a.share * 100)}%`,
                      backgroundColor: a.share >= 0.8 ? '#c73d2e' : '#d97736',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Commit History */}
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[#ece7dd]">
            <GitCommitHorizontal className="h-3.5 w-3.5 text-[#8b95a5]" />
            <span>
              Core history ({filteredCommits.length}
              {selectedEpochIndex !== null ? ' in layer' : ''})
            </span>
          </div>
          <div className="space-y-2">
            {filteredCommits.slice(0, 20).map((commit, i) => (
              <div
                key={`${commit.hash}-${i}`}
                className="rounded-lg border border-[#262e3a]/80 bg-[#0f1318] px-2.5 py-2 text-xs"
              >
                <div className="font-medium text-[#ece7dd] leading-snug">{commit.message}</div>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8b95a5]">
                  <span>
                    {commit.author} · {formatShortDate(commit.timestamp)}
                  </span>
                  <span className="tabular-nums">
                    <span className="text-[#7a9c6d]">+{commit.insertions}</span>{' '}
                    <span className="text-[#c96a5d]">-{commit.deletions}</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer action */}
      <div className="border-t border-[#262e3a] px-4 py-2.5">
        <button
          type="button"
          onClick={() => drillParcel(null)}
          className="w-full rounded-lg border border-[#262e3a] bg-[#171c24] py-1.5 text-xs font-medium text-[#ece7dd] transition hover:border-[#d97736] hover:text-[#d97736] cursor-pointer"
        >
          Retract Core
        </button>
      </div>
    </aside>
  );
}
