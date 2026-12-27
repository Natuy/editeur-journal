# Éditeur de packs — jeu d'aventure papier journalier

Ce dépôt contient l'éditeur qui permet aux auteurs de créer des **packs** d'un jeu d'aventure papier journalier, sans faire de mise en page. L'auteur saisit l'histoire, les mécaniques et les paramètres des composants ; l'éditeur fait toute la mise en page.

## Sources de vérité

- `docs/cahier-des-charges.md` : catalogue des 41 composants, cahier des charges, décisions, questions ouvertes et lots. **À lire avant toute tâche.** En cas de doute, ce document l'emporte sur ce fichier.
- `docs/cahier-des-charges-hub-expeditions.md` : évolutions hub, expéditions et campagne (lots 6 à 11, catalogue porté à 50 composants). Complète le premier cahier des charges sans rien en retirer.
- `docs/cahier-des-charges-fiche-joueur.md` : éléments du joueur déclarés par l'auteur (lot 12), pour que chaque campagne ait sa propre fiche. Le lot est dans l'éditeur en entier : éléments simples (12a), groupes et emplacements (12b), reste de l'univers (12c). Catalogue porté à 52 composants.
- `docs/cahier-des-charges-univers.md` : création et gestion des univers (lot 13) : fiche vide, textes à adapter, page témoin, apparence, page des univers. Le lot est dans l'éditeur en entier : 13a (fiche vide, textes à adapter, page témoin), 13b (page des univers, univers seul en ligne), 13c (polices, cadres, cases, logo).
- `docs/prototype/creuxval.html` : prototype jouable du pack 1, « Le chant sous Creuxval ». C'est la **référence visuelle** : polices, couleurs et styles des composants en sont repris. C'est aussi le **test de réception** : chaque lot se termine quand l'éditeur reproduit une partie plus grande de ce pack à l'identique.
- `docs/prototype/campagne.html` : prototype jouable de la campagne (Creuxval, le hub de Salicorne, les expéditions du Gué-Noir et des Varlet). Référence visuelle et test de réception des lots 6 à 10.

Ne modifie pas ces fichiers sauf si la tâche le demande. Les prototypes et les packs d'exemple disent la même chose, page par page (`tests/prototype.test.tsx`) : un changement voulu de l'un se fait aussi dans l'autre, dans la même PR. Si une décision prise pendant une tâche contredit le cahier des charges, signale-le dans la description de la PR.

## Vocabulaire

- **Pack** : une aventure vendue séparément (environ 7 jours). Il contient une chemise, des feuilles et une feuille de quêtes. La feuille de création, le rabat personnage et les éléments du joueur n'en font pas partie : ils sont communs à tous les packs et vivent dans le fichier du jeu (`jeu.json`).
- **Gabarit** : surface où l'on place des composants : feuille simple page (recto, verso), feuille double page (4 faces), chemise (4 faces à rôle fixe), rabat personnage, rabat quêtes.
- **Face** : une page A4. Tout ce qu'on y place doit tenir dedans : le contenu ne passe jamais d'une face à l'autre.
- **Composant** : bloc qu'on place avec l'éditeur et dont l'affichage ne varie jamais ; l'auteur ne saisit que ses paramètres. Le catalogue est fixe : l'auteur ne peut pas en créer.
- **Composant en ligne** : élément placé dans un texte (balise de test, mot-clé de repère, renvoi d'étape…).
- **Éléments du joueur** : ce que la fiche fait suivre (jauges, valeurs, blocs de cases, cases, groupes, emplacements), déclaré par l'auteur dans le fichier du jeu. Un renvoi vers l'élément d'un groupe dit aussi de quel exemplaire il s'agit : `id#qui` (voir `findElement`). Un test, un combat ou un effet y renvoie par identifiant ; aucun nom de caractéristique dans le code hors de `src/model/player.ts`, qui contient la fiche de Creuxval.
- **Univers** : les packs qui partagent un même personnage, donc un même fichier du jeu. Il a un nom, des mots imprimés, une apparence et des lignes de nuit de départ (`src/model/universe.ts`). Un mot que l'éditeur imprime tout seul et qui suppose un décor vient de `wordsOf`, jamais du code d'un composant ; une couleur ou une police réglable passe par une variable de la charte. Un pack qui ne nomme pas d'univers est de Creuxval, et ne change pas.
- **Données du pack** : repères, quêtes, pistes, ressources, environnements, encarts de défaite et échos, déclarés une fois. Les composants y renvoient au lieu de répéter des noms en texte libre.
- **Effets** : pour chaque étape, ce qu'elle donne, consomme ou requiert, saisi à part du texte, avec une condition facultative (réussite ou échec d'un test, victoire ou défaite d'un combat). Le combat d'un Bloc ennemi se déclare aussi comme effet. Dans un Choix, chaque option porte ses propres effets et dit si elle mène au combat.

## Décisions techniques

- Application web **statique**, hébergée sur **GitHub Pages**. Aucun serveur, aucun compte propres à l'éditeur : tout s'exécute dans le navigateur.
- Un seul utilisateur à la fois, interface en français, pas de traduction.
- Les packs sont des **fichiers JSON** sur la machine de l'auteur, avec leurs images. Ouverture et enregistrement par l'API File System Access (Chrome, Edge) ; import et export de fichiers sur les autres navigateurs.
- **Stockage en ligne** facultatif : les mêmes dossiers dans un dépôt GitHub privé de l'auteur, par l'API GitHub (`src/editor/github.ts`). Le jeton d'accès reste dans le `localStorage` : jamais dans l'état de l'éditeur, un pack, un export ou un journal.
- Rendu en **HTML et CSS** : chaque face est un bloc de 210 × 297 mm. Le débordement se détecte en comparant la hauteur du contenu à celle du bloc, en direct pendant la saisie.
- Le même rendu sert à l'aperçu, au mode test et à l'export web.
- L'impression est reportée au lot 5. Pour l'instant, le PDF passe par l'impression du navigateur.

## Règles d'architecture (à respecter dès le lot 1)

1. Les **dimensions des gabarits** et la **zone de sécurité** sont des paramètres de configuration, écrits à un seul endroit. Jamais de dimension en dur dans le code ou le CSS des composants.
2. Le CSS des composants n'utilise que des **unités d'impression** (mm, pt) ou relatives, pas de pixels fixes.
3. L'export passe par une **interface unique** « pack → PDF », pour pouvoir changer d'implémentation sans toucher au reste.
4. Le **contenu** (JSON du pack) et la **charte graphique** (feuille de style unique) sont séparés.
5. Chaque composant déclare ses paramètres, la surface où il est autorisé et les enfants qu'il accepte (voir « Emplacements et imbrication » dans le cahier des charges).

## Façon de travailler

- Une tâche = une branche = une PR. La branche `main` est déployée automatiquement sur GitHub Pages.
- La description de la PR dit : ce qui a été fait, comment le vérifier sur la version déployée ou en local, ce qui reste ouvert.
- Code, noms de fichiers et commentaires en anglais ; textes visibles par l'auteur en français.
- Vérifie ton travail avant de pousser : le site compile, les tests passent, et le rendu des faces comparé au prototype ne présente pas d'écart visible.
- Ne règle pas seul une **question ouverte** du cahier des charges : propose une option dans la PR.
