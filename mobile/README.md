# Adark Prime Video, l'application mobile

Application native Android et iPhone (et version web de secours), branchée sur le serveur Jellyfin de la maison, aux couleurs Adark Prime.

## Ce qu'elle fait

- **Connexion** : adresse du serveur (détection automatique `https`, `http`, port 8096), prénom et mot de passe, ou **connexion par code** (Quick Connect) validée depuis un autre appareil déjà connecté.
- **Profils** : plusieurs membres de la famille sur le même téléphone, écran « Qui regarde ? », bascule en un geste. Les jetons sont gardés dans le coffre sécurisé du téléphone.
- **Accueil** : grande affiche animée (logo du titre, genres, Lecture, Ma liste), Reprendre, À suivre, Ma liste, Nouveautés par bibliothèque, recommandations.
- **Fiches** : film ou série avec logo, badges (4K, HDR, 5.1, ST), reprise avec barre de progression, saisons et épisodes, distribution, titres similaires, Ma liste, Marquer vu, bande-annonce.
- **Lecteur sur mesure** : plein écran paysage, double toucher pour ±10 s, barre avec aperçu des images, pistes audio et sous-titres, vitesse, **Passer l'intro / le récapitulatif**, **épisode suivant** avec compte à rebours, image dans l'image, reprise synchronisée avec le serveur (on reprend sur la TV là où on s'est arrêté sur le téléphone).
- **Recherche**, **Ma liste**, **bibliothèques** avec tri et genres.
- **Mon espace** : qualité vidéo (pour la 4G), épisode suivant automatique, passer les génériques automatiquement, taille des sous-titres, vibrations, intro au lancement, **connecter une TV** en validant son code.

## Installer sur Android

1. Récupérez `adark-prime-video.apk` (dans les fichiers du projet, ou dans l'onglet **Actions** de GitHub : dernière exécution « Application mobile », section *Artifacts*).
2. Ouvrez-le sur le téléphone, autorisez « Installer des applications inconnues » pour le navigateur ou le gestionnaire de fichiers.
3. Lancez **Adark Prime Video**, saisissez l'adresse du serveur (par exemple `192.168.1.20:8096` à la maison).

Les mises à jour s'installent par-dessus, sans perdre les comptes.

## iPhone et iPad

Apple n'autorise pas l'installation d'un fichier comme sur Android. Deux options :

- **TestFlight** (recommandé) : nécessite un compte Apple Developer (99 € par an). L'application est alors installable sur les iPhone de la famille par simple invitation. Commande : `npx eas build --platform ios` puis `npx eas submit`.
- **Expo Go** pour tester sans compte payant : `npx expo start`, puis scanner le QR code avec l'application Expo Go.

## Pour les développeurs

Expo SDK 58, React Native 0.88, expo-router, expo-video, TanStack Query, Reanimated.

```bash
npm install
npx expo start            # développement (Expo Go ou build de dev)
npm run typecheck         # TypeScript
npm run lint              # ESLint (règles React Compiler)
npm run apk               # APK Android de production (SDK Android requis)
npx expo export -p web    # version web
```

Arborescence :

| Dossier | Contenu |
| --- | --- |
| `src/app` | Écrans (routes expo-router) : connexion, profils, onglets, fiche, lecteur |
| `src/components` | Affiche animée, rangées, cartes, boutons, barre de lecture, sous-titres |
| `src/lib` | Client Jellyfin, session et profils, réglages, requêtes, choix du flux de lecture |
| `src/theme` | Couleurs, typographie (Inter), espacements |
| `assets` | Logo, icônes, écran de démarrage, intro vidéo |

Le dossier `android/` est généré par `expo prebuild` et n'est pas versionné.
