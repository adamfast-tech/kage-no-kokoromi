# Kage no kokoromi

Jeu de samouraï à la première personne : un sabre qui fend la brume. Three.js, sans framework ni étape de build.

Jouer : https://adamfast-tech.github.io/kage-no-kokoromi/

- **Étape en cours** : l'équipement. Au bout de l'allée, un râtelier porte trois sabres (Aube, Nuit, Givre) et des brassards d'armure (Écaille). Toucher une pièce montre ce qu'elle fait, la toucher encore la prend. L'essayer tout de suite : https://adamfast-tech.github.io/kage-no-kokoromi/?equipement
- **Sort** : le corbeau de brume. Deux parades chargent la lame, elle fume ; maintenir le doigt à droite puis relâcher le lâche (touche E sur PC). Il fait perdre sa garde au guerrier, ou perce un mur de brume. L'essayer tout de suite : https://adamfast-tech.github.io/kage-no-kokoromi/?sort

Progression : après une victoire, trois bandes de papier sortent de la brume ; on tranche celle que l'on veut. Le choix est gardé sur l'appareil. Voir le choix tout de suite : https://adamfast-tech.github.io/kage-no-kokoromi/?choix ; repartir de zéro : `?neuf`. Page d'écoute des sons : `?sons`
- **Parer** : couper à l'encontre de sa lame, au moment où elle arrive. Une parade l'ouvre : c'est là qu'il faut frapper.
- **iPhone** : pouce gauche pour marcher et tourner, geste à droite pour couper.
- **PC** : flèches ou ZQSD, glisser la souris pour couper, espace pour une coupe directe.

## Fichiers

- `js/jeu.js` : image, commandes, partie
- `js/brume.js` : brume et coupes
- `js/sabre.js` : bras, katana et gestes
- `js/lumiere.js` : trois lumières et matières de l'arme, reflets de l'acier
- `js/matieres.js` : matières du décor, couleurs du lieu, fond
- `js/mesure.js` : mesure de fluidité, page ouverte avec `?mesure`, `?mesure=long` ou `?mesure=details`
- `js/nettete.js` : netteté automatique
- `js/guerrier.js` : le guerrier et ses mouvements
- `js/duel.js` : ses décisions, la parade, les coups qui portent, les vies
- `js/effets.js` : étincelles, reflet de l'acier, entaille et bouffées de brume
- `js/progression.js` : victoires, améliorations, sauvegarde ; `js/bandes.js` : bandes de papier ; `js/encre.js` : leurs dessins au pinceau
- `js/sort.js` : règles, geste et vol du sort ; `js/corbeau.js` : l'oiseau, plume par plume, et sa fumée
- `js/sons.js` : fabrication des bruits ; `js/son.js` : mixage en jeu ; `js/ecoute.js` : page d'écoute (`?sons`)
- `donnees/` : réglages du combat (`ennemis.json`, `joueur.json`) du son (`sons.json`), de la progression (`progression.json`) , des sorts (`sorts.json`) et de l'équipement (`equipement.json`)
- `js/decor.js`, `js/terrain.js` : allée, torii, relief
- `modeles/decor/` : textures du décor, fabriquées par `outils/textures.py` (photos Poly Haven) et `outils/feuillage.py` (dessin)
- `modeles/` : arme et textures, fabriquées par `outils/manches.py` puis `outils/arme.py` (Blender en Python ; `bpy`, `numpy`, `Pillow`). `outils/source/` : main de départ et calcul de la prise (`scipy`)
- `modeles/guerrier.glb` : fabriqué par `outils/guerrier.py` (cotes dans `outils/source/guerrier.json`, volumes dans `outils/armure.py`, garde et marche dans `outils/gestes.py`, combat dans `outils/combat.py`, motifs dans `outils/guerrier_textures.py`)
- `js/equipement.js` : râtelier, choix et échange des pièces ; `modeles/equipement.glb` : fabriqué par `outils/equipement.py` (cotes dans `outils/source/equipement.json`)
- `outils/regard.mjs` et `outils/neufs.mjs` : contrôles d'image et de fluidité
- `outils/robot.mjs` : un joueur simulé qui enchaîne les duels et compte
- `CREDITS.md` : sources et licences
- `docs/` : références et captures par étape
- `banc/` : test des effets sur un appareil
- `lib/` : Three.js 0.187.0 (MIT, voir `lib/LICENSE-three.txt`)
