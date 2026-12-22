# Éditeur de packs — évolutions hub et expéditions

Version du 19 décembre 2026.

L’éditeur actuel produit des packs linéaires comme Creuxval. Ces évolutions lui permettent de produire aussi les trois nouveaux packs du prototype : le hub de Salicorne et les expéditions du Gué-Noir et des Varlet, reliés en une campagne.

## Principes et test de réception

Les évolutions s’ajoutent à l’éditeur sans rien retirer : un pack linéaire existant doit s’ouvrir, s’afficher et s’exporter exactement comme aujourd’hui.

- **Référence :** le prototype Creuxval, avec ses trois nouveaux packs, reste la référence visuelle et le test de réception. Chaque lot se termine quand l’éditeur reproduit une partie de plus de ces packs à l’identique.
- **Définition d’un composant inchangée :** un bloc qu’on place et dont l’affichage ne varie jamais ; l’auteur ne saisit que ses paramètres.
- **Règles d’architecture inchangées :** dimensions en configuration, unités d’impression, export derrière une interface unique, contenu séparé de la charte.
- **Plateforme inchangée :** application web statique sur GitHub Pages, un seul utilisateur, fichiers sur la machine de l’auteur ou, s’il le choisit, dans son dépôt GitHub privé.

## Campagne et liens entre packs

Les nouveaux packs se renvoient les uns aux autres : l’éditeur doit passer d’« un pack à la fois » à une campagne qui en regroupe plusieurs.

- **Campagne :** un dossier qui contient le fichier du jeu actuel (rabat personnage commun, bibliothèque) et un sous-dossier par pack. L’arborescence affiche la campagne en haut, puis ses packs ; on passe d’un pack à l’autre sans fermer l’éditeur.
- **Ouvrir un pack seul** reste possible : ses références vers d’autres packs s’affichent alors comme « pack absent » sans bloquer l’édition.
- **Dépendances :** une expédition déclare le hub dont elle part. Le hub déclare ses expéditions, avec le jour qui les débloque.
- **Références entre packs :** un Mot-clé, un Renvoi d’écho, une ligne d’effet ou une condition peuvent viser un repère, un écho, un état ou une ressource d’un autre pack de la campagne. L’affichage ajoute le titre court du pack d’origine : « Contact au port (Salicorne) ».
- **Ressources partagées :** une ressource du hub peut être marquée « partagée ». Elle apparaît alors dans les rabats quêtes des expéditions qui en dépendent, avec la même valeur (exemple : le sel béni).
- **Ordre libre :** un réglage de l’expédition dit ce qui change quand elle est jouée en second, par exemple « chaque ennemi a +2 PV ». Le texte est repris automatiquement sur la face défaite et dans les blocs ennemis concernés.
- **Renommage :** un renommage dans un pack se reporte dans tous les packs ouverts de la campagne qui y renvoient.

## Types de pack et gabarits

Chaque pack porte un type, choisi à sa création et modifiable dans la fiche du pack. Le type décide des rôles de feuille proposés et du rôle de la face 3 de la chemise.

| Type | Exemple | Feuilles proposées | Face 3 de la chemise |
| --- | --- | --- | --- |
| Linéaire | Creuxval | Création, jours | Bilan (inchangé) |
| Hub | Salicorne | Référence, lieux, événements datés (l’arrivée est l’événement du jour 1) | Départ : choix de l’expédition, la chemise reste ouverte |
| Expédition | Gué-Noir, Varlet | Jours, retour | Bilan, puis renvoi vers la feuille de retour |

Nouveaux rôles de feuille, qui s’ajoutent à « jours » et « création » :

| Rôle | Faces | Fonctionnement |
| --- | --- | --- |
| Feuille de référence | 2 ou 4 | Ne se joue pas, se consulte à tout moment (règles du séjour, carte, index des lieux, calendrier, nuits). Pas de règle recto puis verso. |
| Feuille de lieu | 2 | Le recto se lit à la première visite, le verso aux visites suivantes. L’ordre des lieux n’est pas imposé. Peut être verrouillée par une condition. |
| Feuille d’événement | 2 | Rattachée à un jour du calendrier : recto lu ce jour-là avant la première visite, verso lu le lendemain matin. |
| Feuille de retour | 4 | Appartient à une expédition mais se joue dans le hub. Ses encarts modifient des lieux du hub. Numérotation de ses étapes à part (R1, R2…). |

L’arborescence d’un hub regroupe les feuilles par rôle (Référence, Lieux, Événements) plutôt que dans un ordre unique. Les lieux et les événements gardent leur numéro de lieu ou leur jour, affiché dans l’arborescence.

## Nouvelles données

Ces types s’ajoutent aux données du pack. Comme les autres, on les déclare une fois et les composants y renvoient.

| Type | Ce qu’on déclare | Utilisé par |
| --- | --- | --- |
| Lieu | Numéro, nom, symbole de défaite, condition d’accès facultative (« dès le jour 4 », « après E2 ») | Feuille de lieu, En-tête de lieu, Index des lieux, Encart de lieu modifié, Mention de verrou |
| Événement | Jour, nom, feuille, effet résumé | Feuille d’événement, Calendrier |
| État du hub | Sujet, issues, issue de départ ; peut changer plusieurs fois au fil des retours | Ligne d’écho en variante « état », conditions, encarts de lieu modifié |
| Ennemi | Nom, PV, attaque, table d’intention, préparation | Bloc ennemi par renvoi : une modification de l’ennemi se reporte dans tous les blocs qui le citent |
| Expédition liée (hub) | Pack visé, jour de déblocage, récompense affichée | Calendrier, Choix d’expédition |

Deux types existants changent :

- **Encart de défaite :** symbole libre, choisi dans une liste élargie (● ◆ ▲ ■ ◌ ✕ ◐ et autres) ou saisi.
- **Ressource :** une case « partagée avec les expéditions » (voir Campagne).

## Nouveaux composants

Dix composants entrent au catalogue, qui passe de 41 à 51. Leur rendu de référence est celui des pages correspondantes du prototype.

| Composant | Affichage fixe | Paramètres saisis | Exemple dans le prototype |
| --- | --- | --- | --- |
| En-tête de lieu | Ligne couleur accent : « Lieu N · première visite » ou « visites courantes », badge de défaite | Lieu (donnée), recto ou verso déduit de la face | « Lieu 1 · première visite · 0 PV : encart ● » |
| Index des lieux | Une ligne par lieu : case « visité », numéro et nom, condition d’accès, renvois Recto et Verso | Lieux listés (par défaut tous) | Feuille 0, face 3 |
| Créneaux du jour | Titre, cases nommées, consigne de remise à zéro | Noms des créneaux, consigne | « Visites du jour : Matin, Après-midi » |
| Calendrier | Tableau Jour · À lire avant la première visite · Effet ; la feuille est un renvoi | Lignes générées depuis les événements, jours libres compris | Feuille 0, face 4 |
| Table de paliers | Tableau à deux colonnes : palier en gras, effet | Valeur suivie (compteur ou piste), paliers (plage, effet) | Éveil de l’aïeul → PV d’Aymar ; otages ramenés → arrivée au port |
| Encart de lieu modifié | Encart titré « Les lieux qui ont changé », une entrée par lieu avec son nom en gras | Entrées (lieu visé, condition, texte) | Retour à Salicorne, faces 2–3 |
| Choix d’expédition | Liste numérotée d’étapes ; la première propose les expéditions en renvois ; consigne de repli | Expéditions proposées (données), texte de chaque étape, repli si aucun pack | Chemise de Salicorne, face 3 |
| Liste numérotée | Liste 1, 2, 3, début de chaque élément en gras facultatif | Éléments (amorce en gras, texte) | « Choisis ton expédition », « Fais ton sac » |
| Renvoi vers une face | Bouton dans la version web ; « → Feuille 7, recto » à l’impression | Cible : face, feuille ou pack ; libellé facultatif | « Retour à la carte », « Partir pour la crypte des Varlet » |
| Mention de verrou | Bandeau grisé encadré en tête de face | Condition d’accès (reprise du lieu par défaut) | « Verrouillée tant que la feuille E2 n’est pas lue » |

## Évolutions des composants existants

Sept composants gagnent des paramètres. Leurs paramètres actuels gardent le même sens, et les nouveaux ont une valeur par défaut qui reproduit l’affichage d’aujourd’hui.

| Composant | Évolution | Pour |
| --- | --- | --- |
| Bloc ennemi | Nombre d’ennemis : une piste de PV par ennemi et la mention « une intention par ennemi debout » ; nombre variable sous condition (« 2, ou 3 avec Camp alerté ») | Bandits, deux Salés |
| Bloc ennemi | Renvoi vers un ennemi déclaré dans les données, au lieu d’une copie ; la bibliothèque actuelle devient la source de ces ennemis | « Salé errant : même carte qu’au jour 2 » |
| Bloc ennemi | Ennemi appelé en cours de combat : piste annexe avec ses propres PV | Salé relevé par Aymar (4 PV) |
| Boutique | Colonne « Effet » facultative ; note de prix variable liée à un état ou à un événement (« +1 or si…, −1 or le jour de la foire ») ; articles reliés aux ressources, qui génèrent leurs effets | Marché du sel |
| Boutique | Variante « services » : prix, effet et limite d’usage (par visite, par jour, par séjour) | Soins, étude, entraînement |
| Encart de défaite | Symbole libre (voir Nouvelles données) | ◌ ✕ ◐ des expéditions |
| Encart de règles | Autorisé sur la face défaite et sur les feuilles de référence | Brume, Salés, Éveil, séjour à Salicorne |
| Ligne d’écho | Variante « état du hub », sous un titre « Coché au fil des retours » | État de la ville au dos de la chemise de Salicorne |
| Mot-clé et Renvoi d’écho | Cible possible dans un autre pack de la campagne, avec le pack d’origine affiché | « Contact au port (Salicorne) » |

La **Liste de nuit** convient déjà : le choix du logement passe par des lignes « l’un ou l’autre ». Seul ajout : un sous-titre libre au-dessus du groupe (« Où dors-tu ? »), en plus du sous-titre de quête.

## Emplacements des nouveaux composants

Les règles d’emplacement actuelles restent valables ; ce tableau ajoute les nouvelles surfaces et les nouveaux composants.

| Surface | Composants autorisés |
| --- | --- |
| Feuille de référence | Titre de page, Chapeau, Mention de face, Illustration, Paragraphe, Encart de règles, Index des lieux, Créneaux du jour, Calendrier, Bandeau de fin, Liste de nuit (plusieurs nuits par face) |
| Feuille de lieu, recto | En-tête de lieu, Mention de verrou, Titre de page, Étape, Bloc ennemi, Consigne de tourne, Renvoi vers une face |
| Feuille de lieu, verso | En-tête de lieu, Titre de page, Liste, Boutique (y compris services), Paragraphe, Renvoi vers une face |
| Feuille d’événement | Les composants d’une face de jour, plus Renvoi vers une face |
| Feuille de retour | Les composants d’une face de jour, plus Encart de lieu modifié, Table de paliers et Renvoi vers une face |
| Chemise de hub, face 3 | Mention de face, Titre de page, Choix d’expédition, Liste numérotée |
| Chemise, défaite (tous types) | Composants actuels, plus Encart de règles |
| Chemise, dos (hub) | Composants actuels ; la Ligne d’écho y accepte la variante « état » |
| Étape (conteneur) | Enfants actuels, plus Table de paliers, Liste numérotée et Renvoi vers une face |

Le Bloc ennemi garde sa règle actuelle : il se place sur une face ou dans une étape.

## Outils

Les outils existants doivent comprendre un hub, qui ne se lit pas dans l’ordre, et les liens entre packs.

**Contrôles** — nouveaux cas, en plus des actuels :

| Contrôle | Niveau |
| --- | --- |
| Une référence vise un pack, un repère, un écho ou un état absent de la campagne | Erreur si le pack est dans la campagne, avertissement s’il n’est pas ouvert |
| Un renvoi vers une face vise une face supprimée | Erreur |
| Un lieu verrouillé n’a aucun événement ni effet qui le déverrouille | Erreur |
| Un événement n’a pas de jour, ou deux événements ont le même jour | Erreur |
| Une expédition liée n’a pas de feuille de retour | Avertissement |
| Un état du hub est modifié par un retour mais lu nulle part | Avertissement |
| Une ressource partagée est consommée dans une expédition sans être obtenable dans le hub | Avertissement |

**Carte des étapes** — pour un hub, une colonne par lieu (recto, verso) et par événement, groupées par rôle plutôt que par jour. Les lignes d’une expédition peuvent afficher les repères du hub qu’elle requiert.

**Graphe des repères** — un mode « campagne » affiche les flèches entre packs (repère obtenu dans le hub, requis dans une expédition).

**Équilibrage** — pour un hub, la simulation tire des visites au hasard parmi les lieux ouverts (deux par jour, une le jour 1) au lieu de suivre un ordre. Une simulation de campagne enchaîne hub, expédition 1, retour, expédition 2 et retour, dans les deux ordres.

**Mode test** — navigation par l’index des lieux et les renvois, créneaux du jour, lieux verrouillés grisés jusqu’à leur déblocage, passage d’un pack à l’autre par le choix d’expédition en gardant le rabat personnage et les ressources partagées.

**Exports** — export imprimable par pack (inchangé) ; export web jouable de toute la campagne, avec un sélecteur de pack comme dans le prototype.

## Rétrocompatibilité

Un fichier de pack créé avec la version actuelle doit s’ouvrir sans action de l’auteur.

- Le format du pack porte un **numéro de version de schéma**. À l’ouverture, une migration automatique passe un ancien pack au nouveau schéma et le signale une fois.
- Un pack sans type devient **linéaire**. Ses feuilles gardent leur rôle actuel.
- Les ennemis copiés depuis la bibliothèque restent des copies ; l’éditeur propose de les convertir en renvois quand il trouve un ennemi de même nom.
- Les symboles de défaite actuels restent valides tels quels.
- Un pack ouvert seul, hors campagne, reste entièrement éditable ; seules ses références vers d’autres packs sont signalées.

## Lots

Les lots poursuivent la numérotation du premier cahier des charges, à partir de 6. Chacun se termine par une reproduction à l’identique d’une partie des nouveaux packs du prototype.

| Lot | Contenu | Terminé quand | Dépend de |
| --- | --- | --- | --- |
| 6 · Campagne | Version de schéma et migration, dossier de campagne, passage d’un pack à l’autre, dépendances, références entre packs, ressources partagées, réglage « ordre libre » | Creuxval s’ouvre inchangé, et un hub vide de la même campagne affiche « Creuxval : méfiant (Le chant sous Creuxval) » comme référence vérifiée | — |
| 7 · Types et gabarits | Type de pack, quatre nouveaux rôles de feuille, chemise de hub, données Lieu, Événement, État du hub, Ennemi, Expédition liée, symboles libres | L’arborescence et la chemise de Salicorne sont reproduites | Lot 6 |
| 8 · Composants du hub | En-tête de lieu, Index des lieux, Créneaux du jour, Calendrier, Choix d’expédition, Liste numérotée, Renvoi vers une face, Mention de verrou ; Boutique étendue, Encart de règles sur défaite et référence, Ligne d’écho « état », sous-titre de nuit | Salicorne est reproduit en entier | Lot 7 |
| 9 · Expéditions et retours | Bloc ennemi étendu (groupe, renvoi, appel), Table de paliers, Encart de lieu modifié, feuilles de retour | Le Gué-Noir et les Varlet sont reproduits, retours compris | Lot 7 (peut avancer en parallèle du lot 8) |
| 10 · Outils de campagne | Nouveaux contrôles, carte des étapes d’un hub, graphe de campagne, équilibrage hub et campagne, mode test de campagne, export web de campagne | L’export web de la campagne se joue comme le prototype, et ses contrôles ne signalent aucune erreur | Lots 8 et 9 |

## Questions ouvertes

- [ ] La campagne est-elle un dossier unique contenant tous les packs, ou chaque pack reste-t-il un dossier indépendant que la campagne référence ?
- [ ] La feuille de retour se range-t-elle dans l’expédition (c’est elle qui la vend) ou s’affiche-t-elle aussi dans l’arborescence du hub ?
- [ ] Comment numéroter les étapes d’un hub : numérotation continue sur tous les lieux et événements (comme le prototype), ou par lieu ?
- [ ] Les versions deviennent urgentes : si on corrige Salicorne après publication, que deviennent les références des expéditions déjà publiées ?
- [ ] Le format de la chemise est toujours à trancher, et la chemise de hub reste ouverte pendant les expéditions : faut-il un format différent ?
- [ ] Le prochain hub de la campagne (« une caravane vers le nord ») : un hub peut-il dépendre d’un autre hub, et faut-il le prévoir dès le lot 6 ?
