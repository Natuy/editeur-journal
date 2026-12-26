# Éditeur de packs — éléments du joueur

Version du 26 décembre 2026. Ce document complète les deux premiers cahiers des charges ; il précise le lot 12 (Univers) du cahier hub et expéditions.

Avant ce lot, la fiche du joueur était celle d’un héros seul : ses caractéristiques, ses PV et ses ressources étaient fixés dans le code. Désormais, chaque campagne a sa propre fiche : un héros, un vaisseau et son équipage, une troupe répartie en postes, un groupe d’aventuriers, ou autre chose.

## Décidé et proposé

**Décidé :**

- L’auteur compose la fiche avec des **éléments du joueur** (jauges, valeurs, blocs de cases…). Il n’y a pas de formes de fiche toutes faites.
- Tout élément déclaré peut être sélectionné dans les composants de jeu.
- Dans Creuxval, Force, Agilité et Esprit deviennent des blocs de quatre cases, la première seule cochée, au lieu d’un chiffre.
- Un gain au-delà des quatre cases est **perdu**, et la campagne donne moins de gains : les récompenses des deux expéditions n’en donnent plus.
- Les lots 12a (éléments simples), 12b (groupes et emplacements) et 12c (reste de l’univers) sont développés. Les points à trancher sont dans « Questions ouvertes ».

## Principes

- **Déclaré une fois, choisi partout :** un élément du joueur se déclare comme un repère ou une piste. Les composants y renvoient ; ils ne répètent pas son nom en texte libre. Le renommer le renomme partout.
- **Types fixes, contenu libre :** l’éditeur fournit les types d’éléments, leur affichage et leurs règles. L’auteur choisit lesquels il utilise, leur nom, leur nombre et leurs réglages.
- **Un seul jet :** 2d6 + un bonus contre un seuil (ND), dans toutes les campagnes. Seule l’origine du bonus change.
- **Niveau de la campagne :** les éléments sont enregistrés dans le fichier du jeu (`jeu.json`), avec le rabat personnage. La fiche suit le joueur d’un pack à l’autre. Un pack garde ses propres ressources et pistes, sur son rabat quêtes.

## Types d’éléments

| Type | Réglages | Affichage sur la fiche | Exemples |
| --- | --- | --- | --- |
| Valeur | Départ, maximum facultatif, objet ou non | Compteur | Or, Rations, Pilotage |
| Jauge | Départ, maximum, règle à 0, règle au-delà du maximum | Compteur, avec la barre de la Jauge si l’auteur la place | PV, Fatigue, Coque, Moral |
| Bloc de cases | Nombre de cases, cases cochées au départ, ce qui compte (cases cochées ou cases libres) | Libellé et cases | Force, Archers, Munitions |
| Case | Cochée ou non au départ, rappel, objet ou non | Case à cocher | Pioche, Blessé, Radar réparé |
| Emplacement | Ce qu’on y inscrit : un exemplaire d’un groupe, ou un nom libre | Libellé et ligne à remplir | « Poste de tir : Oslo » |
| Groupe | Éléments de chaque exemplaire, exemplaires nommés, exemplaires vides | Une fiche par exemplaire | Équipage : Mara, Oslo, une recrue |

Chaque élément a aussi un **nom**, et la façon dont les textes l’écrivent : singulier, pluriel, autres formes (« ration, rations »). Sans elle, l’éditeur part du nom.

Un texte libre (notes, nom du vaisseau) n’est pas un élément : la Zone de texte libre se place déjà sur le rabat, et aucun test ni effet ne la vise.

Un groupe contient des valeurs, des jauges, des blocs de cases et des cases, mais pas d’autre groupe. Les exemplaires ont tous les mêmes éléments ; seules leurs valeurs de départ changent.

### Bloc de cases

La valeur d’un bloc est un nombre de cases :

- **Cases cochées :** on coche pour gagner. Force ■■□□ vaut 2.
- **Cases libres :** on coche pour perdre. Archers ■■□□□□□□ vaut 6 : deux archers sont perdus.

Un gain s’arrête quand le bloc est plein, une perte quand il est vide.

### Règles d’une jauge

L’auteur choisit dans une liste ; il n’écrit pas de formule.

- **À 0 :** rien, ou défaite.
- **Au-delà du maximum :** le surplus est perdu, ou chaque point en trop est retiré à un autre élément. C’est la fatigue de Creuxval : au-delà de 10, chaque point en trop fait perdre 1 PV.
- **Maximum :** un nombre, ou une autre valeur de la fiche (« PV max »).

Le texte qui explique ces règles au joueur reste écrit par l’auteur, sur le rabat et la feuille de création.

### Bonus d’un test

Une valeur, une jauge ou un bloc de cases peut servir aux tests, si l’auteur coche « sert aux tests ». Le bonus est alors :

- **la valeur elle-même :** Force ■■□□ donne +2 ;
- **ou des paliers :** Archers de 1 à 2 donne +0, de 3 à 5 donne +1, 6 et plus donne +2.

## Sélection dans les composants

| Où | Ce que l’auteur choisit |
| --- | --- |
| Balise de test | Un élément qui sert aux tests, et le ND |
| Bloc ennemi, onglet « Effets » | L’élément qui attaque, et celui qui perd ce que l’ennemi inflige |
| Effets des étapes et des options | N’importe quel élément : donner, consommer, requérir ; cocher ou décocher une case |
| Conditions d’effet | Réussite ou échec du test d’un élément |
| Liste de nuit, Boutique | Les éléments lus dans le texte (« +2 fatigue », « 6 or ») |
| Rabat personnage et feuille de création | L’élément qu’un composant affiche |

Les menus, la recherche et l’autocomplétion proposent les éléments déclarés, dans l’ordre du panneau. La lecture des effets dans le texte reconnaît leurs noms.

### Viser un exemplaire d’un groupe

Quand l’élément choisi appartient à un groupe, l’auteur dit aussi de qui il s’agit :

- **un exemplaire nommé :** « Mara » ;
- **au choix du joueur :** « un membre d’équipage au choix » ;
- **celui qui a fait le test ou l’attaque**, pour leurs conséquences ;
- **celui qui occupe un emplacement :** « le membre au poste de tir » ;
- **tous**, pour un effet seulement.

La Balise de test l’imprime : « Test Tir (Mara) ND 8 », « Test Tir (poste de tir) ND 8 », « Test Force (au choix) ND 8 ». Ces formulations sont à essayer sur papier.

Les textes des effets suivent la même forme : « perds 2 PV (Lise) », « coche Blessé (qui agit) », « récupère 1 PV (tous) ». L’éditeur lit aussi « Lise perd 2 PV » et « Chacun récupère 1 PV ». Un texte qui ne dit pas de qui il s’agit convient à n’importe quel exemplaire déclaré. Dans une Liste de nuit, « +1 PV » vaut pour tous, et « +1 PV (Lise) » pour Lise seule.

Un exemplaire sans nom ne se vise pas directement, puisque le joueur choisit son nom : il compte dans « au choix », « tous » et les emplacements.

## Composants de rabat

Les composants existants servent d’abord : Compteur, Jauge, Case à cocher, Zone de texte libre. S’y ajoutent :

- **Piste de cases**, admise sur le rabat personnage. Pour un élément du joueur, elle s’affiche sur une ligne : libellé à gauche, cases à droite.
- **Emplacement**, nouveau composant : libellé et ligne à remplir.
- **Fiche de groupe**, nouveau composant : un cadre par exemplaire, avec son nom et ses éléments. Une ligne vide remplace le nom d’une recrue.

Le catalogue passe ainsi à 52 composants.

## Dans l’éditeur

- **Panneau « Éléments du joueur » :** au niveau du jeu, à côté du rabat personnage. Il se présente comme les données du pack : ajouter, renommer, ordonner, supprimer.
- **Placer sur la fiche :** un élément s’ajoute au rabat d’un clic, avec le composant qui lui convient.
- **Supprimer un élément utilisé :** l’éditeur dit d’abord combien de fois chaque pack de la campagne y renvoie. Les renvois restent, signalés comme introuvables ; les composants du rabat qui l’affichent sont retirés avec lui.
- **Pack ouvert sans sa campagne :** les éléments absents de la fiche ouverte gardent leur nom et sont signalés, sans bloquer l’édition.

## Outils

- **Contrôles :** élément introuvable, élément utilisé mais jamais affiché sur la fiche, test d’un élément qui ne sert pas aux tests, emplacement dont le groupe est supprimé, groupe sans élément ou sans exemplaire, test qui vise « tous », conséquence qui vise celui qui a fait le test dans une étape sans test ni combat. Un élément que rien n’utilise n’est pas une erreur, car un autre pack de la campagne peut s’en servir : le panneau le dit, sans avertissement.
- **Carte des étapes :** les éléments remplacent les colonnes et l’ordre fixés dans le code. L’auteur choisit ceux dont la quantité s’affiche (la fatigue, pour Creuxval).
- **Équilibrage :** la chance d’un test est donnée pour les bonus que l’élément peut atteindre. Les jauges appliquent leurs règles déclarées. Pour un choix libre (« un membre au choix »), le calcul suppose que le joueur prend le meilleur bonus, et le résultat est marqué approximatif. Les ressources d’un groupe ont une ligne par exemplaire.
- **Mode test et export web :** le lanceur de dés propose les éléments qui servent aux tests. Leur bonus suit la fiche. Le joueur écrit le nom d’une recrue et choisit qui occupe chaque emplacement ; les dés suivent.

## Creuxval

La fiche actuelle devient la liste d’éléments par défaut :

| Type | Éléments |
| --- | --- |
| Bloc de cases, 4 cases, 1 cochée | Force, Agilité, Esprit |
| Jauge | PV (départ 10, maximum : PV max ; à 0, défaite), Fatigue (départ 0, maximum 10 ; au-delà, −1 PV par point) |
| Valeur | PV max (10), Or (8), Rations (2), Torches (1), Charges de la torche (3), Bandages (0) |
| Case | Pioche (cochée), Corde |

Force, Agilité et Esprit comptent leurs cases cochées et servent aux tests avec leur valeur. Au départ :

```
Force     ■□□□
Agilité   ■□□□
Esprit    ■□□□
```

« Force +1 » veut alors dire : coche une case de Force. Un nouveau personnage a au plus 3 dans une caractéristique : 1 au départ, 1 par son trait, 1 par son point libre.

Conséquences de ce changement :

- **Moins de gains :** la campagne permettait d’aller jusqu’à 7. Les récompenses du Gué-Noir et des Varlet ne donnent plus de point. Restent la fin de Creuxval, puis l’étude ou la caserne de Salicorne : une caractéristique où tout est mis atteint 4 à la fin de Creuxval, et le point de Salicorne y serait perdu.
- **Gain perdu :** la feuille de création le dit au joueur.
- **Chances de réussite :** à 4, un test ND 7 réussit à 97 %, ND 8 à 92 %, ND 9 à 83 %. L’équilibrage montre donc aussi la valeur 4.
- **Textes revus :** la feuille de création et la fin de Creuxval parlent de cases à cocher. La pioche est déjà cochée sur la fiche.
- **Prototypes :** `creuxval.html` et `campagne.html` montrent les mêmes cases.

## Fichiers et migration

- Le fichier du jeu reçoit la liste des éléments, et une nouvelle version. Un ancien `jeu.json` reçoit la liste de Creuxval.
- Les éléments de Creuxval gardent leurs identifiants actuels : les effets des packs existants restent valables.
- Les Balises de test, les conditions et les combats désignaient la caractéristique par son nom. Ils la désignent par son identifiant : le fichier de pack passe au format 7.
- Un pack garde dans son fichier les éléments qu’il utilise, s’ils ne sont pas ceux de Creuxval : ouvert sans son jeu, il les nomme encore.
- Sur un rabat enregistré, les compteurs de Force, Agilité et Esprit deviennent des blocs de quatre cases, et l’éditeur le dit à l’auteur. Le reste du rabat ne change pas.
- Les pages des packs existants s’ouvrent, s’affichent et s’exportent comme aujourd’hui. Seuls changent le rabat personnage et la feuille de création.

## Exemples

**Vaisseau.** Jauges Coque et Carburant. Groupe Équipage : Pilotage, Tir et Machines en blocs de cases, plus une case Blessé. Emplacements : poste de pilotage, poste de tir, salle des machines.

**Troupe.** Blocs de cases Avant-garde, Archers et Éclaireurs, qui comptent leurs cases libres et donnent un bonus par paliers. Jauge Moral, valeur Vivres. Aucun groupe n’est nécessaire.

**Aventuriers.** Groupe de quatre exemplaires : Force, Agilité et Esprit en blocs de cases, jauge PV, case « A agi ». Valeurs communes : Or, Rations. La case « A agi » évite que le même aventurier fasse tous les tests ; l’auteur en écrit la règle.

## Lots

Le lot 12 est découpé en trois. Chacun se termine par un essai concret.

| Lot | Contenu | Terminé quand | Dépend de |
| --- | --- | --- | --- |
| 12a · Éléments simples | Valeurs, jauges, blocs de cases et cases ; panneau de déclaration ; sélection dans les composants, les effets et les outils ; migration ; caractéristiques de Creuxval en cases, prototypes compris | Les pages des quatre packs d’exemple sont inchangées, les caractéristiques sont en cases sur le rabat, et un court pack de troupe passe les contrôles et se joue en mode test | Essai papier du Jour 1 de Creuxval |
| 12b · Groupes et emplacements | Groupes, emplacements, Fiche de groupe, choix de l’exemplaire visé, équilibrage approximatif | Un court pack de vaisseau et un court pack d’aventuriers passent les contrôles et se jouent en mode test | Lot 12a, essai papier d’une fiche de vaisseau |
| 12c · Reste de l’univers | Nom de l’univers, mots imprimés, apparence, lignes de nuit de départ, choix de l’univers à la création d’un pack | Le pack de vaisseau a ses propres mots et son apparence, sans rien changer aux quatre packs d’exemple | Lot 12a |

## Questions ouvertes

- [x] Creuxval : que devient un gain quand les quatre cases sont pleines ? Il est perdu.
- [x] Creuxval : faut-il baisser les gains de la campagne ? Oui : les deux expéditions n’en donnent plus.
- [ ] Un pack peut-il ajouter ses propres éléments à la fiche (un vaisseau le temps d’une aventure) ? Proposition : pas au départ ; ses ressources et ses pistes restent sur le rabat quêtes.
- [ ] Combien d’exemplaires un groupe peut-il avoir ? Le rabat a deux colonnes de 66 mm en A4 et de 56 mm en A5. Proposition : aucune limite, le contrôle de débordement avertit.
- [ ] Un exemplaire peut-il mourir ? Proposition : une case déclarée par l’auteur (« Mort »), sans règle particulière dans l’éditeur.
- [ ] La défaite d’un groupe (tous les aventuriers à 0 PV) doit-elle être une règle de l’éditeur, ou rester dans le texte ? En attendant, elle reste dans le texte : la jauge d’un membre n’a pas de règle « À 0 », et le combat dit lui-même ce que les coups font perdre.
