# Kage no kokoromi

Jeu de samouraï à la première personne : un sabre qui fend la brume. Three.js, sans framework ni étape de build.

Jouer : https://adamfast-tech.github.io/kage-no-kokoromi/

- **Étape en cours** : lumière et matières. Katana, mains et manches faits ; décor encore gris.
- **iPhone** : pouce gauche pour marcher et tourner, geste à droite pour couper.
- **PC** : flèches ou ZQSD, glisser la souris pour couper, espace pour une coupe directe.

## Fichiers

- `js/jeu.js` : image, commandes, partie
- `js/brume.js` : brume et coupes
- `js/sabre.js` : bras, katana et gestes
- `js/lumiere.js` : trois lumières et matières de l'arme, reflets de l'acier
- `js/mesure.js` : mesure de fluidité, page ouverte avec `?mesure`
- `js/decor.js`, `js/terrain.js` : allée, torii, guerrier, relief
- `modeles/` : arme et textures, fabriquées par `outils/manches.py` puis `outils/arme.py` (Blender en Python ; `bpy`, `numpy`, `Pillow`). `outils/source/` : main de départ et calcul de la prise (`scipy`)
- `CREDITS.md` : sources et licences
- `docs/` : références et captures par étape
- `banc/` : test des effets sur un appareil
- `lib/` : Three.js 0.187.0 (MIT, voir `lib/LICENSE-three.txt`)
