/** Generated pages shown in the centre: Carte des étapes and Contrôles. */
import { useMemo, useState } from 'preact/hooks';
import { countIssues, runChecks, type Issue } from '../../model/checks';
import { findFace } from '../../model/pack';
import { buildStepMap } from '../../model/stepmap';
import { Player, type PlayedPack } from '../../player/Player';
import { StepMap, StepMapKey } from '../../render/StepMap';
import * as actions from '../actions';
import { campaignIndexOf, getState, useStore } from '../store';

/** Issues of the pack, recomputed when the pack, the other packs of the campaign or the overflow measures change. */
export function useIssues(): Issue[] {
  const pack = useStore((s) => s.history.present);
  const overflow = useStore((s) => s.overflow);
  const campaign = useStore((s) => campaignIndexOf(s));
  return useMemo(() => runChecks(pack, overflow, campaign), [pack, overflow, campaign]);
}

/** Errors of every pack of the open campaign, by pack title (the overflow is measured for the pack shown only). */
export function campaignErrors(): { title: string; errors: number }[] {
  const s = getState();
  const index = campaignIndexOf(s);
  if (!s.campaign || !index) return [];
  return s.campaign.entries.map((e, i) => {
    const p = i === s.campaign!.current ? s.history.present : e.history.present;
    const issues = i === s.campaign!.current ? runChecks(p, s.overflow, index) : runChecks(p, new Map(), index);
    return { title: p.title || 'Sans titre', errors: issues.filter((x) => x.level === 'error').length };
  });
}

/** Issues of the current state, outside components (export). */
export function currentIssues(): Issue[] {
  const s = getState();
  return runChecks(s.history.present, s.overflow, campaignIndexOf(s));
}

export function MapPage() {
  const pack = useStore((s) => s.history.present);
  const campaign = useStore((s) => campaignIndexOf(s));
  const map = useMemo(() => buildStepMap(pack, campaign), [pack, campaign]);
  const faces = map.columns.some((c) => c.wholeFace);
  const steps = map.columns.some((c) => !c.wholeFace && c.sheetId !== pack.folder.id);
  return (
    <div class="page">
      <section class="step-map" aria-label="Carte des étapes">
        <h2>Ce que chaque étape demande et donne</h2>
        <p class="lede">
          {faces
            ? `Les lieux et les événements ne se lisent pas dans l’ordre : chaque colonne est une de leurs faces (« 1 R » : recto du lieu 1), groupée par rôle.${steps ? ' Les autres colonnes sont les étapes numérotées, groupées par jour.' : ''} Clique une colonne pour ouvrir sa face.`
            : 'Chaque colonne est une étape numérotée, groupée par jour. Clique un numéro pour ouvrir sa face.'}{' '}
          La carte est générée à partir des effets des étapes, de leurs balises de test, blocs ennemis et jets de dés. Dans une campagne, les
          éléments des autres packs visés (repères du hub, états, échos) ont leurs propres lignes.
        </p>
        <StepMapKey />
        {map.columns.length ? (
          <StepMap map={map} onOpen={(c) => (c.wholeFace ? actions.showFace(c.sheetId, c.faceIndex) : actions.selectBlock(c.stepId))} />
        ) : (
          <p class="map-note">Aucune étape pour l'instant : ajoute une Étape sur une face.</p>
        )}
        <p class="map-note">
          Les listes de nuit ne sont pas reportées ici : leurs effets reviennent chaque nuit. Une ressource avec une quantité s'affiche en
          valeur (« +2 à +4 ») plutôt qu'en symbole.
        </p>
      </section>
    </div>
  );
}

function IssueItem({ issue }: { issue: Issue }) {
  const open = () => (issue.data ? actions.showData() : issue.blockId ? actions.selectBlock(issue.blockId) : actions.showFace(issue.sheetId, issue.faceIndex));
  return (
    <li class={`issue issue--${issue.level}`}>
      <button type="button" onClick={open} title="Ouvrir la face et sélectionner le composant">
        <span class="issue-level">{issue.level === 'error' ? 'Erreur' : 'Avertissement'}</span>
        <span class="issue-where">{issue.where}</span>
        <span class="issue-message">{issue.message}</span>
      </button>
    </li>
  );
}

export function ChecksPage() {
  const issues = useIssues();
  const { errors, warnings } = countIssues(issues);
  const sorted = [...issues.filter((i) => i.level === 'error'), ...issues.filter((i) => i.level === 'warning')];
  return (
    <div class="page">
      <section class="checks" aria-label="Contrôles">
        <h2>Contrôles</h2>
        <p class="checks-summary">
          {errors === 0 && warnings === 0
            ? 'Aucun problème : le pack peut être exporté.'
            : `${errors} erreur${errors > 1 ? 's' : ''} · ${warnings} avertissement${warnings > 1 ? 's' : ''}. ${
                errors ? "Les erreurs bloquent l'export ; les avertissements ne le bloquent pas." : 'Les avertissements ne bloquent pas l’export.'
              }`}
        </p>
        {sorted.length > 0 && (
          <ul class="issues">
            {sorted.map((issue, i) => (
              <IssueItem key={i} issue={issue} />
            ))}
          </ul>
        )}
        <p class="checks-note">
          La liste se met à jour pendant la saisie. Clique un problème pour ouvrir la face concernée.
        </p>
      </section>
    </div>
  );
}

/** Toolbar button: the count of problems, opens the list. */
export function ChecksButton() {
  const issues = useIssues();
  const page = useStore((s) => s.page);
  const { errors, warnings } = countIssues(issues);
  const label = errors || warnings ? [errors && `✕ ${errors}`, warnings && `⚠ ${warnings}`].filter(Boolean).join(' · ') : '✓';
  return (
    <button
      type="button"
      class={`checks-button${errors ? ' checks-button--error' : warnings ? ' checks-button--warning' : ''}`}
      aria-pressed={page === 'checks'}
      aria-label={`Contrôles : ${errors} erreur${errors > 1 ? 's' : ''}, ${warnings} avertissement${warnings > 1 ? 's' : ''}`}
      title={`Contrôles : ${errors} erreur${errors > 1 ? 's' : ''}, ${warnings} avertissement${warnings > 1 ? 's' : ''}`}
      onClick={() => actions.showPage('checks')}
    >
      <span class="checks-word">Contrôles </span>
      {label}
    </button>
  );
}

/**
 * Mode test: the pack played on screen, as in the web export. In a campaign,
 * every pack of it, from the one being edited: the choice of expedition and
 * the renvois lead from one pack to another.
 */
export function PlayPage() {
  const pack = useStore((s) => s.history.present);
  const assets = useStore((s) => s.assets);
  const campaign = useStore((s) => s.campaign);
  // The face being edited when the test starts (the view that holds it).
  const [startFace] = useState(() => {
    const found = findFace(pack, getState().activeFaceId ?? '');
    return found && { sheetId: found.sheet.id, faceIndex: found.faceIndex };
  });
  const packs = useMemo<PlayedPack[]>(() => {
    const own = { pack, resolveAsset: (path: string) => assets.get(path) };
    if (!campaign || campaign.entries.length < 2) return [own];
    return campaign.entries.map((e, i) => (i === campaign.current ? own : { pack: e.history.present, resolveAsset: (path: string) => e.assets.get(path) }));
  }, [pack, assets, campaign]);
  return (
    <Player
      packs={packs}
      start={pack.id}
      startFace={startFace}
      title={campaign?.title}
      characterFlap={pack.characterFlap}
      storageKey={packs.length > 1 ? `editeur-journal/play-campaign/${campaign!.title}` : undefined}
      onClose={actions.closePage}
    />
  );
}
