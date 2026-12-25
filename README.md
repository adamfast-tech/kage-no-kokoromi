# Kage no kokoromi

Jeu de samouraï à la première personne : un sabre qui fend la brume. Three.js, sans framework ni étape de build.

Jouer : https://adamfast-tech.github.io/kage-no-kokoromi/

- **Étape en cours** : version grise (volumes, caméra, coupe de la brume).
- **iPhone** : pouce gauche pour marcher et tourner, geste à droite pour couper.
- **PC** : flèches ou ZQSD, glisser la souris pour couper, espace pour une coupe directe.

## Fichiers

- `js/jeu.js` : image, commandes, partie
- `js/brume.js` : brume et coupes
- `js/sabre.js` : bras et katana
- `js/decor.js`, `js/terrain.js` : allée, torii, guerrier, relief
- `modeles/arme.glb` : fabriqué par `outils/mains_et_sabre.py` (Blender en Python)
- `docs/` : références et captures par étape
- `banc/` : test des effets sur un appareil
- `lib/` : Three.js 0.187.0 (MIT, voir `lib/LICENSE-three.txt`)
