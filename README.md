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
