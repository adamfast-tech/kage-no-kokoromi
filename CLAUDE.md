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
- Les textes affichés viennent d'Adam. S'il en manque un, écrire `[TEXTE]`.
- Pas de phare, pas de cloche géante : réflexes connus du modèle.
- 60 i/s visés sur iPhone. Compteur toujours disponible. Aucun chiffre du cloud ne vaut pour l'iPhone.

## Ordre de travail

1. Références : lister huit détails qui rendent la vraie chose crédible, avant de coder.
2. Version grise : volumes et caméra seulement. Si elle est ennuyeuse, l'éclairage ne la sauvera pas. La montrer.
3. Lumière, puis matières, puis petits détails. La moitié de l'effort sur un seul objet : le katana et les mains.
4. Version laide mais jouable tôt, puis un robot qui joue tout seul et note où ça bloque, scintille ou ralentit.
5. Contrôle : 12 captures en jeu, zoom à 200 % à trois endroits au hasard, images qui se suivent pour repérer les scintillements. Corriger les trois pires défauts. Trois tours.
6. Critique par un sous-agent neuf qui n'a rien construit : pieds qui flottent, objets qui se traversent, pièces qui disparaissent, matière plastique.
7. Si un élément reste faux après quelques retouches, le jeter et le refaire.
8. Fin d'étape : plus rien de nouveau, seulement bugs et fluidité. Puis dire ce qui reste faible et ce qui n'a pas pu être vérifié.

S'arrêter à chaque étape du plan et attendre l'accord d'Adam.

## Retours d'Adam

Les ranger en trois listes : à pousser, à supprimer, à ne pas toucher. Montrer l'ancienne et la nouvelle version côte à côte. Si l'ancienne gagne quelque part, reprendre cette partie.

## Mise en ligne

`git push origin main && git push origin main:gh-pages`, en ayant d'abord incrémenté `C` dans `sw.js`.
Page : https://adamfast-tech.github.io/kage-no-kokoromi/
