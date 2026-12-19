/**
 * Example campaign (lot 6): « Le chant sous Creuxval », then the hub of
 * Salicorne, whose arrival points to Creuxval's echoes. Loaded on demand.
 */
import type { CampaignPackToLoad } from '../../editor/campaign';
import { loadExample } from '../creuxval';

export async function loadExampleCampaign(): Promise<{ title: string; packs: CampaignPackToLoad[] }> {
  const creuxval = await loadExample();
  const { salicornePack } = await import('./salicorne');
  return {
    title: 'La route du sel',
    packs: [
      { dir: 'le-chant-sous-creuxval', ...creuxval },
      { dir: 'salicorne', pack: salicornePack(), assets: new Map() },
    ],
  };
}
