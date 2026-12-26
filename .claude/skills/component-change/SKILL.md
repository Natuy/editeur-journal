---
name: component-change
description: Liste de contrôle pour ajouter un composant au catalogue ou en modifier un (paramètres, rendu, CSS, emplacements, enfants acceptés, contrôles, tests). À utiliser dès qu'une tâche touche à un BlockType, à src/model/catalog.ts, à src/render/Blocks.tsx ou à src/styles/components.css.
---

# Ajouter ou modifier un composant

Un composant est réparti sur plusieurs fichiers. TypeScript signale la plupart des oublis (les tables sont indexées par `BlockType`), mais pas tous : suis cette liste dans l'ordre.

## 0. Avant de coder

- **Le catalogue est fixe.** Un composant nouveau doit être décrit dans `docs/cahier-des-charges.md` (41 composants) ou dans `docs/cahier-des-charges-hub-expeditions.md` (porté à 50) ou dans `docs/cahier-des-charges-fiche-joueur.md` (porté à 52). Sinon, ne l'invente pas : propose-le dans la PR. Souvent, un paramètre de plus sur un composant existant suffit.
- Relis la fiche du composant dans le cahier : paramètres, surface autorisée, enfants acceptés, et la section « Emplacements et imbrication ».
- Repère son rendu dans le prototype (`docs/prototype/*.html`) : balisage, classes, CSS. C'est la référence visuelle.

## 1. Modèle : `src/model/types.ts`

- Ajoute ou modifie l'entrée de `BlockParams` (l'interface contient un commentaire par composant, avec son nom français).
- Les textes mis en forme sont des `RichText`. Les renvois vers les données du pack sont des **identifiants**, jamais des noms copiés : le nom est lu dans les données au rendu.
- Un nouveau type d'élément de liste reçoit sa propre interface exportée (exemples : `TierRow`, `NumberedItem`).

## 2. Catalogue : `src/model/catalog.ts`

- Dans `defs` : `type`, `label` (en français), `family` (l'une des `FAMILIES`), `fields`, `defaults`, et `accepts` pour un conteneur. Ajoute une `note` si l'auteur doit savoir d'où vient le contenu.
- Les champs (`Field`) pilotent tout seuls :
  - le panneau de paramètres (`editor/ui/Fields.tsx`) ;
  - la recherche et le remplacement dans les textes (`model/texts.ts`) ;
  - les renvois écrits « §N » et « jour N » (`refs: true`, traités par `model/refs.ts`).

  Choisis donc le bon `kind` plutôt que d'ajouter du code dans l'interface.
- Un champ qui vise des données du pack : `kind: 'data'` ou `'datalist'`, avec une `DataSource`. Si la source n'existe pas, voir le skill `pack-data-kind`.
- Ajoute une ligne à `DESCRIPTIONS` : c'est l'infobulle de l'inspecteur.
- Composant qui porte des effets : ajoute-le à `EFFECT_TYPES`.
- Composant enregistrable dans la bibliothèque : `LIBRARY_TYPES` dans `model/library.ts`. Vérifie aussi que `detachBlock` y retire bien les identifiants du pack.

## 3. Emplacements : `src/model/placement.ts`

- Ajoute le type aux surfaces de `SURFACE_ALLOWED` que le cahier autorise, et à l'`accepts` des conteneurs parents dans le catalogue.
- Une règle d'ordre (« toujours le dernier de sa face », « suit toujours un bandeau de fin ») va dans `checkFace`, avec un message en français.
- Si tu autorises une surface que le cahier ne cite pas, signale-le dans la PR (c'est déjà arrivé : Titre de rubrique sur la face de retour).

## 4. Rendu : `src/render/Blocks.tsx`

- Une fonction `function MonComposant({ block }: Props<'monType'>)`, ajoutée à la table `VIEWS`.
- La racine porte `{...useBlockAttrs(block)}` : identifiant, sélection et mesure de la taille des blocs.
- Les textes éditables sur la face sont enveloppés dans `<Editable block={block} path="champ.0.sous">`, avec `rich` pour un RichText. Hors du canevas, `Editable` ne rend que son contenu.
- Le texte simple qui peut contenir des renvois passe par `useRefs(value)`.
- Les cases et les compteurs jouables passent par `Tick` et `useCount` : le même rendu sert au mode test et à l'export web (`play`). N'écris pas de rendu à part pour le lecteur.
- Le balisage dépend **uniquement** des paramètres et du contexte (`useRender()`, `useFace()`). Jamais de style en ligne avec des dimensions.

## 5. Style : `src/styles/components.css`

- Reprends le CSS du prototype en convertissant **1 px = 0,75 pt**. Seulement des `pt`, des `mm` ou des unités relatives : `tests/stylesheet.test.ts` refuse les `px` et les dimensions de format.
- Aucune dimension de face ni de gabarit : utilise les variables CSS publiées par `config/formats.ts` (`--face-w`, `--face-h`, `--face-m*`…).
- Ajoute la classe au sommaire en tête du fichier (« Nom du composant .classe »).
- Uniquement la palette claire du prototype.
- Le style propre au lecteur, s'il y en a, va dans `src/styles/player.css`.

## 6. Contrôles : `src/model/checks.ts`

Dans `runChecks`, ajoute ce que le composant peut avoir de faux :
- un renvoi vers une donnée supprimée : `add('error', …)` ;
- un paramètre obligatoire vide : `add('warning', …)`.

Les messages sont en français, nomment le composant par son libellé, et disent quoi faire (« choisis une piste ou une ressource »).

## 7. Autres consommateurs à vérifier

Cherche dans le code un composant proche (`grep -rn "'tierTable'" src`) et vérifie les modules qui en ont besoin :
- `model/stepmap.ts` : carte des étapes ;
- `model/balance.ts` et `model/simulation.ts` : équilibrage, pour un composant de combat ou de ressource ;
- `model/campaign.ts` : renvois vers d'autres packs (`blockCrossRefs`, `refreshCrossRefs`) ;
- `model/pack.ts` : numérotation des étapes, pour un composant qui en crée ;
- `player/Player.tsx` : navigation du lecteur, pour un renvoi de face ou de pack.

## 8. Fichier de pack

- Un **nouveau** composant ne demande pas de migration : un ancien fichier ne le contient pas.
- Un paramètre **ajouté** à un composant existant : complète l'ancienne valeur dans `parse()` (`model/file.ts`), par une fonction idempotente comme `declareDayTracks`, ou par `p.x ??= défaut`.
- Un paramètre **renommé ou retypé** : il faut une migration et une nouvelle version de `FILE_VERSION`. Fais-la dans le même `parse()`, avec un test qui ouvre un fichier de l'ancienne version.
- Ne régénère pas `src/samples/creuxval/pack.json` : c'est une copie volontaire au format 3, qui teste les migrations (`tests/lot6.test.tsx`).

## 9. Exemples et tests

- Si le prototype utilise le composant, mets à jour l'exemple concerné (`src/samples/creuxval/pack.ts` ou `src/samples/campaign/*.ts`) pour reproduire la face à l'identique.
- Tests (Vitest, rendu par `preact-render-to-string` : voir `tests/render.test.tsx` et `tests/lot9.test.tsx`) :
  - rendu du composant pour chaque combinaison de paramètres qui change l'affichage, comparé au texte du prototype ;
  - placement : autorisé là où le cahier le dit, refusé ailleurs (`SURFACE_ALLOWED`, `checkFace`) ;
  - chaque nouveau contrôle, avec son niveau.
- `npm test`, puis `npm run build`. Le build fait aussi la vérification de types.

## 10. Vérifier le rendu

Lance le skill `compare-prototype` sur le pack qui utilise le composant : aucun débordement, et la face est identique au prototype. Les écarts assumés vont dans la PR (voir `prepare-pr`).
