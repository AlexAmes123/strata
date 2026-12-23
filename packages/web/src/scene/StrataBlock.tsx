import { useEffect, useMemo } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useStrataStore } from '../store/useStrataStore';
import {
  BLOCK_DEPTH,
  BLOCK_WIDTH,
  buildMergedStrataGeometry,
  MAX_BLOCK_HEIGHT,
  parcelCenterWorld,
  parcelCoreRadius,
  type StrataTextures,
} from './buildStrataTextures';
import { createStrataMaterial } from './shaders/strataMaterial';

const LENS_INDEX = {
  mineral: 0,
  churn: 1,
  busFactor: 2,
  fossil: 3,
} as const;

interface StrataBlockProps {
  textures: StrataTextures;
}

export function StrataBlock({ textures }: StrataBlockProps) {
  const dataset = useStrataStore((s) => s.dataset);
  const activeLens = useStrataStore((s) => s.activeLens);
  const timeProgress = useStrataStore((s) => s.timeProgress);
  const sliceX = useStrataStore((s) => s.sliceX);
  const sliceZ = useStrataStore((s) => s.sliceZ);
  const hoveredParcelId = useStrataStore((s) => s.hoveredParcelId);
  const drilledParcelId = useStrataStore((s) => s.drilledParcelId);
  const selectedEpochIndex = useStrataStore((s) => s.selectedEpochIndex);
  const setHoveredParcelId = useStrataStore((s) => s.setHoveredParcelId);
  const drillParcel = useStrataStore((s) => s.drillParcel);

  const merged = useMemo(() => buildMergedStrataGeometry(dataset), [dataset]);
  const material = useMemo(() => createStrataMaterial(), []);

  useEffect(() => {
    return () => {
      merged.dispose();
    };
  }, [merged]);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  useEffect(() => {
    material.uniforms.uActivityTex.value = textures.activityTex;
    material.uniforms.uFaultTex.value = textures.faultTex;
    material.uniforms.uParcelCount.value = Math.max(1, dataset.parcels.length);
    material.uniforms.uEpochCount.value = Math.max(1, dataset.summary.epochCount);
    material.uniforms.uMineralColors.value = textures.mineralColors;
    material.uniforms.uMaxHeight.value = MAX_BLOCK_HEIGHT;
  }, [dataset, material, textures]);

  const sliceWorldX = sliceX >= 0.999 ? 5.6 : -BLOCK_WIDTH * 0.5 + sliceX * BLOCK_WIDTH;
  const sliceWorldZ = sliceZ >= 0.999 ? 5.6 : -BLOCK_DEPTH * 0.5 + sliceZ * BLOCK_DEPTH;

  useFrame((state) => {
    const u = material.uniforms;
    u.uTime.value = state.clock.elapsedTime;
    u.uLens.value = LENS_INDEX[activeLens];
    u.uTimeProgress.value = timeProgress;
    u.uSliceX.value = sliceWorldX;
    u.uSliceZ.value = sliceWorldZ;
    u.uHoveredParcel.value = hoveredParcelId ?? -1;
    u.uDrilledParcel.value = drilledParcelId ?? -1;
    u.uSelectedEpoch.value = selectedEpochIndex ?? -1;

    if (drilledParcelId !== null) {
      const parcel = dataset.parcels[drilledParcelId];
      if (parcel) {
        const [cx, cz] = parcelCenterWorld(parcel);
        u.uDrillActive.value = 1;
        u.uDrillPos.value.set(cx, cz);
        u.uDrillRadius.value = parcelCoreRadius(parcel);
      } else {
        u.uDrillActive.value = 0;
      }
    } else {
      u.uDrillActive.value = 0;
    }
  });

  const pickParcel = (event: ThreeEvent<PointerEvent | MouseEvent>): number | null => {
    if (event.point.x > sliceWorldX || event.point.z > sliceWorldZ) {
      return null;
    }
    const faceIdx = event.faceIndex;
    if (faceIdx === undefined || faceIdx === null || faceIdx < 0 || faceIdx >= merged.faceToParcelId.length) {
      return null;
    }
    return merged.faceToParcelId[faceIdx];
  };

  return (
    <mesh
      geometry={merged.geometry}
      material={material}
      onPointerMove={(e) => {
        e.stopPropagation();
        const id = pickParcel(e);
        if (id !== hoveredParcelId) {
          setHoveredParcelId(id);
        }
        document.body.style.cursor = id !== null ? 'crosshair' : 'grab';
      }}
      onPointerOut={() => {
        setHoveredParcelId(null);
        document.body.style.cursor = 'auto';
      }}
      onClick={(e) => {
        e.stopPropagation();
        const id = pickParcel(e);
        if (id !== null) {
          drillParcel(id);
        }
      }}
    />
  );
}
