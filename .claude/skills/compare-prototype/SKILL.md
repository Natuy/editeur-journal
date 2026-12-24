---
name: compare-prototype
description: Compare les faces rendues par l'éditeur avec les pages du prototype (docs/prototype/creuxval.html ou campagne.html) - captures côte à côte, écarts de texte, débordements. À utiliser avant chaque push qui touche au rendu (composant, CSS, Face, exemples), quand on demande de vérifier le rendu, ou de reproduire une face du prototype « à l'identique ».
---

# Comparer le rendu avec le prototype

`CLAUDE.md` demande que le rendu des faces ne présente « pas d'écart visible » avec le prototype. Ce skill sert à le vérifier.

## Ce qu'on compare, et ce qu'on ne compare pas

Le prototype est une page web adaptable, en pixels, large de 680 px au plus. L'éditeur rend des faces A4 en mm et en pt : `components.css` reprend le CSS du prototype avec 1 px = 0,75 pt. Les deux ne se superposent donc **pas au pixel près**. Un calcul d'écart en pixels ne veut rien dire ici.

**Ce qui doit être identique :**
- le texte, mot pour mot ;
- l'ordre des éléments ;
- les polices (Alegreya Sans, Alegreya SC), les graisses et les italiques ;
- les couleurs : accent rouge, mots-clés, balises de test en bleu, encarts ;
- les symboles (● ◆ ▲ ■ ◐ ↻ □) ;
- les cadres, les filets, les pastilles de numéro d'étape et les cases à cocher ;
- la répartition du contenu entre les faces.

**Ce qui peut différer :**
- la largeur de la page et la taille absolue des caractères ;
- les coupures de ligne ;
- les éléments propres au web du prototype : boutons, tiroirs, onglets.

## Lancer la comparaison

1. Installer les dépendances si `node_modules` manque (`npm ci`).
2. Démarrer le serveur de développement en arrière-plan (Bash avec `run_in_background`) :
   `npx vite --port 5173 --strictPort`
3. Lancer le script, en écrivant les images dans le scratchpad :
   ```bash
   CLAUDE_SCRATCHPAD=<scratchpad> node .claude/skills/compare-prototype/compare.cjs <pack> [--face <texte>]
   ```
   - `<pack>` : `creuxval` (docs/prototype/creuxval.html), `salicorne`, `guenoir` ou `varlet` (docs/prototype/campagne.html).
   - `--face <texte>` : ne garde que les faces dont le texte ou le libellé du prototype contient ce texte (`--face "Jour 3"`, `--face "Lieu 2"`). À utiliser pour vérifier vite la face qu'on vient de modifier.
   - `--scale 2` : uniquement pour une capture destinée à l'utilisateur.
   - `--url` : une autre adresse, par exemple `npx vite preview` après `npm run build`.

Le script ouvre l'éditeur dans un navigateur neuf, sans sauvegarde automatique : Creuxval s'ouvre donc tout seul. Pour la campagne, il importe les modules servis par Vite (`openExampleCampaign`, puis `showCampaignPack`). Il affiche ensuite le rendu d'impression de toutes les faces (`.pack-render`), fait une capture de chaque `.face` et l'associe à la page du prototype dont le texte est le plus proche.

## Lire le résultat

Le script écrit dans `<scratchpad>/compare-<pack>/` :
- `report.md`, également affiché dans la sortie, avec :
  - le tableau des faces et de la page du prototype associée, avec le taux de recouvrement des mots et le débordement ;
  - les erreurs de la console ;
  - les pages du prototype restées sans face ;
  - les mots présents d'un seul côté.
- `NN-<début du texte>.png` : la face de l'éditeur à gauche, la page du prototype à droite. Ouvrir ces images avec Read.

Pour interpréter le tableau :
- **Recouvrement de 100 %** : même texte, ordre et mise en forme non vérifiés. Regarder quand même l'image des faces touchées par la modification.
- **Entre 80 et 99 %** : quelques mots diffèrent. La section « Écarts de texte » les liste. Les écarts connus et acceptés sont listés plus bas.
- **Moins de 80 %, ou « contenu différent »** : le contenu est réparti autrement entre les faces, ou la face associée n'est pas la bonne. Comparer les images.
- **Débordement « oui »** : erreur bloquante, le contenu sort de la face.
- **Erreur console** : à corriger avant de pousser.

Les rabats (quêtes, personnage) sont associés aux `aside.flap` du prototype. Dans `campagne.html`, ces rabats sont communs à tous les packs : un recouvrement faible y est normal.

## Écarts connus et acceptés

Ces écarts ont été décidés dans des PR précédentes : ne pas les « corriger ».
- Chemise de Creuxval, face 3 (bilan) : dans le prototype, elle dépasse une face A4. Dans l'éditeur, « Épilogue » et « Récompenses » sont au verso du jour 7, et seul « Faire son sac » reste sur le bilan. Les étapes sont renumérotées dans l'ordre de lecture.
- Rabats : boutons − / +, barres et cases remplies sont propres au web du prototype. Sur papier, l'éditeur affiche la valeur, en deux colonnes.
- Dos de chemise : l'éditeur ajoute la consigne « ce qui s'est passé en quelques lignes ».
- Varlet, « La première nuit » : la mention « (même carte qu'au jour 2) » est générée par le Bloc ennemi (lot 9).
- Mentions `.tag` du prototype (« Face 1 · couverture ») : la Mention de face les reprend quand l'exemple les déclare.

Si tu acceptes un nouvel écart, ajoute-le à cette liste et explique-le dans la PR.

## En fin de vérification

- Arrêter le serveur Vite que tu as lancé (par son identifiant de tâche).
- Dans la PR, dire quelles faces ont été comparées et ce qui reste différent (voir le skill `prepare-pr`).
