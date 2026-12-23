import { useEffect, useRef } from 'react';
import type { StrataDataset } from '@strata/core';
import { useStrataStore } from './store/useStrataStore';
import { StrataCanvas } from './scene/StrataCanvas';
import { TopBar } from './components/TopBar';
import { BottomDock } from './components/BottomDock';
import { CoreSampleDrawer } from './components/CoreSampleDrawer';
import { LoadRepoModal } from './components/LoadRepoModal';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const setLocalDataset = useStrataStore((s) => s.setLocalDataset);

  // Auto-detect dataset served by `strata` CLI
  useEffect(() => {
    let active = true;
    fetch('./strata-data.json', { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) return null;
        return res.json() as Promise<StrataDataset>;
      })
      .then((data) => {
        if (!active || !data || data.version !== 1 || !Array.isArray(data.parcels)) return;
        setLocalDataset(data);
      })
      .catch(() => {
        // Static hosted demo mode: fall back silently to built-in sample
      });
    return () => {
      active = false;
    };
  }, [setLocalDataset]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0b0e12]">
      <StrataCanvas canvasRef={canvasRef} />
      <TopBar canvasRef={canvasRef} />
      <CoreSampleDrawer />
      <BottomDock />
      <LoadRepoModal />
    </main>
  );
}
