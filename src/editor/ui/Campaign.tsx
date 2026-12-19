/** Campaign in the interface: the packs of the open campaign (tree) and the pack's dependencies (pack sheet). */
import type { CampaignIndex } from '../../model/campaign';
import type { Pack, PackLink } from '../../model/types';
import * as actions from '../actions';
import { addCampaignPack, renameCampaign, showCampaignPack, startCampaign } from '../campaign';
import { campaignEntries, campaignIndexOf, useStore } from '../store';
import { NumberField, TextField } from './Fields';

/** Top of the tree when a campaign is open: its name, then its packs; a click shows another pack. */
export function CampaignTree() {
  const campaign = useStore((s) => s.campaign);
  const entries = useStore((s) => (s.campaign ? campaignEntries(s) : []));
  if (!campaign) {
    return (
      <button type="button" class="tree-campaign-start small" title="Regrouper ce pack avec d'autres dans un dossier de campagne" onClick={startCampaign}>
        Créer une campagne avec ce pack
      </button>
    );
  }
  return (
    <section class="tree-campaign" aria-label="Campagne">
      <div class="tree-campaign-head">
        <small>Campagne</small>
        <span>{campaign.title}</span>
      </div>
      <ol class="tree-campaign-packs">
        {entries.map((e, i) => {
          const p = e.history.present;
          const current = i === campaign.current;
          return (
            <li key={p.id}>
              <button
                type="button"
                class={`tree-campaign-pack${current ? ' current' : ''}`}
                aria-current={current ? 'true' : undefined}
                title={current ? 'Pack affiché' : `Afficher « ${p.title} »`}
                onClick={() => showCampaignPack(i)}
              >
                <small>Pack {p.number}</small> {p.shortTitle.trim() || p.title || 'Sans titre'}
                {e.dirty && <span class="dot dot--dirty" title="Non enregistré" aria-label="non enregistré" />}
              </button>
            </li>
          );
        })}
      </ol>
      <button type="button" class="small" onClick={addCampaignPack}>
        + Pack dans la campagne
      </button>
    </section>
  );
}

function linkOf(index: CampaignIndex | undefined, id: string): PackLink | null {
  const other = index?.packs.get(id);
  return other ? { pack: other.id, title: other.title } : null;
}

/** Choice of another pack of the campaign; a pack absent from it stays listed under its stored title. */
function PackSelect(props: { label: string; value: PackLink | null; others: { id: string; title: string }[]; none: string; onChange: (id: string) => void }) {
  const missing = props.value && !props.others.some((o) => o.id === props.value!.pack);
  return (
    <label class="field">
      <span>{props.label}</span>
      <select value={props.value?.pack ?? ''} onChange={(e) => props.onChange(e.currentTarget.value)}>
        <option value="">{props.none}</option>
        {props.others.map((o) => (
          <option key={o.id} value={o.id}>
            {o.title}
          </option>
        ))}
        {missing && <option value={props.value!.pack}>{props.value!.title} (pack absent)</option>}
      </select>
    </label>
  );
}

/** Campaign fields of the pack sheet: short title, dependencies, « ordre libre ». */
export function PackCampaignFields({ pack }: { pack: Pack }) {
  const index = useStore((s) => campaignIndexOf(s));
  const campaign = useStore((s) => s.campaign);
  const others = [...(index?.packs.values() ?? [])].filter((o) => o.id !== pack.id).map((o) => ({ id: o.id, title: o.title }));
  const links = pack.links;
  const setLinks = (next: Pack['links'], key: string) => actions.updatePack({ links: next }, `links:${key}`);
  return (
    <div class="pack-campaign">
      <h3>Campagne</h3>
      {campaign && <TextField label="Nom de la campagne (son dossier)" value={campaign.title} onChange={renameCampaign} />}
      <TextField label="Titre court" value={pack.shortTitle} placeholder={pack.title} onChange={(v) => actions.updatePack({ shortTitle: v }, 'shortTitle')} />
      <p class="muted small">Ajouté après les renvois des autres packs : « Contact au port (Salicorne) ». Vide : le titre.</p>
      <PackSelect
        label="Part du hub"
        value={links.hub}
        others={others}
        none="Aucun (le pack ne part pas d'un hub)"
        onChange={(id) => setLinks({ ...links, hub: id ? (linkOf(index, id) ?? links.hub) : null }, 'hub')}
      />
      <div class="field">
        <span>Expéditions qui partent de ce pack</span>
        {links.expeditions.map((e, i) => (
          <div class="pack-expedition" key={i}>
            <PackSelect
              label={`Expédition ${i + 1}`}
              value={e}
              others={others}
              none="Choisir un pack"
              onChange={(id) => {
                const link = id ? linkOf(index, id) : null;
                if (link) setLinks({ ...links, expeditions: links.expeditions.map((x, j) => (j === i ? { ...x, ...link } : x)) }, `exp:${i}`);
              }}
            />
            <NumberField
              label="Débloquée le jour"
              value={e.day}
              min={1}
              onChange={(day) => setLinks({ ...links, expeditions: links.expeditions.map((x, j) => (j === i ? { ...x, day } : x)) }, `exp:${i}:day`)}
            />
            <button type="button" class="small" onClick={() => setLinks({ ...links, expeditions: links.expeditions.filter((_, j) => j !== i) }, 'exp:remove')}>
              Retirer
            </button>
          </div>
        ))}
        <button
          type="button"
          class="small"
          disabled={!others.length}
          title={others.length ? undefined : "Ouvre la campagne : les expéditions se choisissent parmi ses packs"}
          onClick={() => setLinks({ ...links, expeditions: [...links.expeditions, { pack: others[0].id, title: others[0].title, day: 1 }] }, 'exp:add')}
        >
          + Expédition
        </button>
      </div>
      <TextField
        label="Ordre libre : ce qui change si le pack est joué en second"
        multiline
        value={pack.freeOrder}
        placeholder="si tu as déjà fini une expédition depuis Salicorne, chaque ennemi a +2 PV."
        onChange={(v) => actions.updatePack({ freeOrder: v }, 'freeOrder')}
      />
      <p class="muted small">Repris sur la face défaite de la chemise et dans les blocs ennemis qui cochent « Rappeler l'ordre libre ».</p>
    </div>
  );
}
