# Creuxval — catalogue des composants

Version du 18 décembre 2026, exportée du doc de conception, puis mise à jour dans le dépôt (combats et conséquences déclarés comme effets, équilibrage, texte du pack ; le 24 décembre 2026 : feuille de création commune à tous les packs, combats liés aux choix).

Un composant est un bloc qu’on place avec l’éditeur et dont l’affichage ne varie jamais : l’auteur ne saisit que ses paramètres. Le prototype « Le chant sous Creuxval » en contient 41 : 34 blocs et 7 éléments à placer dans le texte. Les règles du jeu (conditions, tests, procédures, économie) ne sont pas des composants ; la dernière section indique dans quel composant chacune s’écrit.

## Gabarits

Les gabarits sont les surfaces sur lesquelles on place les composants. Ils ne sont pas des composants : on les choisit, on ne les place pas.

| Gabarit | Surfaces | Remarques |
| --- | --- | --- |
| Feuille simple page | Recto, verso | J5, J7 ; feuille de création, commune à tous les packs |
| Feuille double page | Face 1, faces 2–3 ouvertes, face 4 | J1, J2–4, J6 |
| Chemise de pack | Couverture, défaite, bilan, dos | Une seule par pack, faces à rôle fixe |
| Rabat personnage | Une colonne | Commun à tous les packs |
| Rabat quêtes | Une colonne | Propre à chaque pack |

Deux éléments sont générés par l’éditeur sans être placés : le **folio** en pied de face (« Face 2 », « Recto ») et la **numérotation des étapes** (§1 à §19, continue sur tout le pack ; la feuille de création, commune, a sa propre numérotation à partir de §0).

## Titres et texte

Neuf composants structurent la lecture d’une face. L’**Étape** est le seul conteneur : les autres blocs de jeu se placent dedans ou juste après.

| Composant | Affichage fixe | Paramètres saisis | Exemples |
| --- | --- | --- | --- |
| En-tête de jour | Ligne en gras couleur accent, avant le titre | Numéro du jour, sous-titre, environnement (facultatif), symbole de défaite | « Jour 3 · La galerie noyée · ◐ Obscur · 0 PV : encart ◆ » |
| Titre de page | Grand titre en petites capitales | Texte | « La descente », « Le Ver-Chantre » |
| Chapeau | Italique grisé sous le titre | Texte | « Trois jours de galeries… » |
| Étape | Pastille numérotée + titre, puis contenu | Titre, contenu (autres composants) | §1 L’entrée barrée |
| Paragraphe | Texte courant | Texte riche avec composants en ligne | Partout |
| Liste | Liste à puces simple, sans choix à faire | Éléments | Conditions du §10, du §16 |
| Illustration | Image pleine largeur, coins arrondis | Image, texte alternatif | Couverture, J1, J7 |
| Consigne de tourne | Italique grisé, en fin de face | Texte | « Ouvre la double page une fois ton choix fait » |
| Mention de face | Petit texte grisé en tête de face | Texte | « Face 3 · visible une fois toutes les feuilles jouées » |

## Blocs de jeu

Cinq composants demandent une décision ou un jet au joueur. Ce qui change d’un usage à l’autre, comme le moment où l’on découvre les conséquences, passe par les paramètres : l’affichage reste identique.

| Composant | Affichage fixe | Paramètres saisis | Exemples |
| --- | --- | --- | --- |
| Choix | Phrase d’amorce, puis liste d’options ; libellé en gras facultatif devant chaque option | Amorce (« Choisis une seule action »…), options (libellé, texte, effets), option « ne rien faire » | §1, §6, §11, §14 |
| Choix en cartes | Cartes côte à côte, titre en petites capitales et description | Cartes (titre, description) | Traits du §0 |
| Table de résultats | Liste dont chaque ligne commence par une plage de dé en gras (« 1–2 : ») | Dé (1d6…), lignes (plage, résultat), règle de relance facultative | Rumeurs du §4, cristal du §14 |
| Boutique | Tableau à deux colonnes, prix alignés à droite en gras | Articles (nom, précision, prix) | Magasin de la veuve Ferrand (§3) |
| Piste de cases | Rangée de cases à cocher, précédée d’un libellé | Libellé, nombre de cases, style (normal ou compte à rebours) | Berceuse (3), compte à rebours de Joris (5) |

## Encarts

Quatre encarts isolent un contenu du récit par un cadre reconnaissable au premier coup d’œil.

| Composant | Affichage fixe | Paramètres saisis | Exemples |
| --- | --- | --- | --- |
| Encart de règles | Fond grisé, lignes « terme en gras : explication » | Règles (terme, texte) | Recto et verso de la feuille de création |
| Encart de conséquences | Cadre en pointillé couleur accent, titre précédé de ↻, liste de lignes « Si… » | Titre, lignes | « ↻ Ce que tu ne savais pas », « ↻ Hier », « ↻ Après le combat » |
| Encart de défaite | Cadre plein, titre précédé du symbole, texte | Symbole (● ◆ ▲ ■), titre, texte | « ◆ Dans le nid » |
| Annonce du pack suivant | Bloc sombre, titre blanc, texte | Numéro et titre du pack, texte | « Pack 2 · Les marais de sel » |

## Combat

Un seul composant suffit pour tous les combats, du Rampeur au boss : le **Bloc ennemi**. Il s’affiche dans un cadre plein sur fond grisé, et ses parties apparaissent toujours dans cet ordre :

1. Nom de l’ennemi, en petites capitales.
2. Piste de PV : une case par PV.
3. Lignes de préparation, facultatives : effets avant le combat (« Si tu n’as pas Nid alerté, coche 2 cases d’office »).
4. Attaque du joueur : seuil, dégâts et variantes (« Avec Point faible… »).
5. Pistes annexes, facultatives : par exemple la piste Berceuse.
6. Table d’intention : un dé, des lignes plage + effet, et des lignes d’état nommées comme « Rage ».

Paramètres saisis : nom, PV, lignes de préparation, seuil et dégâts, pistes annexes (libellé, cases), lignes d’intention. Exemples : Rampeur (§8), Le Ver-Chantre (§16).

Le texte imprimé du Bloc ennemi reste libre. Ce que fait le combat se déclare à part, comme un effet, dans l’onglet « Effets » du bloc (voir Effets des étapes) : attaque (caractéristique, seuil, dégâts), variante liée à un repère (seuil, dégâts en plus), préparation (cases cochées d’office si le joueur a, ou n’a pas, un repère), et pour chaque ligne d’intention les PV que perd le joueur, ceux que regagne l’ennemi et le modificateur de la prochaine attaque ; un état nommé comme « Rage » déclare son seuil de PV et son bonus de dégâts. L’éditeur lit l’attaque, la préparation et les intentions dans le texte pendant la saisie, et la déclaration les suit ; une valeur changée à la main est gardée, et un texte qu’il ne sait pas lire ne change rien. Une case « approximatif » signale que la déclaration ne décrit pas toutes les règles du combat (une piste annexe comme la Berceuse, une préparation de plus).

L’auteur dit aussi **quand le combat a lieu** :

- **Par un Choix :** chaque option d’un Choix de la même étape dit si elle mène au combat, d’office ou selon la réussite ou l’échec d’un de ses tests. Le combat n’a alors lieu que par ces options.
- **Sans option qui y mène :** le combat a toujours lieu, ou « le joueur peut l’éviter » (le Rampeur, §8).

Les paramètres peu utilisés du bloc (renvoi vers un ennemi déclaré, groupe, préparation, dé d’intention) sont repliés sous « Réglages rares ».

## Fin de journée

Deux composants marquent la limite quotidienne. Le bandeau s’utilise seul pour la fin du pack.

| Composant | Affichage fixe | Paramètres saisis | Exemples |
| --- | --- | --- | --- |
| Bandeau de fin | Filets noirs en haut et en bas, « ☾ » + titre en petites capitales, consigne à droite | Titre, consigne | « ☾ Fin du jour 3 », « ☾ Fin du pack » |
| Liste de nuit | Lignes à cocher : action, pastille de statut, effet aligné à droite ; groupes « l’un ou l’autre » marqués d’un filet ; sous-titre de quête | Lignes (action, statut, effet), groupes, quête liée | Nuits des jours 1 à 6 |

Les lignes communes (journée +2 fatigue, ration, feu) seront sans doute un réglage du pack plutôt que saisies à chaque nuit.

## Composants de chemise

Six composants n’apparaissent que sur la chemise, qui sert à la fois de couverture et d’archive du pack.

| Composant | Affichage fixe | Paramètres saisis | Exemples |
| --- | --- | --- | --- |
| Numéro de pack | Petit texte en gras, couleur claire, au-dessus du titre | Numéro | « Pack 1 » |
| Synopsis | Texte en corps légèrement agrandi, largeur limitée | Texte | Couverture |
| Fiche technique | Ligne courte, champs séparés par « · » | Nombre de jours, nombre de feuilles, règle nouvelle | « 7 jours · 5 feuilles · nouvelle règle : l’Obscur » |
| Ligne d’écho | Sujet à gauche, issues à cocher à droite, filet en pointillé | Sujet, issues | Joris : sauvé, perdu, abandonné |
| Colonnes de tri | Trois cartes côte à côte, chacune avec un titre et une liste, bord supérieur de couleur différente | Colonnes (titre, éléments) | « Tu emportes », « Tu vends tout de suite », « Tu laisses à Creuxval » (§19) |
| Pochette | Dessin de poche avec une feuille qui dépasse, texte sur la poche | Nom de la feuille rangée, texte | Dos de la chemise |

## Composants de rabat

Sept composants forment les fiches des rabats. Le titre de rubrique et la zone de texte libre servent aussi au dos de la chemise (« Échos », « Journal »).

| Composant | Affichage fixe | Paramètres saisis | Exemples |
| --- | --- | --- | --- |
| Titre de rubrique | Petit titre en petites capitales, couleur accent | Texte | « Points de vie », « Repères du pack » |
| Compteur | Libellé à gauche, valeur à droite, filet en pointillé | Libellé, valeur de départ, maximum facultatif | PV, Force, Or, Plaques (sur 3), Jour en cours |
| Jauge | Barre horizontale remplie selon un compteur | Compteur lié, maximum, couleur | Barre de PV, barre de fatigue |
| Case à cocher | Case + libellé, rappel d’effet facultatif en petit dessous | Libellé, rappel | Pioche, étapes de quête, repères comme « Carte de la mine » |
| Encart de trait | Fond clair, filet vertical couleur accent, nom en gras puis effet | Rempli par le choix du joueur | Trait choisi |
| Encart d’aide | Fond clair, texte court, bouton de renvoi facultatif | Texte, renvoi | « La nuit ☾ », « À 0 PV » |
| Zone de texte libre | Cadre vide à remplir par le joueur | Texte d’exemple | Notes et objets uniques, Journal |

Le petit texte grisé sous le titre d’un rabat (« Tout ce qui est noté ici te suit ») réutilise la **Mention de face**.

## Composants en ligne

Sept éléments se placent à l’intérieur d’un texte, comme une mention dans un traitement de texte. Leur style est imposé et l’auteur ne tape jamais leur mise en forme.

| Composant | Affichage fixe | Paramètres saisis | Exemples |
| --- | --- | --- | --- |
| Balise de test | Gras couleur bleue, insécable | Caractéristique, ND | « Test Agilité ND 8 » |
| Mot-clé | Italique gras couleur accent | Repère, quête ou étape de quête visée | Ami d’Aubin, Promesse |
| Badge d’environnement | Pastille arrondie à contour gris | Environnement (nom + icône) | ◐ Obscur |
| Badge de défaite | Pastille en pointillé | Symbole de l’encart | « 0 PV : encart ◆ » |
| Symbole d’encart | Symbole couleur accent | Un des quatre symboles | ● ◆ ▲ ■ |
| Renvoi d’étape | « §N », numéro mis à jour automatiquement | Étape visée | « (§19) », « au jour 6 » |
| Renvoi d’écho | « Sujet : issue (Titre du pack) », sujet et issue en gras | Écho, issue, pack source | « Joris : sauvé (Le chant sous Creuxval) » |

## Règles hors composants

Les mécaniques du prototype ne sont pas des composants : elles s’écrivent dans les composants ci-dessus. Le tableau indique où.

| Mécanique | Où elle s’écrit |
| --- | --- |
| Conditions « Si tu as… » | Liste, options d’un Choix, Encart de conséquences, avec un Mot-clé |
| Tests 2d6 + caractéristique | Balise de test dans un Paragraphe ou une option |
| Jets 1d6 et tables | Table de résultats, table d’intention du Bloc ennemi |
| Conséquences cachées | Choix au recto, Encart de conséquences au verso |
| Choix déclaré le soir | Groupe « l’un ou l’autre » de la Liste de nuit |
| Environnement (Obscur) | Badge dans l’En-tête de jour, règle dans l’Encart de règles |
| Compte à rebours | Piste de cases sur le rabat quêtes, lignes de la Liste de nuit |
| Repères | Case à cocher sur le rabat quêtes, Mot-clé dans le texte |
| Défaite | Badge de défaite dans l’En-tête de jour, Encarts de défaite sur la chemise |
| Combat et variantes | Bloc ennemi |
| Économie | Boutique, options d’un Choix, Colonnes de tri |
| Fin de pack (épilogue, récompenses, échos) | Étapes et Listes de la face bilan, Lignes d’écho au dos |
| Persistance entre packs | Ligne d’écho, Renvoi d’écho, Zone de texte libre |

Pour l’éditeur, cela suggère une couche de données déclarée au niveau du pack (repères, ressources, pistes, échos). Les composants y renvoient au lieu de répéter des noms en texte libre, ce qui permettrait de générer automatiquement la carte des étapes.

## Cahier des charges sommaire de l’éditeur

L’éditeur permet à un auteur de produire un pack complet, prêt à imprimer et à jouer, en ne saisissant que l’histoire, les mécaniques et les paramètres des composants. Il prend en charge toute la mise en page.

### Utilisateurs et périmètre

L’éditeur s’adresse aux auteurs de packs : scénaristes et game designers, sans compétence en mise en page ni en code.

La première version couvre :

- la création et la modification d’un pack complet : chemise, feuilles et rabat quêtes ;
- la modification des feuilles communes à tous les packs : rabat personnage et feuille de création ;
- le placement et le paramétrage des 41 composants du catalogue ;
- la déclaration des données du pack et les contrôles de cohérence ;
- l’aperçu, l’export imprimable et l’export jouable sur le web.

Elle ne couvre pas : la création de nouveaux composants par l’auteur, la génération d’illustrations, la vente et la distribution des packs.

### Structure d’un pack

Un pack s’édite comme une arborescence : pack, puis feuilles, puis faces, puis composants. L’écran principal affiche cette arborescence à gauche et la face sélectionnée au centre.

- **Fiche du pack** : numéro, titre, synopsis, règle nouvelle. La fiche technique (nombre de jours et de feuilles) est calculée automatiquement.
- **Chemise** : créée d’office avec ses 4 faces à rôle fixe (couverture, défaite, bilan, dos), impossible à supprimer.
- **Feuilles** : on ajoute une feuille en choisissant son gabarit (simple ou double page), on la réordonne par glisser-déposer, et on indique les jours qu’elle couvre.
- **Squelettes** : une feuille de jours s’ajoute avec ses composants déjà placés et de courtes consignes à remplacer. Jours de base : simple, avec combat, grande journée, trois jours, dernier jour. Jours sans combat : enquête, dialogue, voyage, énigme. Un squelette peut avoir des variantes, quand la structure de la page change : l’enquête à indices distincts fait de chaque indice un repère, avec sa case sur le rabat quêtes. Une feuille d’événement (hub) et une feuille de retour (expédition) arrivent aussi remplies. Le bouton « Ajouter une feuille » ouvre une fenêtre qui montre un aperçu de chaque feuille, celles qui vont avec le type du pack en premier.
- **Rabat quêtes** : une face éditable propre au pack.
- **Rabat personnage** : modèle commun à tous les packs, édité à part. Un pack peut le lire mais pas le modifier.
- **Feuille de création** : commune à tous les packs elle aussi, car le joueur ne crée son personnage qu’une fois. Elle ne fait partie d’aucun pack : elle est enregistrée dans le fichier du jeu et s’imprime à part. Elle ne contient rien qui dépende d’un pack (repère, quête, environnement).

### Édition des faces

L’auteur construit une face en empilant des composants. Il n’a aucun contrôle sur la police, les couleurs, les marges ni la position libre.

- **Placer** : depuis une palette de composants, triée par famille, en glissant le composant sur la face ou en tapant « / » dans le texte.
- **Paramétrer** : un panneau latéral affiche les champs du composant sélectionné. La face se met à jour en direct.
- **Organiser** : déplacer, dupliquer, supprimer. Un composant peut contenir des composants enfants (une Étape contient un Choix, une Liste…).
- **Écrire** : texte riche minimal (gras, italique) et insertion des composants en ligne par « @ » ou « / », avec autocomplétion sur les données du pack.
- **Restreindre** : la palette ne propose que les composants autorisés sur la face en cours. Par exemple, les encarts de défaite n’existent que sur la face défaite de la chemise.
- **Numéroter** : la numérotation des étapes, les folios et les renvois se mettent à jour automatiquement quand on réordonne.
- **Annuler** : historique d’annulation et sauvegarde automatique.

### Emplacements et imbrication

Chaque surface n’accepte qu’une liste fixe de composants, déduite du prototype. Les composants en ligne sont autorisés partout où il y a du texte.

| Surface | Composants autorisés |
| --- | --- |
| Face de jour | En-tête de jour, Titre de page, Chapeau, Illustration, Paragraphe, Étape, Bloc ennemi, Encart de conséquences, Bandeau de fin, Liste de nuit, Consigne de tourne, Mention de face, Renvoi vers une face (pour envoyer le joueur dans un lieu du pack) |
| Feuille de création (commune) | Les mêmes, sauf Renvoi vers une face, plus Encart de règles et Choix en cartes |
| Chemise, couverture | Mention de face, Numéro de pack, Titre de page, Illustration, Synopsis, Fiche technique |
| Chemise, défaite | Mention de face, Titre de page, Chapeau, Encart de défaite |
| Chemise, bilan | Mention de face, Titre de page, Étape, Annonce du pack suivant |
| Chemise, dos | Mention de face, Titre de page, Chapeau, Titre de rubrique, Ligne d’écho, Zone de texte libre, Pochette |
| Rabat quêtes | Mention de face, Titre de rubrique, Compteur, Case à cocher, Piste de cases |
| Rabat personnage | Mention de face, Titre de rubrique, Encart de trait, Compteur, Jauge, Case à cocher, Encart d’aide, Zone de texte libre |

Trois composants en contiennent d’autres :

| Conteneur | Enfants autorisés |
| --- | --- |
| Étape | Paragraphe, Liste, Choix, Choix en cartes, Table de résultats, Boutique, Piste de cases, Bloc ennemi, Colonnes de tri |
| Bloc ennemi | Piste de cases (pistes annexes), ses autres parties étant des champs |
| Encart de conséquences | Paragraphe, Liste |

Deux règles d’ordre s’ajoutent : une Liste de nuit suit toujours un Bandeau de fin, et une Consigne de tourne est toujours le dernier composant de sa face.

### Données du pack

L’auteur déclare une fois les éléments de jeu du pack. Les composants y renvoient ensuite au lieu de répéter des noms en texte libre : un renommage se propage partout.

| Type | Ce qu’on déclare | Utilisé par |
| --- | --- | --- |
| Repère | Nom, rappel d’effet facultatif, décochable ou non | Mot-clé, Case à cocher du rabat quêtes |
| Quête | Nom, étapes, quête principale ou secondaire | Case à cocher, Mot-clé |
| Piste | Nom, nombre de cases, style | Piste de cases, Liste de nuit |
| Ressource ou objet du pack | Nom, quantité de départ, prix de revente | Compteur, Boutique, Colonnes de tri |
| Environnement | Nom, icône, règle | Badge d’environnement, En-tête de jour |
| Encart de défaite | Symbole, titre, texte | Badge de défaite, face défaite |
| Écho | Sujet, issues | Ligne d’écho, Renvoi d’écho |

Les caractéristiques, ressources et objets de la fiche personnage sont déclarés au niveau du jeu et partagés par tous les packs. Les échos des packs déjà publiés sont consultables, pour que le Renvoi d’écho propose les issues existantes.

### Effets des étapes

L’auteur déclare pour chaque étape ce qu’elle donne, consomme ou requiert. Le texte reste libre ; ces effets sont une donnée à part, saisie dans un onglet « Effets » du panneau de paramètres. Pour éviter la double saisie, l’éditeur compare les deux et propose, en un clic, de déclarer ce que le texte dit, d’écrire dans le texte ce qui est déclaré, ou d’aligner deux quantités différentes. L’auteur peut écarter une proposition, puis la retrouver. L’éditeur n’ajoute aucun effet de lui-même ; seul le combat d’un Bloc ennemi suit son texte (voir Combat).

Une ligne d’effet comporte quatre champs, une condition facultative et une case « approximatif » :

| Champ | Valeurs |
| --- | --- |
| Verbe | Donne, Consomme, Requiert (vérifié mais gardé), Donne puis peut retirer |
| Élément | Un élément déclaré : repère, ressource, objet, piste, étape de quête, écho |
| Quantité | Nombre ou fourchette (« +2 à +4 »), facultatif pour un repère |
| Certitude | Toujours, ou Possible (dépend d’un choix, d’un test ou d’un dé) |
| Condition | Facultative, rend l’effet possible : Si réussite ou Si échec d’une Balise de test de l’étape, Si victoire ou Si défaite contre un Bloc ennemi de l’étape |
| Approximatif | Case cochée par l’auteur quand l’effet ne représente pas complètement ce qui a lieu (une règle que les champs ne savent pas dire, comme « au bout de 3 réussites ») |

- La **présence** d’un test ou d’un combat est lue dans les Balises de test et les Blocs ennemis de l’étape. Ce qu’ils **produisent** se déclare : les conséquences d’un test ou d’un combat sont des effets avec une condition (« −1 PV, Si échec : Force ND 8 »), et le combat lui-même se déclare dans l’onglet « Effets » du Bloc ennemi (voir Combat). Un test est désigné par sa caractéristique et son ND dans l’étape.
- Un Encart de conséquences peut aussi porter les conséquences des tests et combats de l’étape précédente (« Si tu as tué le rampeur »).
- Les **options d'un Choix** portent chacune leurs effets, dans l'onglet « Effets » du Choix : le joueur n'en choisit qu'une. « Toujours » y veut dire « chaque fois que l'option est choisie », et une condition de test ou de combat peut s'y ajouter. Ce qui ne dépend pas du choix reste sur l'étape, et un effet déjà déclaré sur l'étape peut être déplacé vers une option. L'option dit aussi si elle mène au combat d'un Bloc ennemi de l'étape (voir Combat). L'option « ne rien faire » n'a pas d'effet. Les effets d'option sont facultatifs : un pack qui n'en a pas garde son comportement.
- Pour les contrôles et l'équilibrage, un Choix compte pour une seule option : la pire que le joueur peut payer pour la valeur la plus basse, la meilleure pour la plus haute. Une ressource n'y passe sous zéro que si aucune option ne peut être payée. La simulation tire une option au hasard parmi celles que le joueur peut payer, et ne joue un combat que si l'option tirée y mène ; « Si victoire » et « Si défaite » suivent alors le combat joué. Un combat que le joueur peut éviter est joué une fois sur deux.
- Un **Encart de conséquences** et une **Liste de nuit** portent aussi des effets. L’encart est rattaché à l’étape qui le suit sur la face ; la nuit est rattachée à son jour.
- Quand un Mot-clé apparaît dans une étape sans effet correspondant, l’éditeur propose d’en créer un.
- Ces effets alimentent les contrôles de cohérence, la carte des étapes et l’équilibrage : leurs symboles + obtenu, − consommé, « si » requis et ± obtenu puis peut-être perdu correspondent aux quatre verbes. La carte des étapes laisse de côté les effets « Si échec » et « Si défaite », comme celle du prototype ; l’équilibrage les compte.

### Contrôles de cohérence et de format

L’éditeur signale les problèmes en continu, dans une liste cliquable qui mène au composant fautif. Les erreurs bloquent l’export ; les avertissements ne le bloquent pas.

| Contrôle | Niveau |
| --- | --- |
| Une face déborde de sa surface imprimable | Erreur |
| Un renvoi vise une étape, un repère ou un écho qui n’existe pas | Erreur |
| Un jour n’a pas d’en-tête ou pas de bandeau de fin | Erreur (une seule si la feuille est vide) |
| Une feuille autre qu’un jour, ou le pack entier, est vide | Avertissement |
| Le badge de défaite d’un jour renvoie à un encart absent | Erreur |
| Une ligne d’écho n’a pas de règle d’attribution sur la face bilan | Avertissement |
| Un repère est testé avant d’avoir pu être obtenu | Avertissement |
| Un repère est obtenu mais jamais testé | Avertissement |
| Un recto renvoie à son propre verso, ce qui en dévoile le contenu | Avertissement |
| Une ressource peut passer sous zéro sur un chemin possible | Avertissement |
| Le combat d’un Bloc ennemi n’est pas déclaré | Avertissement |
| Une ligne d’intention d’un Bloc ennemi n’a pas d’effet déclaré | Avertissement |
| Un test d’une étape n’a aucune conséquence déclarée | Avertissement |
| Un pack contient encore sa propre feuille de création | Avertissement (l’éditeur propose de la ranger dans le jeu) |

Le contrôle de débordement est le plus important : la mise en page étant automatique, il faut que l’auteur voie tout de suite qu’il a trop écrit, plutôt que de laisser l’éditeur réduire la taille du texte.

### Aperçu et exports

L’éditeur offre cinq vues de travail et deux exports. Tous sont générés depuis les mêmes données, sans retouche manuelle.

- **Aperçu classeur** : le pack affiché comme dans le prototype, avec les rabats, la navigation face par face et le respect de l’ordre recto puis verso.
- **Mode test** : l’aperçu devient jouable (compteurs, cases, dés, liste de nuit interactive) pour tester une partie sans imprimer. Il s’ouvre sur la face en cours ; la feuille de création précède la couverture.
- **Carte des étapes** : générée à partir des données, avec ce que chaque étape demande, donne ou consomme, pour l’équilibrage. Comme sur le prototype, seule la fatigue y affiche ses quantités (celles des autres ressources se lisent au survol) et les PV n’y figurent pas : ils sont dans l’équilibrage.
- **Équilibrage** : calculé à partir des déclarations. Il donne la chance de chaque test (2d6 + caractéristique ≥ ND, pour une caractéristique de 1 à 3) avec ses conséquences déclarées. Chaque combat déclaré est simulé (part des combats gagnés, durée, PV perdus). Pour chaque ressource, il donne la valeur la plus basse et la plus haute possibles à la fin de chaque journée, nuits et combats compris. On y règle les PV de départ, un modificateur des jets et un bonus aux dégâts. Les effets et combats marqués approximatifs y sont listés en tête, et chaque chiffre qui en dépend porte la marque ≈ : conséquences d’un test, chances d’un combat, et ressources à partir du jour de l’effet.
- **Texte du pack** : tous les textes sans la mise en page, pour relire, chercher et remplacer dans tout le pack (un seul pas d’annulation, sans jamais toucher aux composants en ligne ni au rabat personnage commun) et copier le texte vers un correcteur.
- **Export imprimable** : PDF prêt pour l’imprimeur, faces imposées en recto verso, marges et fonds perdus. Le PDF d’un pack ne contient pas la feuille de création, qui a le sien.
- **Export web** : version jouable autonome, comme l’artefact actuel. Une nouvelle partie s’ouvre sur la feuille de création.

Le pack est stocké dans un format de données ouvert (JSON par exemple), séparé de la charte graphique. On peut ainsi changer le style de tous les packs sans toucher à leur contenu.

### Décisions

| Sujet | Décision | Conséquence pour l’éditeur |
| --- | --- | --- |
| Format papier | Feuilles A4 | Une face = une page A4 : c’est la surface du contrôle de débordement. Une double page = un A3 plié. |
| Plateforme | Application web statique hébergée sur GitHub Pages | Aucun serveur ni compte propres à l’éditeur : tout s’exécute dans le navigateur. Les packs sont des fichiers sur la machine de l’auteur ou, s’il le choisit, dans son dépôt GitHub privé. |
| Utilisateurs | Un seul auteur à la fois | Pas de collaboration en temps réel, de commentaires ni de gestion de droits. |
| Traduction | Pas pour le moment | Textes saisis dans une seule langue, sans système de traduction. |
| Catalogue de composants | Fixé dans un premier temps | Les 41 composants sont codés dans l’éditeur ; l’auteur ne peut pas en créer. Le code reste organisé pour en ajouter facilement plus tard. |
| Illustrations | Fichiers fournis depuis la machine de l’auteur | Import d’images (PNG, JPG, SVG) dans le pack, copiées avec lui. Le composant Illustration signale une image trop petite pour l’impression. |
| Feuille de création | Commune à tous les packs, hors des packs | Enregistrée dans le fichier du jeu avec le rabat personnage, numérotée et imprimée à part. Un ancien pack qui contient la sienne s’ouvre toujours ; la ranger dans le jeu ne change pas les numéros de ses étapes. Le joueur la reçoit avec son premier achat. |
| Univers | Un personnage par univers | Le joueur crée un nouveau personnage pour chaque univers (Creuxval, un monde de science-fiction…), et le garde dans tous les packs de cet univers. « Commune à tous les packs » veut alors dire « à tous les packs de l’univers », et la feuille de création vient avec le premier achat dans cet univers. Dans l’éditeur depuis le lot 12 : voir la section « Univers » du cahier hub et expéditions. |
| Types de pack | Les feuilles se mélangent | Un pack linéaire peut avoir des lieux et des événements datés, un hub des feuilles de jours (voir le cahier hub et expéditions, « Types de pack et gabarits »). |
| Effets des étapes | L’auteur indique ce que chaque étape donne, consomme ou requiert | Effets structurés, séparés du texte (voir Effets des étapes). |
| Combats et conséquences | Déclarés comme effets, à part du texte imprimé | Le combat d’un Bloc ennemi et les conséquences des tests et combats se déclarent dans l’onglet « Effets » ; le texte sert à proposer les effets et à tenir à jour le combat déclaré. Les contrôles signalent ce qui manque, sans bloquer l’export. |
| Typographie | Française, appliquée par l’éditeur | Espace insécable (U+00A0, de la largeur d’une espace) avant « ; : ! ? » et dans les guillemets, « » pour les guillemets droits, « … » pour trois points : pendant la saisie et en une passe sur tout le pack. Les apostrophes restent droites, comme dans le prototype. |
| Rendu des composants | Le prototype Creuxval sert de référence | Polices, couleurs et styles repris du CSS du prototype, regroupés dans une feuille de style unique remplaçable plus tard. |
| Moteur de mise en page | HTML et CSS rendus dans le navigateur | Chaque face est un bloc fixe de 210 × 297 mm ; le débordement se détecte en comparant la hauteur du contenu à celle du bloc. Le même rendu sert à l’aperçu et à l’export web. Le PDF passe d’abord par l’impression du navigateur ; si l’imprimeur l’exige, une GitHub Action pourra le produire plus tard avec Chromium. |
| Impression | Reportée au lot 5 | Un changement d’imprimeur ou de format ne doit toucher que la configuration et l’export. Trois règles dès le lot 1 : les dimensions des gabarits et la zone de sécurité sont des paramètres de configuration ; le CSS des composants n’utilise que des unités d’impression (mm, pt) ou relatives ; l’export passe par une interface unique « pack → PDF » dont l’impression du navigateur est la première implémentation. |
| Enregistrement | Dossiers de pack sur la machine de l’auteur, ouverts depuis le navigateur ; stockage en ligne facultatif | API File System Access sous Chrome et Edge (ouvrir et enregistrer directement un dossier) ; import et export de fichiers sur les autres navigateurs. |
| Stockage en ligne | Facultatif, dans un dépôt GitHub privé de l’auteur | Mêmes dossiers que sur sa machine, lus et écrits par l’API GitHub depuis tous les navigateurs. Un enregistrement = un commit. Si le dossier a changé en ligne depuis son ouverture, l’éditeur n’écrase rien : il propose de recharger ou d’enregistrer une copie, sans fusionner. Le jeton d’accès, limité à ce dépôt, reste dans le navigateur. |
| Développement | Dépôt GitHub, Claude Code en sessions cloud, déploiement sur GitHub Pages | Chaque tâche produit une branche puis une PR ; la fusion sur main redéploie le site par GitHub Actions. Le cahier des charges est versionné dans le dépôt (docs/) et résumé dans CLAUDE.md. |

### Accord avec le prototype

`docs/prototype/creuxval.html` a été mis à jour le 24 décembre 2026 : ses textes, l’ordre de ses pages et sa carte des étapes sont ceux que produit l’éditeur. Les tests comparent les deux ; quand l’un change volontairement, l’autre change dans la même PR.

Restent propres au prototype : sa présentation (pages de hauteur libre au lieu du format A4, rabat quêtes en colonne) et ses automatismes de jeu (effets des nuits, trait recopié sur le rabat).

### Questions ouvertes

- [ ] Un combat que le joueur peut éviter est joué une fois sur deux dans la simulation : cette hypothèse convient-elle, ou faut-il la régler ?
- [ ] Quel format pour la chemise, qui doit contenir des feuilles A4 (un A3 plié ou un format un peu plus grand) ?
- [ ] Comment versionner un pack publié, si un pack suivant renvoie à ses échos et qu’on corrige le premier ?
- [ ] Le PDF imprimé depuis le navigateur (en RVB, sans profil d’imprimeur) convient-il à l’imprimeur ? À vérifier au lot 5.

### Lots

Le développement avance en six lots. Chaque lot se termine quand l’éditeur sait reproduire une partie plus grande de Creuxval à l’identique du prototype : c’est le test de réception commun à tous les lots.

| Lot | Contenu | Terminé quand | Dépend de |
| --- | --- | --- | --- |
| 0 · Essai de mise en page | Deux faces de Creuxval rendues en blocs A4 avec le CSS du prototype ; mesure du débordement pendant la saisie | Le débordement est détecté de façon fiable, y compris après un changement de format en configuration | — |
| 1 · Socle | Modèle de données JSON, configuration des formats, interface d’export, ouverture et enregistrement de fichiers locaux, arborescence pack → feuilles → faces, gabarits simple et double page, panneau de paramètres, aperçu A4 avec alerte de débordement, numérotation et folios automatiques, annulation ; composants Titres et texte, Choix, Encart de conséquences | Le jour 1 est reproduit | Lot 0 |
| 2 · Données et jeu | Déclaration des données du pack, composants en ligne avec autocomplétion, effets des étapes, autres blocs de jeu, Bloc ennemi, Fin de journée, rabat quêtes, règles d’emplacement et d’imbrication | Les 7 jours et le rabat quêtes sont reproduits | Lot 1 |
| 3 · Chemise et personnage | Gabarit chemise, composants de chemise, encarts de défaite, échos et renvois d’écho, rabat personnage commun, import d’illustrations avec contrôle de résolution | Creuxval est reproduit en entier | Lot 2, format de la chemise |
| 4 · Contrôles et carte | Liste des contrôles de cohérence et de format, carte des étapes générée | La carte générée correspond à celle du prototype | Lot 2 |
| 5 · Sorties | Choix de l’imprimeur et validation d’un PDF d’essai, export PDF à ses exigences (recto verso, fonds perdus, couleurs), mode test jouable, export web | Un Creuxval imprimé et une version web jouable sortent de l’éditeur | Lots 3 et 4 |

Le lot 4 peut avancer en parallèle du lot 3, puisqu’il ne dépend que des données et des effets. Le lot 3 attend la décision sur le format de la chemise ; la question des versions ne bloque aucun lot.
