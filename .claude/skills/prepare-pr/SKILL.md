---
name: prepare-pr
description: Termine une tâche de l'éditeur de packs - vérifications (types, tests, build, rendu comparé au prototype, interface sur téléphone et ordinateur), mise à jour du README, commit, push et pull request rédigée en français selon le format du dépôt (ce qui a été fait, comment vérifier, écarts, questions ouvertes). À utiliser quand une tâche est finie et qu'il faut pousser, ou quand on demande d'ouvrir ou de rédiger la PR.
---

# Préparer et ouvrir la PR

Une tâche = une branche = une PR. `main` est déployée sur GitHub Pages à chaque fusion. Le workflow `.github/workflows/deploy.yml` lance `npm ci`, `npm test` et `npm run build` sur chaque PR.

## 1. Vérifier (rien ne part si une étape échoue)

1. `npm test` : note le nombre de tests et le nombre de tests nouveaux.
2. `npm run build` : vérification de types (`tsc --noEmit`), éditeur et lecteur (`vite.player.config.ts`).
3. Rendu, si la tâche touche aux composants, au CSS, à `Face`, aux formats ou aux exemples : lance le skill `compare-prototype` sur chaque pack concerné. Il ne doit y avoir aucun débordement, aucune erreur console, et aucun écart qui ne soit expliqué.
4. Interface, si la tâche touche à `src/editor/`, `src/player/`, `app.css` ou `player.css` : lance le skill `check-ui`. Aucune erreur, aucun avertissement de plus, et les planches de captures regardées.
5. Fonction de l'éditeur (inspecteur, outils, mode test, export) : vérifie-la dans le vrai navigateur avec Playwright (dev ou `npx vite preview`), sans erreur console. Pour la campagne : Fichier ▾ → Exemples → « Campagne La route du sel ».
6. Contrôles : ouvre « Contrôles » sur les packs d'exemple. La tâche ne doit pas ajouter de problème, sauf si elle le veut, et alors la PR le dit.
7. Règles d'architecture de `CLAUDE.md` :
   - pas de dimension en dur hors de `src/config/formats.ts` ;
   - pas de `px` dans `components.css` ;
   - export par les interfaces uniques (`export/pdf.ts`, `export/web.ts`) ;
   - contenu (JSON du pack) séparé de la charte graphique ;
   - chaque composant déclare ses paramètres, sa surface et ses enfants.
8. Langue : code, noms de fichiers et commentaires en anglais ; textes vus par l'auteur en français.

## 2. Garder la documentation à jour

- `README.md` : la ligne « État actuel » et le mode d'emploi, si la tâche les change.
- Ne modifie pas `docs/cahier-des-charges*.md` ni `docs/prototype/*`, sauf si la tâche le demande.
- Un écart avec le prototype que tu acceptes : ajoute-le aux « Écarts connus » du skill `compare-prototype`.

## 3. Commit et push

- Branche : celle que la session impose. Sinon `claude/<sujet>`. Jamais directement sur `main`.
- Messages de commit en anglais, à l'impératif, préfixés par le lot ou la zone comme dans l'historique (`Lot 10: campaign tools`, `UI: …`, `Example: …`). Le corps explique le pourquoi.
- Ne commite pas les captures de vérification : elles vont dans le scratchpad, pas à la racine du dépôt.
- `git push -u origin <branche>`.

## 4. Rédiger la PR (en français)

Titre : `Lot N · <sujet>`, ou `<Zone> : <sujet>` hors lot.

Corps, dans cet ordre (c'est le format des PR #1 à #18) :

```markdown
## Ce qui a été fait

<Une phrase qui situe la tâche, avec la section du cahier des charges visée.>

**<Sous-partie>**
- <Ce qui change pour l'auteur, en mots d'auteur ; le nom du module entre backticks si utile.>

## Comment vérifier

En local : `npm run build`, puis `npx vite preview`. Ou sur la version déployée après la fusion (https://natuy.github.io/editeur-journal/).
1. <Étapes cliquables : menu, pack d'exemple, face, ce qu'on doit voir.>
2. Compare <faces> avec `docs/prototype/<fichier>.html`.

<Ce que tu as vérifié toi-même (Playwright, faces comparées, formats d'écran, console).> `npm test` : <N> tests, dont <M> nouveaux dans `tests/<fichier>`.

## Écarts et décisions à signaler

- **<Écart avec le prototype ou le cahier>** : <ce qui a été fait et pourquoi>.
- <Toute décision qui contredit le cahier des charges : obligatoire, demandé par CLAUDE.md.>
- <Changement de format de fichier : nouvelle version, ou pourquoi il n'en faut pas.>

## Questions ouvertes (options proposées, rien de tranché)

1. **<Question>** : (a) <option retenue pour l'instant> (fait) ; (b) <autre option>.

## Ce qui reste ouvert

- <Ce qui n'est pas fait, et les questions du cahier qui restent ouvertes.>
```

Règles de rédaction :
- Ne tranche jamais seule une **question ouverte** du cahier des charges. Propose des options et dis laquelle est appliquée provisoirement.
- Phrases courtes. Termes du vocabulaire de `CLAUDE.md` : pack, gabarit, face, composant, données du pack, effets.
- Des tableaux pour les listes à colonnes (exemple : contrôle / niveau).
- Termine par les lignes d'attribution que la session demande.

## 5. Créer la PR

Seul `gh api` (REST) fonctionne, pas `gh pr` :

```bash
gh api repos/Natuy/editeur-journal/pulls -f title="…" -f head="<branche>" -f base=main -F body=@<scratchpad>/pr-body.md
```

- Écris le corps dans un fichier du scratchpad, puis passe-le avec `-F body=@…`.
- Vérifie d'abord qu'aucune PR n'est déjà ouverte pour la branche : `gh api "repos/Natuy/editeur-journal/pulls?head=Natuy:<branche>&state=open"`.
- Ensuite, suis l'activité de la PR (CI, commentaires) avec `subscribe_pr_activity`.
