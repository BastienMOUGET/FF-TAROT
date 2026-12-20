# PABB90 — Roadmap & versions

> Refonte from-scratch d'un ancien logiciel ASP de gestion de tournois de
> tarot. Stack actuelle : Amalgame/Mosaic + MariaDB + Socket.IO côté back ;
> Angular 21 + Material côté front. Les sections plus bas sont l'historique
> des versions, conservé tel qu'il a été écrit.

---

## ✅ v3.0.47 — « Mes résultats » sur le téléphone des joueurs, code d'un Challenge modifiable, plus de « Nouvelle équipe » dans Joueurs présents *(livré, 2026-12-21)*

**Aucune migration** : base identique à la v3.0.46. Le serveur gagne une
route publique en lecture (`GET /api/resultats/soiree`). Installation
par-dessus la précédente, sans perte de données. Testé localement par le club
avant livraison.

### « Joueurs présents » : plus de section « Nouvelle équipe »

Retour du 2026-12-20 : sous la liste des joueurs d'un tournoi (Challenge ou
Tournoi simple → Joueurs), la carte « Nouvelle équipe (Libre par 3 ou 4) »
et la liste « Équipes inscrites » subsistaient. C'était l'inscription manuelle
des tables d'avant le tirage au sort. Elle prêtait à confusion avec les
« Tournois par équipes » du menu, qui ont leur propre page. Retirées de
`teams.page.ts`, ainsi que le formulaire associé. Restent sur la page : le
pointage, le tirage au sort, « Remplacer un joueur », « Retirer un joueur du
placement », « Refaire les tables » et le Relais. Aucun changement côté
serveur, aucune migration.

Vérifié : nouveau parcours `e2e-sans-equipes` (section absente avant et après
tirage, 7 joueurs → 4 + 3, 2 manches générées, refaire les tables). Les 16
autres parcours de bout en bout qui touchent au pointage et aux tournois
restent verts. Captures avant/après identiques hors section retirée.

### Modifier aussi le code d'un Challenge

Demande du 2026-12-20, après le renommage livré en v3.0.45. Le bouton devient
« Modifier le nom et le code » : deux champs, Code (20 caractères au plus) et
Nom, dans l'en-tête de la page du Challenge (administrateur, même clôturé).
Le serveur acceptait déjà le code dans la mise à jour, et la base le garde
unique. Un code déjà pris est refusé avec le message « Le code « X » est déjà
utilisé par un autre Challenge » au lieu de « Doublon ». Un code vide est
refusé, les espaces superflus sont retirés. Tournois, manches et classements
sont rattachés au Challenge par son identifiant interne : changer le code ne
touche à aucun résultat. Notice mise à jour. Aucun changement côté serveur,
aucune migration.

Vérifié : `e2e-renommer` étendu (20 contrôles : code prérempli, vide refusé,
code pris refusé, code seul, nom et code ensemble, tournois conservés et
affichant le nouveau code, Challenge clôturé). Les 16 autres parcours restent
verts.

### « Mes résultats » : chaque joueur suit ses résultats sur son téléphone

Demande du 2026-12-20. Un 4e QR code sur l'affichette (« Consultez vos
résultats ») ouvre
`/resultats`, sans compte. Le joueur tape le début de son nom, de son prénom
ou son numéro de licence (accents et majuscules ignorés), parmi les joueurs
de la soirée seulement, et touche son nom ; le téléphone le retient
(« Ce n'est pas moi » pour changer). Il voit :

- à chaque manche : sa table, son siège, ses points et sa place
  (« 6e / 8 »), marqués * et « provisoires » tant que la table n'est pas
  confirmée au PC, « à saisir » sinon ;
- son total de la soirée et sa place au tournoi ;
- pour un Challenge : ses points Challenge, sa place et ses tournois joués,
  avec la mention que le tournoi du soir y entrera une fois terminé (le
  Challenge ne compte que les tournois terminés) ;
- sur demande, les classements complets du tournoi et du Challenge, sa ligne
  en évidence.

La page s'actualise chaque minute (page visible) et par « Actualiser ».

Serveur : un module `player-results` et une route publique en lecture,
`GET /api/resultats/soiree` : le dernier tournoi créé dont le tirage est
fait (hors classement importé) et ses joueurs, sans les Relais. Les
résultats viennent des classements déjà publics (`ranking-detail`,
`rounds/:id/ranking`, `challenge-ranking`) : ce sont exactement les chiffres
du PC. Aucune migration. Notice : paragraphe « Mes résultats », avec la limite
de 8 appareils du point d'accès mobile de Windows (les téléphones des joueurs
s'ajoutent à ceux des tables : au-delà, un routeur Wi-Fi).

Affichette (retours du 2026-12-21) :
- titre « Saisie sur téléphones et Vos résultats » ;
- les QR codes de vérification et des résultats ont la taille de celui du
  Wi-Fi ;
- plus d'espace entre les étapes 1 et 2 ;
- espaces insécables dans les guillemets (« » » ne passe plus seul à la
  ligne) ;
- un peu d'air au-dessus du titre à l'impression.

Elle tient toujours sur une page A4 portrait.

Vérifié : nouveau parcours `e2e-mes-resultats` (27 contrôles : API sans
compte, recherche par nom, prénom sans accent, licence, inconnu ; manches,
total et places comparés aux classements du PC ; Challenge ; classements
complets ; mémorisation ; « Ce n'est pas moi » ; table provisoire puis
confirmée ; affichette à 4 étapes sur une page A4). `e2e-wifi` mis à jour
(3 QR codes sur l'affichette). Les 21 autres parcours restent verts.

## ✅ v3.0.46 — Téléphone : 6e donne transmise, QR codes entiers à l'impression, « fait de / chuté de » sans les bouts, Tarot Plus *(livré, 2026-12-17)*

**Aucune migration** : interface seule (serveur et base identiques à la
v3.0.45). Installation par-dessus la précédente, sans perte de données.
Vérifié avant livraison : 39 tests unitaires et 20 parcours de bout en bout,
tous verts.

### Soirée du club en v3.0.45 : 6e donne absente du PC, QR code tronqué

Retour du 2026-12-17 (saisie au téléphone sur le routeur du club,
connexion locale correcte) :

- **6e donne non transmise** malgré « Valider la table » ; saisie à la
  main au PC. Cause la plus probable : la donne était en « fait de / chuté
  de » sans les bouts, que la v3.0.45 exigeait encore — donne incomplète,
  donc ni envoyée au PC (5 donnes affichées) ni validable ; le bouton
  « Valider la table » était grisé, sans un mot. Corrigé : bouts
  facultatifs en « fait de / chuté de » (voir plus bas) ; « Valider la
  table » reste actif et, s'il manque quelque chose, l'annonce
  (« Donne 6 incomplète : … ») et rouvre la donne. Par précaution, une
  validation demandée pendant l'envoi de la dernière donne attend la fin
  de cet envoi (sinon refus « modifiée sur un autre téléphone » sur un
  réseau lent).
- **QR code tronqué à l'impression**, illisible pour certains téléphones :
  les QR codes étaient remontés au-dessus de l'en-tête (marge négative) et
  la feuille imprimée, de hauteur fixe, coupait ce qui dépassait. Marge
  négative supprimée, liseré blanc autour des QR codes ; place récupérée
  (lignes de donnes à 7,3 mm, 3 mm sous le pointillé) : 8 donnes par
  demi-page.

#### Vérifié

11 contrôles (`e2e-club-6e-donne.js`) : 6 donnes en « fait de / chuté de »
sans bouts toutes au PC puis transmises ; donne 6 incomplète → bouton
actif, message « Donne 6 incomplète », rien de transmis, donne rouverte,
puis complétée et transmise (6 donnes) ; réseau lent (1,5 s de latence) et
validation immédiate → 6 donnes transmises, aucun faux message ;
impression : tous les QR codes dans leur feuille. Test Wi-Fi (6 et 8
donnes par demi-page) : d'abord 8 px de trop sur les feuilles du bas,
corrigé, puis repassé. Tests téléphone, deux téléphones, QR de test et
connexion rejoués.

### Le marqueur s'appelle « Tarot Plus »

Choix du 2026-12-16 (proposé par l'utilisateur pour partager une séance
entre amis ou en famille). Titre de l'écran d'accueil, de l'onglet, nom
sous l'icône du téléphone (manifeste `name` / `short_name`, titre iPhone)
et descriptions : « Tarot Plus », avec le sous-titre « Le marqueur de
tarot ». Clés de stockage inchangées : parties, groupe et soirées déjà
enregistrés sont conservés. Tests marqueur, groupe, soirée et import .vcf
rejoués.

Logo choisi le 2026-12-16 parmi six propositions (dossier
`Documents\PABB90-tests\logos-tarot-plus`) : fond vert du tapis, « Tarot »
en haut, grand « + » rouge cerclé de crème. Fichiers `icon.svg`,
`icon-192.png`, `icon-512.png` et `icon-maskable-512.png` (dessin réduit à
80 % : Android peut découper l'icône en rond sans rien couper) ; couleur de
thème verte ; logo arrondi sur l'écran d'accueil de l'application. Cache du
service worker passé en v2 : un téléphone qui avait déjà l'application
reprend les nouvelles icônes (mêmes noms de fichiers). Rendus vérifiés
(iPhone, Android rond et arrondi), tests de Tarot Plus rejoués.

Correction d'affichage (vue en préparant la vidéo, 2026-12-16) : le
« Petit mot » de l'invitation s'écrivait en police à chasse fixe (les
`textarea` n'héritaient pas de la police de l'application).

### « Fait de / chuté de » : calcul sans les bouts

Retour du 2026-12-16 (essai de Tarot Plus) : preneur, contrat et « fait
de 10 » saisis, mais aucun résultat. Le calcul attendait aussi les bouts,
signalé par un petit texte gris passé inaperçu. En « fait de / chuté de »,
le résultat ne dépend pas des bouts (25 + écart, × contrat, + annonces) :
ils deviennent facultatifs (`donne.ts`, bouts de convention 3 si fait, 0
si chuté, même écart ; points du preneur laissés inconnus). Ils restent
nécessaires en « points du preneur ». Libellé « Bouts du preneur
(facultatif en « fait de / chuté de ») » ; ce qui manque pour calculer
s'affiche dans un encadré orange. Composant partagé : vaut pour Tarot
Plus et pour la saisie au téléphone de PABB90.

#### Vérifié

Test unitaire (résultat identique avec et sans les bouts pour 0 à 3
bouts, annonces comprises ; chuté sans bouts −45 ; résumé ; points du
preneur inconnus ; « chuté de 0 » refusé ; bouts toujours exigés en
« points du preneur ») : 22 tests de la donne et du barème. Saisie
reproduite : « fait de 10 » en garde → +70, avec ou sans bouts. Tests
marqueur, téléphone (22), soirée, groupe et deux téléphones rejoués.

---

## ✅ v3.0.45 — Saisie au PC sans table à 0, « Pointés ce soir », lecteur de cartes AZERTY, QR codes éloignés *(livré, 2026-12-15)*

**Aucune migration** : interface seule (serveur et base identiques à la
v3.0.44). Installation par-dessus la précédente, sans perte de données.

Livraison : la première construction (CI et Release) s'est arrêtée sur la
vérification du verrou. amalgame-crypto v0.9.0 venait de paraître ; `tls`
et `web` installent « la dernière crypto compatible » et remplaçaient la
v0.8.0 épinglée. `crypto@v0.8.0` est désormais ré-ajoutée en dernier dans
`ci.yml`, `release.yml` (dont la première entrée, v0.7.0, est alignée sur
le verrou) et `build-ci.sh`, comme net-http / tls / async. Vérifié sur le
poste : résolution de release.yml sur une copie du verrou → identique ;
serveur compilé (crypto v0.8.0 f9447d02, même binaire que la v3.0.44). Tag
v3.0.45 déplacé sur ce commit (aucun installeur n'avait été produit).

### Saisie des résultats au PC : plus de table validée à 0/0/0/0

Retour du 2026-12-10 (soirée en v3.0.44, saisie « une case par joueur ») :
des tables apparaissaient avec leurs 4 cases à 0, et le passage d'une case
à l'autre semblait ne pas marcher. Cause, reproduite : une case vide
comptait pour 0. « 0 » puis Entrée dans Nord, les autres cases vides,
donnait une somme nulle : la page proposait d'enregistrer (« 4 score(s) à
0… ») et une seconde Entrée validait la table à 0/0/0/0. Même piège après
une validation : le curseur revenait sur Nord de la table validée, et le
premier score de la table suivante, tapé là, l'écrasait et la revalidait.
Comportements anciens (retours terrain n°9 à 14), pas propres à la
v3.0.44.

- Une table (ou une donne) ne s'enregistre que si chaque joueur a son
  score, saisi ou calculé ; une case vide ne vaut plus 0.
- Après une validation par Entrée, la page passe d'elle-même à la table
  suivante non validée (la dernière reste affichée, avec le lien vers le
  classement de la manche).
- Table déjà validée, rouverte pour corriger : Entrée passe d'une case à
  l'autre sans rien enregistrer (de même, changer le preneur en mode
  donne par donne) ; « Enregistrer les corrections » enregistre. Texte
  d'aide de la page mis à jour.

#### Vérifié

Reproduction avant correction : « 0 » + Entrée + Entrée → table validée
N0 S0 E0 O0. Après (20 contrôles) : « 0 » + Entrée sans question ni
enregistrement, curseur N → S → E, bouton grisé tant qu'une case est vide,
vrais zéros (0 / 0 / 10 / −10) enregistrés après la question, passage
automatique table 1 → 2 → 3, dernière table conservée avec le lien du
classement, correction d'une table validée sans enregistrement par Entrée
puis par le bouton, mode donne par donne (6 donnes, validation, table
suivante ; preneur changé sur une table validée sans enregistrement).
Tests téléphone, équipes, v3.0.42 et scan rejoués sans écart.

### « Pointés ce soir »

Demande du 2026-12-10 (questions sur le scan des cartes). Sur « Joueurs
présents », un encadré liste les joueurs pointés dans l'ordre d'arrivée
(scan ou case cochée), numérotés, le dernier mis en évidence ; une croix
retire un joueur (décoché dans la liste). La liste complète n'a plus à
être parcourue pour vérifier qui est là avant le tirage. Gardé avec le
pointage (même ordre après rechargement), indépendant du filtre de la
liste ; disparaît après le tirage. Notice complétée (le scan ne fait que
pointer, rien n'est inscrit avant « Tirer au sort »).

#### Vérifié

10 contrôles : pas d'encadré sans pointage ; 3 scans dans l'ordre
d'arrivée (pas alphabétique) ; dernier mis en évidence ; case cochée
ajoutée à la suite ; compteur cohérent ; croix (retiré, décoché,
numéros recalés) ; joueur rescanné remis en dernier ; ordre gardé après
rechargement ; filtre sans effet sur l'encadré ; encadré absent après le
tirage. Tests scan, v3.0.42, équipes et saisie au PC rejoués sans écart.

### Lecteur de cartes réglé en QWERTY, curseur ailleurs que dans le champ

Retour du 2026-12-15 : la carte du club (licence 1022046) écrivait
« &àééà'- » dans la case « Filtrer », et aucun joueur n'était coché.
Deux causes : le lecteur se comporte en clavier américain (QWERTY) sur un
Windows français (AZERTY), il « tape » donc la rangée des chiffres sans
Majuscule (& é " ' ( - è _ ç à) ; et le curseur était dans « Filtrer ».

- Un numéro lu sans aucun chiffre est remis en chiffres
  (`scanDigits`, « &àééà'- » → 1022046) ; un numéro saisi avec des
  chiffres n'est pas touché (« 12-34 » reste tel quel).
- La carte est reconnue où que soit le curseur (`app-scan-card`, écoute
  du clavier de la page) : une rafale d'au moins 5 chiffres (ou chiffres
  « AZERTY ») à moins de 60 ms d'intervalle, terminée par Entrée, est
  traitée comme un passage de carte ; la case qui l'a reçue (« Filtrer »)
  retrouve son contenu d'avant. Une saisie à la main, plus lente, ou des
  lettres, ne sont jamais captées ; rien n'est capté quand une fiche est
  ouverte. Vaut pour « Joueurs présents » et « Équipes ». Notice
  complétée.
- Robustesse sur un PC chargé (constaté avant livraison : le test passait
  seul mais échouait juste après les tests unitaires, la page traitant les
  frappes en retard) : l'écart entre frappes est mesuré à l'arrivée de la
  touche (`event.timeStamp`), seuil 80 ms. Repassé 3 fois sur 3, dont 2
  pendant les tests unitaires et une compilation.

#### Vérifié

Tests unitaires (3) : conversion AZERTY, numéro en chiffres inchangé,
caractères reconnus. Écran (10 contrôles, frappes réelles à 4 ms) : carte
« AZERTY » dans Filtrer (joueur coché, Filtrer vidé, message), Filtrer
« MOU » conservé, curseur hors des cases, champ de scan en AZERTY, saisie
lente et lettres rapides restées dans Filtrer, carte inconnue (fiche avec
le bon numéro), rien de capté fiche ouverte. Tests scan, « Pointés ce
soir », v3.0.42 et équipes rejoués.

### QR codes éloignés, page de test publique, connexion sur téléphone

Retours du 2026-12-15 (essai au club avec un téléphone) :

- **Feuille de marque** : les QR codes « 1 · Wi-Fi » et « 2 · Saisie »,
  côte à côte (6 px), faisaient lire l'un pour l'autre. « 1 · Wi-Fi » passe
  à gauche de l'en-tête, avant le titre ; « 2 · Saisie » reste à droite,
  après Manche / Table : environ 800 px d'écart sur 934. La feuille garde
  ses 8 donnes.
- **QR code de test** (Paramètres et affichette Wi-Fi) : il visait la
  Notice, réservée aux personnes connectées ; le téléphone tombait sur la
  page de connexion. Il vise désormais une page publique
  (`/test-telephone`) : « Ce téléphone joint bien le PC ».
- **Page de connexion** : les cases vides passaient au rouge dès qu'on
  les touchait (champs obligatoires) ; elles restent neutres (le bouton
  est grisé tant qu'elles sont vides, un échec s'affiche en clair).
  Identifiant sans majuscule ni correction automatiques. Le clavier
  QWERTY du mot de passe vient du téléphone (clavier sécurisé de certains
  claviers Android pour les mots de passe), pas de la page.

#### Vérifié

9 contrôles : page de test ouverte sans connexion sur téléphone ; cases
touchées puis vides sans rouge ; bouton grisé ; attributs de
l'identifiant ; mauvais mot de passe (message, cases neutres) puis
connexion ; QR de test de l'Administration et de l'affichette vers
`/test-telephone` ; QR Wi-Fi à gauche et Saisie à droite (écart 796 px).
Test Wi-Fi (12 contrôles, dont 6 et 8 donnes par demi-page) rejoué.

### Modifier le nom d'un Challenge

Demande du 2026-12-10. Bouton « Modifier le nom » sur la page du Challenge
(administrateur) : le nom se corrige dans l'en-tête (Entrée enregistre,
Échap annule, nom vide refusé, espaces superflus retirés). La fiche est
renvoyée telle quelle (`PUT /api/tournaments/:id`, comme le choix du mode
de classement) : code, date, club, mode, statut et tournois inchangés. Un
Challenge clôturé peut être renommé et reste clôturé. Notice complétée.
Sans migration.

#### Vérifié

10 contrôles : bouton présent, champ prérempli et sélectionné, Échap sans
effet, nom vide refusé, enregistrement par Entrée, reste de la fiche
inchangé (code, date, club, mode, statut, nature), titre à jour, tournois
conservés, liste des Challenges à jour, Challenge clôturé renommé et
toujours clôturé. Tests v3.0.42 (clôture) et PCN rejoués sans écart.

#### Vérifié avant livraison

Tests unitaires (38, dont lecture des cartes, groupe, soirée, donne,
barème) ; 19 tests de bout en bout rejoués sur l'interface définitive
(saisie au PC, pointés, lecteur AZERTY, renommage, QR / test / connexion,
Wi-Fi, scan, v3.0.42, téléphone, deux téléphones, équipes, coordonnées,
saisons, PCN, affichette, import .vcf, groupe, marqueur, soirée) : aucun
échec.

### Marqueur : joueurs du groupe importés d'une fiche de contacts (.vcf)

Demande du 2026-12-10 : choisir les joueurs à inviter dans les contacts du
téléphone, en cochant. Le sélecteur de contacts d'Android (déjà présent)
n'existe que dans Chrome sur Android et seulement en https ; Safari ne le
permet pas aux pages web, et le réglage de Chrome qui l'ouvrait à une
adresse locale de test n'existe plus (Chrome 158). Ajout : « Importer des
contacts (fichier .vcf) » — sur iPhone, Contacts › un ou plusieurs
contacts › Partager › Enregistrer dans Fichiers ; tout téléphone qui
exporte ses contacts convient. Les contacts lus sont proposés à cocher
(tout cocher / tout décocher) : déjà dans le groupe ou en double dans le
fichier, grisés ; le portable est préféré au fixe ; « Ajouter (n) ».
Lecture des fiches iPhone (vCard 3.0, groupes `item1.`), Android récent et
ancien (vCard 2.1, accents en quoted-printable, lignes repliées), `FN` ou
à défaut `N`. Logique dans `shared/groupe.ts` (`parseVcf`, test ajouté).

#### Vérifié

Test unitaire (fiches iPhone, ancien Android, fiche sans nom ignorée,
caractères échappés, numéro `tel:`). Écran (16 contrôles, téléphone
iPhone simulé) : bouton visible, fichier sans fiche signalé, 5 contacts
lus, déjà dans le groupe et en double grisés avec leur motif, portable
retenu plutôt que le fixe, accents de l'ancien Android, « pas de
portable », compteur, décocher, ajout, WhatsApp au format international,
réimport (seuls les nouveaux cochables), Annuler, 390 px sans défilement
horizontal. Tests groupe, marqueur et soirée rejoués sans écart.

---

## ✅ v3.0.44 — Saisie d'une donne dans l'ordre du jeu, QR code Wi-Fi, coordonnées des joueurs, serveur robuste aux téléphones déconnectés *(livré, 2026-12-08)*

### Saisie d'une donne dans l'ordre du jeu, donnes corrigeables ; marqueur autonome

Retours du 2026-12-06 et du 2026-12-08. **Deux migrations :
`016_hand_detail.sql`** (colonne `hand_results.detail`) **et
`017_player_contacts.sql`** (coordonnées des joueurs). Installation
par-dessus la précédente, sans perte de données. Migrations écrites pour
MariaDB : à reprendre lors du passage à SQL Server.

- **Une donne se saisit comme elle se joue** : A preneur, B contrat et bouts
  (rappel des points à faire), C points — réalisés par le preneur, ou
  « fait de / chuté de » —, D annonces (volet fermé par défaut, résumé),
  E résultat calculé et points de chaque joueur. Composant partagé
  `shared/donne-editor.ts` et modèle `shared/donne.ts` (9 tests), au-dessus
  du barème `tarot-score.ts`.
- **Téléphone en tournoi** : même écran. Une donne terminée se replie ;
  « Modifier » la rouvre tant que la table n'a pas validé. Le détail de la
  donne est conservé sur le PC (migration 016) : un autre téléphone la
  rouvre telle quelle ; une donne modifiée au PC perd son détail et
  s'affiche en résultat. L'option de l'Administration devient « Saisie
  détaillée des donnes » (activée par défaut ; désactivée : résultat seul,
  comme sur la feuille).
- **Marqueur de tarot autonome** (`frontend/marqueur/`, `npm run
  build:marqueur`) : application web indépendante de PABB90, tarot à 4 ou
  à 3 avec Relais, mêmes saisie et calcul ; parties gardées dans le
  téléphone, partage du classement (texte) et du détail (CSV), donnes
  repliées et corrigeables, hors connexion en HTTPS (service worker).
  Publication à venir (GitHub de Bastien avec son accord, site du club).
  Scripts npm rendus explicites (`ng build frontend`).
- **Marqueur : groupe de joueurs, étape 1** (demande du 2026-12-08 :
  organiser une soirée au débotté entre joueurs intéressés, sans PC).
  Écran « Mon groupe » : liste des joueurs avec leur portable (ajout à la
  main ou depuis les contacts du téléphone sous Android, doublons refusés),
  case « disponible » par joueur. Invitation : date, heure, lieu, petit mot
  → message prêt, envoyé par « Envoyer dans WhatsApp » (lien wa.me,
  WhatsApp demande le destinataire : le groupe du tarot), SMS groupé aux
  joueurs avec portable, ou partage ; WhatsApp individuel par joueur
  (numéro mis au format international). Les réponses se recueillent par un
  sondage WhatsApp. Répartition des disponibles en tables de 4 et de 3 avec
  Relais ; 3 ou 4 disponibles : « Nouvelle partie avec les disponibles ».
  « Nouvelle partie » propose les joueurs du groupe en un appui. Fichier
  de sauvegarde du groupe (changer de téléphone, passer la main). Tout
  reste dans le téléphone, aucun serveur ni appel réseau. Logique dans
  `shared/groupe.ts` (6 tests).
- **Marqueur : soirée à plusieurs tables, étape 2** (2026-12-08). Depuis
  les disponibles (5 et plus), « Préparer la soirée » tire les tables au
  sort (tables de 4, puis de 3 avec Relais en Nord ; 5 disponibles : un
  joueur en attente), tirage refaisable tant que rien n'est joué. Chaque
  table : « Jouer ici » (sur le téléphone de l'organisateur) ou « Envoyer
  à la table » (QR code, lien WhatsApp ou autre application) : le
  téléphone de la table ouvre une partie prête, joueurs placés. En fin de
  partie, « Envoyer le résultat à l'organisateur » (WhatsApp, autre
  application ou QR code) ; ouvert par l'organisateur, le résultat
  s'ajoute à la soirée (déjà reçu : rien en double ; tirage changé :
  ignoré ; soirée absente : message). Classement de la soirée, toutes
  tables confondues, Relais exclu, partageable. Les données voyagent dans
  l'adresse après « # » (encodage base64url du JSON) : aucun serveur,
  aucun appel réseau ; un lien de résultat fait environ 200 caractères.
  Logique dans `shared/soiree.ts` (7 tests). Étape suivante : classement
  cumulé du groupe.

- **QR code Wi-Fi** (retour du 2026-12-06 : le scan du QR code de la table
  ne connecte pas le téléphone au réseau) : nom, mot de passe et sécurité
  du Wi-Fi de la salle dans Administration › Paramètres (`wifi_ssid`,
  `wifi_password`, `wifi_security`, sans migration). Chaque feuille de
  marque porte alors « 1 · Wi-Fi » (format standard `WIFI:`, Android et
  iPhone proposent de se connecter) à côté de « 2 · Saisie » ; affichette
  A4 à imprimer (`/affichette-wifi`) : se connecter, vérifier, saisir.
  Une feuille garde ses 8 donnes avec les deux QR codes. L'affichette
  s'ouvre par un bouton « Imprimer l'affichette Wi-Fi (QR code de
  connexion) » sous les champs du Wi-Fi (grisé, avec consigne, tant que le
  nom du réseau est vide) et par « Affichette Wi-Fi » dans la barre des
  feuilles de marque — le lien en fin de texte passait inaperçu (retour du
  2026-12-08). Boutons vérifiés (7 contrôles), test Wi-Fi (12) rejoué.
- **Mention des auteurs** (demande du 2026-12-08, avec le nouveau logo du
  club) : « Développé par Bastien MOUGET avec la collaboration de Christian
  CLAUDE pour le club « Le Petit Au Bout Belfortain » », sous le logo du
  bandeau, dans la Notice et dans le marqueur.
- **Scan des cartes : doublons** (demande du 2026-12-08). Une carte
  repassée affichait le même message vert qu'au premier passage : elle est
  désormais signalée en orange, « déjà pointé(e) », « déjà inscrit(e) à ce
  tournoi » ou « déjà dans une équipe », sans rien modifier (zéros de tête
  ignorés). Un numéro porté par deux fiches (« 0123456 » / « 123456 ») est
  signalé au lieu d'en choisir une au hasard. Carte inconnue d'un joueur
  déjà en base sans numéro : la création était refusée comme doublon, sans
  issue ; la fiche propose « Rattacher la carte à cette fiche » (seul le
  numéro change, saisons d'adhésion conservées), le joueur est pointé et
  n'apparaît qu'une fois. Un numéro déjà attribué à un autre joueur est
  signalé dans la fiche et bloque « Créer » (la base le refusait avec un
  message illisible). Essai du 2026-12-08 : « N° 1080036 inconnu » pour un
  joueur créé après l'ouverture de la page « Joueurs présents » (liste de
  la page périmée), puis fiche de création bloquée par le numéro déjà
  attribué — aucune issue. Désormais un numéro absent de la page est
  recherché dans la base avant d'être déclaré inconnu (le joueur est alors
  listé et pointé) ; et une fiche ouverte par un scan dont le numéro est
  déjà attribué propose « C'est ce joueur : le prendre ». Interface seule,
  sans migration.
- **Coordonnées des joueurs** (demande du 2026-12-08). **Migration
  `017_player_contacts.sql`** : colonnes facultatives `players.email`,
  `phone_mobile`, `phone_landline`. Option « Coordonnées des joueurs » dans
  Administration › Paramètres (`player_contacts_enabled`, désactivée par
  défaut). Activée : e-mail, portable et fixe dans la fiche du joueur ;
  colonne « Coordonnées » (liens `mailto:` / `tel:`) et bouton « E-mails »
  qui copie les adresses des joueurs affichés (recherche et filtre
  « Adhérents de la saison » compris), à coller en « Cci ». Données
  personnelles : l'API ne les renvoie qu'à un administrateur connecté — la
  liste des joueurs est lisible sans connexion, et le PC est joignable du
  Wi-Fi de la salle avec la saisie sur téléphone. Un écran qui n'envoie
  pas ces champs (option désactivée, carte rattachée) ne les efface pas ;
  une chaîne vide les efface. E-mail sans « @ », ou champ trop long :
  refusé. Migration écrite pour MariaDB : à reprendre lors du passage à
  SQL Server.
- **Saisons d'adhésion créées au fil du temps** (demande du 2026-12-08).
  La fiche du joueur proposait d'office cinq saisons (en cours −2 à +1),
  dont des saisons antérieures sans objet pour le club. Désormais une
  liste de saisons ouvertes (paramètre `seasons`, sans migration) :
  rubrique « Saisons d'adhésion » des Paramètres avec le nombre
  d'adhérents de chacune, bouton « Créer la saison 2027-2028 » (saison
  suivante), croix pour retirer une saison sans adhérent. La saison en
  cours est toujours présente ; une saison qui porte des adhésions reste
  affichée et ne se retire pas (rien n'est jamais effacé). Fiche du
  joueur, filtre de la liste et Paramètres proposent les mêmes saisons.
- **Un club par installation : « Notre club »** (2026-12-08 : les mêmes
  Challenges s'affichaient quel que soit le club réglé, ce qui laissait
  croire à une bascule entre clubs). Choix retenu : une installation sert
  un seul club, un autre club installe PABB90 sur son propre PC. Le
  réglage « Club utilisateur » devient « Notre club », avec cette
  explication ; l'onglet « Clubs » devient « Clubs des joueurs » (club
  d'origine des joueurs, extérieurs compris). Le premier choix s'enregistre
  directement ; un changement se confirme (« ce réglage ne trie ni ne
  masque rien ») puis propose, séparément, de rattacher au nouveau club les
  Challenges et tournois de l'ancien (logo des classements imprimés) et ses
  joueurs — pour corriger un premier réglage. Route
  `POST /api/clubs/:id/reassign` (admin, `{to, tournaments, players}`), sans
  migration.
- **Serveur bloqué par une connexion muette** (constaté le 2026-12-08 :
  « écran blanc » sur le PC après la perte du Wi-Fi d'un téléphone). Le
  serveur sert une connexion à la fois (`app.Serve`, la connexion à la base
  n'étant pas partagée entre fils) et sans délai : un téléphone qui perd le
  réseau en pleine requête, ou une connexion ouverte d'avance par un
  navigateur et restée muette, le bloquait pour tout le monde, PC compris,
  jusqu'à la fermeture de cette connexion. Désormais `app.ServeWith` avec
  un délai de lecture et d'écriture de 5 s par connexion
  (`CONN_TIMEOUT_SEC`, réglable). La bibliothèque passe la valeur telle
  quelle à `SO_RCVTIMEO` / `SO_SNDTIMEO`, en secondes sous Linux mais en
  millisecondes sous Windows : conversion selon `OS=Windows_NT` (le
  message de démarrage de la bibliothèque affiche donc « timeout=5000s »
  sous Windows, c'est bien 5 s). Une connexion par requête, comme avant.
- **Deux téléphones sur la même table** (question du 2026-12-08). Chaque
  téléphone renvoyait la liste complète de ses donnes et le dernier envoi
  l'emportait : deux téléphones saisissant en même temps s'écrasaient
  sans avertissement, et un téléphone rouvert pouvait renvoyer sa copie
  locale périmée. Désormais chaque table a une version (nombre et
  empreinte CRC32 des donnes, sans colonne ni migration) : le téléphone
  cite la version dont il part, un envoi périmé est refusé (409) et le
  téléphone relit la table, garde la donne en cours et affiche « Cette
  table a été modifiée sur un autre téléphone ». Un téléphone au repos
  reprend toutes les 10 s ce qui a été saisi ailleurs ; jamais pendant
  une saisie. Une copie locale n'est reprise que si le PC n'a pas changé
  depuis. Une page ouverte avant la mise à jour (envoi sans version) reste
  acceptée. Notice : 8 appareils au plus avec le point d'accès mobile de
  Windows ; routeur de voyage au-delà.

#### Vérifié

Tests unitaires (barème et donne). Migration 016 par le chemin de
l'installeur Windows ; `tests/migrations.sh` complété. API : détail
enregistré, relu, effacé par une modification au PC ; saisie téléphone
(16 contrôles) inchangée. Téléphone en tournoi (22 contrôles) : saisie A à
E, repli, « Modifier » et correction transmise, détail retrouvé depuis un
autre téléphone, coupure réseau, validation, confirmation, donne corrigée
au PC, résultat seul, table de 3. Marqueur (25 contrôles) : partie
complète, deux modes de points, correction, rechargement, classement,
aucun appel réseau, table de 3. QR Wi-Fi (12 contrôles) : deux QR codes par
feuille, contenu du QR Wi-Fi (caractères réservés échappés), impression à
6 et 8 donnes, un seul QR sans Wi-Fi réglé, Administration, affichette sur
une page A4. Mention des auteurs relue dans le bandeau (sans débordement),
la Notice et le marqueur. Scan des cartes (22 contrôles, dont joueur créé
pendant que la page est ouverte et « le prendre ») : premier passage,
second passage et zéro de tête signalés « déjà pointé(e) », carte
rattachée à une fiche sans numéro (numéro et nom vérifiés en base, une
seule fiche, joueur pointé une fois), numéro déjà attribué refusé ; test
v3.0.42 (lecteur, saisons, clôture) rejoué sans écart. Migration 017 par
le chemin de l'installeur Windows (base vierge, rejeu, base 016 peuplée :
joueurs, accents et adhésions conservés, seule la 017 appliquée) ;
`tests/migrations.sh` complété. Coordonnées (20 contrôles) : aucune
coordonnée sans connexion ni pour un compte « viewer », lecture par
l'administrateur, conservation sans les champs, effacement par chaîne
vide, refus d'un e-mail sans « @ » et d'un numéro trop long, option
désactivée (ni champ ni colonne), fiche créée à l'écran, liens, copie des
e-mails, barre sur une ligne, fiche modifiée option désactivée sans perte.
Saisons (18 contrôles) : saison en cours sans croix, création de la
suivante et réglage enregistré, mêmes saisons dans la fiche et les
Paramètres, saison ancienne non ouverte absente, adhésion à la saison
créée, croix retirée puis rendue selon les adhérents, ancienne adhésion
d'un joueur toujours visible et décochable, retrait d'une saison vide.
Tests v3.0.42, PCN, scan et coordonnées rejoués sans écart. Deux
téléphones (17 contrôles) : version d'une table vide, envoi périmé refusé
sans rien écraser, envoi sans version accepté, téléphone au repos mis à
jour, téléphone en cours de saisie jamais rechargé, saisies simultanées
(la donne de A conservée, B averti et à jour), relais par un second
téléphone, premier téléphone rouvert sans écraser le PC. Téléphone en
tournoi (22 contrôles) rejoué sans écart. Charge : 40 téléphones simulés
en boucle continue pendant 20 s, 139 requêtes/s, aucune erreur, réponse
médiane 286 ms (max 530 ms), 40 tables complètes. Groupe du marqueur
(26 contrôles) : ajout, numéro douteux signalé, doublon refusé,
modification, liens WhatsApp individuels et groupé, SMS groupé, message
d'invitation, répartition 3/4/7 disponibles, partie préparée (table de 4,
table de 3 avec Relais), choix rapide des joueurs, persistance, fichier de
sauvegarde enregistré puis rechargé sur un téléphone vidé, 390 px sans
défilement horizontal, aucun appel réseau. Marqueur (25 contrôles) rejoué
sans écart. Soirée à deux téléphones (27 contrôles) : tirage (7 joueurs :
une table de 4, une de 3 avec Relais, chacun placé une fois), table jouée
chez l'organisateur, lien et QR code de table identiques, partie ouverte
sur le second téléphone avec les bons joueurs, adresse nettoyée, lien
rouvert sans doublon, résultat renvoyé et reçu, points identiques à ceux
des deux tables, classement trié sans Relais, résultat rouvert sans
doublon, résultat ouvert sur un autre téléphone et lien abîmé signalés,
390 px sans défilement horizontal, aucun appel réseau. Connexion muette
(avant / après) : l'ancien serveur ne répond plus du tout (aucune réponse
en 8 s, blocage jusqu'à la fermeture de la connexion), le nouveau reprend
en 4,8 s ; requête coupée en route : reprise en 4,8 s ; client lent
(requête envoyée en 3 s) servi normalement ; tous les tests (téléphone,
deux téléphones, soirée, groupe, v3.0.42, PCN, scan, coordonnées, saisons)
rejoués sur le nouveau serveur sans écart ; charge 40 téléphones : 176
requêtes/s, aucune erreur, médiane 222 ms. « Notre club » (23 contrôles) :
route refusée sans connexion et pour un même club, rien de déplacé sans
choix, joueurs seuls sans toucher au Challenge, libellés et explication
sans chevauchement, changement annulé (réglage et menu inchangés),
Challenge rattaché et joueur laissé, bandeau à jour, aller-retour, joueurs
seuls rattachés, premier choix sans confirmation. Tous les tests de bout en
bout rejoués avant la livraison.

---

## ✅ v3.0.43 — Saisie des résultats sur téléphone, calculateur de donne *(livré, 2026-12-06)*

**Une migration : `015_table_entry_from_phone.sql`.** Installation
par-dessus la précédente, sans perte de données. Migration écrite pour
MariaDB : à reprendre lors du passage à SQL Server (chantier de Bastien).

À venir : marqueur de tarot autonome (sans PABB90), à publier sur le
GitHub de Bastien (avec son accord) et sur le futur site du club.

### Saisie des résultats d'une table sur téléphone (étape 1)

Demande du 2026-12-06 : saisir à la table, sur un téléphone Android ou
iPhone, les résultats de toutes les donnes d'une manche, calculer les
points de N, S, E et O, et transmettre au PC. Choix du club : application
web (pas de store), un seul téléphone par table (pas forcément le Nord),
feuille papier maintenue, la table valide son résultat et l'organisateur
le confirme au PC. Pas de Wi-Fi dans la salle : routeur de voyage ou point
d'accès du PC.

**Une migration : `015_table_entry_from_phone.sql`** (colonne
`table_results.submitted_at`). Installation par-dessus la précédente, sans
perte de données.

- Option « Saisie des résultats sur téléphone » (Administration ›
  Paramètres, désactivée par défaut), avec l'adresse du PC vue des
  téléphones (par défaut celle du point d'accès mobile de Windows,
  192.168.137.1) et un QR code de test.
- QR code sur chaque feuille de marque : adresse `/t/<manche>/<table>/<code>`,
  code = signature HMAC de la manche et de la table (aucun compte, accès à
  cette seule table). Bibliothèque `qrcode-generator` (MIT), QR dessiné
  dans le navigateur.
- Page du téléphone : preneur, « Fait » / « Chuté », résultat de la donne ;
  points des quatre positions et totaux ; enregistrement au fil de l'eau
  (état complet renvoyé : pas de doublon) ; sans réseau, saisie gardée sur
  le téléphone et renvoyée au retour du réseau ; « Valider la table » →
  résultat proposé, plus modifiable au téléphone.
- PC : table « à confirmer » (icône de téléphone) sur la page de la manche ;
  bandeau sur la saisie de la table, « Renvoyer à la table » ou « Valider le
  résultat de la table ». Seul le résultat validé compte au classement
  (comportement inchangé).
- Installeur : règle du pare-feu Windows « PABB90 » pour `server.exe`,
  retirée à la désinstallation.
- Avec le QR code, une feuille de marque imprimée tient 8 donnes (9 sans).
- Notice : réseau sans Wi-Fi dans la salle, piège du Wi-Fi « invités »
  (appareils isolés).

#### Vérifié

Migration 015 par le chemin de l'installeur Windows ; `tests/migrations.sh`
complété. API : 16 contrôles (codes refusés, mauvaise table, somme non
nulle, renvoi sans doublon, proposition, renvoi à la table, confirmation).
Interface au format iPhone : QR code des feuilles, saisie, totaux, coupure
du réseau puis reprise automatique, page rechargée, validation, table « à
confirmer » au PC, renvoi, confirmation vue par le téléphone. Feuilles de
marque mesurées à l'impression avec QR code (6 et 8 donnes). Section
`[Run]` de l'installeur compilée par ISCC. Essai réel par l'utilisateur le 2026-12-06 : téléphone
Android connecté au point d'accès mobile du PC (192.168.137.1), saisie,
validation par la table et confirmation au PC concluantes. Premier essai
sur le Wi-Fi invités de la box : échec attendu (appareils isolés).

### Calculateur de donne au téléphone (étape 2)

Barème validé par le club le 2026-12-06 (règles FFT) : points à faire 56 /
51 / 41 / 36 selon les bouts ; base 25 + écart ; petit au bout 10 ;
multiplicateur Prise ×1, Garde ×2, Garde sans ×4, Garde contre ×6 ;
poignées 20 / 30 / 40 non multipliées, celles de l'attaque et de la défense
cumulées au profit du camp qui gagne la donne ; chelem annoncé +400, non
annoncé +200, annoncé chuté −200, réalisé par la défense +200 pour chaque
défenseur. Le preneur marque 3 fois le résultat, chaque défenseur l'opposé.

- Option « Calculateur de donne sur le téléphone » (Administration ›
  Paramètres), **activée par défaut** (`calculator_enabled`, absent = oui).
- Au téléphone, le calculateur ne s'ouvre que sur demande (« Calculer le
  résultat » sur une donne) et reporte le résultat dans la donne. Pas de
  calculateur sur le PC (choix du club : c'est l'affaire de la table).
- `shared/tarot-score.ts`, testé par `tarot-score.spec.ts` (12 cas).
- Tables de 3 (précision du club) : résultats comptés comme à 4, avec
  points attribués au Relais ; poignées de 13, 15 ou 18 atouts (20, 30,
  40 points), contre 10, 13 ou 15 à 4 — le calculateur affiche le bon
  nombre d'atouts. Le Relais, joueur virtuel, n'est plus proposé comme
  preneur au téléphone.
- Pas de migration.

#### Vérifié

Tests unitaires du barème (12 cas : bouts, multiplicateurs, petit au bout
des deux camps, poignées cumulées, chelems dont celui de la défense).
Au téléphone : garde 2 bouts 49 points petit au bout → +86 (N +258) ;
prise chutée de 16 avec poignées des deux camps → −91 (S −273) ; chelem
de la défense → −281 ; « Fermer » sans report ; option désactivée → plus
de bouton. Réglage absent → calculateur proposé. Table de 3 : Relais non
preneur, poignées 13/15/18, Relais crédité comme défenseur ; table de 4 :
quatre preneurs possibles, poignées 10/13/15.

---

## ✅ v3.0.42 — PCN en option, club unique, adhésions par saison, lecteur de cartes, clôture d'un Challenge *(livré, 2026-12-06)*

Logiciel distribué gratuitement, pour des clubs affiliés ou non à la FFT.
**Deux migrations : `013_pcn_option_and_user_club.sql` et
`014_membership_seasons_and_challenge_closing.sql`.** Installation
par-dessus la précédente, sans perte de données.

À venir : mode de transmission des PCN (quand sa description sera
connue) ; adresse du lien de don au club PABB ; passage de MariaDB à SQL
Server, que traitera Bastien.

### « Créer l'équipe » aussi en haut de la liste des joueurs

Retour du 2026-11-29 sur la v3.0.41 (testée avec succès sur la base du
club) : sur la page « Équipes », le bouton « Créer l'équipe » n'était
qu'en bas de la liste des joueurs. Il est dupliqué en haut, à côté de
« Nouveau joueur », avec le compteur de joueurs cochés (« 1 / 2 ») ; le
bouton du bas, avec le nom facultatif, reste en place. Pas de migration.

#### Vérifié

Parcours complet des tournois par équipes rejoué, équipes créées par le
bouton du haut (actif seulement quand le bon nombre de joueurs est coché).

### PCN en option, un seul club utilisateur, plus de Ligue ni de Comité

Retour du 2026-12-06 : le logiciel, distribué gratuitement, ne s'adresse
pas qu'aux clubs affiliés à la FFT. **Une migration :
`013_pcn_option_and_user_club.sql`.** Installation par-dessus la
précédente, sans perte de données.

- **Option « Calcul des PCN »** (Administration › Paramètres), désactivée
  par défaut. Désactivée : indice PCN à la création d'une soirée, puces
  PCN, colonnes PCN et PP du classement, avertissement « PCN non
  calculés », grille PP, export CSV et colonnes Pcn du Challenge masqués
  (vue « Points / PC »). Rien n'est effacé ; le serveur calcule comme
  avant. La migration la laisse **activée** sur une installation qui a
  déjà un tournoi avec un indice PCN. Le mode de transmission des PCN
  (périodicité, format) sera défini quand sa description sera connue.
- **Un seul club utilisateur** : le « club par défaut » devient le club
  de l'installation, attribué d'office aux nouveaux Challenges et
  tournois ; plus de choix de club à la création, plus de colonne Club
  dans les listes. S'il n'était pas réglé, la migration reprend le club
  qui organise le plus de tournois. Les joueurs gardent leur club.
  Le bandeau suit le réglage sans recharger la page.
- **Plus de Ligue ni de Comité** à l'écran (fiche et liste des clubs) ;
  les valeurs en base sont conservées.
- **« Licence » au lieu de « Licence FFT »** (liste et fiche des
  joueurs) : le numéro peut être une licence FFT ou un numéro propre au
  club. **« Périodique » au lieu de « trimestriel »** dans la Notice : un
  Challenge couvre une période (trimestre, saison…).
- **Feuilles de marque** : quadrillage noir à l'écran (le gris fin
  paraissait absent) ; impression inchangée.
- **Logiciel gratuit** : mention « Développé par Bastien MOUGET avec le
  club Petit Au Bout Belfortain » en bas du bandeau et dans la Notice
  (« À propos ») ; lien de don au club PABB prêt, affiché dès que son
  adresse sera renseignée (`environment.donationUrl`).

#### Vérifié

Migration 013 par le chemin de l'installeur Windows : base neuve (PCN
désactivés, pas de club imposé), base peuplée avec PCN (option activée,
club le plus présent repris, tournois inchangés), base sans PCN, club
déjà réglé respecté, rejeu ; `tests/migrations.sh` complété. Interface :
bascule de l'option dans l'Administration et effet sur le classement, le
Challenge et la page du tournoi ; création d'un Challenge sans choix de
club (club utilisateur attribué) ; parcours des tournois par équipes
rejoué. Non-régression, PCN activés : impressions identiques à la
v3.0.41 sauf la liste des Challenges (colonne Club retirée) et la Notice.
Feuilles de marque contrôlées à l'écran de 67 % à 150 % de zoom.

### Adhérents par saison, lecteur de cartes, Challenge de 52 tournois, clôture

Retour du 2026-12-06. **Une migration :
`014_membership_seasons_and_challenge_closing.sql`.** Installation
par-dessus la précédente, sans perte de données.

- **Adhésions par saison** : table `player_memberships` (joueur, année de
  début de saison). Le début de la saison d'adhésion se règle dans
  Administration › Paramètres (septembre par défaut ; janvier = année
  civile). La fiche d'un joueur coche ses saisons, l'historique est
  gardé ; l'onglet Joueurs affiche et filtre les adhérents d'une saison
  choisie. La migration rattache les adhérents actuels à la saison en
  cours ; `players.club_member` est conservé et tenu à jour.
- **Lecteur de codes-barres** (option, désactivée par défaut) : champ
  « Scanner une carte » sur « Joueurs présents » et « Équipes ». Un
  lecteur USB tape le numéro puis Entrée ; la carte FFT porte 7 chiffres.
  Joueur connu : coché (un second passage ne le décoche pas) ; numéro
  inconnu : fiche de création avec le numéro. Comparaison sans zéros de
  tête.
- **Challenge de 52 tournois** : au-delà de 26 tournois (16 en vue
  détaillée), l'impression se répartit en pages équilibrées, chacune avec
  places, noms et totaux. Mesuré : 52 tournois = 2 pages de 26 (4 de 13 en
  vue détaillée), chaque page tient en A4 paysage. L'écran est inchangé.
- **Clôture d'un Challenge** : bouton « Clôturer le Challenge » avec double
  confirmation ; date de clôture affichée et imprimée (« Classement
  définitif »). Le serveur refuse alors l'ajout, l'import et le retrait de
  tournoi ainsi que la suppression du Challenge ; un administrateur peut
  le rouvrir. Une modification du Challenge ne change plus son statut (un
  statut absent le remettait en « draft »). Liste des Challenges : statut
  « En cours » / « Clôturé ».
- **« Licence »** au lieu de « Licence FFT », **« périodique »** au lieu de
  « trimestriel » (Notice).

#### Vérifié

Migration 014 par le chemin de l'installeur Windows (base neuve, base
peuplée : adhérents rattachés à la saison en cours, joueurs inchangés,
rejeu) ; `tests/migrations.sh` complété. API : 21 contrôles (saisons,
filtres, ancien écran, début en janvier, import, clôture et ses refus,
réouverture). Interface : 18 contrôles (scan connu, inconnu, option
désactivée ; Paramètres, fiche, liste ; double confirmation de clôture,
réouverture). Challenge de 52 tournois imprimé. Parcours des tournois par
équipes et de l'option PCN rejoués. Non-régression, PCN activés :
impressions identiques à la v3.0.41 sauf la liste des Challenges, la
Notice et l'Administration (changements voulus).

Incident sans rapport avec le code : les bases de test locales, rangées
dans le dossier temporaire de Windows, ont perdu des fichiers de
définition de tables (nettoyage du dossier) ; elles ont été recréées.

---

## ✅ v3.0.41 — Retardataire à la place d'un Relais, Challenge lisible, tournois simples et par équipes *(livré, 2026-11-29)*

Retours sur la v3.0.40 et cahier des charges « Logiciel Tarot ». **Une migration : `012_single_and_team_tournaments.sql`.**
Installation par-dessus la précédente, sans perte de données.

### Un retardataire prend la place d'un Relais, à tout moment

Retour du 2026-11-27 sur la v3.0.40 : remplacer un Relais par un joueur
arrivé en retard doit être possible à la préparation du placement, une fois
le tournoi commencé, et même après l'enregistrement du classement. Le
serveur le permettait déjà (substitution d'un Relais), mais l'écran ne le
proposait que sur « Joueurs présents », ou sur la manche 1 avant tout score.

- Encadré « Un retardataire prend la place d'un Relais »
  (`shared/relais-replace.ts`) sur la page **« Joueurs présents »**, sur
  **chaque page de manche** (sauf la manche 1 avant tout score, où le bloc
  de correction le fait déjà) et sur la **page du tournoi**, y compris
  tournoi terminé. Bouton « Nouveau joueur » intégré : quand tous les
  joueurs connus sont déjà inscrits, le retardataire se crée sur place. Affiché tant qu'un
  Relais est en jeu, pour l'administrateur, jamais à l'impression.
- Choix du club : le retardataire prend la place du Relais à **toutes** les
  manches et **reprend les points déjà marqués** par ce Relais ; le
  classement du tournoi et celui du Challenge sont recalculés. Comportement
  du serveur inchangé.
- Pas de migration.

#### Vérifié

Tournoi terminé (14 joueurs, 2 Relais, 2 manches validées, compté au
Challenge) : remplacement depuis la page du tournoi → retardataire classé
avec 2 manches et exactement les points du Relais, Challenge passé à
15 joueurs ; second remplacement depuis la manche 2 ; encadré masqué quand
plus aucun Relais n'est en jeu. Sur « Joueurs présents » (copie de la
démo, 4 manches) : retardataire créé depuis l'encadré, présélectionné,
placé aux 4 manches à la place du Relais. Non-régression : impressions identiques
(hors numéro de version et date d'impression).

### Classement du Challenge : titres de colonne réduits pour tous les noms

Retour du 2026-11-27 sur la v3.0.40 : seules les premières colonnes
avaient un titre réduit ; les autres restaient larges et le total n'était
pas visible, à l'écran comme à l'impression. Deux causes :
- la limite de largeur posée sur la cellule d'en-tête (`max-width`) est
  **ignorée par les navigateurs** : un nom sans date restait en entier sur
  une ligne (testé en v3.0.40 avec des noms tous datés seulement) ;
- des formats de date n'étaient pas reconnus : « Classement 16092026 »,
  « 23-sept », une date précédée d'un autre nombre (« Soirée 1 du 7 oct »).

Corrections : le titre est placé dans un bloc intérieur limité à ~5
caractères, qui passe à la ligne et ne coupe un mot que s'il dépasse la
colonne (une date « 02/09 » n'est jamais coupée) ; reconnaissance des
formats ci-dessus.

#### Vérifié

Challenge de 15 tournois aux noms variés (dates en chiffres, en lettres,
« Classement JJMMAAAA », noms sans date, mot très long) : impression A4
paysage qui tient, colonnes étroites, totaux visibles ; écran 1920 px :
tout tient ; écran 1366 px : totaux toujours visibles (colonnes figées),
56 px de défilement restant avec 7 noms sans date. Challenge daté à
15 tournois inchangé. Tests unitaires des titres (18 cas).

### Tournois simples et tournois par équipes

Cahier des charges « Logiciel Tarot » (2026-11-29) : réorganiser le menu
en **Challenges** (inchangé), **Tournois simples** (tournois uniques) et
**Tournois par équipes** (équipes de 2 ou de 4, formées par les joueurs
eux-mêmes, placement au hasard sans que deux coéquipiers se rencontrent,
classement des équipes par cumul des scores de leurs joueurs). Choix du
club : nouveau tirage à chaque manche, taille fixée par tournoi, tournois
indépendants des Challenges, classement des équipes **et** individuel.

**Une migration : `012_single_and_team_tournaments.sql`** — colonne
`tournaments.kind` (`challenge` par défaut : tout l'existant reste un
Challenge), `sub_tournaments.team_size`, tables `squads` et
`squad_players`. Installation par-dessus la précédente, sans perte de
données.

- Menu : deux nouvelles entrées ; « Challenges » ne liste plus que les
  Challenges. « Nouveau tournoi simple / par équipes » crée le tournoi et
  sa soirée d'un coup et l'ouvre.
- Tournoi simple : soirée identique à celle d'un Challenge (joueurs
  présents, mouvements, classement), sans lien avec un Challenge.
- Tournoi par équipes : page « Équipes » (cocher les joueurs associés, nom
  facultatif), puis « Tirer au sort et générer les manches ». Serveur :
  `Placement.GenerateTeamSeats` répartit les membres d'une équipe sur des
  tables distinctes, places tirées au sort, Relais en Nord des tables de 3.
  Refus expliqué s'il y a moins de tables que de joueurs par équipe. La
  composition est figée dès qu'une manche existe ; un absent se remplace
  sur la page « Équipes » (il prend sa place dans l'équipe et aux tables).
- Classement : « Classement des équipes » au-dessus de l'individuel, à
  l'écran et à l'impression (pas sur un classement arrêté à une manche).
- Pas de correction manuelle du placement ni de Relais remplaçable en mode
  équipes ; notice complétée.

#### Vérifié

Migration 012 par le chemin de l'installeur Windows : base neuve, base
v3.0.40 peuplée (le Challenge reste un Challenge, sa soirée reste
individuelle), rejeu ; `tests/migrations.sh` complété. API : plus de 500
manches tirées (2×10, 2×14, 2×24, 4×16, 4×32 joueurs) sans coéquipiers à la
même table, Relais en Nord ; 4×12 refusé ; total d'équipe = somme des
joueurs, ex aequo ; composition verrouillée ; remplacement. Interface de
bout en bout (31 contrôles : menu, création, équipes, tirage de 3 manches,
classement, impression, remplacement, tournoi simple). Non-régression :
13 pages sur 14 identiques au pixel à l'impression, la notice (nouveau
paragraphe) seule différente.

---

## ✅ v3.0.40 — Consignes de position, doublons, placement corrigeable, Challenge lisible *(livré, 2026-11-25)*

Signalé le 2026-11-25 : à la préparation du placement, les consignes de
position (Nord, Sud, Est, Ouest fixe, « Non Nord » ; aléatoire par défaut)
n'étaient pas toujours respectées. **Une migration : `011_team_player_orientation.sql`.**
Installation par-dessus la précédente, sans perte de données.

### Deux causes

1. **Le tirage formait les tables avant de regarder les consignes.** Les
   joueurs étaient mélangés et découpés en tables, puis chaque table casait
   ses consignes comme elle pouvait. Deux « Nord fixe » tombés à la même
   table : l'un perdait le Nord alors qu'un Nord restait libre ailleurs
   (3 fois sur 7 avec 8 joueurs). Même chose pour un « Nord fixe » envoyé
   à une table de 3, dont le Nord est le Relais.
2. **Les manches par niveau ignoraient les consignes.** Elles n'existaient
   que dans l'écran du tirage ; le serveur reformait les tables par niveau
   et tirait les places au hasard.

### Corrections

- Le tirage (`frontend/src/app/pages/teams/seat-draw.ts`) place chaque
  joueur sur une place compatible parmi **toutes** les places de toutes les
  tables : sièges fixes d'abord, puis « Non Nord », puis les autres ; tables
  et places restent tirées au sort. Une consigne n'est manquée que si elle
  est impossible (plus de demandes que de places), et l'appli l'annonce
  **avant** le tirage, avec la raison.
- La consigne est enregistrée avec l'inscription (`team_players.orientation`,
  migration 011 ; NULL = aléatoire, valeur par défaut des inscriptions
  existantes) et le serveur la respecte quand il reforme les tables par
  niveau (`Placement.SeatsByPref`).
- **Échange avec un voisin** (choix du club après le premier essai, où un
  « Nord fixe » classé en bas tombait à une table de 3) : en mode par niveau,
  un joueur à siège fixe dont la place n'existe pas à sa table (Nord d'une
  table de 3 = Relais) ou y est déjà demandée par un mieux classé est échangé
  avec le joueur **sans consigne** le plus proche au classement, assis à une
  table où ce siège est libre (`Placement.BalanceLevelPrefs`). Un joueur
  n'est jamais échangé deux fois : sans cette garde, un 7ᵉ du classement
  finissait à la dernière table après deux échanges successifs.
- **Consignes visibles à chaque manche** : la page d'une manche affiche la
  consigne à côté du nom (« Nord fixe », « Non Nord »…), en rouge avec ⚠ si
  elle n'a pas pu être tenue. Écran seulement (`no-print`) : les impressions
  ne changent pas.
- Une consigne inconnue est refusée par l'API (400).
- La notice explique la règle.

### Vérifié

- Tests unitaires du tirage (`seat-draw.spec.ts`, `ng test`) : 20 000
  tirages aléatoires (3 à 53 joueurs, consignes au hasard) — consignes
  manquées = exactement le minimum impossible, chacun placé une fois, bonne
  forme de tables ; cas signalé (2 « Nord » / 8 joueurs) sur 2 000 tirages.
- Migration 011 par le chemin de l'installeur Windows : base vierge, base
  v3.0.39 avec un tournoi en cours (inscriptions, sièges, accents conservés ;
  anciennes inscriptions en aléatoire), rejeu complet.
- API réelle, mode « par niveau » : manche 2 reformée 200 fois sur 3 soirées
  différentes — consignes manquées uniquement dans les cas impossibles ;
  joueurs sans consigne toujours tirés au sort parmi les places restantes.
- Écran réel (navigateur piloté) : 14 tirages cliqués dans « Joueurs
  présents », places de la manche 1 lues en base — toutes les consignes
  respectées, avertissement affiché dans le cas impossible.
- Échange par niveau : 40 soirées aléatoires (14 à 17 joueurs, tables de 3,
  « Nord fixe », « Non Nord », doubles « Sud fixe »), manche 2 générée par le
  serveur et comparée table par table à une réimplémentation indépendante de
  la règle : identiques, toutes les consignes tenues (35 échanges).
- Affichage : page de manche capturée, repère rouge sur la consigne
  impossible, aucun repère visible à l'impression.
- Non-régression : 14 pages recapturées sur la base de démo mise à jour —
  impression et mise en page identiques à la v3.0.39 (seuls changent le
  numéro de version, le paragraphe ajouté à la notice et les données de
  test).

### Doublons de joueurs : bloqués et signalés pendant la saisie

Demande du 2026-11-25 : empêcher la création de doublons et le signaler à la
création. La v3.0.37 refusait déjà un nom + prénom **identiques** (casse et
accents ignorés : le cas MAZIMANN de 2026-09). Essai sur la v3.0.39 :
6 variantes sur 10 passaient encore — espace en tête, nom et prénom
inversés, espace ou tiret dans le nom (« DU BOIS », « Fran-çoise »), point,
faute de frappe.

- **Serveur** (`modules/players/players.am`) : deux fiches sont la même
  personne si nom et prénom ont la même clé — sans espaces, tirets,
  apostrophes ni points, casse et accents ignorés par la collation — ou si
  nom et prénom sont inversés. Appliqué à la création, à la modification et
  à l'import (une licence existante n'est plus renommée vers un doublon).
  Les espaces superflus sont retirés à l'enregistrement. Le bandeau
  d'anomalies de l'Administration rapproche aussi ces variantes parmi les
  fiches déjà en base.
- **Fenêtre « Nouveau joueur »** (`player-match.ts`) : pendant la saisie,
  message rouge et bouton « Créer » bloqué si le joueur existe déjà ;
  message orange listant les noms proches (faute de frappe, prénom composé)
  et case « J'ai vérifié : ce n'est pas la même personne » à cocher pour
  créer quand même. En modification, rien n'est demandé tant que le nom
  n'est pas changé.
- Pas de migration pour cette partie.

#### Vérifié

- API réelle sur une copie de la base de démo : les 10 variantes refusées,
  vrais joueurs distincts acceptés (« MARTIN Élodie-Anne », « MARTINEZ
  Élodie »), espaces retirés, nom vide refusé, renommage en doublon refusé,
  import (doublon, inversé, doublon dans le même fichier, licence renommée
  vers un doublon) : 1 créé, 4 signalés ; ancien doublon « Du-Bois » en base
  détecté.
- Tests unitaires `player-match.spec.ts` (6) et fenêtre réelle pilotée dans
  le navigateur (9 vérifications : rouge, orange, case à cocher, création
  confirmée, modification sans renommage).
- Non-régression : 14 pages, écran et impression identiques (hors données
  de test et paragraphe de la notice).

### Libellés « Nom ** » : un seul astérisque

Les fenêtres de saisie écrivaient « * » dans le libellé des champs
obligatoires, alors qu'Angular Material en ajoute déjà un : « Nom ** ».
Retiré de 14 libellés (joueur, club, comité, ligue, type de pénalité,
utilisateur, dont le mot de passe écrit sur plusieurs lignes). Vérifié que
chacun de ces champs est bien obligatoire (`Validators.required`), puis dans
le navigateur : 18 libellés relevés, chaque champ obligatoire affiche un
astérisque, les facultatifs aucun.

### Colonne « Licence FFT »

Demande du 2026-11-25 : dans Administration ▸ Joueurs, la colonne
« Licence » s'appelle « Licence FFT », et le champ de la fiche joueur
« Licence FFT (optionnel) ». Renommage seul, choix du club : les numéros
déjà saisis (jusqu'ici un numéro propre au club) restent dans ce champ et
sont à corriger à la main ; ils figurent toujours dans le classement du
Challenge et dans l'Export CSV. Retour délibéré du sigle FFT, retiré
partout en v3.0.39, limité à ce champ.

Vérifié : page Administration et fiche joueur dans le navigateur ; les
13 autres pages identiques à l'écran et à l'impression.

### Corriger le placement juste après le tirage, avant impression

Demande du 2026-11-25 : pouvoir ajuster le placement initial avant
d'imprimer — retardataire, erreur de pointage. Les opérations existaient
(v3.0.29, v3.0.33, v3.0.37) mais sur la page « Joueurs présents », qui
après le tirage se présente encore comme un tirage à faire ; ajouter un
retardataire à une table de 3 passait par « Remplacer un joueur » en
choisissant un Relais, ce que rien n'indiquait.

- **Manche 1, bloc « Corriger le placement avant impression »**
  (`round-detail/placement-fix.ts`), là où l'appli amène après le tirage,
  tant qu'aucun score n'est saisi, pour l'administrateur, invisible à
  l'impression :
  - **Ajouter un joueur** (ou « Nouveau joueur ») : l'appli annonce ce
    qui va se passer — place d'un Relais (table et siège nommés) s'il en
    reste, sinon tables entièrement refaites ;
  - **Remplacer un joueur** pointé par erreur : à sa place exacte, à
    toutes les manches ;
  - **Retirer un joueur** : un Relais reprend sa place ; si une de ses
    tables passerait à 2 joueurs, le serveur refuse et l'appli propose de
    refaire les tables sans lui.
- « Refaire les tables » reprend désormais les **consignes de position**
  des inscrits (enregistrées par la migration 011) : elles ne sont plus
  perdues au nouveau tirage. Le bandeau indique qui entre et qui sort
  (inscrit retiré barré).
- Les opérations serveur sont celles déjà en place, inchangées.

#### Vérifié

- API sur une copie de la base de démo (14 joueurs, 2 tables de 3,
  4 manches) : retardataire à la place exacte du Relais aux 4 manches,
  remplacement à l'identique, gardes (joueur déjà inscrit, même joueur sur
  deux Relais) ; 16 joueurs en 4 tables de 4 quand les deux Relais sont
  pris.
- Parcours complet cliqué dans le navigateur (20 contrôles) : ajout sur
  Relais, remplacement, retrait simple puis remise, ajout sans table de 3
  (17 joueurs retirés au sort, consignes conservées et respectées),
  retrait refusé puis tables refaites sans le joueur, bloc absent en
  manche 2, sur une manche déjà jouée et à l'impression.
- Non-régression : 14 pages, impression identique ; à l'écran, seul
  l'indicateur du classement en direct diffère (connexion de test).

### Classement du Challenge : seulement les tournois terminés, sans trou

Demande du 2026-11-25. Le classement d'une soirée se recalcule à chaque
table validée et le Challenge additionnait **tous** les tournois ayant des
résultats : une soirée en cours y comptait dès sa première table validée.

- **Terminé** = toutes les manches prévues générées et toutes leurs tables
  validées ; un tournoi importé (CSV) est terminé par nature
  (`ModRanking.NotFinishedReason`). Pas de migration.
- Le classement **s'arrête au premier tournoi non terminé** (choix du
  club) : un tournoi terminé plus récent attend que le précédent le soit.
- Les tournois écartés sont renvoyés à part (`pending`) avec la raison ;
  l'écran du Challenge affiche « Classement arrêté après « … » » et, pour
  chacun : « non terminé : 1 table(s) non validée(s) », « 2 manche(s) sur
  3 prévue(s) », « pas encore joué », ou « terminé, compté quand « … » le
  sera ». Colonnes, « Cumul sur N tournoi(s) », impression et PDF ne
  portent que sur les tournois comptés.

#### Vérifié

- API sur base neuve, Challenge de 6 tournois (importé, terminé, table non
  validée, terminé après un non terminé, manches manquantes, pas joué) :
  comptés et raisons exacts, points égaux au recalcul indépendant des seuls
  tournois comptés ; après validation de la table manquante, les deux
  tournois suivants entrent.
- Écran capturé (bandeau, colonnes) ; non-régression sur la base de démo :
  seule la page du Challenge change (son tournoi n'est pas terminé).

### Classement du Challenge à 15 tournois : lisible à l'écran et sur une page

Demande du 2026-11-25 : avec 15 tournois (pratique du club), le total
n'était pas visible à l'écran, et l'impression débordait. Mesure sur un
Challenge de test (15 tournois, 35 joueurs) : tableau de 2325 px pour
1046 px visibles en 1366 px, total « PC » invisible même en 1920 px,
impression A4 paysage débordante dans les deux vues. Cause : les titres
« Tournoi du 02/09/2026 », sur une ligne, imposaient ~130 px par colonne.

- **Titres courts** (`challenge-labels.ts`) : « 02/09 », « 25/11 » pour
  « Tournoi du 25 novembre » ; nom complet en info-bulle ; un nom sans
  date est conservé (et passe à la ligne).
- **Colonnes figées à l'écran** : Place / Licence / Joueur à gauche,
  Points / Pcn / PC / Particip. à droite ; les tournois défilent entre les
  deux. Bordures séparées à l'écran : en mode « collapse », le texte qui
  défile transparaissait à travers les traits des colonnes figées.
- Impression inchangée dans son principe (A4 paysage, police réduite).

#### Vérifié

- Après : 1003 px en vue « PC par tournoi » (tout tient en 1366 px) ;
  1309 px en vue détaillée, total toujours visible ; tout tient en
  1920 px ; impression A4 paysage : 1030 px pour 1062 px dans les deux
  vues.
- Tests unitaires des titres courts (dates chiffrées, en lettres, noms
  sans date, fausses dates) ; Challenge à 6 tournois sans date inchangé ;
  non-régression des 14 pages de la démo (impression identique).

### Accès direct aux tables depuis la page d'une manche

Demande du 2026-11-25 : les résultats arrivent dans le désordre ; avec
10 tables, saisir la table 10 en premier obligeait à faire défiler la page
de la manche. La page de saisie avait déjà des cartouches « Table 1 … »,
pas la page de la manche.

- Sous le titre « Manche N », une rangée de cartouches « Table 1 … Table
  N » mène directement à la saisie de la table : vert avec ✓ si validée,
  orange avec ✎ si la saisie est commencée, neutre sinon, et un compteur
  « 2/10 validées ». Toutes les manches, écran seulement.
- La page de saisie montre le même état « commencée » sur ses cartouches.

#### Vérifié

Soirée de 40 joueurs (10 tables), tables 3 et 10 validées, table 7
commencée : 10 cartouches visibles sans défiler, états et compteur exacts,
clic sur « Table 10 » → saisie de la table 10, état repris sur la page de
saisie, rien à l'impression. Non-régression : impressions identiques ;
à l'écran, seules la page de manche et la page de saisie changent.

---

## ✅ v3.0.39 — Plus aucune référence à la fédération, habillage moderne *(livré, 2026-11-25)*

**Une migration : `010_neutral_movement_label.sql`.** Installation par-dessus
la précédente, sans perte de données.

### Références à la fédération retirées

Le logiciel n'a plus de lien avec la fédération dont il est issu. Tout ce
qui est **visible** est renommé : « Règle FFT (mouvement) » devient
« Mouvement standard », « Export FFT » devient « Export CSV » (fichier
`classement-N.csv`), « Licence FFT » devient « N° de licence », l'aide ne
parle plus de la fédération, l'API répond `PABB90 API`, le service Windows
et l'unité systemd se décrivent « Gestion de tournois de tarot », les
scripts d'installation affichent `[PABB90]`. Les fonctions restent
identiques (l'export produit le même CSV).

Le libellé du mouvement de base, enregistré en base par 009, est renommé par
la **migration 010**. Seul le libellé change : les décalages, donc les
placements, sont inchangés, et le libellé n'est lu par aucun calcul. La
migration ne touche pas un libellé que le club aurait déjà modifié.

**Volontairement conservés**, car ce sont des identifiants techniques
invisibles pour l'utilisateur et les renommer casserait l'installation
par-dessus : la base `fft`, l'utilisateur `fft_user`, le volume Docker
`fft-db-data`, la variable `FFT_SEED_DEMO`, la clé de session `fft.auth`,
le fichier `lib/fft.am`, le nom du dépôt GitHub (lien « Signaler un
problème ») et le contenu des migrations 001 à 009 (règle n°1).

Corrigé au passage : l'aide et l'écran du tournoi annonçaient « Ouest −1 »
alors que le mouvement est « Ouest −2 » depuis la v3.0.32 (le calcul, lui,
était juste).

### Habillage moderne

Fond bleuté, cartes blanches à liseré et ombre douce, barre latérale avec
pastille de marque, bandeau du haut translucide, menu en pastilles, page de
connexion retravaillée, en-têtes de tableau plus lisibles, barres de
défilement fines. Uniquement du style : aucun bouton, champ ni lien
modifié, police inchangée.

### Vérifié

- Migrations par le chemin de l'installeur Windows (`cmd /c mariadb < fichier`)
  sur MariaDB 11.8 jetable : base vierge (10 migrations), base v3.0.38
  peuplée (seule la 010 s'applique, joueurs, accents et compte admin
  conservés), libellé personnalisé par le club laissé intact, rejeu forcé de
  toutes les migrations sans perte ni doublon de Relais.
- 14 pages capturées sur une soirée de démo (15 joueurs, table de 3 avec
  Relais, manches saisies) : **rendu d'impression identique au pixel près**
  avec et sans le nouvel habillage ; relevé de mise en page écran sans
  aucun retour à la ligne, débordement ni texte tronqué nouveau.
- Front compilé (`npm run build`), `server.exe` compilé sous Windows avec
  `amc` 0.8.88, API testée (connexion, routes authentifiées, écritures
  refusées sans jeton).
- Non vérifié ici : `tests/migrations.sh` (Linux, tourne en CI).

### `amalgame.lock` réaligné

L'historique des paquets `amalgame-lang` a été réécrit en amont après la
v3.0.38 : les 13 `rev` épinglés n'étaient plus ceux des tags, et l'étape CI
« Verify locked versions unchanged » aurait échoué. Vérifié pour les 13 :
même `tree` git (contenu identique) entre l'ancien et le nouveau commit,
nouveaux `rev` confirmés par `git ls-remote`, et lock identique à celui que
produit `amc package add` dans la chaîne de la release. Commit séparé.

---

## ✅ v3.0.38 — Retour terrain n°19 : le faux joueur était un Relais renommé *(livré, 2026-10-07)*

Essais du 07/10 sur la v3.0.37. **Pas de migration.**

### Ce que la v3.0.37 avait manqué

La correction précédente traitait un doublon de **fiches joueur**. Ce n'en
était pas un. Trois observations l'ont établi :

1. Aucun bandeau orange n'apparaissait — or l'endpoint fonctionne : il n'y
   avait donc pas deux fiches `is_relais = FALSE` de même nom.
2. La liste « Retirer un joueur du placement », qui montre les **inscrits**,
   ne proposait qu'un seul MAZIMANN : le second n'était pas un inscrit.
3. Le retrait a répondu « Plus aucun Relais disponible sur cette manche » —
   preuve que les **trois** Relais étaient déjà assis.

**Une ligne `players` avec `is_relais = TRUE` portait le nom
« MAZIMANN Aurélien ».** Elle est alors invisible partout : la liste des
joueurs filtre les Relais, l'ancienne détection de doublons aussi. Mais la
mise en place l'assoit en Nord d'une table de 3 — et la feuille de marque
montre ce joueur à deux tables. D'où « Relais 1 » absent des placements des
30/09 et 07/10.

**Le placement était juste.** 29 joueurs = 5 tables de 4 + 3 tables de 3.
Seul le nom affiché était faux : il ne fallait pas refaire le tirage.

### Corrections

- La détection d'anomalies couvre désormais les **deux** formes : fiches de
  même nom, et Relais portant autre chose que « Relais N ». Le bandeau
  d'Administration ▸ Joueurs les distingue et explique la conséquence.
- Bouton **« Rendre aux Relais leur nom »** : réécrit « Relais 1 », « 2 », « 3 »…
  Un Relais n'étant pas une personne, son nom ne porte aucune donnée.
- **Un Relais ne se renomme plus** : `PUT /api/players/:id` le refuse.
- L'import ne peut plus écraser un Relais (`is_relais = FALSE` ajouté aux
  deux requêtes de rapprochement).

### Comment la ligne a été corrompue : inconnu

Aucun chemin du code actuel ne renomme un Relais — vérifié sur l'ensemble des
écritures dans `players`, et sur l'historique git. L'origine est probablement
une version antérieure ou une manipulation directe. Les portes sont fermées
et l'état réparable ; la cause première reste non établie, et c'est dit ici
plutôt que supposé.

### Vérifié

État de sa base reproduit sur une base jetable (un Relais renommé
« MAZIMANN Aurélien », un joueur « MAZIMANN AURELIEN ») : la liste des
joueurs n'en montre qu'un, l'ancienne détection ne voyait rien, la nouvelle
nomme la fiche n°1 comme Relais, la réparation rend « Relais 1 », il ne reste
aucune anomalie, et renommer un Relais est refusé.

---

## ✅ v3.0.37 — Retour terrain n°18 : le doublon qui a bloqué la soirée *(livré, 2026-10-06)*

Retour du tournoi du 30/09 et essais du 02/10. **Pas de migration** :
installation par-dessus la précédente, sans perte de données.

### Un joueur assis à deux tables — le défaut bloquant

MAZIMANN Aurélien apparaissait **une seule fois** dans les joueurs présents,
et pourtant deux fois dans le placement : table 2 en Sud
(« MAZIMANN AURELIEN ») et table 6 en Nord (« MAZIMANN Aurélien »), à la
place du Relais 1. Avec 37 présents, le placement correct est 7 tables de 4
et 3 tables de 3 ; la 38ᵉ place n'aurait pas dû exister.

**Deux fiches coexistaient pour la même personne**, ne différant que par la
casse et un accent. Rien ne l'empêchait : `players` ne porte qu'un index
`idx_players_name`, pas de contrainte d'unicité, et `Create` ne vérifiait
rien. L'import, lui, *signalait* le doublon — puis insérait quand même.

La garde de la substitution existait pourtant (`teams.am`), mais elle compare
des **identifiants** : deux fiches, deux ids, elle laisse passer.

Quatre corrections :

- **Création refusée** si un joueur porte déjà ce nom et ce prénom. La
  collation de la base (`utf8mb4_unicode_ci`) ignorant casse et accents, une
  simple égalité SQL rapproche « AURELIEN » et « Aurélien » — aucune
  normalisation maison n'est nécessaire. Le renommage d'une fiche est
  contrôlé de la même façon.
- **Import** : une ligne faisant doublon est désormais **ignorée**, plus
  seulement signalée.
- **Substitution** : en plus des identifiants, on compare les **noms**. Le
  message nomme les deux fiches et renvoie vers Administration.
- **Doublons existants** : `GET /api/players/duplicates` les liste, et
  Administration ▸ Joueurs affiche un bandeau tant qu'il en reste, avec le
  nombre d'inscriptions de chaque fiche — celle à `0 inscription` est celle à
  supprimer.

> **À faire sur la base du club :** le doublon MAZIMANN y est toujours. Le
> bandeau d'Administration le désigne ; supprimer la fiche à 0 inscription.

**Pas de contrainte `UNIQUE` en base**, volontairement : la base du club
contient déjà le doublon, une migration `UNIQUE` échouerait à l'installation.
Le contrôle est applicatif, et le nettoyage se fait depuis l'écran.

### Retirer un joueur déjà placé

Demandé après l'incident, et c'est le moyen de s'en sortir sans tout refaire.
`DELETE /api/sub-tournaments/:id/players/:playerId` : un Relais reprend la
place du joueur sur **toutes** les manches, la table passe de 4 à 3. Exact
inverse de la substitution. Refusé si la table est déjà à 3 (elle tomberait à
deux joueurs) ou si une table du joueur est déjà validée — un résultat acquis
ne se fausse pas. Le bouton est sur la page des joueurs présents.

### Le dernier administrateur pouvait être supprimé

`DeleteUser` n'avait **aucune garde**. Supprimer le seul compte admin — ou le
sien — fermait définitivement l'accès à Administration, puisque créer un
compte exige déjà le rôle admin. Les deux cas sont refusés, avec un message
qui dit quoi faire.

### Correction d'une donne déjà enregistrée

En saisie donne par donne, corriger un score ne recalculait plus le dernier
siège (Ouest) : le rééquilibrage ne se déclenchait que sur une case marquée
« auto », marque absente d'une donne relue depuis la base. Une ligne complète
et sans case auto recalcule désormais le dernier siège — sauf si c'est
justement celui qu'on corrige, auquel cas la somme passe au rouge et
l'utilisateur tranche.

### Impression du classement du Challenge : colonnes décalées

Les en-têtes ne tombaient pas en face des colonnes : sous « Joueur »
s'affichaient des PC. Le CSS d'impression masquait la **cellule** `.lic` sans
masquer son **en-tête** — le corps perdait une colonne, l'en-tête non, et
toute la ligne glissait d'un cran. Masquer une colonne en CSS ne peut pas
fonctionner dans un tableau.

Les colonnes superflues au papier sont donc **retirées du rendu**, en-tête
comprise, et la largeur des groupes de dates suit. À l'impression :

- vue « PC par tournoi » → Place, Joueur, PC par date, PC cumulés,
  Participations ;
- vue « Points / PCN » → Place, Joueur, Points par date, cumul des points,
  PC, Participations.

Licence et PCN ne sont plus imprimés dans aucune des deux. L'écran, lui, ne
change pas.

### Vérifié

Scénario du 30/09 rejoué sur une base jetable contenant le doublon : la
substitution du Relais par la seconde fiche est refusée en nommant les deux
fiches, et une seule place reste occupée par un MAZIMANN ; un remplaçant
légitime passe toujours et la table de 3 redevient une table de 4. Retrait
d'un joueur placé : le Relais reprend sa place, l'inscription disparaît, et
un second retrait sur la même table est refusé. Comptes : suppression du
dernier admin refusée, suppression de son propre compte refusée, suppression
d'un autre admin acceptée (204).

### Reporté à sa demande

Tableau PCN dédié, calculable sur une période donnée et transmissible à la
fédération (imprimé ou fichier, format à définir) — « À DEFINIR POUR UNE
VERSION FUTURE ».

---

## ✅ v3.0.36 — Retour terrain n°17 : Administration visible en consultation *(livré, 2026-09-30)*

Essais du 30/09 au soir. **Pas de migration** : installation par-dessus la
précédente, sans perte de données.

### « En tant qu'utilisateur, je n'ai plus accès à Administration »

Remarque juste, et troisième occurrence du **même défaut** après le
remplacement du Relais (n°14) et l'export FFT (n°14) : une fonction annoncée
mais inatteignable depuis l'écran. La v3.0.33 grisait bien Sauvegarder et
Restaurer pour les non-administrateurs — sauf que tout le menu Administration
était masqué par `adminGuard`. Le grisé promis n'était jamais visible, et un
utilisateur perdait du même coup la consultation des joueurs, des clubs et
des paramètres.

L'écran est désormais accessible à tout compte connecté, **en lecture
seule** :

- un bandeau « Consultation seule » en tête, hors administrateur ;
- listes joueurs / clubs / pénalités visibles, boutons d'action grisés ;
- paramètres (club par défaut, nombre de manches) affichés, champs grisés ;
- Sauvegarder et Restaurer grisés, comme annoncé ;
- onglet **Utilisateurs masqué** : il expose la liste des comptes, et le
  serveur la refuse de toute façon (403). On ne la demande donc plus, pour ne
  pas ouvrir l'écran sur une erreur sans objet.

Aucune permission n'a été élargie. La règle du serveur est inchangée, l'écran
se contente de la dire avant le clic. Vérifié avec un vrai compte `arbitre` :

```
GET  /settings /players /clubs /penalty-types   200   (l'écran s'affiche)
PUT  /settings                                  403
POST /players /clubs /penalty-types             403
GET  /users /backup   POST /restore             403
```

…et après ces tentatives, `rounds_default` valait toujours 4, aucun joueur
« PIRATE » n'avait été créé.

---

## ✅ v3.0.35 — Retour terrain n°16 : l'installation qui échouait une fois sur deux *(livré, 2026-09-30)*

Essais du 30/09 après-midi. **Pas de migration** : installation par-dessus la
précédente, sans perte de données.

### « Je dois m'y reprendre à deux fois pour que l'installation démarre »

Le message exact :

```
Une erreur est survenue lors du remplacement d'un fichier existant :
DeleteFile a échoué ; code 5. Accès refusé.   →  C:\PABB90\server.exe
```

**Le service PABB90 tournait encore pendant la copie des fichiers.** Windows
refuse de remplacer le binaire d'un processus vivant. Le seul `sc stop` du
script vivait dans `InstallService()`, qui s'exécute en `ssPostInstall` —
c'est-à-dire **après** l'extraction. La deuxième tentative réussissait parce
que la première, avortée, avait laissé le service arrêté.

`PrepareToInstall()` s'exécute avant le premier fichier copié : le service y
est maintenant arrêté, puis on **attend son arrêt effectif** (`sc stop` rend
la main aussitôt, sans attendre), jusqu'à 15 secondes, avec `taskkill` en
dernier recours. Une première installation, sans service existant, passe son
chemin.

### La CI compile désormais l'installeur

Ce script Inno contient tout le Pascal Script de l'installation — arrêt du
service, migrations, environnement — et **rien ne le vérifiait**. Seul le
workflow Release le compilait, et il ne part que sur un tag : une faute de
syntaxe ne se serait vue qu'après avoir livré. Un travail `installer` compile
`setup.iss` à chaque poussée, avec des fichiers vides à la place des binaires,
puisqu'on ne valide que le script.

### Confirmé par le club sur la v3.0.34

Le mot de passe est bien demandé au lancement, et la sauvegarde fonctionne —
fichier copié sur clé USB. Les deux corrections du retour n°15 tiennent.

---

## ✅ v3.0.34 — Retour terrain n°15 : la sauvegarde qui échouait *(livré, 2026-09-30)*

Premiers essais de la v3.0.33 par le club, le 30/09. **Pas de migration** :
installation par-dessus la précédente, sans perte de données.

### « La sauvegarde a échoué » — et rien pour savoir pourquoi

Deux défauts superposés, l'un masquant l'autre.

**Le message.** Le front demandait la réponse en `Blob`, pour enregistrer le
`.sql` tel quel. En cas d'erreur, le corps JSON du serveur arrive lui aussi
en `Blob` : `err.error.error` était donc vide et toute panne se résumait au
repli « la sauvegarde a échoué ». Le serveur écrivait un diagnostic que
personne ne lisait. Le corps est maintenant décodé, et le message s'affiche
dans une boîte de dialogue — il tient sur plusieurs lignes.

**La cause.** Le service tourne en **LocalSystem**, dont le `PATH` ne
contient pas `C:\Program Files\MariaDB 11.8\bin`. Or `Config.Get()` retombe
sur son défaut dès que la variable est absente **ou vide** : si
`FindMysqlDumpExe()` de l'installeur n'avait rien trouvé, le serveur lançait
`mysqldump` tout court, introuvable pour lui. Et `.env` ne le rattrapait
pas : `Config` le lit dans le répertoire courant, qui vaut `system32` pour
un service — seul le registre compte.

Trois corrections :

- Le serveur **cherche lui-même** l'outil : la configuration d'abord, puis
  les dossiers d'installation MariaDB (12.0 → 10.11, `mariadb-dump.exe` puis
  `mysqldump.exe`), le PATH en dernier. Il ne dépend plus de ce que
  l'installeur a su deviner.
- Le **dossier de travail** n'est plus supposé : `BACKUP_TMP`, `TEMP`, `TMP`,
  `/tmp`, `.` sont essayés dans l'ordre, et on garde le premier où l'on sait
  réellement écrire. Le repli `/tmp` en dur n'existe pas sous Windows, et
  l'échec d'écriture du fichier d'options n'était pas contrôlé — mysqldump
  échouait alors sur un `--defaults-extra-file` introuvable. Les quatre
  chemins d'installation écrivent désormais `BACKUP_TMP`.
- `Process.RunCapture` remplace `Process.Run` : l'erreur porte maintenant le
  code de sortie, **l'outil employé, le dossier de travail et le message du
  système**. Un diagnostic à distance tient en une copie d'écran.

Au passage, `--result-file=` remplace la redirection `>`, et `-e "source …"`
la redirection `<` : les outils écrivent et lisent les fichiers eux-mêmes.
(La redirection fonctionnait — `Process.Run` passe par `system()`, donc
`cmd.exe /c` sous Windows — mais une dépendance de moins au shell est une
cause de panne de moins.)

Vérifié sur base jetable : cycle complet sauvegarde → suppression →
restauration à l'identique ; 401 sans jeton ; fichier qui n'est pas une
sauvegarde refusé ; aucun temporaire laissé. Et, outil rendu introuvable
exprès, le message obtenu est :

```
Sauvegarde impossible (code 127).
Outil : …/pas-la
Dossier de travail : …
Message : sh: 1: …/pas-la: not found
```

### Le mot de passe n'était toujours pas demandé au lancement

`sessionStorage` ne suffisait pas. Le raccourci du bureau est une simple URL
vers `localhost:3000`, et Chrome comme Edge **restaurent le sessionStorage**
avec les onglets qu'ils rouvrent : le programme se retrouvait déjà connecté.
Aucun choix de stockage ne corrige cela.

La session porte donc un horodatage de dernière activité, rafraîchi à chaque
appel à l'API, et elle est jetée au-delà de **4 heures d'inactivité**. Une
soirée de tournoi étant une suite ininterrompue de saisies, personne n'est
déconnecté en cours de route ; d'une soirée à l'autre, la question est
toujours posée. Le jeton que la v3.0.32 avait laissé dans `localStorage` est
effacé au premier lancement.

*Si le club préfère la version stricte — mot de passe à chaque ouverture,
quitte à le ressaisir après un simple rafraîchissement de page — c'est un
réglage d'une ligne.*

### Revenir à la saisie depuis un classement

Consulter le classement de la manche 2 pendant la saisie de la 3e obligeait
à repasser par la page du tournoi. Le classement général porte maintenant un
bouton **« Reprendre la manche N »**, qui pointe la première manche dont
toutes les tables ne sont pas validées — la dernière si tout l'est.

---

## ✅ v3.0.33 — Retour terrain n°14 : sauvegarde intégrée, ajout d'un joueur après placement *(livré, 2026-09-30)*

Conversation WhatsApp des 26 et 27/09, après plusieurs soirées sur la
v3.0.32. **Pas de migration de base** : rien ne change dans le schéma,
l'installation se fait par-dessus la version précédente sans perte de
données. Sauvegarder quand même avant, maintenant que c'est un bouton.

### Ajouter un joueur quand les tables sont déjà faites *(priorité demandée)*

Un retardataire arrive après le tirage au sort, et il n'y a pas de table de
3 où l'asseoir. Il fallait tout reprendre à la main. La page des tables
propose maintenant **« Ajouter un joueur et refaire les tables »** : le
joueur est pointé, puis les places de la soirée sont retirées et retirées au
sort avec l'effectif complet. Double confirmation, et le bouton disparaît
dès qu'un score est saisi — ce qui est déjà joué ne peut pas être perdu par
inadvertance.

Quand il existe une table de 3, l'ancien chemin reste le bon : le joueur
prend la place du Relais, sans rien retirer au sort.

### Le remplaçant d'un Relais n'apparaissait dans aucun classement

Signalé comme un bug de classement, c'en était un d'accessibilité : la
substitution d'un Relais **n'était pas proposée** à l'écran. La liste
déroulante était alimentée par la liste des joueurs, dont les Relais sont
exclus par construction — la fonction existait côté serveur, elle était
inatteignable. Les places tenues par un Relais sont maintenant listées, et
le joueur qui en prend une est rattaché à l'équipe de la manche 1.

Au passage, le classement d'un tournoi partait des seules équipes. Il part
désormais des équipes **ou** des places occupées : un joueur entré en cours
de soirée ne peut plus passer à travers.

### Le bouton « Manche N+1 » semblait inactif

Il changeait bien l'adresse, mais pas l'écran. La page d'une manche lisait
son numéro une seule fois à l'ouverture (`snapshot`) ; Angular réutilisant
le composant d'une manche à l'autre, l'affichage restait sur la manche
précédente. Elle suit maintenant le paramètre de route. Le bouton a aussi
été ajouté en tête des pages de saisie d'une table, d'où il manquait.

### L'export vers la fédération n'avait aucun bouton

Le CSV au masque fédéral, annoncé en v3.0.30, était produit par le serveur
mais **aucun écran ne l'appelait**, et l'adresse utilisée par le front ne
correspondait pas à la route (`/ranking/export-pcn.csv` contre
`/export-pcn.csv`, soit un 404). Bouton **« Export FFT »** sur le classement
général du tournoi, adresse corrigée. Vérifié sur une base jetable :
l'ancienne adresse répondait 404, la nouvelle renvoie l'en-tête
`NumLicenceJoueur;NomJoueur;PrenomJoueur;Pcn;Pp`.

### Sauvegarder et restaurer depuis l'application

Jusqu'ici la sauvegarde demandait une invite de commandes. **Administration
▸ Paramètres** porte maintenant deux boutons, grisés hors compte
administrateur (le serveur refuse la route de son côté) :

- **Sauvegarder** : `mysqldump` de toute la base, téléchargé sous
  `pabb90-<base>-<date>-<heure>.sql`, avec un rappel de le copier sur une
  clé.
- **Restaurer…** : choix d'un `.sql`, confirmation nommant le fichier et
  disant ce qui sera perdu, puis réinjection. Le serveur refuse un fichier
  qui ne porte pas l'en-tête `mysqldump`, pour qu'un fichier choisi par
  erreur ne parte pas dans la base.

Les chemins de `mysqldump` et `mysql` sont écrits par les quatre chemins
d'installation (`setup.iss`, `install.sh`, `install.ps1`, image Docker) dans
`.env` et dans l'environnement du service ; l'installeur les réécrit à
chaque passage, une mise à jour par-dessus suffit donc.

Vérifié de bout en bout sur une base jetable : 12 joueurs créés, sauvegarde
(31 Ko, 23 tables), suppression des 12, restauration → 12 joueurs, relus par
l'API. Sans jeton : HTTP 401. Fichier qui n'est pas une sauvegarde : refusé
avec un message en clair. Aucun fichier temporaire laissé derrière.

### Confort de saisie

- Saisie donne par donne : choisir le preneur amène le curseur dans la case
  Score de la même ligne, et la dernière donne s'enregistre d'elle-même.
- Le mot de passe est redemandé à chaque lancement du programme : la session
  ne survit plus à la fermeture du navigateur.

### Confirmé par le club

L'interprétation des mouvements fédéraux est la bonne : « le joueur de la
table 8 en position N−1 se déplace à la table 5 en position N ». Rien à
changer sur la v3.0.32.

### En attente d'arbitrage

Import de la liste fédérale des licenciés (plusieurs milliers, saisie par
recherche), gestion multi-clubs, mode « tournoi simple » hors challenge,
renommage du programme. Rien n'est engagé tant que ce n'est pas tranché.

---

## ✅ v3.0.32 — Retour terrain n°13 : mouvements FFT conformes, tables de 3 espacées *(livré, 2026-09-25)*

Mémo `feedback/2026-09-25/` (version 3.031), après une soirée à 37 joueurs.

### Les mouvements n'étaient pas ceux de la FFT (migration 009)

Deux écarts, corrigés :

- Le mouvement de base appliquait **Ouest −1**. Le règlement fédéral impose
  Nord fixe, Sud +1, Est +2, **Ouest −2** (valable pour 5, 7, 11, 13, 17, 19,
  21 tables et au-delà).
- Le mouvement dépend aussi de la **position jouée**, pas seulement du
  nombre de tables. `movement_patterns` n'avait qu'une ligne par nombre de
  tables ; elle porte maintenant une colonne `position`, et les tableaux
  fédéraux sont chargés : 6 tables (Ouest −1, position 3 Ouest +3, position 4
  Ouest −2), 8 (Ouest −1, position 5 Sud +2 Est +3, position 6 Est +4), 9
  (positions 4 et 5 Est +3 Ouest −3), 10 (Ouest −1, position 6 Est +3 Ouest
  −2), 12, 14, 15, 16, 18, 20. La recherche va du plus précis au plus
  général : (tables, position) → (tables, toutes) → mouvement de base.

Vérifié sur une base jetable : 10 tables position 2 → S +1, E +2, O −1 ;
position 6 → S +1, E +3, O −2 ; 7 tables → O −2.

*Hypothèse à confirmer* : « en Nᵉ position, Ouest −3 » est interprété comme
le mouvement qui **amène** à la manche N (depuis la N−1). À vérifier contre
un tournoi réel.

### Tables de 3 espacées

Le Relais d'une table de 3 est fixe, donc la table garde son numéro toute la
soirée. Quand les tables de 3 se suivaient (8, 9, 10), un joueur qui avance
d'une table les enchaînait **trois manches d'affilée**. Les numéros des
tables de 3 sont désormais répartis sur l'ensemble du tournoi : sur 10
tables dont 3 de 3, elles tombent en 2, 6 et 9.

### Un Relais peut céder sa place

Un joueur oublié au pointage rejoint une table de 3 : « Remplacer un
joueur » accepte maintenant un Relais comme joueur à remplacer. Le nouveau
venu prend sa place sur **toutes** les manches et rejoint l'équipe, la table
passe de 3 à 4. Vérifié : 6 places transférées, table à 4 joueurs.

### Classements

- Le cumul « après la manche N » affiche une **colonne par manche** (1..N) et
  **ignore les manches suivantes**, même déjà saisies. Vérifié : manche 3
  saisie à 300 points, le cumul après la manche 2 reste à 120.
- Manche 1 : le bouton « Général après la manche 1 » disparaît, il doublait
  le classement de la manche. Dernière manche : il devient « Classement
  général ».
- Impression du classement général resserrée (37 joueurs tenaient sur 4
  pages), licence masquée au papier.
- Un bandeau explique les PCN à zéro : l'indice PCN du tournoi vaut 0.

### Saisie

- L'ordre du club est score, preneur, Entrée : Entrée depuis la **case du
  preneur** enchaîne sur la donne suivante, ou valide la table à la dernière.
  Seul le champ avait cette touche jusqu'ici.
- Aucune case de joueur n'est pré-remplie ; seules les places vides portent
  un 0 figé. À l'enregistrement, **deux scores à 0 ou plus** demandent
  confirmation.
- Les onglets de tables validées passent en gras et vert foncé.

### Sécurité et notice

- Suppression d'une manche ou d'un challenge : **double confirmation**.
- Notice : les mouvements FFT (base et tableaux par nombre de tables), la
  sauvegarde de la base, les systèmes supportés. Nom du club centré dans le
  bandeau.

### Demandé, non traité dans cette version

- **Liste FFT** (plusieurs milliers de licenciés, saisie par recherche de nom
  au lieu de cases à cocher) et **gestion multi-clubs** des joueurs.
- **Mode « Tournois simples »**, hors challenge.
- **Ajouter un joueur quand le placement est déjà fait et qu'il n'y a aucune
  table de 3** : il faut aujourd'hui refaire le pointage. Le cas avec Relais
  est réglé ci-dessus.
- Renommage du programme (TAROT 2.0) et échecs d'installation au premier
  essai (à reproduire).

---

## ✅ v3.0.31 — Retour terrain n°12 : enchaînement de la saisie et de la soirée *(livré, 2026-09-16)*

Essais du 15 au soir sur un tournoi de 7 tables. Tout est côté écran, le
back n'a pas bougé.

### Deux anomalies

- **Feuilles de marque** : le sélecteur affichait « toutes » alors que le
  filtre valait « manche 1 » (7 feuilles au lieu de 28). Un `<select>` natif
  ne suit pas `[value]` quand ses options sont rendues après coup : chaque
  option porte maintenant son propre `[selected]`, et les libellés disent
  « manche 1 » plutôt que « 1 ».
- **Joueurs présents** : après le tirage, la liste à cocher était vide — les
  inscrits en sortent par construction. Un bandeau rappelle désormais qui
  est inscrit, avec le compte, pour vérifier le pointage d'un coup d'œil.

### La saisie s'enchaîne toute seule

- Résultat global : `Entrée` sur la dernière valeur (le 4ᵉ score étant
  calculé) **enregistre et valide la table**, et annonce la table suivante à
  saisir.
- Détail donne par donne : le curseur part de la colonne **Score** et non de
  Nord, le score se saisit **avant** de cocher le preneur (le champ n'est
  plus bloqué tant qu'aucun preneur n'est coché), et `Entrée` sur la
  dernière donne enregistre et valide la table.

### Enchaînement de la soirée

- « Manche suivante » sur une manche **y navigue** au lieu d'en créer une et
  de régénérer le placement : les manches sont générées d'avance, l'ancien
  comportement proposait de refaire un tirage et de perdre les scores. Il ne
  crée une manche que si la suivante n'existe pas.
- « Régénérer la mise en place » devient « Refaire le tirage des places »,
  réservé à l'admin et **désactivé dès qu'un score est saisi** sur la manche,
  avec l'explication en infobulle. Il sert à retirer les places avant de
  jouer.
- Classement d'une manche : bouton « Manche N+1 » qui ouvre directement la
  manche suivante, et « Classement général après la manche N » qui pointe le
  cumul correspondant.

### Lisibilité

- Le bandeau `NOSENOSE…` des feuilles de marque passe en gras et plus gros,
  à l'écran comme au papier.
- Le marqueur « éq.5 » à côté des noms disparaît de la page d'une manche :
  il désignait l'équipe du tirage initial, sans utilité une fois les tables
  formées.
- Classement général : les colonnes « Total » et « Général » étaient
  identiques faute de pénalité. Une seule colonne s'affiche, et les deux
  reviennent si une pénalité s'applique.
- Notice : « en plusieurs manches (4 par défaut au club) et en donnes
  libres ».

Pas de migration de base sur cette version.

---

## ✅ v3.0.30 — Retour terrain n°11 : classement live réparé, manches renumérotées, export FFT *(livré, 2026-09-15)*

Questions et essais des 14 et 15/09 (WhatsApp).

### Le classement live ne s'est jamais connecté

Le bandeau affichait « Déconnecté » en permanence, pris pour un bouton de
connexion à la fédération. C'était le statut du classement temps réel, et il
était juste : le serveur Socket.IO écoute sur **son propre port** (3001),
alors que le front, servi sur 3000, l'y cherchait. En développement le proxy
masquait le problème. Le front dérive maintenant l'adresse du port
`socketPort`, et le libellé devient « Mise à jour automatique » ou
« Rafraîchir à la main », avec une infobulle qui dit ce que ça change.

### Manches : suppression et renumérotation

Supprimer la manche 1 laissait « Manche 2 … Manche 5 », sans moyen de
revenir à 1 : la numérotation venait de `MAX(round_number) + 1`. Les manches
suivantes sont désormais **renumérotées** à la suppression (décrément par
ordre croissant, la clé unique n'est jamais violée), et une corbeille a été
ajoutée sur chaque ligne de manche de la page du tournoi — il fallait entrer
dans la manche pour la supprimer. Vérifié : 5 manches, suppression de la 1re
→ [1,2,3,4] ; suppression de la dernière → [1,2,3], les places restent
attachées à leur manche.

### Export vers la fédération

Le CSV fusionnait nom et prénom en une colonne. Le masque du classeur
fédéral (feuille « Masque » du challenge FFT) attend
`NumLicenceJoueur;NomJoueur;PrenomJoueur;Pcn;Pp` : l'export s'y conforme, et
les Relais en sont exclus. Le calcul PCN lui-même est inchangé — il vient du
portage de l'outil d'origine (PCN de base = `nb_tables × 40 × indice`, suite
géométrique d'abattement `0,69 + (nb_tables − 3) × 0,01`, plafond 80, sur
les `2 × nb_tables` premiers) et **n'a pas été validé contre le règlement
fédéral**, faute de source. À confronter à un classement FFT réel.

### Classement du Challenge jusqu'à 15 tournois

Un trimestre en compte jusqu'à 15, soit plus de 50 colonnes en vue
détaillée. La police et les marges se réduisent automatiquement au-delà de
12 puis 24 colonnes, l'impression est forcée en A4 paysage et la licence est
masquée au papier.

### Confort

- Le mode de formation des tables se change **après** création, depuis la
  page du tournoi : il n'était accessible qu'à la création, d'où l'impression
  qu'il avait disparu. Il ne s'applique qu'aux manches générées ensuite.
- Bouton « Envoyer » sur le classement : ouvre un brouillon Gmail avec objet
  et texte. Un navigateur ne peut pas y joindre le PDF, l'utilisateur le
  glisse lui-même ; c'est dit à l'écran et dans la notice.

Pas de migration de base sur cette version.

---

## ✅ v3.0.29 — Retour terrain n°10 : remplacer un joueur, saisie donne par donne, détails *(livré, 2026-09-12)*

Mémo `feedback/2026-09-12/` (version 3.028) et retour WhatsApp du 10/09 au
soir.

### Remplacer un joueur (le point bloquant)

Une case cochée à côté de la bonne au pointage des présents, la soirée
lancée : impossible de corriger, et les points sont allés à un absent.
`POST /api/sub-tournaments/:id/substitute` reprend l'inscription, **les
places de toutes les manches** et les lignes de classement, puis recalcule.
Les scores restent attachés à la table : ils changent simplement de
titulaire. Écran « Joueurs » du tournoi, carte « Remplacer un joueur ».
Fonctionne aussi sur une soirée terminée, ce qui répare les données déjà
saisies — et corrige du même coup le classement du Challenge, sans avoir à
bricoler des points à la main.

Refusé, avec message : même joueur des deux côtés, remplaçant déjà inscrit
(il jouerait deux fois), joueur à remplacer non inscrit, Relais d'un côté ou
de l'autre.

### Saisie donne par donne

- Le preneur se coche (une case par orientation) au lieu d'une liste
  déroulante.
- Nouvelle colonne **Score** entre « Preneur » et « N » : on saisit le
  résultat de la donne, le preneur marque trois fois ce score et les trois
  autres son opposé. Entrée passe à la donne suivante. Les cases N/S/E/O
  restent modifiables à la main.
- **Bug corrigé** : après une saisie détaillée, le mode « Résultat global de
  la table » affichait des cases vides alors que les totaux existaient. Il
  montre désormais le total de la table, avec un avertissement expliquant
  qu'enregistrer là remplacerait les donnes détaillées.

### Feuilles de marque

Bandeau `NOSENOSE…` juste au-dessus du tableau pour suivre le donneur,
« Preneur » devient « Preneur & Contrat », et les deux lignes Total + et
Total − sont fusionnées en une seule ligne **Total** (les plus à gauche, les
moins à droite).

### Classement général manche par manche

`GET /api/sub-tournaments/:id/ranking-detail` : le classement général avec
une colonne par manche, comme le classement du Challenge a une colonne par
tournoi. Les Relais sont exclus de tous les classements.

### Détails

- Le calendrier de création d'un challenge affichait la date en anglais :
  locale `fr-FR` fournie à l'application et au sélecteur de date.
- Le nom par défaut d'un tournoi passe de `12/09/2026` à `12092026`.
- « Mouvement (règle fédérale) » devient « Règle FFT (mouvement) ».

Vérifié (server-ci, base jetable, 2 manches saisies et validées) : après
remplacement, le joueur absent disparaît du classement du tournoi et du
Challenge, le remplaçant récupère ses points et ses deux manches, les
places en base ont changé de titulaire ; les quatre refus renvoient le bon
message ; détail par manche cohérent. Rendu écran et papier non testé ici.

### Non retenu pour l'instant

L'ajustement manuel de points sur le classement du Challenge (suggéré via
les pénalités) : le remplacement de joueur corrige la cause, donc le
besoin tombe. À reprendre si un cas non corrigeable à la source apparaît.
Au passage, un défaut connu à traiter alors : une pénalité saisie sur un
challenge est aujourd'hui appliquée au classement de **chacun** de ses
tournois.

---

## ✅ v3.0.28 — Retour terrain n°9 : feuilles de marque au format club, placement par niveau *(livré, 2026-09-10)*

Retour du 10/09 après une vraie soirée à 8 tables.

### Feuilles de marque

Une soirée de 4 manches × 8 tables sortait sur 32 pages A4. Désormais
**deux feuilles par page**, chacune tenant dans une demi-page, séparées par
un trait de découpe. Le tableau reprend le format papier du club : deux
colonnes par orientation, « + » et « − », puis une ligne **Total +**, une
ligne **Total −** et une ligne **Total général**. Sélecteur de manche en
haut de l'écran, et le nombre de feuilles et de pages est annoncé avant
d'imprimer.

### Saisie au clavier

À l'ouverture d'une table, le curseur se place directement dans la case
Nord ; Entrée enchaîne sur Sud, Est puis Ouest. Complète le passage de case
en case livré en v3.0.27.

### Placement par niveau (migration 008)

`sub_tournaments.placement_mode`, choisi à la création du tournoi :

| Mode | Effet |
|---|---|
| `movement` | mouvement fédéral, comme avant — défaut |
| `level_last` | mouvement, sauf la dernière manche formée par niveau |
| `level` | dès la manche 2, tables formées par niveau |

« Par niveau » : les 4 meilleurs du classement cumulé ensemble, les 4
suivants ensemble, etc. Les orientations sont tirées au sort dans chaque
table. Une table de 3 prend les derniers du classement et reçoit un Relais
en Nord — jamais de table de 2, la décomposition en tables de 4 et de 3 est
la même que pour le tirage initial.

Conséquence assumée : une manche par niveau dépend de la précédente, donc
elle **n'est plus générée d'avance**. Le serveur refuse de la former tant
que toutes les tables des manches précédentes ne sont pas validées, avec le
nombre de tables manquantes dans le message. Le bouton « Générer la manche
N par niveau » apparaît sur la page du tournoi, et rappelle de réimprimer
placement et feuilles de marque. En mode `movement`, rien ne change : tout
est généré au tirage au sort.

### Classement général après chaque manche

`GET /api/sub-tournaments/:id/ranking?through_round=N` : cumul des tables
validées des manches 1 à N (les pénalités, qui portent sur le challenge,
restent réservées au classement final). Un bouton « Général après la manche
N » est proposé à côté de chaque manche. C'est aussi ce classement qui sert
à former les tables par niveau.

Vérifié (server-ci, base jetable, 11 joueurs = 2 tables de 4 + 1 de 3) :
refus tant que la manche 1 n'est pas validée ; après validation, table 1 =
les 4 premiers du classement, table 3 = les 3 derniers plus le Relais ;
bascule correcte en `level_last` ; mode `movement` inchangé ; cumuls après
manche 1 et 2 cohérents avec le classement général. Rendu papier non testé
ici.

---

## ✅ v3.0.27 — Retour terrain n°8 : points du Challenge, notice, confort de saisie *(livré, 2026-09-10)*

Sept points remontés sur la v3.0.26.

### Points du Challenge faux en fin de classement

Constaté : la suite des points passait de 10 à 8 (le 9 manquait) et les deux
derniers se retrouvaient ex aequo 38ᵉ à 1 point avec des scores différents.
Cause : les points étaient calculés depuis `rankings.place` brute
(`n - place + 1`, borné à 1). Sur un classement importé, une ligne écartée
(celle sans nom du CSV) laisse un trou dans les places, et la dernière place
(40 pour 39 joueurs classés) tombait à 0 puis était remontée à 1 — d'où le
faux ex aequo. Le calcul se fait maintenant sur le **rang réel** dans la
liste triée ; deux joueurs à la même place gardent le même nombre de points.
Vérifié sur le CSV du club : 39 points distincts, de 39 à 1, sans trou ; et
sur un cas d'ex aequo volontaire : 4, 3, 3, 1.

### Suppression d'un challenge

La liste des challenges n'avait aucun bouton de suppression, alors que l'API
existait — d'où l'impossibilité de retirer le challenge d'essai. Corbeille
ajoutée sur chaque ligne (admin), avec confirmation détaillée. La base
cascade correctement : tournois, manches, scores et classements partent,
les joueurs restent. Vérifié.

### Pointage des présents perdu

Cocher des joueurs, aller corriger une fiche en administration, revenir : la
sélection était repartie à zéro. Elle est désormais conservée par le
navigateur, par tournoi (sélection **et** orientations choisies), et effacée
après le tirage au sort.

### Corriger un nom sans tout défaire

Crayon à côté de chaque joueur dans le pointage des présents, et à côté de
chaque nom sur les tables d'une manche, y compris après la mise en place :
la fiche s'ouvre, les places ne bougent pas.

### Saisie au clavier

Dans la saisie d'une table, **Entrée** valide la case et passe à la
suivante, en sautant les sièges vides ; le contenu est sélectionné à
l'arrivée pour être écrasé directement.

### Notice et remontée d'anomalies

Nouvelle entrée « Notice » dans le bandeau (`/aide`) : le déroulé d'une
soirée dans l'ordre où on s'en sert, la mise en route, le classement du
Challenge et les questions courantes. Imprimable. Une entrée « Signaler un
problème » ouvre les tickets du dépôt GitHub.

Pas de migration de base sur cette version.

---

## ✅ v3.0.26 — Logo du club en bas du bandeau *(livré, 2026-09-08)*

Retour n°7 (`feedback/2026-09-08-3/`) : le logo du club par défaut
s'affiche en bas de la colonne de gauche, sous la minuterie, en grand
(jusqu'à 190 px). Le nom du club reste en tête du bandeau. Toujours le logo
du club par défaut (Administration → Paramètres), rien d'embarqué dans
l'application.

---

## ✅ v3.0.25 — Retour terrain n°6 : manches prévues, PDF, club par défaut, bug « Introuvable » *(livré, 2026-09-08)*

Retour WhatsApp du 08/09 au soir, sur la v3.0.24.

- **Bug « Introuvable » en enregistrant un club** (après avoir mis le logo,
  mais sans autre changement). Cause : `db.Changes()` compte les lignes
  *modifiées*, pas les lignes trouvées ; un UPDATE aux mêmes valeurs rend 0
  et tous les handlers de mise à jour le prenaient pour un 404. Corrigé
  dans les 10 handlers concernés (clubs, comités, ligues, joueurs, tournois,
  challenges, types de pénalité, patrons, jeux de donnes, mot de passe) via
  `Db.ExistsById`. Les DELETE gardent leur test, légitime.
- **Nombre de manches prévu** (`sub_tournaments.rounds_planned`, migration
  `007`, 4 par défaut) : demandé à la création d'un tournoi, préréglé par
  le paramètre global. Après le tirage au sort, la manche 1 puis toutes les
  suivantes sont créées et placées d'un coup → les feuilles de marque des 4
  manches s'impriment dès le début (étape 2). Bouton « Générer les manches
  n à N » sur la page Tournoi si elles manquent.
- **PDF** : bouton « PDF » à côté d'Imprimer sur le classement général, le
  classement de manche et le classement du Challenge. Il passe par la
  fenêtre d'impression du navigateur avec un rappel de choisir
  « Enregistrer au format PDF » : même rendu que le papier, aucune
  bibliothèque embarquée.
- **Club par défaut** : nouvel onglet Administration → Paramètres (club par
  défaut, nombre de manches par défaut), table `parameters` scope global,
  `GET/PUT /api/settings`. Le nom du club (et son logo) s'affichent en tête
  du bandeau latéral au-dessus de Challenges / Administration, et le club
  est présélectionné à la création d'un challenge.

Vérifié (server-ci, base jetable) : PUT d'un club / joueur sans changement
→ 200, club inexistant → 404 ; paramètres écrits, supprimés, clé inconnue
ignorée ; tournoi à 4 manches → 4 mises en place et feuille de route sur 4
manches. Rendu visuel non testé ici.

---

## ✅ v3.0.24 — Retour terrain n°5 : club du challenge, classement Challenge détaillé, logo *(livré, 2026-09-08)*

Mémo n°5 (`feedback/2026-09-08-2/` : capture, classeur Excel
`Challenge-Belfort-2025-2026_2ème Trimestre.xls`, logo `PABB.jpg`).

- **Club à la création d'un Challenge** : liste déroulante des clubs dans
  le dialogue « Nouveau Challenge », présélectionnée s'il n'y a qu'un club
  en base. Le nom du club apparaît dans la liste et sur les classements.
- **Classement du Challenge au format du classeur Excel** (feuille
  « Général ») : une colonne par tournoi, totaux Points / Pcn / PC et
  nombre de participations, licence en colonne. Deux vues : « PC par
  tournoi » (compacte) ou « Points / Pcn / PC » (les triplets du classeur).
  Impression en paysage. `GET …/challenge-ranking` renvoie désormais la
  liste des tournois et, par joueur, `details[]` (points, pcn, pc par
  tournoi, null si absent), `total_points`, `total_pcn`. Vérifié : PC =
  nombre de joueurs − place + 1, comme la feuille T1 du classeur.
- **Logo de club** (migration `006`, `clubs.logo`) : image choisie dans le
  dialogue Club de l'administration, réduite à 240 px côté navigateur et
  stockée en data URL (≈ 40 Ko), `PUT /api/clubs/:id/logo`. Affichée en
  miniature en tête des classements de manche, de tournoi et de Challenge,
  jamais en page d'accueil : l'application reste neutre pour un autre club.
  Le détail d'un club porte le logo, la liste non.
- `build-ci.sh` : reproduit la chaîne de la release en local (amc de
  `release.yml` dans `~/.cache/pabb90-ci/`, HOME dédié, packages depuis le
  lock, lock vérifié identique) → `./server-ci`. C'est le binaire à utiliser
  pour tester l'API sur ce poste (voir v3.0.22).

Vérifié (server-ci, base jetable) : création d'un challenge avec club,
logo envoyé / lu / refusé si non image / retiré, deux imports du CSV réel
et classement détaillé cohérent (FREYBURGER 39 + 39 = 78 PC, 2
participations). Rendu visuel non testé ici.

---

## ✅ v3.0.23 — Retour terrain n°4 : relais, import CSV, impressions, minuterie *(livré, 2026-09-08)*

Mémo n°4 (`feedback/2026-09-08/`, sur la v3.0.22) et le fichier
`Classement 02092026.csv` de l'Excel FFT.

### Tables de 3 : le « Relais », à l'inverse de la 3.0.22

Le club joue avec un joueur virtuel **Relais 1/2/3** assis en **Nord, fixe
à sa table toute la soirée**, qui marque des points comme les autres (Sud
prend et gagne 25 : Nord relais, Est, Ouest à -25, Sud à +75). La 3.0.22
tirait la place vide hors Nord et la faisait tourner : c'était à l'envers.

- Migration `005` : `players.is_relais` + 3 joueurs Relais. Ils
  n'apparaissent ni dans la liste des joueurs, ni dans les classements
  (manche et général), ni dans l'import. `rounds.am` en crée d'autres si
  une soirée a plus de 3 tables de 3.
- Mise en place : une équipe de 3 place ses joueurs en S, E, O (sièges du
  tirage respectés, jamais Nord) et le back pose « Relais k » en Nord. Le
  patron de mouvement laisse Nord à 0 : le relais ne bouge pas.
- La saisie est donc à nouveau une somme à 0 sur 4 sièges, relais compris,
  avec le dernier score calculé — ce qu'il demande au point 3.

### Import d'un tournoi joué hors PABB90

`POST /api/tournaments/:id/import-ranking` + bouton « Importer un tournoi
(CSV) » sur la page Challenge. Le CSV de l'Excel FFT (séparateur « ; »,
lignes d'en-tête, puis `Place;N° Licence;Nom Prénom;Départ;Points;Pcn`)
est lu côté front : ligne de titres repérée par « Place » + « Points »,
codes parasites en fin de nom retirés (« 0 », « NR », « 2C »), licence
« 0 » = aucune, nom du tournoi déduit du fichier (`Classement 02092026`
→ `02/09/2026`). Joueur reconnu par licence, sinon par nom + prénom, sinon
créé. Le tournoi est marqué `sub_tournaments.imported` (migration `005`) :
`Compute()` l'ignore, sans quoi le premier recalcul l'aurait effacé. Vérifié
sur le fichier du club : 39 joueurs importés, présents au Challenge, intacts
après un recalcul, suppression propre.

Un tournoi se retire du Challenge depuis sa carte (corbeille + confirmation).

### Impressions et classements

- Le bandeau latéral et la barre du haut disparaissent à l'impression sur
  toutes les pages (règle globale dans `styles.scss`).
- Bouton Imprimer sur le classement général et sur le classement du
  Challenge (la page n'imprime alors que ce classement).
- Relief étendu aux scores **égaux à 0** (général et manche).

### Minuterie de manche

Dans le bandeau latéral : durée réglable (50 min par défaut, mémorisée
dans le navigateur), Démarrer / Pause / Remise à zéro, sonnerie
synthétisée à la fin (3 séries de 3 bips) et cadre clignotant. Elle
survit à la navigation.

Vérifié (chaîne CI reproduite en local, base jetable) : relais en Nord sur
les deux manches, exclu des classements, saisie d'une table de 3, import
CSV réel, recalcul, suppression. Rendu visuel non testé ici.

---

## ✅ v3.0.22 — Retour terrain n°3 : la soirée de A à Z *(livré, 2026-09-07)*

Le backlog du mémo n°3 (voir v3.0.21), traité en un lot. Le vocabulaire
suit celui du club : un **Challenge** (trimestre) contient des **Tournois**
(soirées hebdomadaires), chacun découpé en **manches**.

### Navigation

- Page Challenge (`/tournaments/:id`) réordonnée : la liste des tournois et
  « Ajouter un tournoi » **en haut**, le classement du Challenge en bas.
  Un tournoi créé s'ouvre directement sur sa page ; son nom par défaut est
  la date du jour. « Cumul brut » devient « Par points ».
- Nouvelle page Tournoi (`/sub-tournaments/:id`) : le déroulé de la soirée
  en 4 étapes — Joueurs présents → impressions (placement, feuilles de
  marque) → manches (avec l'avancement « n/m tables validées », saisie et
  classement de la manche) → classement général. « Équipes » devient
  « Joueurs ».

### Tables de 3

- `team_players.seat` (migration `004`) : le tirage au sort envoie le siège
  choisi pour chaque joueur, la mise en place de la manche 1 le respecte.
  Avant, seule la paire NS/EO et l'ordre étaient transmis : sur une table de
  3 le siège réel était perdu.
- La place vide d'une table de 3 est tirée au sort parmi **S, E, O — jamais
  Nord**, qui tient la feuille de marque. Comme S/E/O bougent d'une manche
  à l'autre, la table à 3 change de numéro au lieu de rester figée (c'est
  ce qu'il observait avec la place vide en Nord, dont l'offset est 0).
  Même règle côté back pour une équipe sans siège explicite.

### Impressions

- Feuille de placement refaite : une page, tableau `Table | Nord | Sud |
  Est | Ouest`, noms en gros et gras, choix de la manche.
- Nouvelles feuilles de marque (`/sub-tournaments/:id/score-sheets`) : une
  par table et par manche, avec les noms par orientation, 6 donnes par
  défaut (réglable) et une ligne Total. À imprimer en début de tournoi
  pour toutes les manches générées.

### Saisie de la manche

- Écran refait : raccourcis « Table 1 … n » en haut (cochés quand validés),
  les 4 orientations toujours affichées (place vide grisée), plus de 0 par
  défaut ni de flèches, **le dernier score se calcule** pour que la somme
  fasse 0 (sur 3 sièges pour une table de 3), un seul bouton « Valider le
  résultat de la table », en haut.
- Mode détail : les 6 donnes visibles d'un coup dans une grille, preneur
  par donne, ligne de totaux ; « Ajouter une donne » au-delà.
- Une table validée reste modifiable : le bouton devient « Enregistrer les
  corrections » et la table reste validée. Après validation, lien direct
  vers la prochaine table non validée, puis vers le classement de la manche.

### Classements

- **Classement par manche** (`GET /api/rounds/:id/ranking`, page
  `/rounds/:id/ranking`) : place, joueur, table, orientation (le siège tiré
  au sort, demandé en colonne), score × coef, égalités = même place. Les
  joueurs d'une table non validée sont listés en fin, sans place, et la
  page signale que le classement est provisoire. Imprimable.
- Classement général : le 1er en jaune, tous les scores positifs en vert
  (écran et impression).

### Chaîne de build locale : amc 0.8.90 ≠ amc 0.8.88

Découvert en testant : le binaire construit sur ce poste (amc **0.8.90**,
cache `~/.amalgame/packages` accumulé depuis des mois) répond
« Authentification requise » à **toute** requête portant un JWT — les
en-têtes HTTP n'arrivent pas au code AM. Le même code construit avec la
chaîne de la release (amc **0.8.88**, cache vierge, `HOME` dédié)
fonctionne, et c'est ce que le beau-père utilise. Le login et la liste des
joueurs sont publics, d'où des tests locaux faussement verts jusqu'ici.
`build.sh` compare désormais la version d'amc à celle de `release.yml` et
prévient. Pour tester en local : télécharger le tarball amc de la version
de `release.yml`, `HOME=<dossier vide>`, rejouer `amc package add` depuis
le lock (le lock doit ressortir identique), puis `build.sh`.

Vérifié (binaire 0.8.88, base jetable) : sièges explicites respectés,
place vide d'une table de 3 hors Nord sur 8 tirages, refus des sièges
incohérents (doublon, E en paire NS), saisie et validation d'une table de
4 et d'une table de 3, classement de manche avec égalités et table en
attente, classement général.

---

## ✅ v3.0.21 — Blocage du lendemain (connexion DB) + retour terrain n°3 *(livré, 2026-09-07)*

### Le vrai « impossible de se connecter le lendemain »

Troisième mémo du beau-père (`feedback/Copie de
Memo-Analyse-tarot-PABB90.pdf`, v3.0.19, poste **Windows**) : installé le
vendredi, compte `cclaude` créé et utilisé ; le samedi matin, **ni
admin/admin123 ni cclaude** ne passent, jusqu'à une désinstallation /
réinstallation. Un compte créé la veille par le back v3.0.19 est en scrypt :
le hash bcrypt hérité (migration `003`, v3.0.20) n'explique donc pas ce
blocage. La migration reste utile mais ne corrige pas ce cas.

Cause reproduite le 2026-09-07 sur une MariaDB jetable (`wait_timeout=5`) :
le back ouvrait **une** connexion au démarrage et ne la vérifiait plus
jamais. Deux façons de la perdre, même symptôme :

- MariaDB ferme toute connexion inactive depuis `wait_timeout` (**8 h** par
  défaut) → le lendemain matin, chaque requête échoue ;
- au boot Windows, le service PABB90 démarre avant le service MariaDB →
  `Open()` échoue et le handle reste vide.

Dans les deux cas `Rows()` rend une liste vide, le login répond
« Identifiants invalides » à tout le monde, et seul un redémarrage du service
(ou une réinstallation, qui le redémarre) débloque. Le journal du service
disait bien « DB: connexion impossible », mais personne ne le lit.

Correctifs :

- `lib/db.am` : sur une erreur de connexion (2003/2006/2013 ou handle
  jamais ouvert), fermeture, réouverture et rejeu de la requête, une fois.
  Sans coût quand tout va bien (pas de requête de sonde). `Begin` est
  rejouable, `Commit`/`Rollback` non (la transaction est déjà perdue).
- `server.am` : au démarrage, 30 tentatives à 1 s d'intervalle avant de
  servir ; si la base n'est toujours pas là, on sert quand même et la
  reconnexion à la demande prend le relais.
- `installer/setup.iss` : `sc config PABB90 depend= MariaDB`, posé
  seulement si un service `MariaDB` existe (celui de notre MSI). Une
  dépendance vers un service absent empêcherait PABB90 de démarrer.
- `migrate.ps1` : `$OutputEncoding` forcé en UTF-8 — Windows PowerShell 5.1
  pipe en ASCII par défaut et aurait cassé les accents des données de
  référence (« Téléphone à table »). Le chemin `.exe` (redirection cmd)
  n'était pas concerné.

Vérifié (binaire Linux, base jetable) : login OK après coupure par
`wait_timeout` ; serveur lancé avant la base → attend puis sert ; base
absente plus de 30 s puis disponible → première requête reconnecte.

Piège rencontré pendant ces tests, à connaître : le listener HTTP est en
`SO_REUSEPORT`, donc **plusieurs instances du back peuvent écouter le même
port sans erreur** et le noyau répartit les connexions entre elles. Trois
serveurs de test « tués » avec un simple `kill` étaient encore vivants et
répondaient à tour de rôle avec des connexions DB mortes — d'où un login
qui semblait aléatoire. Avant tout test : `ss -ltnp | grep <port>`,
et `kill -9`.

### Retour terrain n°3 — reste du mémo (backlog, non traité ici)

Vocabulaire : « Sous-tournois » → « Tournois » ; « Cumul brut » → « Par
points » ; bouton « Équipes » → « Joueurs ».

Page tournoi / challenge : la liste des tournois et « Ajouter » **en haut**,
le classement trimestriel en bas (dans les deux écrans) ; ouvrir un tournoi
ajouté sur sa propre page.

Feuille de route : aux tables de 3, la place vide est toujours Nord et
toujours la même table → choix aléatoire de la table à 3 et de la place
vide ; mémoriser l'orientation tirée pour l'afficher en colonne des
classements. Impression : une seule page, tableau dense
`Table | Nord | Sud | Est | Ouest`, noms en gros et gras, sans la colonne de
gauche.

Saisie de la manche : pas de « 0 » par défaut ni de flèches ; le 4ᵉ score
calculé pour que la somme fasse 0 ; afficher les 4 positions même vide ;
le détail donne par donne sur les 6 donnes d'un coup (correction) ; boutons
raccourcis « Table 1 … Table n » en haut de l'écran de saisie ; un seul
bouton « Valider », placé en haut ; pouvoir modifier une table déjà
validée.

Classement : un classement **par manche** en plus du général ; 1er en
couleur (et scores positifs au général). À vérifier avec sa base : « seuls
les 3 premiers et les 3 derniers sont reportés sur 39 joueurs » — le code
ne tronque rien (ni `ranking.am` ni la page), probablement les tables non
encore saisies, mais à confirmer sur ses données.

Génération et impression des feuilles de marque par table et par manche
(4 manches × n tables) — fonction non vue par lui, à confirmer si elle
existe.

---

## ✅ v3.0.20 — Migrations de base + suppression de joueur *(en cours)*

Lève la « limite connue » de v3.0.19 (voir plus bas) et débloque le
second retour terrain du beau-père : *« je ne peux pas tous les
supprimer, ça dit suppression impossible (référencé) »*.

### Migrations de schéma

Le schéma n'est plus appliqué en bloc. `db.sql` (qui commençait par 25
`DROP TABLE`) disparaît au profit de `migrations/NNN_*.sql`, appliqués
un par un et tracés dans la table `schema_migrations` :

- base vierge → installation complète ;
- base à jour → rien ;
- base d'une version antérieure → seules les migrations manquantes,
  **sans perdre les données du club**.

Les 4 chemins d'installation appliquent les mêmes fichiers `.sql` :
`install.sh` → `migrate.sh` ; Docker → `migrate.sh` à chaque démarrage
du conteneur ; l'installeur Windows `.exe` → `RunMigrations()` en Pascal
natif dans `setup.iss` (il reste sans PowerShell) ; `install.ps1` →
`migrate.ps1`. Outils dev/ops : `migrate.sh --status`, `update-db.sh`,
`reset-db.sh`.

`002_reconcile_pre_migration_schema.sql` rattrape les bases installées
avant ce système : `001_baseline.sql` est en `CREATE TABLE IF NOT
EXISTS` et ne touche pas une table existante, il n'aurait donc jamais
ajouté `players.club_member` ni `tournaments.challenge_mode` — les deux
colonnes précisément identifiées comme manquantes en v3.0.19. Vérifié
sur une vraie base pré-migrations : la liste des joueurs revenait vide
(le back sélectionne `p.club_member`, la requête échouait en silence).
La règle qui en découle est écrite dans `migrations/README.md` : une
colonne s'ajoute toujours dans un **nouveau** fichier, jamais en
éditant `001`.

Le jeu de démo (« Club Test FFT », « Tournoi Test FFT ») n'est plus
installé par défaut — c'est lui qui a créé les données que le beau-père
essayait de supprimer. Il devient explicite : `install.sh --with-demo`,
`install.ps1 -WithDemo`, `FFT_SEED_DEMO=1` en Docker, et n'est chargé
que sur une base vierge. La CI refuse tout `DROP TABLE` / `TRUNCATE`
dans `migrations/`.

### Comptes bloqués par un hash hérité

`003_legacy_password_hashes.sql` : l'ancien back Node hachait en bcrypt,
le back Amalgame vérifie en scrypt via `Password.Verify`. Un compte
bcrypt ne peut plus s'authentifier du tout — et si c'est le seul admin,
l'application devient inaccessible sans écran de récupération. La
migration remet ces comptes **admin** sur `admin123`. Elle n'affaiblit
rien : le hash visé est déjà invérifiable, le compte est mort avant
comme après, la migration le rend seulement récupérable. Les comptes
arbitre/viewer hérités restent inactifs volontairement (plutôt que de
devenir des accès vivants sur un mot de passe connu) ; l'admin les
réinitialise depuis l'onglet Utilisateurs.

*Note du 2026-09-07 : ce rattrapage est correct mais n'explique pas le
blocage du 6/09 (compte scrypt créé la veille, bloqué aussi). La cause est
la connexion DB morte après 8 h d'inactivité — voir v3.0.21.*

### Dérive de versions des dépendances (CI)

`release.yml` épingle les paquets par **tag**, `amalgame.lock` les
enregistre par **commit** — et un tag amont n'est pas immuable. Constaté :
`amalgame-datetime` v0.2.2 et `amalgame-logging` v0.2.0 avaient été
redéployés sur d'autres commits, donc la release se construisait sur du
code que le lock ne décrivait pas, sans qu'aucun fichier du dépôt n'ait
bougé. Les revs du lock sont réalignés, et les deux workflows échouent
désormais si `amc package add` fait bouger `amalgame.lock`/`.toml`.
`ci.yml` résout en plus ses paquets **depuis le lock** au lieu d'une
liste en dur sans version (sans `@tag`, `amc package add` prend « la
dernière compatible » : la CI ne testait donc pas ce que la release
construit).

Le garde-fou a immédiatement révélé un troisième écart, invisible
jusque-là : **`amc package add` n'honore pas le tag épinglé pour
`crypto`**. Malgré `amalgame-crypto@v0.7.0` en URL complète dans
`release.yml`, il installe v0.8.0 et réécrit `amalgame.lock`/`.toml`.
Les releases construisaient donc contre v0.8.0 alors que le dépôt
affichait v0.7.0. Le lock est aligné sur v0.8.0 (la version réellement
utilisée — aligner ne change donc rien au binaire produit), et vérifié :
crypto v0.8.0 valide bien le hash scrypt du compte admin, dont dépendent
`001` et `003`. La cause probable est la même que celle déjà documentée
pour net-http/tls : `amalgame.lock` étant clé par **nom**, un paquet
ajouté ensuite et dépendant d'un `crypto` plus récent écrase l'entrée.
À signaler en amont à `amc`.

Vérifié le 2026-09-07 sur le poste de dev : le cache local
`~/.amalgame/packages/` est **clé par tag** et `amc package add` réutilise
un dossier `vX.Y.Z_<rev>` déjà présent sans réinterroger GitHub. Un tag
redéployé en amont est donc invisible en local tant que l'ancien dossier
existe : `amc package add datetime@v0.2.2` rendait `1eb9f306` (ancien) et
réécrivait le lock, alors que `git ls-remote` donne bien `f28d6556`. Pour
ré-résoudre : retirer le dossier `vX.Y.Z_<ancien rev>` du cache, puis
relancer `amc package add` — le lock committé est alors reproduit à
l'identique. `build.sh` n'utilise que les revs du lock, donc sans ce
rafraîchissement il s'arrête sur « pkg cache missing ».

### CI Linux réparée

Elle était rouge depuis plusieurs versions (v3.0.19 comprise), mais le
job s'arrêtait avant d'atteindre la vraie cause. Deux problèmes
distincts, tous deux à l'édition de liens :

- `ld: cannot find -lnghttp2` — `amalgame-net-http` v0.26.1 déclare
  `nghttp2` dans ses `libs`, `build.sh` le passe donc en `-lnghttp2`,
  mais le runner ne fournit que la lib runtime, pas le paquet `-dev` ;
  `libnghttp2-dev` est ajouté aux dépendances de build.
- `undefined reference to App_Math_Floor` — la CI compilait avec amc
  **0.8.87** alors que `release.yml` livre avec **0.8.88**, et
  `Math.Floor` (utilisé par `modules/ranking/ranking.am`) n'est pas
  dans la stdlib de 0.8.87. Le C passait avec un simple warning de
  déclaration implicite, seul le link tombait. Les deux versions d'amc
  sont désormais alignées : une CI qui ne compile pas avec la toolchain
  qui produit le binaire livré ne teste pas grand-chose.

### Suppression d'un joueur référencé

`DELETE /api/players/:id` renvoyait un « Suppression impossible
(référencé) » sans issue. Il renvoie désormais un 409 détaillé (quels
tournois, combien d'inscriptions/placements/pénalités, forçage
possible ou non), et l'admin affiche un dialogue qui nomme les tournois
bloquants :

- tournoi pas encore démarré (`draft`/`open`) → bouton **« Supprimer
  quand même »**, qui retire aussi l'équipe du joueur (une équipe Libre
  par 4 amputée d'un joueur n'est plus jouable ; ses coéquipiers
  redeviennent non inscrits mais ne sont pas supprimés) ;
- tournoi `running`/`closed` → refusé même en forçant, avec le nom du
  tournoi à supprimer d'abord. On ne réécrit pas des résultats.

---

## ✅ v3.0.18–v3.0.19 — Retour terrain (beau-père) *(livré, 2026-09-03)*

Analyse d'un mémo écrit après test réel de l'appli (`feedback/` — non
versionné, contient des données personnelles de joueurs) : vocabulaire,
ergonomie de saisie, et un vrai trou fonctionnel (le classement
"Challenge" trimestriel, cœur de `ChallengeLib214.xls`, l'outil Excel
FFT encore utilisé au club).

- Vocabulaire Challenge/Manche (au lieu de Tournoi/Round) dans l'UI
- Ajout d'un joueur directement depuis l'écran d'inscription
- Orientation à la table par joueur (fixe N/S/E/O ou "non Nord") au
  tirage au sort
- Masquage des onglets Ligues/Comités (usage club simple, pas fédéral)
- Saisie du résultat global d'une table (+ vérification somme = 0) en
  plus de la saisie détaillée donne par donne, avec auto-calcul du
  partage preneur/adversaires
- Bouton "Manche suivante" directement depuis l'écran de la manche en
  cours (évite l'aller-retour par les menus)
- Fix fiabilité : régénérer la mise en place d'une manche supprime
  désormais réellement les scores associés (`table_results`), qui
  restaient sinon rattachés au n° de table pour d'autres joueurs
- Suppression d'une manche créée par erreur (admin)
- Message d'erreur explicite quand la mise en place échoue (ex: aucune
  équipe inscrite) au lieu d'un échec silencieux
- Statut "adhérent du club" par joueur + filtre/liste des adhérents
- **Classement Challenge trimestriel** : agrégation du classement final
  de tous les sous-tournois d'un tournoi, points par place ou cumul
  brut au choix (`tournaments.challenge_mode`)
- Import CSV de liste de joueurs (upsert par licence, doublons de
  nom/prénom avec licence différente signalés sans fusion automatique)
- Fix `build.sh` : les chemins d'include des packages venaient d'un
  scan "dernière version installée sur la machine" au lieu
  d'`amalgame.lock` — pouvait compiler contre les headers d'une version
  et linker la lib précompilée d'une autre (décalage ABI silencieux)
  sur un poste ayant accumulé plusieurs versions d'un même package.
  N'affecte pas le pipeline de release (runner CI toujours propre).

**Limite connue de l'appli** *(levée en v3.0.20)* : `db.sql` n'est
appliqué qu'à la première init d'une base — pas de migrations. Passer à
ces versions sur une installation existante demande soit une réinstall
(perte des données), soit un `ALTER TABLE` manuel pour les 2 colonnes
ajoutées (`tournaments.challenge_mode`, `players.club_member`).
→ C'est exactement ce que fait désormais
`migrations/002_reconcile_pre_migration_schema.sql`, automatiquement.

---

## ✅ V1.0 — Back complet Libre par 4 *(livré)*

Backend fonctionnellement complet pour gérer un tournoi FFT en mode
**Libre par 4** (équipe NS+EO) du début à la fin. Auth incluse.

### Ce qui est livré
| Phase | Sujet | Commit |
|---|---|---|
| 1 | Schéma DB (21 tables) | `134277f` |
| 2 | Référentiel ligues / comités / clubs / joueurs | `53a21fa` |
| 3 | Tournaments + sub_tournaments + teams (équipes 4 NS/EO) | `b427b88` |
| 4 | Mouvements + mise en place automatique (par défaut N=0/S=+1/E=+2/O=-1) | `87202bc` |
| 5 | Saisie scores : `table_results` + `hand_results` par donne | `d3d8ca2` |
| 6 | Classement + diffusion live Socket.IO | `dd0379e` |
| 7 | Pénalités (`penalty_types` + `penalties`) avec intégration classement | `664841e` |
| 8 | PCN + grilles PP + export CSV format FFT | `5fc4e98` |
| 9a | Feuille de route consolidée (agrégation imprimable) | `769666e` |
| 9b | Génération de donnes pré-tirées (78 cartes, distribution, swap, regen) | `94cf261` |
| 10 | Authentification JWT + 3 rôles (admin / arbitre / viewer) | `322be20` |

### Workflow supporté de bout en bout
1. Login admin (`POST /auth/login`)
2. Création référentiel : ligues, comités, clubs, joueurs
3. Création tournoi + sub-tournoi (avec PCN/championnat/donne_set optionnels)
4. Inscription des équipes (4 joueurs NS+EO)
5. Optionnel : génération d'un jeu de donnes pré-tirées
6. Paramétrage de la grille PP
7. Pour chaque round : création + génération automatique de la mise en place
8. Saisie scores donne par donne, validation par table
9. Classement live diffusé sur chaque mutation (`ranking:update`)
10. Pénalités → recompute auto du classement
11. Feuille de route imprimable (JSON agrégé)
12. Export PCN au format CSV FFT

### Stack
- Node.js 20 + Express 5 + MariaDB
- Socket.IO 4 (live ranking)
- bcryptjs + jsonwebtoken (auth)
- express-validator (validation)
- 13 modules métier, ~5000 lignes

---

## 🔜 V1.x — Petits chantiers de consolidation

À planifier au fil de l'eau, à choisir selon urgence terrain.

| # | Sujet | Effort estimé | Notes |
|---|---|---|---|
| V1.1 | Multi-séance avec carryover `score_precedent` entre séances | 1-2 j | Schéma déjà compatible (juste FK `previous_sub_tournament_id`) |
| V1.2 | Import CSV de joueurs | 1 j | Module `players` + endpoint `POST /players/import` |
| ~~V1.3~~ | ~~Sauvegarde / restauration de tournois (JSON export/import)~~ | — | Couvert autrement en v3.0.33 : sauvegarde/restauration de **toute** la base (`mysqldump`) depuis Administration ▸ Paramètres. L'export d'un tournoi isolé n'a jamais été demandé par le club. |
| V1.4 | Tests automatisés (Jest + supertest) | 3-5 j | Indispensable avant prod |
| V1.5 | PDF imprimables (feuille de route, feuille de score, étiquettes) | 1-2 sem | Lib pdfkit ou puppeteer |

---

## 🚧 V2.0 — Front Angular + production-ready

**Objectif : MVP utilisable par un vrai club pour un vrai tournoi.**

### Stack retenue (acté)
- Angular 21 (standalone components, signals + RxJS)
- Angular Material (azure-blue + Roboto)
- Socket.IO client pour le live ranking
- Build zoneless (provideZonelessChangeDetection)
- App dans `frontend/` à la racine du repo (un seul git, deux package.json)

### Tâches V2.0
| Sujet | Effort | État |
|---|---|---|
| Workspace Angular + Material + routing | 1 j | ✅ V2.0.0 |
| Service API + intercepteur JWT + auth state (signals) | 1 j | ✅ V2.0.0 |
| Page login | 0.5 j | ✅ V2.0.0 |
| Layout authentifié (toolbar + sidenav + guards) | 0.5 j | ✅ V2.0.0 |
| Page liste / création tournois | 1 j | ✅ V2.0.0 |
| Page détail tournoi (sub-tournois, équipes, rounds) | 2-3 j | ✅ V2.0.0 (basique) |
| Page inscriptions équipes (4 joueurs NS+EO) | 1 j | ✅ V2.0.0 |
| Page round detail (mise en place visuelle) | 1 j | ✅ V2.0.0 |
| Page saisie de scores (donne par donne) | 2-3 j | ✅ V2.0.0 (basique) |
| Écran classement live (Socket.IO) | 1-2 j | ✅ V2.0.0 |
| Page admin (référentiel + utilisateurs) | 1-2 j | ⚠️ V2.0.0 (lecture seule) |
| Build de prod + déploiement | 1 j | À faire (V2.0.1) |
| CRUD admin complet (créer/éditer ligues/clubs/joueurs/users) | 2-3 j | À faire (V2.0.1) |
| Polish UX (loading states, erreurs, validations front) | 2-3 j | À faire (V2.0.1) |
| Page feuille de route imprimable | 1 j | À faire (V2.0.1) |
| Gestion grille PP côté front | 1 j | À faire (V2.0.1) |
| Tests E2E Playwright | 3-5 j | À faire (V2.0.2) |

### V2.0.0 livré (premier squelette utilisable bout-en-bout)
Workflow couvert : login → liste/création tournois → sub-tournois →
inscription équipes 4 joueurs NS+EO → création/régénération de round →
saisie scores donne par donne avec totaux auto → validation table →
classement live (Socket.IO) avec couleurs podium.

11 routes lazy-loadées, 7 pages métier, Material Design.

### V2.0.1 livré (CRUD admin complet + grille PP + feuille de route)
- Admin CRUD complet : 6 dialogs (player, club, comite, ligue, penalty
  type, user) avec créer/modifier/supprimer + recherche joueurs +
  confirm dialog réutilisable
- Page éditeur de grille PP (place ↔ pp éditables, préréglage top 3)
- Page feuille de route imprimable (CSS @media print, page-break-inside
  avoid, sièges colorés N/S/E/O, bouton Imprimer)
- API service : 17 endpoints CRUD ajoutés (update/delete pour toutes les
  entités)
- Liens routés depuis le détail tournoi vers feuille de route et grille PP

13 routes lazy-loadées, 13 composants page, ~3500 lignes front total.
Front version 0.2.0.

### V2.0.2 livré (déploiement clé en main : Windows + Linux + Docker)
Refonte back : toutes les routes API préfixées par `/api/*`, fallback
SPA pour servir le bundle Angular sur la même origine. Le back devient
le seul processus à lancer en production (1 port, 1 service, 1 URL).

Refonte front : `apiUrl: '/api'` et `socketUrl: ''` (même origine),
`proxy.conf.json` pour le dev mode (npm start sur :4200 proxifie /api
et /socket.io vers :3000).

3 méthodes d'install :
- `install.ps1` (Windows, PowerShell admin) : winget pour Node + MariaDB,
  DB + .env avec mots de passe aléatoires, build front, raccourci Bureau,
  start.bat/stop.bat
- `install.sh` (Linux : Debian/Ubuntu/Fedora/RHEL) : apt/dnf, systemd
  unit pabb90.service pour démarrage auto au boot, start.sh/stop.sh
- `docker-compose.yml` + Dockerfile multi-stage : conteneurs MariaDB +
  app, entrypoint qui applique db.sql/seed.sql au premier boot

Documentation centralisée dans `INSTALL.md`. README.md refait.

### V2.0.3 livré (CI/CD GitHub Actions + packages Releases)
- `.github/workflows/ci.yml` : sur chaque push/PR, build front + lint
  back, valide docker-compose et Dockerfile, vérifie scripts shell
- `.github/workflows/release.yml` : sur tag `v*`, génère archives
  Linux/Windows + Docker image
- Installeurs adaptés : skip ng build si front pré-buildé

### V2.0.4 livré (installeur Windows .exe Inno Setup + service NSSM)
- **`installer/setup.iss`** : script Inno Setup 100% Pascal Script
  (pas de PowerShell embarqué). Couvre :
  - winget install Node.js LTS + MariaDB Server (silent)
  - Génération mots de passe DB et JWT aléatoires (Pascal `Random`)
  - Création DB + utilisateur `fft_user` + grants
  - Application de db.sql + seed.sql
  - Écriture .env
  - npm install (back + front si pas pré-buildé)
  - Installation NSSM comme service Windows "PABB90" :
    - démarre automatiquement au boot (SERVICE_AUTO_START)
    - redémarre tout seul en cas de crash (`sc failure`)
    - logs rotatifs (10 Mo) dans logs\server.log
    - démarrage immédiat à l'install
  - Raccourcis Menu Démarrer + Bureau pointant directement sur
    http://localhost:3000 (le service tourne déjà)
  - Désinstalleur propre (stop service + remove + cleanup .env / logs)

- **`install.ps1`** mis à jour : utilise NSSM aussi pour cohérence
  (téléchargement automatique depuis nssm.cc si absent), start.bat /
  stop.bat pilotent le service via `net start`/`net stop` avec
  fallback vers mode standalone si le service n'est pas installé

- **`.github/workflows/release.yml`** :
  - Nouveau job `inno-installer` (windows-latest) : télécharge NSSM
    2.24, build le front, compile setup.iss avec iscc en passant
    `/DAppVersion=$version`, upload le .exe en artifact
  - Synchronisation auto de la version (tag git → environment.ts via
    `sed`/`Get-Content` + package.json via `npm pkg set version`)
  - Le release final attache les 3 archives : `.exe`, `.zip`, `.tar.gz`
    + image Docker GHCR

- **Front** : version affichée dans la sidebar (sous "PABB90") et
  sous le titre du login. Lue depuis `environment.appVersion`,
  injectée par la CI au build pour rester synchro avec le tag.

- **Démarrage automatique** garanti partout :
  - Windows : service NSSM `PABB90` (auto-start)
  - Linux : `systemctl enable pabb90.service`
  - Docker : `restart: unless-stopped` dans docker-compose.yml

### V2.0.5 (à venir)
Tests E2E Playwright. Polish UX (loading states, gestion erreurs sur
tous les écrans, responsive mobile pour la saisie au bord de table).

---

## 🔮 V3.0 — Modes de jeu autres + qualifs fédérales

Reproduire les autres disciplines de l'ASP legacy.

| Sujet | Effort | Notes |
|---|---|---|
| Mode Individuel (avec topage 0..100) | 1-2 sem | 56 fichiers ASP legacy |
| Mode Triplette | 2 sem | 50 fichiers ASP legacy, équipe de 3 |
| Mode Quadrette (avec quadrette_duo) | 2 sem | 50 fichiers ASP legacy |
| Mode AD (donne-par-donne avec topage par donne) | ~1 mois | Algorithme spécifique (`AD/functionClassement.asp`) |
| Mode Coupe (élimination directe + tableaux) | ~3 sem | 44 fichiers ASP legacy |
| Mode Triathlon | 1 sem | 19 fichiers ASP legacy |
| Mode Formation | 1 sem | 16 fichiers ASP legacy |
| Système qualifications fédérales (bordereau_qualifier, qualifier_cf) | ~1 mois | Critères FFT, exports Excel par comité |
| Détail bouts / contrat / calcul auto du score | 2-3 sem | Saisie déclarative au lieu de score_n/s/e/o |
| UI interactive de génération de donnes (diagrammes drag-drop) | ~3 sem | Front complète le back déjà fait |
| Rôles affinés ligue / comité / club | 1 sem | Données restreintes par périmètre |
| Import base joueurs FFT (si dump disponible) | 2 j | Module dédié |

---

## 📊 Couverture vs ASP legacy

L'ASP legacy = ~600 fichiers répartis sur 8 disciplines :
- ✅ **Libre** (141 fichiers ASP) → V1.0
- ⏳ **Individuel** (56) → V3.0
- ⏳ **Triplette** (50) → V3.0
- ⏳ **Quadrette** (50) → V3.0
- ⏳ **AD** (45) → V3.0
- ⏳ **Coupe** (44) → V3.0
- ⏳ **Triathlon** (19) → V3.0
- ⏳ **Formation** (16) → V3.0

**V1.0 couvre la discipline Libre** (la plus utilisée en pratique). V3.0
visera la parité complète, mais sa pertinence dépend du retour d'usage
réel de V2.0.

---

## Versioning

- **V1.0.x** : back Libre par 4 + auth (livré)
- **V1.1.x** : petits chantiers de consolidation back
- **V2.0.0** : front Angular MVP — squelette bout-en-bout (livré)
- **V2.0.1** : CRUD admin complet + grille PP + feuille de route (livré)
- **V2.0.2** : packaging déployable (Windows/Linux/Docker, livré)
- **V2.0.3** : CI/CD GitHub Actions + packages Releases (livré)
- **V2.0.4** : tests E2E + polish
- **V3.0.x** : autres disciplines + qualifs fédérales

Numéros internes :
- Back (`package.json` racine) : `1.0.0`
- Front (`frontend/package.json`) : `0.1.0` → passera à `1.0.0` quand
  l'admin CRUD sera complet et le déploiement opérationnel

Format : [SemVer](https://semver.org). Major = changement de périmètre
fonctionnel. Minor = ajout de fonctionnalité. Patch = bugfix / sécurité.
