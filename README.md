# BLAST 1.0.0

[Jouer sur GitHub Pages](https://madec01.github.io/blast/) · [Ancienne version 0.5.2](https://github.com/Madec01/blast/tree/backup/pre-gravity)

Faites glisser une gemme vers sa voisine. Une flèche fait tourner le plateau pour un coup. Maintenez-la pour voir la chute des gemmes déjà présentes et relâchez hors du bouton pour annuler. La lampe propose un coup. Les niveaux 2, 7, 10, 14, 17 et 19 se jouent uniquement en tournant.

Un alignement de quatre produit un rayon, cinq un prisme et une intersection une bombe. Échangez deux pouvoirs pour les combiner. Le rayon tourne avec son support. On privilégie la case de destination, puis le départ et enfin le milieu de la ligne, arrondi vers la droite ou le bas. Une intersection prime sur une ligne.

Les entrées sont les cases libres du bord supérieur de l’écran. Un vide du masque ferme un compartiment. Chaque niveau plafonne la population pour conserver de l’espace après remplissage. Les clés doivent terminer leur chute sur la serrure. La glace immobilise une gemme jusqu’à son alignement. Les caisses cèdent au contact d’une explosion ou d’un alignement adjacent. Les murs restent intacts.

## Jouer hors ligne

Sur Chrome Android, ouvrez le jeu une première fois en ligne. Une fois les ressources chargées, choisissez Installer l’application dans le menu du navigateur. Les nouvelles versions du service worker prennent la main après fermeture des fenêtres de jeu. La sauvegarde locale BLAST est indépendante du cache et de l’ancien jeu.

## Développement

Node 22 et Python 3 suffisent. Aucun paquet JavaScript externe à l’exécution.

- `npm run dev` sert le projet sur le port 3000.
- `npm test` vérifie le moteur et les solutions de campagne.
- `node tests/stress.mjs` simule 1 000 parties.
- `python tests/mobile.py` pilote Chromium via Playwright Python avec le serveur local démarré. Passez une URL complète pour viser une autre installation. Les captures vont dans le dossier courant.
- `npm run build` assemble le site autonome dans dist. Incrémentez la version du cache dans sw.js pour chaque livraison et ajoutez les nouveaux fichiers à son inventaire.

Les masques et les paramètres sont dans src/levels.js. Le moteur produit des événements avec états intermédiaires indépendants de la cadence de rendu. La simulation vérifie les niveaux procéduraux par une partie jouée avec la fonction d’indice. Le défi commun utilise la date UTC. La recherche de blocages est bornée, elle ne garantit pas la victoire après chaque choix du joueur.

Les six gemmes sont calculées par tools/jewels.py avec NumPy, Pillow et SciPy. Les décors originaux ont été créés avec ImageGen, la musique avec Sound et les effets avec Web Audio. La police Fredoka est distribuée sous licence OFL dans public/OFL.txt.
