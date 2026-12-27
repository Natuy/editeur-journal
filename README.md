# Éditeur de packs — jeu d'aventure papier journalier

Éditeur web statique qui met en page les packs du jeu. Voir `CLAUDE.md` et `docs/cahier-des-charges.md` ; le prototype de référence est `docs/prototype/creuxval.html`.

L'éditeur produit des packs linéaires, des hubs et des expéditions, reliés en campagne. Il ouvre et enregistre des packs complets : chemise, feuilles, rabat quêtes, et le rabat personnage commun à tous les packs. Il met en page les composants paramétrés par l'auteur et signale en direct les faces qui débordent. L'exemple complet « Le chant sous Creuxval » s'ouvre au premier lancement.

## En local

Node 22 ou plus récent.

```bash
npm install
```

```bash
npm run dev
```

Le site s'ouvre sur http://localhost:5173/editeur-journal/.

## Compiler et tester

```bash
npm test
```

```bash
npm run build
```

Le site compilé est dans `dist/` ; `npm run preview` le sert en local.

## Site déployé

Chaque push sur `main` compile et déploie le site par GitHub Actions (`.github/workflows/deploy.yml`) sur https://natuy.github.io/editeur-journal/.

Une seule fois, dans les réglages du dépôt : *Settings → Pages → Build and deployment → Source : GitHub Actions*.

## Fichiers de pack

Un pack est un dossier : `pack.json` (le contenu) et `images/` (les illustrations).

- Chrome et Edge : *Fichier → Ouvrir un dossier…* et *Enregistrer* travaillent directement dans le dossier.
- Tous les navigateurs : *Importer un dossier…* ou *Importer un fichier…*, et *Exporter* télécharge un `pack.json` autonome, images comprises.
- La copie de travail est sauvegardée automatiquement dans le navigateur.
- Les fichiers des formats 1 et 2 (lots 1 et 2) s'ouvrent toujours : ils sont convertis au format 3 à l'ouverture, et reçoivent une chemise par défaut.
- Les fichiers du format 6 sont convertis au format 7 (lot 12a) : tests, conditions et combats désignent l'élément du joueur par son identifiant. Rien ne change dans les pages. Un ancien fichier du jeu reçoit la fiche de Creuxval : Force, Agilité et Esprit y deviennent des lots de quatre cases.
- Les fichiers du format 5 (lots 6 à 10) sont convertis au format 6 (lot 11) : les états du hub deviennent des échos, l'« ordre libre » une règle ordinaire de la face défaite. Un message dit ce qui est à relire.

## Stockage en ligne (GitHub)

Facultatif : l'éditeur peut lire et enregistrer les packs dans un dépôt GitHub privé, pour les retrouver sur un autre ordinateur, depuis n'importe quel navigateur.

1. Créer un [dépôt](https://github.com/new) **privé**, réservé aux packs, avec un fichier README (un dépôt vide est refusé).
2. Créer un [jeton d'accès](https://github.com/settings/personal-access-tokens/new) limité à ce dépôt (*Only select repositories*), avec la seule permission *Contents : Read and write*.
3. Dans l'éditeur, *Fichier → Ouvrir en ligne (GitHub)…* ou *Fichier → Enregistrer en ligne (GitHub)…*, puis saisir le dépôt et le jeton. À refaire sur chaque ordinateur, et quand le jeton expire.

- Un pack ouvert ou enregistré en ligne y reste lié : *Enregistrer* (Ctrl+S) crée un commit dans le dépôt. *Enregistrer sous…* le lie à un dossier de l'ordinateur à la place.
- Si le dossier a changé en ligne depuis son ouverture, rien n'est écrasé : l'éditeur propose de recharger la version en ligne ou d'enregistrer la sienne comme copie.
- Le jeton est gardé en clair par le navigateur, dans un espace commun à tous les sites de la même adresse (`natuy.github.io`). *Fichier → Se déconnecter de GitHub* l'efface ; il se révoque sur GitHub.

## Interface

- **Arborescence** à gauche : le pack, ses données, puis la section repliable *Outils* (Contrôles, Carte des étapes, Graphe des repères, Équilibrage, Texte du pack), la chemise, les feuilles et les rabats.
- **Faces** au centre. Le bouton *+ Composants* déplie la palette (cliquer pour ajouter, ou glisser sur la face) ; « / » dans un texte ouvre la même liste. Le zoom *Ajuster*, par défaut, fait tenir la face ou la double page dans la largeur disponible.
- **Composant sélectionné** : ↑ et ↓ passent au composant voisin, Alt+↑ et Alt+↓ le déplacent, Ctrl+D le duplique, Suppr le supprime. On peut aussi le glisser ailleurs sur la face ou sur la face d'en face. Ces touches n'agissent pas pendant la saisie d'un texte.
- **Menu *Fichier*** : nouveau pack, ouvrir, importer, enregistrer, exemples. **Menu *Exporter*** : fichier autonome, PDF, version web.
- **Paramètres** à droite. Sur une page des *Outils* et en mode test, cette colonne est masquée : la page prend toute la largeur.
- **Écran étroit** (téléphone, tablette en portrait, fenêtre de moins de 900 px) : un seul panneau à la fois, choisi par les onglets du bas (*Pack*, *Faces*, *Paramètres*). Toucher un composant affiche ses actions (monter, descendre, dupliquer, supprimer) ; toucher deux fois un texte permet de l'écrire dans la face. Les pages d'une double page passent l'une sous l'autre.
- La disposition (arborescence repliée, largeur de la colonne, zoom, palette et *Outils* dépliés) est gardée par le navigateur.

## Texte du pack

La page *Texte du pack* (section *Outils* de l'arborescence, ou Ctrl+Maj+F) montre tous les textes du pack sans la mise en page, dans l'ordre de l'arborescence : faces, fiche du pack, lignes de nuit communes et données du pack. On y relit, on cherche (avec ou sans majuscules et accents, mot entier) et on remplace dans tout le pack en un seul pas d'annulation. Les composants en ligne et les renvois ne sont jamais modifiés par un remplacement ; le rabat personnage, commun à tous les packs, non plus. *Copier tout le texte* sert à passer le pack dans un correcteur orthographique.

La typographie française est appliquée pendant la saisie (espace insécable avant « ; : ! ? » et dans les guillemets, guillemets « » pour "…", « … » pour « ... »), et peut être corrigée en une fois sur tout le pack depuis la même page. La correction pendant la saisie se désactive sur cette page.

## Équilibrage

Les tests et les combats se déclarent comme des **effets**, à part du texte imprimé qui reste libre :

- **Conséquences d'un test ou d'un combat** : dans l'onglet *Effets* d'une étape, le menu *Certitude* propose, en plus de *Toujours* et *Possible*, « Si réussite », « Si échec » pour chaque Balise de test de l'étape et « Si victoire », « Si défaite » pour chaque Bloc ennemi. Un Encart de conséquences propose aussi ceux de l'étape précédente.
- **Combat d'un Bloc ennemi** : son onglet *Effets* déclare l'attaque (2d6 + élément du joueur ≥ seuil, dégâts), l'élément que ses coups font perdre, la variante liée à un repère, la préparation (cases cochées d'office si l'on a, ou n'a pas, un repère), et pour chaque ligne de la table d'intention les PV que tu perds, ceux qu'il regagne et le modificateur de ta prochaine attaque ; un état nommé comme « Rage » déclare son seuil de PV et son bonus de dégâts. *Remplir d'après le texte* propose une déclaration à vérifier.
- **Quand a lieu un combat** : toujours, seulement par les options d'un Choix qui y mènent (d'office, ou selon le résultat de leur test), ou « Le joueur peut l'éviter ». La simulation et la courbe des ressources en tiennent compte.
- **Lecture du texte** : le combat déclaré suit l'attaque et les intentions pendant la saisie ; une valeur changée à la main est gardée.
- **Approximatif** : une case, sur chaque effet et sur le combat déclaré, dit que la déclaration ne représente pas complètement ce qui a lieu (« au bout de 3 réussites », une piste annexe…). La page *Équilibrage* liste ces déclarations en tête et marque d'un ≈ chaque chiffre qui en dépend.

**Texte et effets, sans saisir deux fois.** Sous le texte qu'on écrit comme dans l'onglet *Effets*, l'éditeur compare les deux :

- *Lu dans le texte, pas encore déclaré* : « Si tu échoues, perds 1 PV », « +2 fatigue », « coche Ami d'Aubin et Carte de la mine »… Un clic déclare l'effet, avec sa quantité et sa condition ; *Tout déclarer* les ajoute d'un coup.
- *Déclaré, mais absent du texte* : un clic ajoute la phrase au texte de l'option ou de l'étape, à reformuler ensuite.
- Quantités différentes : un clic met celle du texte dans l'effet, ou celle de l'effet dans le texte.

Rien n'est ajouté sans clic : le texte peut dire les choses autrement, et une phrase inhabituelle n'est pas toujours reconnue.

Les contrôles signalent un combat non déclaré, une intention sans effet et un test sans conséquence (avertissements). La carte des étapes laisse de côté les effets « Si échec » et « Si défaite », comme celle du prototype.

La page *Équilibrage* (section *Outils* de l'arborescence) calcule ce que les dés font du pack, à partir de ces déclarations :

- **Tests** : la chance de réussir chaque Balise de test (2d6 + bonus ≥ ND), pour chaque bonus que les éléments du joueur peuvent donner (1 à 4 pour Creuxval), et ses conséquences déclarées.
- **Combats** : chaque combat déclaré est joué 4 000 fois : part des combats gagnés, durée, PV perdus.
- **Ressources** : la valeur la plus basse et la plus haute possibles à la fin de chaque journée, lues dans les effets des étapes, les lignes de nuit et le coût en PV de chaque combat.

Les PV de départ, un modificateur des jets (−2 dans l'Obscur) et un bonus aux dégâts se règlent en haut de la page.

## Fichier du jeu

Les éléments du joueur, le rabat personnage, la feuille de création et la bibliothèque des échos des packs publiés sont communs à tous les packs d'un même univers : ils ne sont pas dans `pack.json`. Le navigateur les garde ; les panneaux *Univers* et *Rabat personnage* les exportent et les importent dans un fichier `jeu.json`.

**Univers** (arborescence, *Commun à tous les packs*) : un univers réunit les packs qui partagent le même personnage. Son panneau règle son nom, les couleurs et la police des pages, les mots que l'éditeur imprime tout seul (« Jour », « Lieu », « 0 PV : encart »…) et les lignes de nuit d'un nouveau pack. Il prévient quand un texte devient difficile à lire sur son fond. *Fichier → Nouveau pack* demande dans quel univers le créer, ou en crée un : copie de celui qui est ouvert, ou vide (aucun élément du joueur, aucune ligne de nuit). Une *page témoin* suit chaque réglage en direct. *À adapter* liste ce qui reste à revoir : les textes repris de l'univers copié, ceux qui parlent d'un élément absent de la fiche, et les éléments que le rabat ne montre pas ; « Garder tel quel » retire une ligne. Un pack dit dans quel univers il est : l'ouvrir ramène le bon. Un pack qui ne dit rien est de l'univers de Creuxval. Une campagne n'a qu'un univers, celui de son `jeu.json`. Si le navigateur ne connaît pas l'univers d'un pack, les contrôles demandent d'importer son `jeu.json`. L'arborescence suit les mots de l'univers ; le reste de l'éditeur (contrôles, carte des étapes) garde les mots habituels.

**Apparence d'un univers** (panneau *Univers*) : cinq polices, des cadres arrondis, droits ou à coins coupés, des cases à cocher arrondies, carrées ou rondes, et un logo facultatif (PNG, JPEG ou SVG) sur la couverture et en haut de la feuille de création. Changer la forme des cadres ou des cases ne déplace rien ; les cases d'un compte à rebours gardent la leur. Le logo est rangé dans le fichier du jeu ; un logo trop grand est réduit à ce que demande l'impression. Les polices sont fournies avec l'éditeur, sous licence libre (OFL ; Apache 2.0 pour Special Elite), qui permet d'imprimer et de vendre.

**Mes univers** (*Fichier → Mes univers*, ou panneau *Univers*) : tous les univers de ce navigateur, avec leur dernière sauvegarde hors du navigateur (fichier, dossier ou GitHub) et un avertissement s'ils ont changé depuis. Pour chacun : créer un pack, copier, exporter, enregistrer en ligne, oublier. *Tout exporter* les met dans un seul fichier, `mes-univers.json`, qu'*Importer* relit. Un univers qui arrive et diffère de celui du navigateur ne le remplace jamais sans demander : garder le sien, garder les deux, ou remplacer. *Enregistrer en ligne* range un univers seul, sans pack, dans son propre dossier du dépôt (`jeu.json`) ; *Ouvrir en ligne* le montre à part. Une campagne garde son propre `jeu.json` : l'éditeur prévient quand les deux diffèrent. Les dates de sauvegarde restent dans le navigateur (`src/editor/universeSaves.ts`).

**Éléments du joueur** (arborescence, *Commun à tous les packs*) : l'auteur y compose la fiche de sa campagne avec des valeurs, des jauges (maximum, défaite à 0, surplus retiré à un autre élément), des blocs de cases (cochées pour gagner, ou pour perdre), des cases, des groupes (un équipage, des aventuriers : les mêmes éléments pour chaque membre) et des emplacements (un poste, et qui l'occupe). Chacun peut servir aux tests, avec sa valeur ou un bonus par paliers. Les menus des tests, des combats, des effets et des composants de rabat les proposent. *Placer sur le rabat* ajoute le composant qui convient. Avant une suppression, l'éditeur dit combien de fois chaque pack utilise l'élément. La fiche de départ est celle de Creuxval. Quand un test, un combat ou un effet vise l'élément d'un groupe, un second menu dit de qui il s'agit : un membre, au choix du joueur, celui qui occupe un poste, celui qui a fait le test, ou tous.

La feuille de création n'est jouée qu'une fois : elle est rangée sous *Commun à tous les packs* dans l'arborescence, le PDF d'un pack ne l'imprime pas (son panneau l'imprime à part), et le mode test comme la version web l'ouvrent au début d'une nouvelle partie. Un ancien pack qui contient encore la sienne reçoit un avertissement ; les paramètres de cette feuille proposent de la ranger dans le jeu, sans changer les numéros des étapes.

## Organisation du code

| Chemin | Rôle |
| --- | --- |
| `src/config/formats.ts` | Formats (A4, A5), marges, zone de sécurité, gabarits : seul endroit où sont écrites les dimensions |
| `src/model/` | Modèle du pack (JSON), catalogue des composants, données du pack, effets, règles de placement, numérotation, historique, format de fichier et migrations ; `game.ts` : niveau du jeu (éléments du joueur, rabat personnage, échos publiés) ; `player.ts` : règles des éléments du joueur, et fiche de Creuxval ; `universe.ts` : mots, couleurs, polices et nuit d'un univers, ceux de Creuxval par défaut |
| `src/render/` | Rendu des faces (Preact), commun à l'aperçu et à l'impression |
| `src/styles/components.css` | Charte graphique des composants, reprise du prototype, en pt et mm |
| `src/styles/app.css` | Interface de l'éditeur (écran seulement) |
| `src/editor/` | Interface : arborescence, palette, panneau de paramètres (onglet Effets), données du pack, texte riche avec autocomplétion « @ » et « / », fichiers, sauvegarde automatique |
| `src/editor/github.ts`, `src/editor/online.ts` | Stockage en ligne : appels à l'API GitHub ; ouverture, enregistrement et conflits |
| `src/model/texts.ts`, `src/model/typography.ts` | Index de tous les textes du pack (relecture, recherche et remplacement), typographie française |
| `src/model/balance.ts` | Équilibrage : chances des tests, lecture et simulation des blocs ennemis, ressources jour après jour |
| `src/layout/overflow.ts` | Mesure du débordement des faces |
| `src/layout/resolution.ts` | Contrôle de résolution des illustrations à leur largeur imprimée |
| `src/export/pdf.ts` | Interface unique « pack → PDF » (impression navigateur pour l'instant) |
| `src/samples/creuxval/` | Exemple : Creuxval en entier (chemise, jours 1 à 7, rabat quêtes), au format de fichier des packs |
