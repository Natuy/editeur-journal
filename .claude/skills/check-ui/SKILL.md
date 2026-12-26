---
name: check-ui
description: Vérifie l'interface de l'éditeur (pas les faces imprimées) en formats téléphone, tablette et ordinateur - parcours automatique des écrans, débordements, boutons coupés ou trop petits, faces invisibles, erreurs console, captures. À utiliser avant chaque push qui touche à src/editor/, src/player/, src/styles/app.css ou src/styles/player.css, et quand on demande de vérifier l'ergonomie, la version mobile, le mode test ou la version web exportée.
---

# Vérifier l'interface de l'éditeur

`compare-prototype` vérifie les faces ; ce skill vérifie ce qu'il y a autour. Il existe parce que les faces ont fait 0 px de large sur téléphone sans que rien ne le signale (PR #34).

## Lancer la vérification

1. `npm run build` : la version web exportée n'existe que sur le site compilé.
2. En arrière-plan (Bash avec `run_in_background`) : `npx vite preview --port 4173 --strictPort`
3. ```bash
   CLAUDE_SCRATCHPAD=<scratchpad> node .claude/skills/check-ui/check.cjs [--only phone,laptop]
   ```
   - `--only` : `phone` (390 px), `phone-small` (340), `phone-landscape` (844), `tablet` (768), `laptop` (1366), `desktop` (1920). Tous par défaut, en une demi-minute environ.
   - `--url` : une autre adresse. Sur le serveur de développement, les versions web sont sautées et le rapport le dit.
   - `--scale 2` : uniquement pour une capture destinée à l'utilisateur.

Le script parcourt chaque format avec de vrais clics : faces, arborescence, double page, composant sélectionné, paramètres, palette, menus, données et fiche du pack, « Ajouter une feuille », les pages des *Outils*, mode test et version web, puis la campagne d'exemple.

## Lire le résultat

`<scratchpad>/check-ui/` contient `report.md` (aussi affiché), une planche `<format>.png` avec tous les écrans, et chaque capture dans `<format>/`. Le code de sortie vaut 1 s'il y a une erreur.

**Erreurs : à corriger avant de pousser.**

| Message | Sens |
| --- | --- |
| `la page déborde`, `défile de côté` | un contenu plus large que son panneau ; un graphe ou un tableau large défile dans sa propre boîte (`overflow-x: auto`) |
| `coupé au bord` | un bouton ou un champ sort de l'écran ou de sa boîte |
| `face visible sur N px`, `aucune face affichée` | on ne peut plus travailler sur la page |
| `étape impossible` | un bouton du parcours est introuvable, caché ou recouvert |
| `erreur JavaScript`, `console` | à corriger, quelle que soit la taille d'écran |

**Avertissements** : boutons de moins de 32 px sur un écran tactile. La tâche ne doit pas en ajouter.

**Regarde aussi les planches** `phone.png` et `laptop.png` avec Read, et celles des formats touchés. Le script ne voit pas un texte tronqué, un mauvais contraste, un alignement raté ou un écran correct mais peu clair.

## Ce que le script ne vérifie pas

- Un vrai téléphone : clavier à l'écran, Safari, zoom à deux doigts. Dis-le dans la PR quand la tâche touche à la saisie sur mobile.
- La saisie de texte, le glisser-déposer, l'ouverture et l'enregistrement de fichiers : à essayer à la main avec Playwright si la tâche y touche.

## Garder le parcours à jour

- Nouvel écran, page des *Outils* ou dialogue : ajoute une étape `step(…)` dans `walk()` de `check.cjs`, avec `screen(…, { faces: true })` si des faces y sont visibles.
- Classe CSS renommée : le parcours signale « étape impossible ». Corrige le sélecteur, ne retire pas l'étape.
- Nouveau panneau qui défile : ajoute-le à `PANES`.
- Le seuil entre onglets et colonnes est dans `src/editor/compact.ts`. S'il change, garde dans `FORMATS` une taille de chaque côté.

## En fin de vérification

- Arrête le serveur que tu as lancé, par son identifiant de tâche. Arrêter seulement `npx` laisse le serveur tourner : la vérification suivante porterait peut-être sur un autre dossier.
- Dans la PR, donne les formats vérifiés et le nombre d'erreurs et d'avertissements (voir `prepare-pr`).
