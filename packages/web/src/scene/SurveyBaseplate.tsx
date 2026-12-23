import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import { useStrataStore } from '../store/useStrataStore';
import {
  BLOCK_DEPTH,
  BLOCK_WIDTH,
  MAX_BLOCK_HEIGHT,
  parcelCenterWorld,
  parcelCoreRadius,
  parcelPeakHeight,
} from './buildStrataTextures';

export function SurveyBaseplate() {
  const dataset = useStrataStore((s) => s.dataset);
  const setTimeProgress = useStrataStore((s) => s.setTimeProgress);

  const eraMarkers = useMemo(() => {
    const count = Math.max(1, dataset.summary.epochCount);
    const tagged = dataset.epochs.filter((e) => e.tags.length > 0);
    // Keep up to 7 evenly spaced markers so labels stay readable
    const step = tagged.length > 7 ? Math.ceil(tagged.length / 7) : 1;
    return tagged
      .filter((_, idx) => idx % step === 0)
      .map((epoch) => ({
        tag: epoch.tags[0],
        epochIndex: epoch.index,
        y: ((epoch.index + 0.5) / count) * MAX_BLOCK_HEIGHT,
        progress: (epoch.index + 1) / count,
      }));
  }, [dataset]);

  return (
    <group>
      {/* Heavy dark slate survey plinth */}
      <mesh position={[0, -0.22, 0]} receiveShadow>
        <boxGeometry args={[BLOCK_WIDTH + 1.2, 0.44, BLOCK_DEPTH + 1.2]} />
        <meshStandardMaterial color="#12161d" roughness={0.85} metalness={0.18} />
      </mesh>
      <mesh position={[0, -0.01, 0]}>
        <boxGeometry args={[BLOCK_WIDTH + 0.25, 0.02, BLOCK_DEPTH + 0.25]} />
        <meshStandardMaterial color="#1b212b" roughness={0.75} metalness={0.25} />
      </mesh>

      {/* Subtle etched border lines around the plinth */}
      <Line
        points={[
          [-5.6, 0.005, -5.6],
          [5.6, 0.005, -5.6],
          [5.6, 0.005, 5.6],
          [-5.6, 0.005, 5.6],
          [-5.6, 0.005, -5.6],
        ]}
        color="#2a3340"
        lineWidth={1}
      />

      {/* Elevation mast along the back-left corner for geological eras */}
      <Line
        points={[
          [-5.45, 0, -5.45],
          [-5.45, MAX_BLOCK_HEIGHT + 0.35, -5.45],
        ]}
        color="#364152"
        lineWidth={1}
      />

      {eraMarkers.map((marker) => (
        <group key={`${marker.tag}-${marker.epochIndex}`} position={[-5.45, marker.y, -5.45]}>
          <Line
            points={[
              [0, 0, 0],
              [-0.35, 0, 0],
            ]}
            color="#d97736"
            lineWidth={1}
          />
          <Html position={[-0.45, 0, 0]} center distanceFactor={16}>
            <button
              type="button"
              onClick={() => setTimeProgress(marker.progress)}
              className="rounded border border-[#2d3746] bg-[#12161d]/90 px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-[#ece7dd] transition hover:border-[#d97736] hover:text-[#d97736] whitespace-nowrap cursor-pointer"
              title={`Jump to ${marker.tag}`}
            >
              {marker.tag}
            </button>
          </Html>
        </group>
      ))}

      {/* Subtle horizon grid beneath plinth */}
      <gridHelper args={[32, 32, '#1f2631', '#141921']} position={[0, -0.45, 0]} />
    </group>
  );
}

export function DrillingReticle() {
  const dataset = useStrataStore((s) => s.dataset);
  const hoveredParcelId = useStrataStore((s) => s.hoveredParcelId);
  const timeProgress = useStrataStore((s) => s.timeProgress);
  const ringRef = useRef<THREE.Mesh>(null);

  const maxCommits = useMemo(
    () => Math.max(1, ...dataset.parcels.map((p) => p.totalCommits)),
    [dataset],
  );

  useFrame((_, delta) => {
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * 0.9;
    }
  });

  if (hoveredParcelId === null) return null;
  const parcel = dataset.parcels[hoveredParcelId];
  if (!parcel) return null;

  const [cx, cz] = parcelCenterWorld(parcel);
  const radius = parcelCoreRadius(parcel) * 1.08;
  const topY = Math.max(0.12, parcelPeakHeight(parcel, maxCommits) * timeProgress) + 0.14;

  return (
    <group position={[cx, topY, cz]}>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[radius * 0.86, radius, 28]} />
        <meshBasicMaterial color="#d97736" transparent opacity={0.92} side={THREE.DoubleSide} />
      </mesh>
      <Line
        points={[
          [-radius * 1.35, 0, 0],
          [radius * 1.35, 0, 0],
        ]}
        color="#ece7dd"
        lineWidth={1}
        transparent
        opacity={0.55}
      />
      <Line
        points={[
          [0, 0, -radius * 1.35],
          [0, 0, radius * 1.35],
        ]}
        color="#ece7dd"
        lineWidth={1}
        transparent
        opacity={0.55}
      />
    </group>
  );
}
