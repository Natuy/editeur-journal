import { describe, expect, it, vi } from 'vitest';
import { loadCampaign, removalOf, removeCampaignPack, showCampaignPack, markCampaignSaved } from '../src/editor/campaign';
import { saveCampaignToFolder } from '../src/editor/files';
import { anyDirty, campaignEntries, getState, pack } from '../src/editor/store';
import { packsReferringTo } from '../src/model/campaign';
import { removalMessage } from '../src/editor/ui/Campaign';
import { gueNoirPack } from '../src/samples/campaign/guenoir';
import { salicornePack } from '../src/samples/campaign/salicorne';
import { varletPack } from '../src/samples/campaign/varlet';
import { examplePack } from '../src/samples/creuxval/pack';
import { defaultGame } from '../src/model/game';

const folder = { name: 'route' } as FileSystemDirectoryHandle;

/** The example campaign, from a folder. */
function open(withFolder = true) {
  loadCampaign(
    'La route du sel',
    [
      { dir: 'le-chant-sous-creuxval', pack: examplePack(), assets: new Map() },
      { dir: 'salicorne', pack: salicornePack(), assets: new Map() },
      { dir: 'gue-noir', pack: gueNoirPack(), assets: new Map() },
      { dir: 'varlet', pack: varletPack(), assets: new Map() },
    ],
    withFolder ? folder : undefined,
  );
}

const titles = () => campaignEntries().map((e) => e.history.present.title);

describe('removing a pack from the campaign', () => {
  it('finds the packs that refer to a pack', () => {
    const [creuxval, salicorne, gueNoir, varlet] = [examplePack(), salicornePack(), gueNoirPack(), varletPack()];
    const all = [creuxval, salicorne, gueNoir, varlet];
    expect(packsReferringTo(all, salicorne.id).map((p) => p.id)).toEqual(expect.arrayContaining([gueNoir.id, varlet.id]));
    expect(packsReferringTo(all, salicorne.id)).not.toContain(salicorne);
    expect(packsReferringTo(all, creuxval.id).map((p) => p.id)).toContain(salicorne.id);
  });

  it('says what the removal entails before it is done', () => {
    open();
    const r = removalOf(1)!;
    expect(r.pack.title).toBe(salicornePack().title);
    expect(r.folder).toBe('salicorne');
    const message = removalMessage(r);
    expect(message).toContain('pack absent');
    expect(message).toContain('« salicorne » sera effacé du disque au prochain enregistrement');
    open(false);
    expect(removalMessage(removalOf(1)!)).toContain('il sera perdu');
  });

  it('removes another pack and keeps the pack shown as it is', () => {
    open();
    showCampaignPack(2);
    const shown = pack();
    const view = getState().view;
    removeCampaignPack(0);
    expect(titles()).not.toContain(examplePack().title);
    expect(campaignEntries()).toHaveLength(3);
    expect(pack()).toBe(shown);
    expect(getState().campaign!.current).toBe(1);
    expect(getState().view).toEqual(view);
    expect(getState().campaign!.removedDirs).toEqual(['le-chant-sous-creuxval']);
    expect(anyDirty()).toBe(true);
  });

  it('shows the next pack when the pack shown is removed', () => {
    open();
    showCampaignPack(1);
    removeCampaignPack(1);
    expect(pack().title).toBe(gueNoirPack().title);
    removeCampaignPack(2); // the last one: the previous pack is shown
    expect(pack().title).toBe(gueNoirPack().title);
    showCampaignPack(1);
    removeCampaignPack(1);
    expect(campaignEntries()).toHaveLength(1);
    expect(getState().campaign!.removedDirs).toEqual(['salicorne', 'varlet', 'gue-noir']);
  });

  it('never removes the last pack', () => {
    open();
    for (let i = 0; i < 5; i++) removeCampaignPack(0);
    expect(campaignEntries()).toHaveLength(1);
    expect(removalOf(0)).toBeUndefined();
  });

  it('erases nothing on disk for a campaign never saved to a folder', () => {
    open(false);
    removeCampaignPack(0);
    expect(getState().campaign!.removedDirs).toBeUndefined();
  });

  it('forgets the removed folders once saved', () => {
    open();
    removeCampaignPack(3);
    markCampaignSaved(folder);
    expect(getState().campaign!.removedDirs).toBeUndefined();
    expect(anyDirty()).toBe(false);
  });

  it('erases the sub-folders of removed packs before writing the others', async () => {
    const calls: string[] = [];
    const dir = (name: string): FileSystemDirectoryHandle =>
      ({
        name,
        queryPermission: async () => 'granted',
        requestPermission: async () => 'granted',
        removeEntry: vi.fn(async (n: string) => {
          calls.push(`remove ${n}`);
          if (n === 'gone') throw new DOMException('absent', 'NotFoundError');
        }),
        getDirectoryHandle: async (n: string) => {
          calls.push(`dir ${n}`);
          return dir(n);
        },
        getFileHandle: async (n: string) => ({
          createWritable: async () => ({ write: async () => {}, close: async () => {} }),
          name: n,
        }),
        values: async function* () {},
        entries: async function* () {},
        keys: async function* () {},
      }) as unknown as FileSystemDirectoryHandle;
    const root = dir('route');
    await saveCampaignToFolder(root, [{ dir: 'salicorne', pack: salicornePack(), assets: new Map() }], defaultGame(), ['varlet', 'gone']);
    expect(calls.slice(0, 2)).toEqual(['remove varlet', 'remove gone']);
    expect(calls).toContain('dir salicorne');
  });
});

