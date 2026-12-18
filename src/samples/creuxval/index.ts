/** Loads the example pack on demand (kept out of the main bundle). */
import { makeAsset, type Asset } from '../../editor/assets';
import type { Pack } from '../../model/types';

export async function loadExample(): Promise<{ pack: Pack; assets: Map<string, Asset> }> {
  const { examplePack, IMAGES } = await import('./pack');
  const assets = new Map<string, Asset>();
  for (const [path, svg] of Object.entries(IMAGES)) {
    assets.set(path, await makeAsset(new Blob([svg], { type: 'image/svg+xml' }), path));
  }
  return { pack: examplePack(), assets };
}
