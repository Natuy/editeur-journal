/**
 * Example campaign (lots 6 and 7): « Le chant sous Creuxval », then the hub of
 * Salicorne, whose arrival points to Creuxval's echoes. Loaded on demand.
 */
import { makeAsset } from '../../editor/assets';
import type { CampaignPackToLoad } from '../../editor/campaign';
import { loadExample } from '../creuxval';

export async function loadExampleCampaign(): Promise<{ title: string; packs: CampaignPackToLoad[] }> {
  const creuxval = await loadExample();
  const { salicornePack, MAP_IMAGE } = await import('./salicorne');
  const { default: map } = await import('./salicorne-carte.svg?raw');
  const assets = new Map([[MAP_IMAGE, await makeAsset(new Blob([map], { type: 'image/svg+xml' }), MAP_IMAGE)]]);
  return {
    title: 'La route du sel',
    packs: [
      { dir: 'le-chant-sous-creuxval', ...creuxval },
      { dir: 'salicorne', pack: salicornePack(), assets },
    ],
  };
}
