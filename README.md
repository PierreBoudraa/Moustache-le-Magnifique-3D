# Moustache le Magnifique 3D · Les Jardins Suspendus

Un niveau de plateforme 3D dans l'univers **Chats contre Chiens** : Duc Moustache traverse des
îles-dioramas suspendues au-dessus de l'eau pour atteindre la Pelote d'Or. Suite en 3D de
« Moustache le Magnifique » (plateforme 2D).

Ouvrir `index.html` (aucune installation, three.js est fourni dans `lib/`).
`?debug` affiche les images par seconde, le nombre d'appels de dessin et de triangles.

## Commandes

| Action | Clavier | Manette | Tactile |
|---|---|---|---|
| Courir | ZQSD / WASD ou flèches | stick gauche | glisser à gauche |
| Sauter (maintenir = plus haut, puis planer avec la cape) | Espace | A | SAUTER |
| Attaque plongeante (en l'air) | Maj ou C | B / X / gâchettes | PLONGER |
| Tourner la caméra de 45° | A / E (Q / E en QWERTY) | LB / RB, stick droit | ⟲ ⟳ |
| Pause / son | P ou Échap / M | Start | II |

## Le niveau

1. **La prairie** : médaillons, un cadeau à frapper par en dessous, un chien qui patrouille.
2. **La plateforme mobile et le coussin** qui propulse vers une corniche secrète (sardine d'or n°1).
3. **Le rond-point des pelotes** : une barre hérissée de pelotes piquantes tourne au centre.
4. **Les dalles qui tombent**, un détour plané vers une île isolée (sardine n°2), puis l'île des
   chiens, dont un casqué qu'on ne peut battre qu'avec l'attaque plongeante.
5. **Le pont des roues de Turbo**, un coussin vers un pilier (sardine n°3), l'ascension, et la
   **Pelote d'Or**.

3 cœurs, points de contrôle, médaillons, 3 sardines d'or, 1 à 3 étoiles à l'arrivée.

## Technique

HTML + JavaScript sans compilation, rendu three.js (r149).

**Collisions** (`js/physics.js`) :
- monde de boîtes alignées sur les axes et de cylindres verticaux, rangés dans une **grille spatiale** :
  seuls les éléments des cases voisines sont testés ;
- personnages en cylindre vertical, résolution en deux passes : horizontale (on sort des murs en
  annulant la vitesse vers le mur) puis verticale (atterrissage, plafond) ;
- montée automatique des petites marches, accroche au sol en descente, transport par les plateformes
  mobiles (leur déplacement est appliqué à ce qui est posé dessus) ;
- **pas de simulation fixe à 120 Hz**, indépendant de la fréquence d'affichage ;
- environ 2,4 µs par pas pour un monde de 1 000 boîtes (mesuré).

**Rendu** :
- toutes les pièces fixes (îles, blocs, arbres, fleurs, barrières) sont **fusionnées en 3 maillages**
  (un par matériau) ;
- les médaillons et les particules sont des **InstancedMesh** ;
- couleurs par sommet avec ombrage peint dans les creux, texture de détail projetée selon l'orientation
  des faces, blocs aux arêtes arrondies ;
- personnages en ombrage cartoon avec contours, cape et drapeaux déformés à chaque image ;
- ombre du soleil qui suit le joueur (calée sur les texels pour ne pas scintiller), plus une ombre
  ronde sous le héros pour viser ses sauts ;
- caméra avec anticipation du mouvement, suivi vertical seulement à l'atterrissage, rotation par
  quarts de tour, et recul automatique quand un décor la masque.

**Contrôle du héros** : accélération au sol et en l'air, saut à hauteur variable, saut mémorisé juste
avant d'atterrir, temps de grâce au bord du vide, vol plané limité, attaque plongeante, rebond sur les
ennemis.

## Fichiers

- `js/core.js` : commandes (clavier, manette, tactile) et sons générés avec Web Audio
- `js/physics.js` : collisions
- `js/gfx.js` : textures, géométries, fusion, ciel, eau, nuages
- `js/actors.js` : modèles 3D des personnages et des objets
- `js/level.js` : constructeur de niveau et parcours
- `js/game.js` : boucle de jeu, héros, ennemis, caméra
- `js/main.js` : écrans et HUD

## Crédits

- Personnages : univers « Chats contre Chiens ».
- three.js, licence MIT (`lib/three.min.js`).
- Police : Luckiest Guy, Astigmatic, licence Apache 2.0 (`fonts/LuckiestGuy-LICENSE.txt`).
