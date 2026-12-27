# Éditeur de packs — créer et gérer ses univers

Version du 27 décembre 2026. Ce document complète les trois premiers cahiers des charges. Il décrit le lot 13, qui prolonge le lot 12 (Univers).

Depuis le lot 12, un auteur peut créer un univers avec sa fiche, ses mots, ses couleurs et sa nuit. Mais il part toujours d’une copie, sans aide pour repérer ce qui reste de l’ancien décor. Ce lot rend la création plus simple et la garde des univers plus sûre.

## Décidé et proposé

**Décidé le 27 décembre 2026 :** les cinq évolutions retenues.

1. Partir d’une fiche vide.
2. Suivre ce qui reste à adapter.
3. Voir les changements en direct, sur une page témoin.
4. Enrichir l’apparence : polices, cadres et cases, logo.
5. Gérer ses univers sur une page à eux.

Les quatre questions posées sont tranchées : voir « Questions tranchées ».

**Proposé :** le reste du détail ci-dessous, à confirmer au fil des lots.

**Écarté pour l’instant :** les mots de l’univers dans tous les outils de l’éditeur, la vérification de toute la campagne après un changement, et la protection des packs déjà publiés.

## Principes

- **Creuxval ne change pas.** Ses pages, ses fichiers et ses exports restent identiques. Tout nouveau réglage a pour valeur de départ celle de Creuxval.
- **L’auteur règle, l’éditeur met en page.** Un univers choisit parmi des réglages fournis. Il ne déplace rien et n’écrit pas de style.
- **Rien n’est bloqué.** La liste de ce qui reste à adapter aide ; elle n’empêche ni d’enregistrer, ni d’exporter.
- **Rien ne se perd sans le dire.** Avant d’effacer un univers, l’éditeur dit s’il en existe une copie ailleurs.

## 1. Partir d’une fiche vide

À la création d’un univers, l’auteur choisit :

- **Copie** de l’univers ouvert, comme aujourd’hui ;
- **Vide**.

Un univers vide contient :

| Partie | Contenu de départ |
| --- | --- |
| Éléments du joueur | Aucun |
| Rabat personnage | Un bloc de notes |
| Feuille de création | Un titre, et l’explication du jet : 2d6 + un bonus contre un seuil |
| Lignes de nuit | Aucune |
| Mots et apparence | Ceux de Creuxval |
| Bibliothèque et échos publiés | Vides |

L’éditeur doit rester utilisable sans aucun élément du joueur. Là où il faut en choisir un (test, combat, effet), il propose d’ouvrir « Éléments du joueur ». Un composant ajouté ne renvoie jamais à un élément de Creuxval absent de la fiche.

## 2. Suivre ce qui reste à adapter

Le panneau *Univers* affiche une liste « À adapter ». Elle réunit :

- **les textes hérités** : ceux du rabat personnage, de la feuille de création et des lignes de nuit, restés identiques à ceux de l’univers copié ;
- **les mots d’un élément absent** : « torche » dans un texte, alors que la fiche n’a plus de torches ;
- **les éléments absents du rabat** : déclarés, mais que le joueur ne peut pas noter.

Un clic ouvre l’endroit concerné. **« Garder tel quel »** retire une ligne de la liste : un texte copié peut très bien convenir. Ce choix est enregistré avec l’univers. Si le texte change ensuite, la ligne ne revient que si un nouveau problème apparaît.

L’univers de Creuxval n’a pas de liste. Un univers créé avant ce lot ne montre que les deux derniers points, car l’éditeur ne sait pas de quoi il a été copié.

## 3. Voir les changements en direct

Le panneau *Univers* montre une **page témoin**, faite de vrais composants :

- un en-tête de jour avec son badge de défaite ;
- une étape avec un test ;
- un Bloc ennemi ;
- un en-tête de lieu ;
- une couverture réduite.

Elle suit chaque changement de mot, de couleur, de police ou de cadre. Le test y utilise le premier élément de la fiche qui peut servir aux tests, ou un nom d’exemple s’il n’y en a pas.

La page témoin n’appartient à aucun pack. Elle n’est ni enregistrée, ni imprimée, ni contrôlée. Sur téléphone, elle se place en haut du panneau et peut se replier.

## 4. Enrichir l’apparence

| Réglage | Choix |
| --- | --- |
| Police | Alegreya et Barlow, plus une à l’ancienne, une machine à écrire et une ronde |
| Cadres | Arrondis (Creuxval), droits, ou à coins coupés |
| Cases à cocher | Carrées arrondies (Creuxval), carrées, ou rondes |
| Logo | Une image facultative, à une place fixe : sur la couverture, au-dessus du numéro du pack ; sur la feuille de création, en haut du recto, au-dessus du titre |

- Les polices sont fournies avec l’éditeur, pour qu’une page se mesure pareil sur toutes les machines. Leur licence doit permettre l’impression et la vente. L’export web n’embarque que celles qui servent.
- Les cadres et les cases gardent la même taille : changer leur forme ne doit rien faire déborder.
- Les formes qui ont un sens dans le jeu ne changent pas : symboles d’encart, pastille d’étape, cases d’un compte à rebours.
- Le logo est enregistré dans le fichier du jeu et suit l’univers en ligne, en campagne et dans l’export web. L’éditeur contrôle sa résolution, comme pour les illustrations. Sans logo, aucune place n’est réservée. Sur la feuille de création, il prend de la hauteur : le contrôle de débordement en tient compte.

**Écart avec le premier cahier des charges.** Il dit que l’affichage d’un composant ne varie jamais. Il reste vrai à l’intérieur d’un univers : un composant s’affiche partout pareil, et l’auteur ne peut pas en changer un seul.

## 5. Gérer ses univers

Une page *Univers* remplace la liste en bas du panneau. Elle montre chaque univers gardé par le navigateur :

- son nom, un aperçu de ses couleurs et son logo ;
- le nombre d’éléments de sa fiche ;
- **sa dernière sauvegarde hors du navigateur** : fichier exporté, dossier ou GitHub, avec la date ;
- un avertissement s’il a changé depuis, ou s’il n’a jamais été sauvegardé.

Pour chacun : créer un pack, copier, exporter, enregistrer en ligne, oublier. Pour tous : **tout exporter** en un seul fichier, et le réimporter.

À l’import, si un univers existe déjà et diffère, l’éditeur demande : garder le sien, le remplacer, ou garder les deux. Il ne remplace jamais sans demander.

**Enregistrer un univers seul en ligne.** Depuis cette page, un univers s’enregistre dans le dépôt GitHub de l’auteur sans campagne ni pack. Il y a son propre dossier, qui ne contient que son fichier du jeu (`jeu.json`, logo compris). *Ouvrir en ligne* le montre à part des packs et des campagnes ; l’ouvrir l’ajoute aux univers du navigateur, avec la même question qu’à l’import s’il existe déjà. Un conflit se signale comme pour un pack.

Une campagne continue d’enregistrer son propre `jeu.json`. Le même univers peut donc exister en deux endroits en ligne. Proposition : la campagne ouverte utilise le sien, et l’éditeur prévient si les deux diffèrent. Il ne met jamais à jour l’un d’après l’autre sans demander.

« Oublier » n’efface que la copie du navigateur. La confirmation dit si une sauvegarde à jour existe. L’univers ouvert ne peut pas être oublié.

La date de sauvegarde reste dans le navigateur : elle dépend de la machine et n’a pas sa place dans le fichier du jeu.

## Lots

| Lot | Contenu | Terminé quand | Dépend de |
| --- | --- | --- | --- |
| 13a · Création guidée | Univers vide, liste « À adapter », page témoin | Un univers de vaisseau, créé vide puis rempli, donne un court pack sans erreur de contrôle ; le même, parti d’une copie, arrive à une liste vide | Lot 12 |
| 13b · Page des univers | Liste, dates de sauvegarde, tout exporter, import sans écrasement, univers seul en ligne | Deux univers sont exportés, puis retrouvés à l’identique dans un navigateur neuf ; un univers sans campagne est enregistré en ligne, puis rouvert à l’identique | Lot 12 |
| 13c · Apparence | Polices, cadres, cases, logo | Le pack de vaisseau a sa police, ses cadres et son logo, à l’écran, en PDF et en version web, sans rien changer aux quatre packs d’exemple | Lot 13a (la page témoin sert à régler l’apparence) |

## Questions tranchées

Décidé le 27 décembre 2026 :

- [x] La fiche vide garde-t-elle l’explication du jet sur la feuille de création ? Oui, car le jet ne change pas d’un univers à l’autre.
- [x] Quelles polices ajouter ? Une à l’ancienne, une machine à écrire et une ronde. Le choix exact se fait au lot 13c, sur des pages imprimées.
- [x] Le logo va-t-il aussi sur la feuille de création ? Oui, en haut du recto, en plus des couvertures.
- [x] Faut-il pouvoir enregistrer un univers seul en ligne, sans campagne ? Oui, dans un dossier à lui, depuis la page des univers.
