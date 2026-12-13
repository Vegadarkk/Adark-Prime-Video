# Adark Prime Video

Le service de streaming privé de la famille : films, séries et animés, accessibles uniquement aux personnes à qui l'administrateur crée un compte, sur navigateur, TV, téléphone et tablette, à la maison comme à l'extérieur.

![Écran de connexion](docs/captures/login.png)

## Comment c'est construit

| Brique | Rôle |
| --- | --- |
| **Jellyfin** (open source) | Le moteur : lecture, transcodage à la volée selon l'appareil, reprise de lecture, comptes, affiches et résumés automatiques. |
| **Thème Adark** (`server/theme/adark.css`) | Habille l'interface Jellyfin et les applications TV basées sur elle aux couleurs du logo Adark Prime (noir profond, dégradé rose vers rouge), avec le logo dans l'en-tête, sur l'écran de connexion et sur l'écran de démarrage des applications. |
| **Outil de configuration** (`tools/setup`) | Configure tout en une commande : français, bibliothèques, comptes de la famille, contrôle parental, sécurité. |
| **Interface Adark** (étape 2, à venir) | L'interface premium sur mesure, branchée sur l'API Jellyfin. |

## Installation sur le PC Windows

1. Téléchargez ce dépôt (bouton **Code > Download ZIP**) et décompressez-le, par exemple dans `C:\Adark-Prime-Video`.
2. Double-cliquez sur **`Installer-Adark.cmd`** et acceptez la demande des droits administrateur.
3. Répondez aux questions : dossiers de vos vidéos (une fenêtre de sélection s'ouvre), prénoms et profils de la famille, nom de votre compte administrateur.

Le script installe Jellyfin et Node.js si besoin, configure le serveur, ouvre le pare-feu sur le réseau de la maison uniquement, puis ouvre le site et le fichier des identifiants (`secrets\identifiants.txt`).

Pour ajouter un disque ou un membre de la famille plus tard : modifiez `server\config\adark.config.json` et relancez `Installer-Adark.cmd`. Rien n'est cassé ni réinitialisé (les mots de passe existants sont conservés). `Installer-Adark.cmd -Reconfigurer` repose toutes les questions.

### Ranger les vidéos pour des affiches parfaites

```
Films\Inception (2010)\Inception (2010).mkv
Séries\Breaking Bad (2008)\Season 01\Breaking Bad S01E01.mkv
Animés\Cowboy Bebop (1998)\Season 01\Cowboy Bebop S01E01.mkv
```

Titre + année dans le nom du dossier, `SxxEyy` pour les épisodes : c'est ce qui permet de retrouver automatiquement affiches, résumés et casting.

## Les profils

| Profil | Contenu visible | Téléchargement hors ligne | Écrans simultanés |
| --- | --- | --- | --- |
| `adulte` | Tout | Oui | 4 |
| `ado` | Jusqu'à « 12 ans et plus » | Oui | 2 |
| `enfant` | Jusqu'à « 10 ans », contenus non classés masqués | Non | 2 |

Pour tous les comptes : invisibles sur l'écran de connexion (il faut connaître son nom), verrouillage après 5 mauvais mots de passe, aucune suppression de fichiers possible, aucun partage public.

## Sur les autres appareils

- **Navigateur** (PC, Mac) : l'adresse affichée à la fin de l'installation.
- **TV, téléphones, tablettes** : application **Jellyfin** (Android TV, Fire TV, Apple TV via Swiftfin, LG, Samsung, iOS, Android). Sur une TV, choisissez **Connexion rapide** : un code s'affiche, validez-le depuis votre téléphone, sans taper de mot de passe à la télécommande.
- **Depuis l'extérieur** : étape 4 de la feuille de route (accès sécurisé). Pour l'instant, le serveur n'est accessible que sur le réseau de la maison.

## Pour les développeurs

```bash
cd tools/setup
npm test                                    # tests unitaires
node adark-setup.mjs --config <fichier>     # configurer un serveur Jellyfin existant
```

Serveur dédié Linux ou NAS plus tard : voir `server/docker/docker-compose.yml`.

Feuille de route complète : [docs/feuille-de-route.md](docs/feuille-de-route.md).
