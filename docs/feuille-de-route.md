# Feuille de route

## Étape 1 · Fondations ✅ (cette version)
- Installation Windows en double-clic (Jellyfin + Node.js), configuration guidée.
- Serveur en français, bibliothèques Films / Séries / Animés avec affiches et résumés en français.
- Comptes privés (invisibles sur l'écran de connexion), profils adulte / ado / enfant, verrouillage anti-intrusion.
- Connexion rapide pour les TV, thème et logo Adark Prime (noir, dégradé rose vers rouge) sur l'interface web et les applis TV compatibles.
- Vignettes d'aperçu sur la barre de lecture et images de chapitres.

## Étape 2 · Interface premium Adark
- Application web sur mesure (installable sur téléphone et tablette) : grande bannière animée avec bande-annonce, rangées « Reprendre », « Nouveautés », « Ma liste », « Parce que vous avez regardé… ».
- Choix du profil au lancement (avatars), fiches détaillées (casting, saisons, épisodes), recherche instantanée.
- Lecteur soigné : passer l'intro et le générique, épisode suivant automatique, choix langue / sous-titres mémorisé.
- Animations fluides et navigation à la télécommande.

## Étape 3 · Administration
- Tableau de bord : création de comptes en un clic, liens d'invitation, réinitialisation de mot de passe.
- Contrôle parental fin (horaires autorisés, contenus bloqués par étiquette).
- Plugins : détection automatique des intros (Intro Skipper), sous-titres automatiques (OpenSubtitles), métadonnées animés (AniList).
- Idées en plus : demandes de films par la famille (Jellyseerr), notification « nouvel épisode disponible », statistiques de visionnage, sauvegarde automatique de la configuration.

## Étape 4 · Déploiement
- Migration vers le serveur définitif (Docker prêt dans `server/docker`), accélération matérielle du transcodage.
- Accès sécurisé depuis l'extérieur : nom de domaine, HTTPS, protection contre les tentatives de connexion, ou réseau privé (Tailscale) pour la famille.
