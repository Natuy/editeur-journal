/** Reads the image chosen as logo: small enough for the browser's storage, sharp enough for print. */
import { LOGO, PRINT } from '../config/formats';
import { checkResolution, type ResolutionCheck } from '../layout/resolution';
import type { Logo } from '../model/types';
import { logoWidthMm } from '../model/universe';
import { blobToDataUrl, imageType } from './assets';

/** A drawing heavier than that would fill the browser's storage, which holds every universe. */
const MAX_SVG_BYTES = 300_000;

export const isVector = (logo: Logo): boolean => logo.image.startsWith('data:image/svg+xml');

/** Resolution once printed; undefined for a vector image. */
export const logoResolution = (logo: Logo): ResolutionCheck | undefined => (isVector(logo) ? undefined : checkResolution(logo.width, logoWidthMm(logo)));

/** Size of a drawing: its viewBox, else its width and height. */
export function svgSize(svg: string): { width: number; height: number } | undefined {
  const tag = /<svg\b[^>]*>/i.exec(svg)?.[0] ?? '';
  const box = /\bviewBox\s*=\s*["']([^"']+)/.exec(tag)?.[1].trim().split(/[\s,]+/).map(Number);
  const side = (name: string) => parseFloat(new RegExp(`\\s${name}\\s*=\\s*["']([\\d.]+)(?!%)[a-z]*["']`).exec(tag)?.[1] ?? '');
  const [width, height] = box?.length === 4 ? [box[2], box[3]] : [side('width'), side('height')];
  return width > 0 && height > 0 ? { width, height } : undefined;
}

/** The scale that brings an image down to what print needs; 1 when it is not larger. */
export function logoScale(width: number, height: number): number {
  const needed = checkResolution(width, logoWidthMm({ width, height }), PRINT.minDpi).neededPx;
  return Math.min(1, needed / width);
}

export async function readLogo(file: File): Promise<Logo> {
  const type = imageType(file.name) ?? file.type;
  if (type === 'image/svg+xml') {
    if (file.size > MAX_SVG_BYTES) throw new Error(`Ce dessin est trop lourd pour un logo (${Math.round(MAX_SVG_BYTES / 1000)} ko au plus) : simplifie-le, ou importe-le en PNG.`);
    const size = svgSize(await file.text());
    if (!size) throw new Error("Ce dessin SVG n'indique pas sa taille : importe-le en PNG.");
    return { image: await blobToDataUrl(new Blob([file], { type })), ...size };
  }
  if (type !== 'image/png' && type !== 'image/jpeg') throw new Error('Un logo est une image PNG, JPEG ou SVG.');
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Cette image n'a pas pu être lue.");
  }
  const { width, height } = bitmap;
  const scale = logoScale(width, height);
  if (scale === 1) {
    bitmap.close();
    return { image: await blobToDataUrl(new Blob([file], { type })), width, height };
  }
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.max(1, Math.round(height * scale));
  const draw = canvas.getContext('2d')!;
  draw.imageSmoothingQuality = 'high';
  draw.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return { image: canvas.toDataURL(type, 0.92), width: canvas.width, height: canvas.height };
}

/** « 60 × 25 mm au plus ». */
export const LOGO_ROOM = `${LOGO.maxWidthMm} × ${LOGO.maxHeightMm} mm au plus`;
