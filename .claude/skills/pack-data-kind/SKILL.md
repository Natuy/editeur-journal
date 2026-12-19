---
name: pack-data-kind
description: Parcours complet pour ajouter un type de données du pack (comme repères, échos, lieux, états du hub, ennemis) ou une nouvelle cible d'effet ou de composant en ligne qui y renvoie - modèle, panneau de données, sources de champs, autocomplétion, effets, renvois entre packs de la campagne, contrôles, carte des étapes. À utiliser quand une tâche ajoute ou modifie une entrée de PackData, une DataSource, un EffectTargetKind ou un composant en ligne.
---

# Ajouter un type de données du pack

Les **données du pack** sont déclarées une fois. Les composants, les composants en ligne et les effets y renvoient par **identifiant**, jamais par un nom copié : renommer une donnée change donc son nom partout. Garde ce principe à chaque étape.

Avant de commencer, vérifie que le cahier des charges décrit ces données (section « Données du pack » du premier cahier, ou « Données » du cahier hub et expéditions). Si un besoin n'y est pas, propose-le dans la PR, comme la cible « État du hub » au lot 10.

## 1. Modèle

- `src/model/types.ts` : l'interface de l'élément (`id: string` en premier, puis les champs, chacun commenté), et sa clé dans `PackData`.
- `src/model/data.ts` :
  - `emptyData()` : la nouvelle clé, avec `[]` ;
  - `DATA_SECTIONS` : `kind`, `label` et `itemLabel` en français, `fields`, `newItem` (avec `newId()`), et `types` si la section ne concerne que certains types de pack (`'hub'`, `'expedition'`).

`DATA_SECTIONS` suffit pour que la donnée soit prise en charge par :
- le panneau de données (`editor/ui/Inspector.tsx`) ;
- la recherche et le remplacement dans les textes (`model/texts.ts`) ;
- la liaison des renvois « §N » et « jour N » dans ses champs `refs: true` (`model/refs.ts`, `linkData`) ;
- les contrôles génériques des sections (`model/checks.ts`).

Ne code ces traitements à part que si le comportement diffère vraiment.

## 2. Fichier de pack

`parse()` (`model/file.ts`) complète déjà les données avec `{ ...emptyData(), ...pack.data }` : un ancien fichier reçoit la nouvelle clé vide sans migration.
- Une nouvelle clé **seule** ne demande pas de nouvelle version de `FILE_VERSION`. Signale-le dans la PR, comme au lot 10.
- Une donnée existante **déplacée** ou **retypée** (exemple : les expéditions passées de `links` aux données au format 5) demande une migration `migrateVN` et une nouvelle version. Commente la nouvelle version dans l'en-tête du fichier et ajoute un test qui ouvre l'ancien format.

## 3. Champs de composants qui y renvoient

- `src/model/catalog.ts` : ajoute la valeur à l'union `DataSource`, avec un commentaire s'il faut préciser le format de l'identifiant (exemple : `« @<hub>/<id> »` pour une donnée d'un autre pack).
- `src/editor/ui/Fields.tsx` : ajoute le `case` de la source dans le `switch` qui construit les options. Il donne le libellé affiché et la valeur stockée.
- Le rendu (`render/Blocks.tsx`) lit l'élément dans `useRender().data` par identifiant, avec un texte de repli si l'élément a disparu (exemple : `'État introuvable'`).

## 4. Composant en ligne (si la donnée se cite dans un texte)

- `types.ts` : une variante de l'union `Inline` qui stocke l'identifiant (`ref`) et, si besoin, un libellé de repli.
- `model/richtext.ts` : `resolveInline` (texte affiché et classe CSS).
- `editor/richtext-editor.ts` : la conversion entre le composant et le nœud de l'éditeur de texte (voir le `case 'env'`).
- `editor/suggestions.ts` : les entrées d'autocomplétion de `dataItems()` (`@`), avec un `detail` qui nomme le composant (« Badge d'environnement »).
- `styles/components.css` : la classe, ajoutée au sommaire « Inline ».
- `model/library.ts` : `detachRich` doit la transformer en texte ou en libellé quand un bloc part dans la bibliothèque. Il ne doit rester aucun identifiant du pack.
- `INLINE` dans `library.ts` liste les types de composants en ligne : ajoute le nouveau.

## 5. Effets (si une étape peut donner, consommer ou requérir la donnée)

- `types.ts` : `EffectTargetKind`.
- `data.ts` :
  - `EFFECT_TARGET_LABELS` ;
  - `effectTargets()` : les éléments de ce pack ;
  - `campaignTargets()` : ceux des autres packs, nommés avec le titre court du pack ;
  - `effectTargetName()`.
- `model/stepmap.ts` : la ligne de la donnée sur la carte des étapes, et son groupe « … de <pack> » en campagne.
- `model/balance.ts` et `model/simulation.ts` : seulement si la donnée change un calcul (PV, ressource). Sinon, n'y touche pas.

## 6. Renvois entre packs de la campagne

Si un autre pack peut viser la donnée :
- elle passe déjà par `CampaignPack.data` (`model/campaign.ts`, `summaryOf`) ;
- `refreshCrossRefs` et `refreshInline` : mettent à jour le nom gardé en repli quand le pack visé est ouvert ;
- `blockCrossRefs` : liste les renvois d'un bloc vers d'autres packs ;
- clé de renvoi vers une autre donnée : `crossKey(pack, id)`, soit `@<pack>/<id>`, lue par `parseCrossKey`.

## 7. Contrôles : `src/model/checks.ts`

- Un renvoi vers un élément supprimé : **erreur**.
- Un renvoi vers un pack absent : **avertissement**. Le message dit : « ouvre la campagne pour le vérifier ».
- Une donnée déclarée mais jamais utilisée, ou obtenue mais jamais testée : **avertissement**, si le cahier le demande.
- Les messages sont en français et nomment l'élément par son nom.

## 8. Exemples et tests

- Si le prototype utilise ces données, déclare-les dans l'exemple concerné (`src/samples/creuxval/pack.ts`, `src/samples/campaign/*.ts`) et remplace les noms écrits en texte libre par des renvois.
- Tests à écrire :
  - un ancien fichier s'ouvre avec la nouvelle clé vide ;
  - le renommage d'un élément se voit dans le rendu ;
  - l'autocomplétion propose l'élément ;
  - chaque contrôle se déclenche avec son niveau ;
  - en campagne, le renvoi depuis un autre pack se résout, ou avertit si le pack est absent.
- Lance `npm test` et `npm run build`, puis les contrôles de l'exemple dans l'éditeur : aucun nouveau problème sur les packs d'exemple. Vérifie aussi le rendu avec le skill `compare-prototype`.
