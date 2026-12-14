# Feuille de route

## Étape 1 · Fondations ✅
- Installation Windows en double-clic (Jellyfin + Node.js), configuration guidée.
- Serveur en français, bibliothèques Films / Séries / Animés avec affiches et résumés en français.
- Comptes privés (invisibles sur l'écran de connexion), profils adulte / ado / enfant, verrouillage anti-intrusion.
- Connexion rapide pour les TV, thème et logo Adark Prime (noir, dégradé rose vers rouge) sur l'interface web et les applis TV compatibles.
- Vignettes d'aperçu sur la barre de lecture et images de chapitres.

## Étape 2 · Interface premium Adark ✅
- Application web sur mesure (`web/`, installable sur téléphone et tablette), intro animée au lancement.
- Choix du profil (« Qui regarde ? »), connexion par identifiants ou Quick Connect, plusieurs profils par appareil.
- Accueil : bannière tournante (logo du titre, note, durée), rangées Reprendre, Prochains épisodes, Nouveautés, Ma liste, Mieux notés, genres.
- Fiches : saisons, épisodes, casting, titres similaires, bande-annonce, Ma liste, marquer comme vu.
- Lecteur : lecture directe ou transcodée, reprise, aperçu au survol, langues et sous-titres, passer l'intro, épisode suivant automatique, raccourcis clavier.
- Recherche instantanée, bibliothèques filtrables (genre, non vus, tri), version téléphone avec barre de navigation.
- À venir : navigation à la télécommande (TV dans le navigateur), bande-annonce en fond de bannière.

## Étape 3 · Administration ✅ (base)
- Fait : invitations avec mot de passe généré, profils adulte / ado / enfant, réinitialisation, suspension, suppression, bibliothèques (ajout, analyse), activité en direct et journal, extensions recommandées en un clic (Intro Skipper, Open Subtitles, AniList, Fanart, TMDb Box Sets).
- Tableau de bord : création de comptes en un clic, liens d'invitation, réinitialisation de mot de passe.
- Contrôle parental fin (horaires autorisés, contenus bloqués par étiquette).
- Plugins : détection automatique des intros (Intro Skipper), sous-titres automatiques (OpenSubtitles), métadonnées animés (AniList).
- Idées en plus : demandes de films par la famille (Jellyseerr), notification « nouvel épisode disponible », statistiques de visionnage, sauvegarde automatique de la configuration.

## Étape 4 · Déploiement ✅ (PC Windows) 
- Fait : application lancée au démarrage du PC, accès extérieur HTTPS en un script (`Acces-Exterieur.cmd` : Caddy + Let's Encrypt + DuckDNS), Docker complet (Jellyfin + application + Caddy) pour le serveur définitif.
- Migration vers le serveur définitif (Docker prêt dans `server/docker`), accélération matérielle du transcodage.
- Accès sécurisé depuis l'extérieur : nom de domaine, HTTPS, protection contre les tentatives de connexion, ou réseau privé (Tailscale) pour la famille.
