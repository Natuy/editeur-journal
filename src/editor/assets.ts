/**
 * Images of the open pack, kept in memory as blobs and referenced from the
 * pack by path (« images/entree.svg »). They are not part of the undo
 * history: an image stays available once imported.
 */
import { IMAGES_DIR } from '../model/file';
import type { ResolvedAsset } from '../render/context';

export interface Asset extends ResolvedAsset {
  blob: Blob;
  /** Size in pixels of a raster image (not SVG), for the resolution check. */
  pixels?: { width: number; height: number };
}

export type AssetMap = ReadonlyMap<string, Asset>;

const IMAGE_TYPES: Record<string, string> = {
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
};

export const ACCEPTED_IMAGES = '.svg,.png,.jpg,.jpeg,image/svg+xml,image/png,image/jpeg';

export function imageType(name: string): string | undefined {
  return IMAGE_TYPES[name.split('.').pop()?.toLowerCase() ?? ''];
}

export async function makeAsset(blob: Blob, name: string): Promise<Asset> {
  const type = blob.type || imageType(name) || 'application/octet-stream';
  const typed = blob.type ? blob : new Blob([blob], { type });
  const asset: Asset = { blob: typed, url: URL.createObjectURL(typed) };
  if (type === 'image/svg+xml') asset.svg = await typed.text();
  else asset.pixels = await pixelSize(typed);
  return asset;
}

async function pixelSize(blob: Blob): Promise<Asset['pixels']> {
  if (typeof createImageBitmap !== 'function') return undefined;
  try {
    const bitmap = await createImageBitmap(blob);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return undefined;
  }
}

/** A free path under images/ for a file name. */
export function assetPath(name: string, taken: AssetMap): string {
  const clean = name.normalize('NFC').replace(/[^\w.\-]+/g, '-').toLowerCase() || 'image';
  const dot = clean.lastIndexOf('.');
  const [base, ext] = dot > 0 ? [clean.slice(0, dot), clean.slice(dot)] : [clean, ''];
  let path = `${IMAGES_DIR}/${base}${ext}`;
  for (let i = 2; taken.has(path); i++) path = `${IMAGES_DIR}/${base}-${i}${ext}`;
  return path;
}

export function revokeAll(assets: AssetMap): void {
  for (const a of assets.values()) URL.revokeObjectURL(a.url);
}

export async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function dataUrlToBlob(url: string): Promise<Blob> {
  return (await fetch(url)).blob();
}
