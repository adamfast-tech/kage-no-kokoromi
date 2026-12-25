# Kage no kokoromi

Jeu de samouraï à la première personne : un sabre qui fend la brume. Three.js, sans framework ni étape de build.

Jouer : https://adamfast-tech.github.io/kage-no-kokoromi/

- **Étape en cours** : lumière et matières. Katana, mains, manches et décor faits ; le guerrier est encore un volume provisoire.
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
- `js/decor.js`, `js/terrain.js` : allée, torii, guerrier, relief
- `modeles/decor/` : textures du décor, fabriquées par `outils/textures.py` (photos Poly Haven) et `outils/feuillage.py` (dessin)
- `modeles/` : arme et textures, fabriquées par `outils/manches.py` puis `outils/arme.py` (Blender en Python ; `bpy`, `numpy`, `Pillow`). `outils/source/` : main de départ et calcul de la prise (`scipy`)
- `CREDITS.md` : sources et licences
- `docs/` : références et captures par étape
- `banc/` : test des effets sur un appareil
- `lib/` : Three.js 0.187.0 (MIT, voir `lib/LICENSE-three.txt`)
