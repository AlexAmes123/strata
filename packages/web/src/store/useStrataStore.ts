import { create } from 'zustand';
import { getSampleDataset, type LensMode, type StrataDataset } from '@strata/core';

export interface StrataState {
  dataset: StrataDataset;
  localDataset: StrataDataset | null;
  activeLens: LensMode;
  timeProgress: number; // 0..1
  isPlaying: boolean;
  sliceX: number; // 0..1 (1 = unclipped)
  sliceZ: number; // 0..1 (1 = unclipped)
  hoveredParcelId: number | null;
  drilledParcelId: number | null;
  selectedEpochIndex: number | null;
  isLoadModalOpen: boolean;
  isExportingClip: boolean;
  turntableRequest: number;

  setDataset: (dataset: StrataDataset) => void;
  setLocalDataset: (dataset: StrataDataset) => void;
  selectSample: (id: string) => void;
  setActiveLens: (lens: LensMode) => void;
  setTimeProgress: (progress: number) => void;
  togglePlaying: () => void;
  setIsPlaying: (playing: boolean) => void;
  setSliceX: (value: number) => void;
  setSliceZ: (value: number) => void;
  setHoveredParcelId: (id: number | null) => void;
  drillParcel: (id: number | null) => void;
  setSelectedEpochIndex: (idx: number | null) => void;
  setLoadModalOpen: (open: boolean) => void;
  setIsExportingClip: (exporting: boolean) => void;
  triggerTurntable: () => void;
}

const initialSample = getSampleDataset('flux-engine');

export const useStrataStore = create<StrataState>((set) => ({
  dataset: initialSample,
  localDataset: null,
  activeLens: 'mineral',
  timeProgress: 1,
  isPlaying: false,
  sliceX: 1,
  sliceZ: 1,
  hoveredParcelId: null,
  drilledParcelId: null,
  selectedEpochIndex: null,
  isLoadModalOpen: false,
  isExportingClip: false,
  turntableRequest: 0,

  setDataset: (dataset) =>
    set({
      dataset,
      timeProgress: 1,
      isPlaying: false,
      sliceX: 1,
      sliceZ: 1,
      hoveredParcelId: null,
      drilledParcelId: null,
      selectedEpochIndex: null,
    }),

  setLocalDataset: (dataset) =>
    set({
      localDataset: dataset,
      dataset,
      timeProgress: 1,
      isPlaying: false,
      sliceX: 1,
      sliceZ: 1,
      hoveredParcelId: null,
      drilledParcelId: null,
      selectedEpochIndex: null,
    }),

  selectSample: (id) =>
    set({
      dataset: getSampleDataset(id),
      timeProgress: 1,
      isPlaying: false,
      sliceX: 1,
      sliceZ: 1,
      hoveredParcelId: null,
      drilledParcelId: null,
      selectedEpochIndex: null,
    }),

  setActiveLens: (activeLens) => set({ activeLens }),
  setTimeProgress: (progress) =>
    set({ timeProgress: Math.max(0.02, Math.min(1, progress)) }),
  togglePlaying: () =>
    set((state) => ({
      isPlaying: !state.isPlaying,
      timeProgress: !state.isPlaying && state.timeProgress >= 0.99 ? 0.04 : state.timeProgress,
    })),
  setIsPlaying: (isPlaying) => set({ isPlaying }),
  setSliceX: (sliceX) => set({ sliceX: Math.max(0.08, Math.min(1, sliceX)) }),
  setSliceZ: (sliceZ) => set({ sliceZ: Math.max(0.08, Math.min(1, sliceZ)) }),
  setHoveredParcelId: (hoveredParcelId) => set({ hoveredParcelId }),
  drillParcel: (drilledParcelId) =>
    set({ drilledParcelId, selectedEpochIndex: null }),
  setSelectedEpochIndex: (selectedEpochIndex) => set({ selectedEpochIndex }),
  setLoadModalOpen: (isLoadModalOpen) => set({ isLoadModalOpen }),
  setIsExportingClip: (isExportingClip) => set({ isExportingClip }),
  triggerTurntable: () =>
    set((state) => ({ turntableRequest: state.turntableRequest + 1 })),
}));
