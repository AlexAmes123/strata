import * as THREE from 'three';
import { LANGUAGES, type FileParcel, type StrataDataset } from '@strata/core';

export const BLOCK_WIDTH = 10;
export const BLOCK_DEPTH = 10;
export const MAX_BLOCK_HEIGHT = 5.2;

export function parcelPeakHeight(parcel: FileParcel, maxCommits: number): number {
  const locFactor = Math.min(1, Math.log1p(parcel.estimatedLoc) / Math.log1p(1200));
  const commitFactor = Math.min(1, Math.log1p(parcel.totalCommits) / Math.log1p(Math.max(8, maxCommits)));
  const normalized = 0.34 + 0.38 * commitFactor + 0.28 * locFactor;
  return Math.max(0.32, Math.min(1, normalized)) * MAX_BLOCK_HEIGHT;
}

export function parcelCenterWorld(parcel: FileParcel): [number, number] {
  const cx = (parcel.rect.x + parcel.rect.w * 0.5 - 0.5) * BLOCK_WIDTH;
  const cz = (parcel.rect.z + parcel.rect.d * 0.5 - 0.5) * BLOCK_DEPTH;
  return [cx, cz];
}

export function parcelCoreRadius(parcel: FileParcel): number {
  const minSide = Math.min(parcel.rect.w * BLOCK_WIDTH, parcel.rect.d * BLOCK_DEPTH);
  return Math.max(0.14, Math.min(0.42, minSide * 0.42));
}

export interface StrataTextures {
  activityTex: THREE.DataTexture;
  faultTex: THREE.DataTexture;
  mineralColors: THREE.Color[];
  dispose: () => void;
}

export function buildStrataTextures(dataset: StrataDataset): StrataTextures {
  const parcelCount = Math.max(1, dataset.parcels.length);
  const epochCount = Math.max(1, dataset.summary.epochCount);

  const activityData = new Uint8Array(parcelCount * epochCount * 4);
  for (let p = 0; p < dataset.parcels.length; p++) {
    const parcel = dataset.parcels[p];
    for (let e = 0; e < epochCount; e++) {
      const idx = (e * parcelCount + p) * 4;
      const act = parcel.epochActivity[e] ?? 0;
      const cum = parcel.epochCumulativeHeight[e] ?? 0;
      activityData[idx + 0] = Math.round(Math.min(1, Math.max(0, act)) * 255);
      activityData[idx + 1] = Math.round(Math.min(1, Math.max(0, parcel.churnScore * (0.45 + 0.55 * cum))) * 255);
      activityData[idx + 2] = Math.round(Math.min(1, Math.max(0, parcel.busFactorRisk)) * 255);
      activityData[idx + 3] = Math.round(Math.min(1, Math.max(0, parcel.fossilScore)) * 255);
    }
  }

  const activityTex = new THREE.DataTexture(
    activityData,
    parcelCount,
    epochCount,
    THREE.RGBAFormat,
    THREE.UnsignedByteType,
  );
  activityTex.magFilter = THREE.NearestFilter;
  activityTex.minFilter = THREE.NearestFilter;
  activityTex.wrapS = THREE.ClampToEdgeWrapping;
  activityTex.wrapT = THREE.ClampToEdgeWrapping;
  activityTex.needsUpdate = true;

  const faultData = new Uint8Array(epochCount * 4);
  for (let e = 0; e < epochCount; e++) {
    const score = dataset.epochs[e]?.faultScore ?? 0;
    const byte = Math.round(Math.min(1, Math.max(0, score)) * 255);
    faultData[e * 4 + 0] = byte;
    faultData[e * 4 + 1] = byte;
    faultData[e * 4 + 2] = byte;
    faultData[e * 4 + 3] = 255;
  }

  const faultTex = new THREE.DataTexture(
    faultData,
    epochCount,
    1,
    THREE.RGBAFormat,
    THREE.UnsignedByteType,
  );
  faultTex.magFilter = THREE.LinearFilter;
  faultTex.minFilter = THREE.LinearFilter;
  faultTex.wrapS = THREE.ClampToEdgeWrapping;
  faultTex.wrapT = THREE.ClampToEdgeWrapping;
  faultTex.needsUpdate = true;

  const mineralColors = LANGUAGES.map((l) => new THREE.Color(l.color));
  while (mineralColors.length < 16) {
    mineralColors.push(new THREE.Color('#666b70'));
  }

  return {
    activityTex,
    faultTex,
    mineralColors,
    dispose: () => {
      activityTex.dispose();
      faultTex.dispose();
    },
  };
}

export interface MergedStrataGeometry {
  geometry: THREE.BufferGeometry;
  faceToParcelId: Int32Array;
  dispose: () => void;
}

export function buildMergedStrataGeometry(dataset: StrataDataset): MergedStrataGeometry {
  const maxCommits = Math.max(
    1,
    ...dataset.parcels.map((p) => p.totalCommits),
  );
  const epochCount = Math.max(1, dataset.summary.epochCount);

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const parcelIndices: number[] = [];
  const mineralIds: number[] = [];
  const baseYs: number[] = [];
  const peakHeights: number[] = [];
  const churns: number[] = [];
  const busFactors: number[] = [];
  const fossils: number[] = [];
  const faceToParcel: number[] = [];

  const ySegments = 14;
  const inset = 0.022;

  for (const parcel of dataset.parcels) {
    const rawW = parcel.rect.w * BLOCK_WIDTH;
    const rawD = parcel.rect.d * BLOCK_DEPTH;
    const w = Math.max(0.05, rawW - inset * 2);
    const d = Math.max(0.05, rawD - inset * 2);
    const h = parcelPeakHeight(parcel, maxCommits);
    const [cx, cz] = parcelCenterWorld(parcel);
    const baseY = parcel.birthEpoch / epochCount;

    const box = new THREE.BoxGeometry(w, h, d, 1, ySegments, 1);
    // Shift so base sits at y = 0
    box.translate(cx, h * 0.5, cz);
    const nonIndexed = box.toNonIndexed();
    box.dispose();

    const posAttr = nonIndexed.getAttribute('position');
    const normAttr = nonIndexed.getAttribute('normal');
    const uvAttr = nonIndexed.getAttribute('uv');
    const vertCount = posAttr.count;

    for (let i = 0; i < vertCount; i++) {
      positions.push(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
      normals.push(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i));
      uvs.push(uvAttr.getX(i), uvAttr.getY(i));
      parcelIndices.push(parcel.id);
      mineralIds.push(parcel.languageId);
      baseYs.push(baseY);
      peakHeights.push(h);
      churns.push(parcel.churnScore);
      busFactors.push(parcel.busFactorRisk);
      fossils.push(parcel.fossilScore);
    }

    const triCount = vertCount / 3;
    for (let t = 0; t < triCount; t++) {
      faceToParcel.push(parcel.id);
    }

    nonIndexed.dispose();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('aParcelIndex', new THREE.Float32BufferAttribute(parcelIndices, 1));
  geometry.setAttribute('aMineralId', new THREE.Float32BufferAttribute(mineralIds, 1));
  geometry.setAttribute('aBaseY', new THREE.Float32BufferAttribute(baseYs, 1));
  geometry.setAttribute('aPeakHeight', new THREE.Float32BufferAttribute(peakHeights, 1));
  geometry.setAttribute('aChurn', new THREE.Float32BufferAttribute(churns, 1));
  geometry.setAttribute('aBusFactor', new THREE.Float32BufferAttribute(busFactors, 1));
  geometry.setAttribute('aFossil', new THREE.Float32BufferAttribute(fossils, 1));
  geometry.computeBoundingSphere();

  return {
    geometry,
    faceToParcelId: Int32Array.from(faceToParcel),
    dispose: () => geometry.dispose(),
  };
}
