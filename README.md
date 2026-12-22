# Sillon

Sillon est un journal musical personnel en français. Explore une sélection de disques, recherche un artiste ou un album et garde une trace de chaque écoute.

## Démarrer

Avec Python 3.10 ou plus récent, lancer `python3 server.py` puis ouvrir http://localhost:3000. Pour utiliser un autre port, lancer par exemple `python3 server.py 3210`. Aucun paquet à installer. Le serveur de développement écoute sur toutes les interfaces réseau et doit rester dans un environnement de confiance.

## Utilisation

- Appuie sur **/** pour rechercher un album, ou choisis un genre puis **Au hasard**.
- Ouvre une pochette pour noter, écrire une critique datée ou créer une liste. Clique à nouveau sur la même étoile pour retirer la note.
- Une nouvelle écoute retire le disque de la file **À écouter**. Le journal garde chaque réécoute. Ouvre une entrée pour la modifier.
- Retrouve tes favoris et tes listes dans la bibliothèque. Les statistiques ignorent les écoutes sans note pour le calcul de la moyenne.
- Ouvre ton profil pour exporter ou restaurer une sauvegarde JSON. La restauration remplace les données après confirmation.

## Données

Le journal est stocké dans la clé `sillon` du stockage local, compatible avec la première version. Il reste propre au navigateur et à l’adresse du site. Il n’y a ni comptes distants ni synchronisation. Les recherches et les demandes de pochettes utilisent le catalogue iTunes, directement ou via le relais de secours du serveur. Le serveur conserve temporairement en mémoire les réponses du catalogue. Les critiques restent sur l’appareil.

Le logo et les motifs sont dans `assets`. Les licences de DM Sans et des icônes Lucide y sont incluses. Les pochettes sont chargées depuis Apple et restent la propriété de leurs ayants droit.

## Genres et découverte

**Explorer → Genres** permet de parcourir les styles, avec recherche sans accents. Les styles disposant déjà de disques sont proposés en premier. Le répertoire reprend les noms de la [liste MusicBrainz](https://musicbrainz.org/genres) et les complète avec des libellés français. Les associations de styles proposées par Sillon sont éditoriales et indicatives, souvent à l’échelle de l’artiste. Une entrée du répertoire peut ne pas avoir d’album dans la sélection. Dans ce cas, un lien permet de consulter Last.fm. Pour enrichir la sélection depuis une recherche, ouvrir la fiche du disque et déplier **Mes genres**. Un libellé libre est également accepté.

**Pour toi** classe les disques de la sélection dans le navigateur. Les notes répétées sont moyennées par album, puis centrées sur trois étoiles. Un favori ajoute trois points et un style choisi en ajoute deux. Les genres rares en commun ont davantage de poids. Un même artiste obtient un bonus de proximité. Les correspondances négatives diminuent le score. Les disques déjà écoutés, favoris, en attente ou masqués sont exclus. Les suggestions privilégient plusieurs artistes et indiquent leur principale raison. Sans signal positif, une sélection de départ permet de découvrir des albums. Le calcul ne transmet pas les notes à un service externe.

Exécuter les tests du moteur avec `node --test taste.test.cjs` depuis la racine du dépôt.

## Platine et verre

Sur Explorer, appuie sur le disque ou sur Lecture pour écouter un extrait Apple Music. Fais tourner le disque à la souris ou au toucher pour chercher un passage. La forme d’onde est aussi un curseur accessible au clavier. Chaque album à la une propose trois extraits. Clique sur le titre pour ouvrir la fiche Apple Music. La lecture se met en pause lorsque l’onglet perd sa visibilité. Un bouton de lecture sur les pochettes permet de mettre d’autres disques sur la platine. Sur ordinateur, glisse une pochette sur le vinyle. Sur mobile, balaie le titre à la une pour changer d’album. Le cœur ajoute un favori. Le bouton de liste ouvre les extraits disponibles. Le mini-lecteur suit la navigation entre sections. Appuie sur son titre pour retrouver la platine. La touche `?` ou le bouton **Gestes et raccourcis** affiche les commandes.

Les albums hors sélection à la une nécessitent le serveur Python pour récupérer les extraits fournis par Apple, dont la disponibilité dépend du disque et du territoire. La lecture directe est prioritaire. En cas d'échec, le serveur peut relayer les extraits en mémoire sans enregistrer le son sur disque.

Le fond est un rendu WebP du dessin procédural de `design/silk.js` sur un canevas de 2 000 × 940 pixels. Les couleurs changent avec la sélection. Les animations respectent la préférence de réduction des mouvements.

Le moteur de réfraction `assets/optics.js` provient de [samasante/liquid-glass](https://github.com/samasante/liquid-glass/blob/4e7b769e1df7e5a7d3669fef22417fe3d2f79ade/src/displacement.ts) sous licence MIT (voir `assets/LIQUID-GLASS-LICENSE.txt`). Le TypeScript est converti en JavaScript avec `node:module.stripTypeScriptTypes`. L’adaptateur DOM de Sillon génère les cartes de déplacement et les filtres SVG sans React. La réfraction est appliquée à une copie du fond et à la loupe des pochettes. Les navigateurs Chromium appliquent aussi la déformation au contenu derrière les panneaux. Le menu utilise un ressort amorti avec étirement horizontal pendant le glissement.

Le module `assets/liquid.js` dessine une couronne liquide en WebGL 2 avec des gouttes qui fusionnent au passage du pointeur. Le mouvement des douze extraits à la une suit les niveaux de leur forme d’onde. Pour les autres extraits, l’animation est générée pendant la lecture. Une variante CSS remplace la couronne si WebGL 2 est indisponible.
