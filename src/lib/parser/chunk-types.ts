/**
 * Unified intermediate representation for Grasshopper archives.
 * Both the binary .gh reader and XML .ghx reader produce this exact tree.
 */

export interface GHRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GHPoint {
  x: number;
  y: number;
}

export interface GHColorValue {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface GHItemNode {
  name: string;
  index: number;
  typeCode: number;
  value: unknown;
}

export interface GHChunkNode {
  name: string;
  index: number;
  items: GHItemNode[];
  chunks: GHChunkNode[];
}

export function findChunk(parent: GHChunkNode | undefined, name: string): GHChunkNode | undefined {
  return parent?.chunks.find((c) => c.name === name);
}

export function findChunks(parent: GHChunkNode | undefined, name: string): GHChunkNode[] {
  return parent ? parent.chunks.filter((c) => c.name === name) : [];
}

export function getItem(parent: GHChunkNode | undefined, name: string): GHItemNode | undefined {
  return parent?.items.find((i) => i.name === name);
}

export function getItems(parent: GHChunkNode | undefined, name: string): GHItemNode[] {
  return parent ? parent.items.filter((i) => i.name === name) : [];
}

export function getString(parent: GHChunkNode | undefined, name: string, fallback = ''): string {
  const item = getItem(parent, name);
  if (!item || item.value === null || item.value === undefined) return fallback;
  return String(item.value);
}

export function getNumber(parent: GHChunkNode | undefined, name: string, fallback = 0): number {
  const item = getItem(parent, name);
  if (!item || item.value === null || item.value === undefined) return fallback;
  const n = typeof item.value === 'number' ? item.value : Number(item.value);
  return Number.isFinite(n) ? n : fallback;
}

export function getBool(parent: GHChunkNode | undefined, name: string, fallback = false): boolean {
  const item = getItem(parent, name);
  if (!item || item.value === null || item.value === undefined) return fallback;
  if (typeof item.value === 'boolean') return item.value;
  const s = String(item.value).toLowerCase();
  if (s === 'true' || s === '1') return true;
  if (s === 'false' || s === '0') return false;
  return fallback;
}

export function getRect(parent: GHChunkNode | undefined, name: string): GHRect | undefined {
  const item = getItem(parent, name);
  if (!item || !item.value || typeof item.value !== 'object') return undefined;
  const v = item.value as Record<string, unknown>;
  const x = Number(v.x ?? v.X ?? 0);
  const y = Number(v.y ?? v.Y ?? 0);
  const width = Number(v.width ?? v.W ?? v.w ?? 0);
  const height = Number(v.height ?? v.H ?? v.h ?? 0);
  if ([x, y, width, height].some((n) => !Number.isFinite(n))) return undefined;
  return { x, y, width, height };
}

export function getColor(parent: GHChunkNode | undefined, name: string): GHColorValue | undefined {
  const item = getItem(parent, name);
  if (!item || !item.value || typeof item.value !== 'object') return undefined;
  const v = item.value as Record<string, unknown>;
  const r = Number(v.r ?? v.R ?? 0);
  const g = Number(v.g ?? v.G ?? 0);
  const b = Number(v.b ?? v.B ?? 0);
  const a = Number(v.a ?? v.A ?? 255);
  if ([r, g, b, a].some((n) => !Number.isFinite(n))) return undefined;
  return { r, g, b, a };
}
