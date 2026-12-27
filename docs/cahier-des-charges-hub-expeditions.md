# Éditeur de packs — évolutions hub et expéditions

Version du 23 décembre 2026. Elle simplifie les liens entre le hub et ses expéditions (voir « Échos, réactions et remplacements ») ; ces changements forment le lot 11. Mise à jour le 24 décembre 2026 : la feuille de création sort des packs linéaires, et les feuilles des différents types de pack se mélangent.

L’éditeur actuel produit des packs linéaires comme Creuxval. Ces évolutions lui permettent de produire aussi les trois nouveaux packs du prototype : le hub de Salicorne et les expéditions du Gué-Noir et des Varlet, reliés en une campagne.

## Principes et test de réception

Les évolutions s’ajoutent à l’éditeur sans rien retirer : un pack linéaire existant doit s’ouvrir, s’afficher et s’exporter exactement comme aujourd’hui. Une exception : la feuille de création, devenue commune à tous les packs (voir le premier cahier des charges).

- **Référence :** le prototype Creuxval, avec ses trois nouveaux packs, reste la référence visuelle et le test de réception. Chaque lot se termine quand l’éditeur reproduit une partie de plus de ces packs à l’identique.
- **Définition d’un composant inchangée :** un bloc qu’on place et dont l’affichage ne varie jamais ; l’auteur ne saisit que ses paramètres.
- **Règles d’architecture inchangées :** dimensions en configuration, unités d’impression, export derrière une interface unique, contenu séparé de la charte.
- **Plateforme inchangée :** application web statique sur GitHub Pages, un seul utilisateur, fichiers sur la machine de l’auteur ou, s’il le choisit, dans son dépôt GitHub privé.

## Campagne et liens entre packs

Les nouveaux packs se renvoient les uns aux autres : l’éditeur doit passer d’« un pack à la fois » à une campagne qui en regroupe plusieurs.

- **Campagne :** un dossier qui contient le fichier du jeu actuel (rabat personnage commun, bibliothèque) et un sous-dossier par pack. L’arborescence affiche la campagne en haut, puis ses packs ; on passe d’un pack à l’autre sans fermer l’éditeur.
- **Ouvrir un pack seul** reste possible : ses références vers d’autres packs s’affichent alors comme « pack absent » sans bloquer l’édition.
- **Dépendances :** une expédition déclare le hub dont elle part. Le hub déclare ses expéditions, avec le jour qui les débloque.
- **Références entre packs :** un Mot-clé, un Renvoi d’écho, une ligne d’effet ou une condition peuvent viser un repère, un écho ou une ressource d’un autre pack de la campagne. L’affichage ajoute le titre court du pack d’origine : « Contact au port (Salicorne) ».
- **Ressources partagées :** une ressource du hub peut être marquée « partagée ». Elle apparaît alors dans les rabats quêtes des expéditions qui en dépendent, avec la même valeur (exemple : le sel béni).
- **Ordre des expéditions :** une expédition est la même quel que soit l’ordre dans lequel on la joue. Elle peut réagir ponctuellement à des échos, comme tout autre pack. Il n’y a pas de réglage « ordre libre ».
- **Renommage :** un renommage dans un pack se reporte dans tous les packs ouverts de la campagne qui y renvoient.

## Échos, réactions et remplacements

Ce qu’un pack change dans un autre passe par un seul mécanisme, l’écho, et par une seule exception, la feuille de remplacement.

- **Écho :** un sujet et une ou plusieurs issues, dont une seule est cochée à la fois. Rien de coché = situation de départ. Il n’y a pas de donnée « état du hub » : les échos du hub en tiennent lieu.
- **Écho modifiable :** une expédition peut cocher un écho de son hub, et une autre le changer plus tard. La consigne est alors « efface l’ancienne case et coche la nouvelle ». Pour revenir à la situation de départ, le joueur efface la case.
- **Petit impact sur un lieu :** la feuille du lieu, dans le hub, réagit à l’écho (« si les convois sont sécurisés, les prix sont normaux »). Le hub ne peut réagir qu’aux échos prévus à son impression.
- **Gros impact sur un lieu :** l’expédition fournit une feuille de remplacement, qui prend la place de la feuille du lieu dans la chemise du hub. C’est aussi le moyen, pour une expédition publiée après le hub, d’y apporter un changement qu’il n’avait pas prévu.
- **Rangement :** tant que le joueur doit revenir au hub, la feuille de remplacement reste dans la chemise du hub, à la place de l’ancienne, qui attend dans la pochette du hub. Une fois le hub quitté pour de bon, la feuille de remplacement retourne avec son expédition et l’ancienne reprend sa place : chaque pack est de nouveau complet.
- **Deux remplacements du même lieu :** la dernière expédition jouée l’emporte ; l’éditeur en avertit l’auteur.
- **Réaction d’une expédition :** une étape, un test ou un objet peut dépendre d’un écho du hub ou d’une autre expédition, avec un Renvoi d’écho dans le texte et l’écho requis dans les effets.
- **Quantités :** une quantité se compte à l’intérieur d’un pack, et une Table de paliers peut en donner l’effet. Si la suite doit s’en souvenir, le résultat devient un écho (« Otages : tous, certains, aucun »). Seules les ressources partagées passent d’un pack à l’autre avec leur valeur.

Deux règles d’écriture : le texte doit fonctionner **sans aucun écho coché**, car le joueur n’a peut-être pas l’autre pack ; une réaction reste **locale** et ne change pas toute l’aventure.

## Types de pack et gabarits

Une expédition est un pack linéaire qui part d’un hub, y revient par une feuille de retour et peut remplacer des feuilles de lieu. Chaque pack porte un type, choisi à sa création et modifiable dans la fiche du pack. Le type décide du rôle de la face 3 de la chemise et des feuilles proposées en premier.

| Type | Exemple | Feuilles proposées en premier | Face 3 de la chemise |
| --- | --- | --- | --- |
| Linéaire | Creuxval | Jours | Bilan (inchangé) |
| Hub | Salicorne | Référence, lieux, événements datés (l’arrivée est l’événement du jour 1) | Départ : choix de l’expédition, la chemise reste ouverte |
| Expédition | Gué-Noir, Varlet | Jours, retour, remplacement | Bilan, puis renvoi vers la feuille de retour |

Les feuilles se mélangent : un pack accepte les feuilles des autres types, par exemple un lieu à visiter dans un pack linéaire ou une feuille de jours dans un hub. Seules les feuilles de retour et de remplacement demandent un hub d’où partir.

- **Pack linéaire ou expédition** : les feuilles se lisent dans l’ordre de l’arborescence, lieux et événements compris. Un lieu verrouillé s’ouvre quand le joueur atteint son jour.
- **Hub** : les feuilles de jours se rangent après les événements. Dans la simulation du séjour, un jour qui a sa feuille se joue avec elle seule, sans visite ni nuit tirées au hasard.
- **Fiche technique** : les jours comptent les feuilles de jours et les événements datés.

Nouveaux rôles de feuille, qui s’ajoutent à « jours » :

| Rôle | Faces | Fonctionnement |
| --- | --- | --- |
| Feuille de référence | 2 ou 4 | Ne se joue pas, se consulte à tout moment (règles du séjour, carte, index des lieux, calendrier, nuits). Pas de règle recto puis verso. |
| Feuille de lieu | 2 | Le recto se lit à la première visite, le verso aux visites suivantes. L’ordre des lieux n’est pas imposé. Peut être verrouillée par une condition. |
| Feuille d’événement | 2 | Rattachée à un jour du calendrier : recto lu ce jour-là avant la première visite, verso lu le lendemain matin. |
| Feuille de retour | 4 | Appartient à une expédition mais se joue dans le hub. Elle dit quels échos du hub cocher et quelles feuilles de lieu remplacer. Numérotation de ses étapes à part (R1, R2…). |
| Feuille de remplacement | 2 | Appartient à une expédition et remplace la feuille d’un lieu du hub : l’auteur choisit le lieu et, s’il le veut, une condition (issue d’un écho). Sans condition, le remplacement a lieu à chaque retour. Elle garde le numéro et le nom du lieu. Le recto se lit à la première visite après le remplacement, le verso aux suivantes. Elle peut réagir aux échos. Numérotation de ses étapes à part, comme celles du retour. |

La consigne de remplacement est générée sur la feuille de retour : « Si la crypte est ouverte, remplace la feuille du Lieu 4 ».

L’arborescence d’un hub regroupe les feuilles par rôle (Référence, Lieux, Événements) plutôt que dans un ordre unique. Les lieux et les événements gardent leur numéro de lieu ou leur jour, affiché dans l’arborescence.

## Nouvelles données

Ces types s’ajoutent aux données du pack. Comme les autres, on les déclare une fois et les composants y renvoient.

| Type | Ce qu’on déclare | Utilisé par |
| --- | --- | --- |
| Lieu | Numéro, nom, symbole de défaite, condition d’accès facultative (« dès le jour 4 », « après E2 ») | Feuille de lieu, En-tête de lieu, Index des lieux, Feuille de remplacement, Mention de verrou |
| Événement | Jour, nom, feuille, effet résumé | Feuille d’événement, Calendrier |
| Ennemi | Nom, PV, attaque, table d’intention, préparation | Bloc ennemi par renvoi : une modification de l’ennemi se reporte dans tous les blocs qui le citent |
| Expédition liée (hub) | Pack visé, jour de déblocage, récompense affichée | Calendrier, Choix d’expédition |

Trois types existants changent :

- **Encart de défaite :** symbole libre, choisi dans une liste élargie (● ◆ ▲ ■ ◌ ✕ ◐ et autres) ou saisi.
- **Écho :** une issue peut être cochée ou changée par un autre pack de la campagne (voir Échos, réactions et remplacements).
- **Ressource :** une case « partagée avec les expéditions » (voir Campagne).

## Nouveaux composants

Neuf composants entrent au catalogue, qui passe de 41 à 50. Leur rendu de référence est celui des pages correspondantes du prototype.

| Composant | Affichage fixe | Paramètres saisis | Exemple dans le prototype |
| --- | --- | --- | --- |
| En-tête de lieu | Ligne couleur accent : « Lieu N · première visite » ou « visites courantes », badge de défaite | Lieu (donnée), recto ou verso déduit de la face | « Lieu 1 · première visite · 0 PV : encart ● » |
| Index des lieux | Une ligne par lieu : case « visité », numéro et nom, condition d’accès, renvois Recto et Verso | Lieux listés (par défaut tous) | Feuille 0, face 3 |
| Créneaux du jour | Titre, cases nommées, consigne de remise à zéro | Noms des créneaux, consigne | « Visites du jour : Matin, Après-midi » |
| Calendrier | Tableau Jour · À lire avant la première visite · Effet ; la feuille est un renvoi | Lignes générées depuis les événements, jours libres compris | Feuille 0, face 4 |
| Table de paliers | Tableau à deux colonnes : palier en gras, effet | Valeur suivie (compteur ou piste), paliers (plage, effet) | Éveil de l’aïeul → PV d’Aymar ; otages ramenés → arrivée au port. La valeur suivie appartient au pack |
| Choix d’expédition | Liste numérotée d’étapes ; la première propose les expéditions en renvois ; consigne de repli | Expéditions proposées (données), texte de chaque étape, repli si aucun pack | Chemise de Salicorne, face 3 |
| Liste numérotée | Liste 1, 2, 3, début de chaque élément en gras facultatif | Éléments (amorce en gras, texte) | « Choisis ton expédition », « Fais ton sac » |
| Renvoi vers une face | Bouton dans la version web ; « → Feuille 7, recto » à l’impression | Cible : face, feuille ou pack ; libellé facultatif | « Retour à la carte », « Partir pour la crypte des Varlet » |
| Mention de verrou | Bandeau grisé encadré en tête de face | Condition d’accès (reprise du lieu par défaut) | « Verrouillée tant que la feuille E2 n’est pas lue » |

## Évolutions des composants existants

Six composants gagnent des paramètres. Leurs paramètres actuels gardent le même sens, et les nouveaux ont une valeur par défaut qui reproduit l’affichage d’aujourd’hui.

| Composant | Évolution | Pour |
| --- | --- | --- |
| Bloc ennemi | Nombre d’ennemis : une piste de PV par ennemi et la mention « une intention par ennemi debout » ; nombre variable sous condition (« 2, ou 3 avec Camp alerté ») | Bandits, deux Salés |
| Bloc ennemi | Renvoi vers un ennemi déclaré dans les données, au lieu d’une copie ; la bibliothèque actuelle devient la source de ces ennemis | « Salé errant : même carte qu’au jour 2 » |
| Bloc ennemi | Ennemi appelé en cours de combat : piste annexe avec ses propres PV | Salé relevé par Aymar (4 PV) |
| Boutique | Colonne « Effet » facultative ; note de prix variable liée à un écho ou à un événement (« +1 or si…, −1 or le jour de la foire ») ; articles reliés aux ressources, qui génèrent leurs effets | Marché du sel |
| Boutique | Variante « services » : prix, effet et limite d’usage (par visite, par jour, par séjour) | Soins, étude, entraînement |
| Encart de défaite | Symbole libre (voir Nouvelles données) | ◌ ✕ ◐ des expéditions |
| Encart de règles | Autorisé sur la face défaite et sur les feuilles de référence | Brume, Salés, Éveil, séjour à Salicorne |
| Mot-clé et Renvoi d’écho | Cible possible dans un autre pack de la campagne, avec le pack d’origine affiché | « Contact au port (Salicorne) » |

La **Liste de nuit** convient déjà : le choix du logement passe par des lignes « l’un ou l’autre ». Seul ajout : un sous-titre libre au-dessus du groupe (« Où dors-tu ? »), en plus du sous-titre de quête.

## Emplacements des nouveaux composants

Les règles d’emplacement actuelles restent valables ; ce tableau ajoute les nouvelles surfaces et les nouveaux composants.

| Surface | Composants autorisés |
| --- | --- |
| Feuille de référence | Titre de page, Chapeau, Mention de face, Illustration, Paragraphe, Encart de règles, Index des lieux, Créneaux du jour, Calendrier, Bandeau de fin, Liste de nuit (plusieurs nuits par face) |
| Feuille de lieu ou de remplacement, recto | En-tête de lieu, Mention de verrou, Titre de page, Étape, Bloc ennemi, Consigne de tourne, Renvoi vers une face |
| Feuille de lieu ou de remplacement, verso | En-tête de lieu, Titre de page, Liste, Boutique (y compris services), Paragraphe, Renvoi vers une face |
| Feuille d’événement | Les composants d’une face de jour, plus Renvoi vers une face |
| Feuille de retour | Les composants d’une face de jour, plus Table de paliers et Renvoi vers une face |
| Chemise de hub, face 3 | Mention de face, Titre de page, Choix d’expédition, Liste numérotée |
| Chemise, défaite (tous types) | Composants actuels, plus Encart de règles |
| Chemise, dos (hub) | Composants actuels |
| Étape (conteneur) | Enfants actuels, plus Table de paliers, Liste numérotée et Renvoi vers une face |

Le Bloc ennemi garde sa règle actuelle : il se place sur une face ou dans une étape.

## Outils

Les outils existants doivent comprendre un hub, qui ne se lit pas dans l’ordre, et les liens entre packs.

**Contrôles** — nouveaux cas, en plus des actuels :

| Contrôle | Niveau |
| --- | --- |
| Une référence vise un pack, un repère ou un écho absent de la campagne | Erreur si le pack est dans la campagne, avertissement s’il n’est pas ouvert |
| Un renvoi vers une face vise une face supprimée | Erreur |
| Un lieu verrouillé n’a aucun événement ni effet qui le déverrouille | Erreur |
| Un événement n’a pas de jour, ou deux événements ont le même jour | Erreur |
| Une expédition liée n’a pas de feuille de retour | Avertissement |
| Un écho du hub est coché par une expédition mais lu nulle part | Avertissement |
| Une feuille de remplacement ne vise aucun lieu, ou vise un lieu supprimé | Erreur |
| Une feuille de remplacement vise un lieu dont le hub n’est pas ouvert | Avertissement |
| Deux expéditions de la campagne remplacent le même lieu | Avertissement |
| Une ressource partagée est consommée dans une expédition sans être obtenable dans le hub | Avertissement |

**Carte des étapes** — pour un hub, une colonne par lieu (recto, verso) et par événement, groupées par rôle plutôt que par jour. Les lignes d’une expédition peuvent afficher les repères du hub qu’elle requiert.

**Graphe des repères** — un mode « campagne » affiche les flèches entre packs (repère obtenu dans le hub, requis dans une expédition).

**Équilibrage** — pour un hub, la simulation tire des visites au hasard parmi les lieux ouverts (deux par jour, une le jour 1) au lieu de suivre un ordre. Un combat n’y est joué que si l’option choisie y mène. Une simulation de campagne enchaîne hub, expédition 1, retour, expédition 2 et retour, dans les deux ordres. Elle montre l’écart de difficulté entre les deux ordres, que rien ne compense automatiquement.

**Mode test** — navigation par l’index des lieux et les renvois, créneaux du jour, lieux verrouillés grisés jusqu’à leur déblocage, passage d’un pack à l’autre par le choix d’expédition en gardant le rabat personnage, les échos et les ressources partagées. Un lieu remplacé ouvre sa nouvelle feuille.

**Exports** — export imprimable par pack (inchangé) ; export web jouable de toute la campagne, avec un sélecteur de pack comme dans le prototype.

## Rétrocompatibilité

Un fichier de pack créé avec la version actuelle doit s’ouvrir sans action de l’auteur.

- Le format du pack porte un **numéro de version de schéma**. À l’ouverture, une migration automatique passe un ancien pack au nouveau schéma et le signale une fois.
- Un pack sans type devient **linéaire**. Ses feuilles gardent leur rôle actuel ; s’il contient sa propre feuille de création, elle est gardée et signalée, et l’éditeur propose de la ranger dans le jeu.
- Les ennemis copiés depuis la bibliothèque restent des copies ; l’éditeur propose de les convertir en renvois quand il trouve un ennemi de même nom.
- Les symboles de défaite actuels restent valides tels quels.
- **États du hub (lot 11) :** ils deviennent des échos, avec leurs renvois et leurs effets. Leur issue de départ est retirée, puisque rien de coché la remplace ; si un texte, un effet ou une condition la cite, elle est gardée et signalée à l’auteur.
- **Ordre libre (lot 11) :** un texte déjà saisi devient une règle ordinaire de la face défaite, pour ne rien perdre, et il est signalé à l’auteur.
- **Encarts de lieu modifié (lot 11) :** ceux d’un ancien pack restent affichés et supprimables, mais le composant n’est plus proposé. L’éditeur les signale : leur texte est à déplacer à la main dans les feuilles de lieu du hub ou dans une feuille de remplacement.
- Un pack ouvert seul, hors campagne, reste entièrement éditable ; seules ses références vers d’autres packs sont signalées.

## Accord avec le prototype

`docs/prototype/campagne.html` a été mis à jour le 24 décembre 2026 : ses textes et l’ordre de ses pages sont ceux que produit l’éditeur, lot 11 compris (états du hub devenus des échos, réactions sur les feuilles de lieu, « ordre libre » et avantages de la seconde expédition retirés). Les tests comparent les deux ; quand l’un change volontairement, l’autre change dans la même PR. Seule la présentation diffère (voir le premier cahier des charges).

## Univers

Décidé le 24 décembre 2026 : le joueur a un personnage par univers. Le reste de cette section est développé (lot 12), à confirmer après l’essai papier.

Un **univers** regroupe les packs qui partagent un même personnage. Creuxval, Salicorne, le Gué-Noir et les Varlet forment le premier.

L’univers est le fichier du jeu actuel (`jeu.json`), étendu. Il contient déjà le rabat personnage, la feuille de création, la bibliothèque de modèles et les échos publiés. S’y ajoutent :

- **Un nom**, pour distinguer les univers dans l’éditeur.
- **Les éléments du joueur** : caractéristiques, jauges, ressources et cases de la fiche, aujourd’hui fixés dans le code (Force, Agilité, Esprit, or, rations, torches…). L’auteur les déclare et compose sa fiche ; les tests, les effets, la carte des étapes et l’équilibrage lisent cette liste. Voir `cahier-des-charges-fiche-joueur.md`.
- **Les mots imprimés par l’éditeur** qui supposent un décor, comme « ville » sur une feuille de retour.
- **L’apparence** : couleurs, et une police à choisir parmi celles que fournit l’éditeur.
- **Les lignes de nuit** qu’un nouveau pack reçoit au départ.

Le **jet** ne change pas d’un univers à l’autre : 2d6 + un bonus contre un seuil. La fiche, elle, peut changer : PV et fatigue sont des jauges de l’univers de Creuxval, qu’un autre univers remplace par les siennes.

Un pack existant appartient à l’univers de Creuxval et doit s’ouvrir, s’afficher et s’exporter exactement comme aujourd’hui. Une exception : sur le rabat personnage, les caractéristiques deviennent des blocs de quatre cases, et la feuille de création suit.

## Lots

Les lots 6 à 10 sont décrits tels qu’ils ont été définis ; le lot 11 en remplace les états du hub, l’Encart de lieu modifié et le réglage « ordre libre ». Les lots poursuivent la numérotation du premier cahier des charges, à partir de 6. Chacun se termine par une reproduction à l’identique d’une partie des nouveaux packs du prototype.

| Lot | Contenu | Terminé quand | Dépend de |
| --- | --- | --- | --- |
| 6 · Campagne | Version de schéma et migration, dossier de campagne, passage d’un pack à l’autre, dépendances, références entre packs, ressources partagées, réglage « ordre libre » | Creuxval s’ouvre inchangé, et un hub vide de la même campagne affiche « Creuxval : méfiant (Le chant sous Creuxval) » comme référence vérifiée | — |
| 7 · Types et gabarits | Type de pack, quatre nouveaux rôles de feuille, chemise de hub, données Lieu, Événement, État du hub, Ennemi, Expédition liée, symboles libres | L’arborescence et la chemise de Salicorne sont reproduites | Lot 6 |
| 8 · Composants du hub | En-tête de lieu, Index des lieux, Créneaux du jour, Calendrier, Choix d’expédition, Liste numérotée, Renvoi vers une face, Mention de verrou ; Boutique étendue, Encart de règles sur défaite et référence, Ligne d’écho « état », sous-titre de nuit | Salicorne est reproduit en entier | Lot 7 |
| 9 · Expéditions et retours | Bloc ennemi étendu (groupe, renvoi, appel), Table de paliers, Encart de lieu modifié, feuilles de retour | Le Gué-Noir et les Varlet sont reproduits, retours compris | Lot 7 (peut avancer en parallèle du lot 8) |
| 10 · Outils de campagne | Nouveaux contrôles, carte des étapes d’un hub, graphe de campagne, équilibrage hub et campagne, mode test de campagne, export web de campagne | L’export web de la campagne se joue comme le prototype, et ses contrôles ne signalent aucune erreur | Lots 8 et 9 |
| 11 · Échos et remplacements | États du hub fondus dans les échos, feuille de remplacement, retrait de l’Encart de lieu modifié et de l’ordre libre, migration, contrôles et mode test ; Salicorne, le Gué-Noir et les Varlet réécrits selon ces règles | Les trois packs sont reproduits à l’identique, un ancien pack s’ouvre sans perte, et les contrôles de la campagne ne signalent aucune erreur | Lot 10 |
| 12 · Univers | Éléments du joueur, groupes et emplacements, puis reste de l’univers (nom, mots, apparence, lignes de nuit, choix de l’univers à la création d’un pack) | Découpé en 12a, 12b et 12c : voir `cahier-des-charges-fiche-joueur.md` | Essai papier du Jour 1 de Creuxval |
| 13 · Créer et gérer ses univers | Fiche vide, textes à adapter, page témoin, apparence enrichie, page des univers | Découpé en 13a, 13b et 13c : voir `cahier-des-charges-univers.md` | Lot 12 |

## Questions ouvertes

- [ ] La campagne est-elle un dossier unique contenant tous les packs, ou chaque pack reste-t-il un dossier indépendant que la campagne référence ?
- [ ] La feuille de retour se range-t-elle dans l’expédition (c’est elle qui la vend) ou s’affiche-t-elle aussi dans l’arborescence du hub ?
- [ ] Comment numéroter les étapes d’un hub : numérotation continue sur tous les lieux et événements (comme le prototype), ou par lieu ?
- [ ] Les versions deviennent urgentes : si on corrige Salicorne après publication, que deviennent les références des expéditions déjà publiées ?
- [ ] Le format de la chemise est toujours à trancher, et la chemise de hub reste ouverte pendant les expéditions : faut-il un format différent ?
- [x] Univers : le nombre de caractéristiques est-il fixe (trois) ou libre ? Libre : l’auteur déclare les éléments du joueur (décidé le 26 décembre 2026).
- [x] Univers : les PV et la fatigue peuvent-ils changer de nom (« Oxygène » au lieu de « Fatigue ») en gardant leurs règles ? Oui : ce sont des jauges déclarées par l’auteur (décidé le 26 décembre 2026).
- [ ] Univers : un univers par campagne, ou plusieurs campagnes dans le même univers ? Proposition, suivie par l’éditeur en attendant : une campagne n’a qu’un univers, et plusieurs campagnes peuvent partager le même.
- [ ] Le prochain hub de la campagne (« une caravane vers le nord ») : un hub peut-il dépendre d’un autre hub, et faut-il le prévoir dès le lot 6 ?
