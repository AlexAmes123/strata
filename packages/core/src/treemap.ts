import type { Rect } from './types.js';

export interface TreemapItem {
  id: string;
  weight: number;
}

export interface TreemapPlacement {
  id: string;
  rect: Rect;
}

/**
 * Deterministic squarified treemap (Bruls, Huizing, van Wijk) inside `bounds`.
 */
export function squarify(items: TreemapItem[], bounds: Rect): TreemapPlacement[] {
  if (items.length === 0) return [];

  const safeBounds: Rect = {
    x: bounds.x,
    z: bounds.z,
    w: Math.max(bounds.w, 1e-6),
    d: Math.max(bounds.d, 1e-6),
  };

  const sanitized = items
    .map((item) => ({
      id: item.id,
      weight: Number.isFinite(item.weight) && item.weight > 0 ? item.weight : 1,
    }))
    .sort((a, b) => b.weight - a.weight || a.id.localeCompare(b.id));

  const totalWeight = sanitized.reduce((sum, item) => sum + item.weight, 0);
  const totalArea = safeBounds.w * safeBounds.d;

  const nodes = sanitized.map((item) => ({
    id: item.id,
    area: (item.weight / totalWeight) * totalArea,
  }));

  const results: TreemapPlacement[] = [];
  layoutRow(nodes, [], safeBounds, results);
  return results;
}

interface AreaNode {
  id: string;
  area: number;
}

function worstAspectRatio(row: AreaNode[], sideLength: number): number {
  if (row.length === 0 || sideLength <= 0) return Infinity;
  let sum = 0;
  let minArea = Infinity;
  let maxArea = 0;
  for (const node of row) {
    sum += node.area;
    if (node.area < minArea) minArea = node.area;
    if (node.area > maxArea) maxArea = node.area;
  }
  if (sum <= 0 || minArea <= 0) return Infinity;
  const s2 = sideLength * sideLength;
  return Math.max((s2 * maxArea) / (sum * sum), (sum * sum) / (s2 * minArea));
}

function layoutRow(
  remaining: AreaNode[],
  row: AreaNode[],
  rect: Rect,
  out: TreemapPlacement[],
): void {
  if (remaining.length === 0) {
    commitRow(row, rect, out);
    return;
  }

  const side = Math.min(rect.w, rect.d);
  const candidate = remaining[0];

  if (
    row.length === 0 ||
    worstAspectRatio([...row, candidate], side) <= worstAspectRatio(row, side)
  ) {
    layoutRow(remaining.slice(1), [...row, candidate], rect, out);
  } else {
    const nextRect = commitRow(row, rect, out);
    layoutRow(remaining, [], nextRect, out);
  }
}

function commitRow(row: AreaNode[], rect: Rect, out: TreemapPlacement[]): Rect {
  if (row.length === 0) return rect;
  const rowArea = row.reduce((sum, n) => sum + n.area, 0);
  const horizontal = rect.w >= rect.d;

  if (horizontal) {
    const rowWidth = Math.min(rect.w, Math.max(rowArea / Math.max(rect.d, 1e-6), 1e-6));
    let cursorZ = rect.z;
    for (let i = 0; i < row.length; i++) {
      const node = row[i];
      const isLast = i === row.length - 1;
      const cellDepth = isLast
        ? Math.max(rect.z + rect.d - cursorZ, 1e-6)
        : Math.max(node.area / rowWidth, 1e-6);
      out.push({
        id: node.id,
        rect: {
          x: rect.x,
          z: cursorZ,
          w: rowWidth,
          d: Math.min(cellDepth, rect.z + rect.d - cursorZ),
        },
      });
      cursorZ += cellDepth;
    }
    return {
      x: rect.x + rowWidth,
      z: rect.z,
      w: Math.max(rect.w - rowWidth, 1e-6),
      d: rect.d,
    };
  } else {
    const rowDepth = Math.min(rect.d, Math.max(rowArea / Math.max(rect.w, 1e-6), 1e-6));
    let cursorX = rect.x;
    for (let i = 0; i < row.length; i++) {
      const node = row[i];
      const isLast = i === row.length - 1;
      const cellWidth = isLast
        ? Math.max(rect.x + rect.w - cursorX, 1e-6)
        : Math.max(node.area / rowDepth, 1e-6);
      out.push({
        id: node.id,
        rect: {
          x: cursorX,
          z: rect.z,
          w: Math.min(cellWidth, rect.x + rect.w - cursorX),
          d: rowDepth,
        },
      });
      cursorX += cellWidth;
    }
    return {
      x: rect.x,
      z: rect.z + rowDepth,
      w: rect.w,
      d: Math.max(rect.d - rowDepth, 1e-6),
    };
  }
}
