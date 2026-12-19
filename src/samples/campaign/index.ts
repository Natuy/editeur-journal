/**
 * Example campaign (lots 6 to 9): « Le chant sous Creuxval », then the hub of
 * Salicorne, whose arrival points to Creuxval's echoes, and its two
 * expeditions with their returns. Loaded on demand.
 */
import { makeAsset } from '../../editor/assets';
import type { CampaignPackToLoad } from '../../editor/campaign';
import { loadExample } from '../creuxval';

const svg = async (path: string, source: string) => [path, await makeAsset(new Blob([source], { type: 'image/svg+xml' }), path)] as const;

export async function loadExampleCampaign(): Promise<{ title: string; packs: CampaignPackToLoad[] }> {
  const creuxval = await loadExample();
  const [{ salicornePack, MAP_IMAGE }, { gueNoirPack, GUE_NOIR_COVER }, { varletPack, VARLET_COVER }] = await Promise.all([
    import('./salicorne'),
    import('./guenoir'),
    import('./varlet'),
  ]);
  const [{ default: map }, { default: gueNoir }, { default: varlet }] = await Promise.all([
    import('./salicorne-carte.svg?raw'),
    import('./guenoir-couverture.svg?raw'),
    import('./varlet-couverture.svg?raw'),
  ]);
  return {
    title: 'La route du sel',
    packs: [
      { dir: 'le-chant-sous-creuxval', ...creuxval },
      { dir: 'salicorne', pack: salicornePack(), assets: new Map([await svg(MAP_IMAGE, map)]) },
      { dir: 'gue-noir', pack: gueNoirPack(), assets: new Map([await svg(GUE_NOIR_COVER, gueNoir)]) },
      { dir: 'varlet', pack: varletPack(), assets: new Map([await svg(VARLET_COVER, varlet)]) },
    ],
  };
}
