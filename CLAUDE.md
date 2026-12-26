# Kage no kokoromi

Jeu de samouraï à la première personne, rendu réaliste, dans le navigateur (iPhone en paysage + PC). Three.js, JS vanilla, pas de React ni d'étape de build. Répondre à Adam en français, court, sans jargon.

## Le jeu en une phrase

Un sabre qui fend la brume. La brume est la matière du jeu : murs, couloirs, ennemis qui en sortent, sorts.

## Règles

- Pas de low poly. Pas de texte ni de bouton façon modèle tout fait.
- À l'écran : mains, avant-bras et katana. Ennemis masqués ou casqués, vus dans la brume. Jamais de visage humain en gros plan.
- Univers, noms et personnages originaux.
- Modèles 3D : codés avec Blender, ou libres de droits et redistribuables (dépôt public). Noter la source et la licence dans `CREDITS.md`. Demander avant tout achat ou crédit payant.
- Ennemis, sorts, équipements, niveaux et dialogues dans des fichiers JSON, jamais dans le code.
- Les textes affichés viennent d'Adam. S'il en manque un, écrire `[TEXTE]`. Exception donnée le 26/12/2026 : Claude invente les noms (améliorations, sorts), courts et en français. L'histoire et les dialogues restent à Adam.
- Pas de phare, pas de cloche géante : réflexes connus du modèle.
- 60 i/s visés sur iPhone. Mesuré le 25/12/2026 sur celui d'Adam, scène du banc : 58 à 60 i/s tous effets activés jusqu'à 200 %, 51 à 59 à 300 %. Rester en WebGL. Compteur toujours disponible. Aucun chiffre du cloud ne vaut pour l'iPhone.
- Version grise allégée, même jour, même iPhone : 60 i/s à 200 % face au mur, 60 avec quatre coupes ouvertes, 50 à 300 %. Presque tout le coût vient de la brume ; arbres, sabre et ombres de contact ne pèsent rien. Netteté plafonnée à 200 %. Marge estimée pour les lumières : 3 ms par image dans le pire cas.
- Fait le 25/12/2026 : lumière et matières du katana, des mains et des manches. Le décor ne voit que la lumière `soleil` ; l'arme a ses trois lumières à elle (`js/lumiere.js`).
- Fait le 25/12/2026 : lumière et matières du décor (`js/matieres.js`), ramure, lointain qui se fond dans le ciel.
- Mesuré le 26/12/2026 avec ce décor : 60 i/s à 200 % face au mur (creux 53), mais 53 avec quatre coupes et 42 à 300 %. Allégé ensuite à image égale : collage de la brume en deux passes (50 lectures par pixel ramenées à une quinzaine), 541 000 triangles par image ramenés à 377 000 (faces enterrées retirées, version légère au-delà de `PRES` = 17 m, rien derrière la caméra), pas de brume plus larges au loin. Remesuré le 26/12/2026, téléphone frais : 60 i/s avec quatre coupes à 200 % (creux 53), 47 à 300 %.
- Mesuré le 26/12/2026 avant le guerrier : 60 i/s partout à 200 %, traversée comprise (creux 53), écran libre 60 au début et à la fin.
- Fait le 26/12/2026 : le guerrier. Corps MakeHuman, armure codée, 34 os, 43 000 triangles de près et 10 000 au loin (au-delà de 7,5 m), garde de 3,2 s et marche de 1,2 s. Ne pas retoucher le GLB : modifier `outils/source/guerrier.json` (cotes), `outils/armure.py` (volumes) ou `outils/gestes.py` (poses), puis `python outils/guerrier.py modeles`. Le sabre commande les mains, les pieds commandent les jambes. Une pièce posée à moins de 1 cm du tissu finit par le percer.
- Il attend à z = -61, part quand le joueur passe -40,5, s'arrête à 4 m, repart au-delà de 5,4 m (`js/guerrier.js`). La marche s'arrête toujours talon droit au sol, là où la garde pose ses pieds : changer l'un oblige à changer l'autre.
- Mesuré le 26/12/2026 avec le guerrier : 60 i/s partout à 200 %, 60 face à lui à 4 m (creux 59), écran libre 60 au début et à la fin.
- Fait le 26/12/2026 : le combat. Trois attaques, blocages, parade, ouverture, coup reçu, chute ; 3 vies chacun. Règles dans `js/duel.js`, tous les chiffres dans `donnees/*.json`. Parer = geste à l'encontre de sa lame, au plus 0,36 s avant qu'elle arrive, sans avoir coupé dans la demi-seconde d'avant (sinon marteler l'écran suffirait).
- Gestes de combat : `outils/combat.py`. Après toute pose changée, relancer `python outils/combat.py <geste>` (cherche des poignets naturels et écarte la lame du casque, résultat dans `outils/source/combat.json`), puis `python outils/guerrier.py modeles`. Un geste avance de lui-même (« racine », écrite dans le GLB) : ne pas déplacer le guerrier en plus.
- Lisibilité, retenue de la critique : « ouvert » ne doit jamais ressembler à « j'attaque » ; étincelles pour la parade seulement, brume pour une blessure ; contact des lames au milieu de l'image, pas en bas.
- Robot (`node outils/robot.mjs`), 15 duels par profil : débutant 13 victoires, moyen et bon 15 ; marteler l'écran ou ne rien faire perd toujours. Un joueur simulé ne dit pas si c'est amusant.
- Fait le 26/12/2026 : le son. Bruits calculés au chargement (`js/sons.js`, 0,45 s dans le cloud), mixage dans `js/son.js`, volumes dans `donnees/sons.json`, page d'écoute `?sons`. Le son part une image après le contact. Mesuré sur une partie simulée : -21 LUFS, crête -1 dB, devant un mur fermé les aigus perdent 45 dB et reviennent après la coupe, silence complet de 0,16 s sur le coup final.
- Trois sons de parade, un par attaque (`parade` dans `donnees/sons.json`) : lourde pour `tailleD`, claire pour `tailleG`, sèche pour `revers`. Une attaque absente de la liste prend la lourde : en ajouter une ligne pour chaque nouvelle attaque.
- Son sur iPhone : il ne démarre qu'au premier geste, se tait en mode silencieux, et l'écho doit être à la cadence de l'appareil (48 000), sinon Safari refuse tout. Claude n'entend rien : l'avis d'Adam décide.
- Fait le 26/12/2026 : la progression. Une victoire = une amélioration, choisie en tranchant une bande de papier. Réglages et noms dans `donnees/progression.json` (Souffle, Éclaircie, Allonge), règles et sauvegarde dans `js/progression.js`, bandes dans `js/bandes.js`, dessins au pinceau dans `js/encre.js`. `?choix` montre le choix sans rien garder, `?neuf` efface la sauvegarde. Le guerrier ne revient qu'une fois le choix fait ; partie quittée avant : les bandes attendent au début de l'allée.
- Améliorations : vie (+1, deux fois), brume (la coupe reste ouverte plus longtemps : 9 s, 11,7 s, 14,3 s, 17 s), allonge (+0,25 m, deux fois, seulement sur un coup dans l'ouverture : la parade ne change pas). L'allonge rend jouable « reculer, il manque, frapper » : sans elle ce joueur simulé gagne 9 duels sur 12 en 53 s, avec elle 12 sur 12 en 18 s sans une blessure, à condition de réagir en 0,2 s ; à 0,3 s il perd toujours.
- Sauvegarde : `localStorage`, clé `kage-progression`. Safari efface ces données après 7 jours d'utilisation sans visite du site, sauf si le jeu est sur l'écran d'accueil.
- Fondus : tout ce qui apparaît ou disparaît en transparence se dessine après la brume (`sTrace`) et compare lui-même les distances (`DEVANT`, `js/bandes.js`). En pointillés dans la scène, la brume fait ressortir la trame.
- `R.compile` doit se faire avec la bonne image de destination (`setRenderTarget`), sinon tout est recalculé à la première apparition. Contrôle : `__R.info.programs.length` ne doit plus monter après la première image.
- Fait le 26/12/2026 : le premier sort, le corbeau de brume (`js/sort.js`, `js/corbeau.js`, `donnees/sorts.json`). Deux parades chargent la lame ; maintenir le doigt à droite 0,28 s puis relâcher le lâche ; un glissé reste une coupe et garde la charge. Contact à 0,92 s : `Duel.ouvre`, même ouverture qu'après une parade, son attaque en cours est perdue. Sans adversaire, il file devant et ouvre un mur de brume. `?sort` : devant le guerrier, lame toujours chargée, rien de gardé.
- Robot, 15 duels : résultats inchangés sans le sort ; avec, le corbeau remplace une parade sur trois (21 s de duel ramenées à 17 pour le joueur moyen).
- Corbeau : aucun modèle, 266 grandes plumes replacées à chaque image et 587 petites fixes. Dessiné après la brume dans `rtC`, qui a pour cela sa propre profondeur. Deux passes : le cœur opaque d'abord (il écrit la profondeur, jamais à demi transparent, sinon le fond pique au travers), les bords doux ensuite. Une valeur propre à une plume se passe en `flat varying`, sinon elle change d'un pixel à l'autre.
- Fait le 26/12/2026 : l'équipement (`js/equipement.js`, `donnees/equipement.json`, `outils/equipement.py`). Râtelier à (2,25 ; -54,9), au soleil, derrière le guerrier : on n'y accède qu'après une victoire. Toucher une pièce la vise (bande de papier, reflet), la toucher encore la prend ; un glissé reste une coupe. Le guerrier attend que l'on s'en éloigne. `?equipement` : devant le râtelier, tout acquis, rien de gardé.
- Pièces, par nombre de victoires : Aube (départ, règles d'avant, inchangées), Nuit à 2 (un coup en vaut deux, ne rend pas de vie, trois parades pour le corbeau), Écaille à 4 (l'armure encaisse le premier coup de chaque duel), Givre à 6 (lame chargée dès le début du duel, une seule parade ensuite, ne rend pas de vie).
- Robot, 15 duels, joueur moyen : Aube 21,4 s et 42 vies restantes sur 45 ; Nuit 15,5 s et 38 ; Givre avec le corbeau 16,4 s et 42 (Aube avec le corbeau : 16,9 s et 45). Résultats d'Aube identiques à ceux d'avant l'étape.
- Coup encaissé par l'armure : l'avant-bras se lève, reflet sur les lattes, brume, aucune étincelle (elles disent la parade).
- En garde, l'œil voit le dessous de l'avant-bras droit : tout ce qui doit se voir doit faire le tour du bras.
- Les poignées du râtelier et les brassards de la tablette sont des versions légères (`*_loin`, `koteloin_*`). Une matière portée par deux objets a son propre repère d'usure (`monture`, `js/lumiere.js`).
- Pas de relief calculé par dérivées (`bosse`) sur une grande tôle lisse : il laisse une trame de points.
- `outils/robot.mjs` accepte l'équipement en troisième réglage. `?mesure` se fait avec Nuit et Écaille, le cas le plus lourd. Pas encore mesuré sur iPhone.
- La chauffe est la vraie limite : après 40 s d'essais à 300 %, le même iPhone est tombé de 34 à 13 i/s, puis à 30 à 200 %. Safari plafonne à 30 i/s en forte chauffe ou en économie d'énergie. `js/nettete.js` reconnaît ce plafond et ne baisse plus la netteté pour rien. Juger une mesure avec les lignes « Écran libre » : 60 au début et 30 à la fin = chauffe.
- Tout nouvel objet du décor passe par `bande` (`js/decor.js`) : une version proche, une version lointaine, seule la partie utile est dessinée.
- Fait le 26/12/2026 : le tri (« culling »). Ce qui est hors de l'image n'est pas dessiné (`Regard`, `js/decor.js`) : dalles, rochers, lanternes, torii, sol en sept bandes, troncs un par un et sans leur cime, guerrier, bras (qui gardent leur ombre). Image identique au pixel près sur 64 vues ; 359 000 triangles par image ramenés à 254 000 dans l'allée, 327 000 à 198 000 face au guerrier. Contrôle après tout objet ajouté : `node outils/regard.mjs`, puis `--faute`, qui doit crier.
- `ennemi.la` = il est présent (règles, sons) ; `ennemi.g.visible` = il est dessiné. Ne jamais tester le second dans une règle du jeu.
- Mesuré le 26/12/2026 au soir, téléphone frais : 60 i/s partout à 200 % (mur creux 53, quatre coupes 59, traversée 56, guerrier 50, corbeau 59), duel 59 (creux 29), écran libre 60 au début et à la fin. Tri à 300 % : 38 avec, 38 sans. Le tri ne rapporte donc rien aujourd'hui : les triangles ne sont pas la limite de cet iPhone, la brume l'est. Ne plus chercher de fluidité de ce côté.
- Creux à 29 du duel : le téléphone prépare chaque dessin à sa toute première apparition. Trois premières fois tombaient dans la mesure (reflet sur la lame, sillage, coup porté). Corrigé par `repetition()` (`js/jeu.js`) : tout est dessiné une fois derrière l'écran de chargement. Contrôle après tout objet ou effet ajouté : `node outils/neufs.mjs`. Correction pas encore remesurée sur iPhone.
- Les images intermédiaires sont en demi-précision : toute valeur au-delà de 65 504 devient « infini » sur l'iPhone, puis noir. Le cloud ne le montre pas. C'est arrivé avec la distance du ciel (corrigé le 26/12/2026, `LOIN` dans `js/jeu.js`) : plafonner tout ce qu'on y range.
- Brume sans trame : décalage en damier 3 x 3 (`js/brume.js`) et passe `qDoux` (`js/jeu.js`) qui en fait la moyenne exacte. Ne changer l'un qu'avec l'autre. Les rayons de soleil sont calculés une fois au chargement dans un volume (`rayons`, `js/brume.js`) : si le décor ou le soleil bouge, il faut le recalculer.
- Modèle de l'arme : ne pas retoucher le GLB à la main, modifier `outils/arme.py` et le relancer. Les coudes sont écrits à deux endroits : `outils/bras.py` et `js/sabre.js`.
- 48 i/s sur l'iPhone d'Adam avec la première version de l'arme : triangles d'environ un pixel, chacun calculé plusieurs fois. Allégée à image égale (397 000 triangles par image ramenés à 139 000). Un triangle doit couvrir plusieurs pixels ; compter les ombres, qui redessinent tout. Mesuré ensuite, 25/12/2026 : 60 i/s à 200 % face au mur (creux 56), 60 avec quatre coupes (creux 53), 53 à 300 %, 34 à 300 % avec quatre coupes (60 sans la brume, 44 avec une brume calculée au tiers). La mesure se fait à l'arrêt : vérifier aussi le compteur en marchant.
- Refaire la mesure sur l'iPhone (page ouverte avec `?mesure`, 40 s ; `?mesure=long` : 4 min de jeu automatique ; `?mesure=details` : coût de chaque élément, chauffe beaucoup) après chaque étape. Sous 55 i/s à 200 % : alléger avant d'ajouter.

## Ordre de travail

1. Références : lister huit détails qui rendent la vraie chose crédible, avant de coder.
2. Version grise : volumes et caméra seulement. Si elle est ennuyeuse, l'éclairage ne la sauvera pas. La montrer.
3. Lumière, puis matières, puis petits détails. La moitié de l'effort sur un seul objet : le katana et les mains.
4. Version laide mais jouable tôt, puis un robot qui joue tout seul et note où ça bloque, scintille ou ralentit.
5. Contrôle : 12 captures en jeu, zoom à 200 % à trois endroits au hasard, images qui se suivent pour repérer les scintillements. Corriger les trois pires défauts. Trois tours.
6. Critique par un sous-agent neuf qui n'a rien construit : pieds qui flottent, objets qui se traversent, pièces qui disparaissent, matière plastique, formes répétées, tissu qui traverse le corps, pieds qui glissent, lumière plate.
7. Si un élément reste faux après quelques retouches, le jeter et le refaire.
8. Fin d'étape : plus rien de nouveau, seulement bugs et fluidité. Puis dire ce qui reste faible et ce qui n'a pas pu être vérifié.

## Lumière, métal, mouvement, son

- **Acier** : il ne montre que ce qui l'entoure. Prévoir un environnement et des panneaux clairs et noirs que seule la lame reflète : les clairs l'allument, les noirs dessinent ses arêtes.
- **Trois lumières** : une principale chaude, de côté ; un appoint froid environ cinq fois plus faible ; un contre-jour qui découpe les mains et le guerrier.
- **La lumière ne change que pour une raison** : la coupe la laisse entrer, la brume qui se referme la retire.
- **Aucun blanc brûlé** : mesurer les pixels les plus clairs, ne pas juger à l'œil.
- **Test du gris** : passer la capture en gris. Si l'œil ne trouve pas le sabre ou le guerrier en une seconde, corriger la lumière avant les couleurs.
- **Trois tailles de détail partout** : grandes formes, objets, usure des objets.
- **La matière suit la forme** : mousse et poussière sur les faces tournées vers le haut, humidité en bas, usure sur les arêtes et là où l'on marche. Jamais une texture uniforme.
- **Métal lourd** : aucun rebond. La lame s'arrête net, avec un tassement de 3 images.
- **Un coup = deux sons** : un grave pour le poids, un aigu court pour le contact. Sons fabriqués par calcul, sans échantillon, joués une image après le contact, jamais avant.
- **Dans la brume, le son est étouffé. La coupe l'ouvre.** Un vrai silence juste avant les grands moments.
- **Contrôles en chiffres** : distance lame-décor et pieds-sol à chaque image, saut de luminosité d'une image à l'autre, i/s le plus bas. Donner les cinq pires moments, pas « ça a l'air bon ». Provoquer un défaut exprès : si le contrôle ne le voit pas, c'est le contrôle qui est cassé.

S'arrêter à chaque étape du plan et attendre l'accord d'Adam.

Pour chaque réglage, viser un chiffre et laisser la méthode libre. Tester une fois ce qui a changé, tout tester une fois en fin d'étape. Ne faire que ce qui est demandé ; lister le reste à la fin.

## Retours d'Adam

Un seul changement à la fois. S'il sent un défaut sans pouvoir le nommer : trois versions côte à côte, un seul nombre changé. Après deux corrections ratées : lister trois causes possibles et tester chacune.

Les ranger en trois listes : à pousser, à supprimer, à ne pas toucher. **À ne pas toucher** (joué sur iPhone le 26/12/2026) : la parade, son délai, le déroulé du duel, les sons, et les bandes de papier (validés le même jour). Montrer l'ancienne et la nouvelle version côte à côte. Si l'ancienne gagne quelque part, reprendre cette partie.

## Mise en ligne

`git push origin main && git push origin main:gh-pages`. Ne plus toucher à `sw.js` : le remplacer pendant un chargement coupait les téléchargements et la page restait bloquée (iPhone d'Adam, 26/12/2026, reproduit dans WebKit). Le réseau passe d'abord, une nouvelle version est donc vue sans changer ce fichier.
Tester le chargement dans WebKit (`playwright-core install webkit`), pas seulement Chrome, y compris le passage de l'ancienne version à la nouvelle. Le trait de chargement compte 60 fichiers (`index.html`) : mettre ce nombre à jour si on en ajoute.
Page : https://adamfast-tech.github.io/kage-no-kokoromi/
