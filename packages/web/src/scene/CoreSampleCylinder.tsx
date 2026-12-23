import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { LANGUAGES } from '@strata/core';
import { useStrataStore } from '../store/useStrataStore';
import {
  parcelCenterWorld,
  parcelCoreRadius,
  parcelPeakHeight,
  type StrataTextures,
} from './buildStrataTextures';
import { createCoreSampleMaterial } from './shaders/strataMaterial';

const LENS_INDEX = {
  mineral: 0,
  churn: 1,
  busFactor: 2,
  fossil: 3,
} as const;

interface CoreSampleCylinderProps {
  textures: StrataTextures;
}

export function CoreSampleCylinder({ textures }: CoreSampleCylinderProps) {
  const dataset = useStrataStore((s) => s.dataset);
  const drilledParcelId = useStrataStore((s) => s.drilledParcelId);
  const activeLens = useStrataStore((s) => s.activeLens);
  const timeProgress = useStrataStore((s) => s.timeProgress);
  const selectedEpochIndex = useStrataStore((s) => s.selectedEpochIndex);

  const groupRef = useRef<THREE.Group>(null);
  const extractProgress = useRef(0);
  const lastDrilledId = useRef<number | null>(null);

  const material = useMemo(() => createCoreSampleMaterial(), []);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  const maxCommits = useMemo(
    () => Math.max(1, ...dataset.parcels.map((p) => p.totalCommits)),
    [dataset],
  );

  const parcel = drilledParcelId !== null ? dataset.parcels[drilledParcelId] ?? null : null;

  useEffect(() => {
    if (drilledParcelId !== lastDrilledId.current) {
      lastDrilledId.current = drilledParcelId;
      extractProgress.current = 0;
    }
  }, [drilledParcelId]);

  useFrame((state, delta) => {
    if (!parcel || !groupRef.current) return;

    extractProgress.current = Math.min(1, extractProgress.current + delta * 1.9);
    const eased = 1 - Math.pow(1 - extractProgress.current, 3);

    const peak = Math.max(0.4, parcelPeakHeight(parcel, maxCommits) * timeProgress);
    const liftY = eased * (peak + 1.15);
    groupRef.current.position.y = liftY;
    groupRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.45) * 0.08;

    const u = material.uniforms;
    u.uActivityTex.value = textures.activityTex;
    u.uFaultTex.value = textures.faultTex;
    u.uParcelCount.value = Math.max(1, dataset.parcels.length);
    u.uEpochCount.value = Math.max(1, dataset.summary.epochCount);
    u.uParcelIndex.value = parcel.id;
    u.uMineralColor.value.set(LANGUAGES[parcel.languageId]?.color ?? '#d97736');
    u.uChurn.value = parcel.churnScore;
    u.uBusFactor.value = parcel.busFactorRisk;
    u.uFossil.value = parcel.fossilScore;
    u.uLens.value = LENS_INDEX[activeLens];
    u.uSelectedEpoch.value = selectedEpochIndex ?? -1;
    u.uTime.value = state.clock.elapsedTime;
  });

  if (!parcel) return null;

  const [cx, cz] = parcelCenterWorld(parcel);
  const radius = Math.max(0.16, parcelCoreRadius(parcel) * 0.94);
  const height = Math.max(0.5, parcelPeakHeight(parcel, maxCommits) * timeProgress);

  return (
    <group position={[cx, 0, cz]}>
      {/* Dashed vertical extraction axis connecting bore-hole to core */}
      <Line
        points={[
          [0, 0.05, 0],
          [0, height + 2.8, 0],
        ]}
        color="#d97736"
        lineWidth={1}
        dashed
        dashSize={0.18}
        gapSize={0.14}
        transparent
        opacity={0.7}
      />

      {/* Extracted core cylinder */}
      <group ref={groupRef}>
        <mesh position={[0, height * 0.5, 0]} material={material}>
          <cylinderGeometry args={[radius, radius, height, 32, 24, false]} />
        </mesh>

        {/* Brass survey cap & base collar */}
        <mesh position={[0, height + 0.02, 0]}>
          <cylinderGeometry args={[radius + 0.025, radius + 0.025, 0.05, 32]} />
          <meshStandardMaterial color="#d97736" metalness={0.7} roughness={0.32} />
        </mesh>
        <mesh position={[0, -0.02, 0]}>
          <cylinderGeometry args={[radius + 0.02, radius + 0.02, 0.04, 32]} />
          <meshStandardMaterial color="#8b95a5" metalness={0.65} roughness={0.4} />
        </mesh>
        {/* Mid brass depth ring */}
        <mesh position={[0, height * 0.5, 0]}>
          <torusGeometry args={[radius + 0.014, 0.012, 8, 32]} />
          <meshStandardMaterial color="#ece7dd" metalness={0.6} roughness={0.35} />
        </mesh>
      </group>
    </group>
  );
}
