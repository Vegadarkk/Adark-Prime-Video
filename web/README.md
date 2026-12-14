# Application Adark Prime Video

Interface premium (React + Vite) branchée sur l'API Jellyfin, servie avec un petit serveur Node sans dépendance.

```bash
npm install
JELLYFIN_URL=http://localhost:8096 npm run dev   # développement : http://localhost:5173
npm run build && npm start                       # production : http://localhost:8080
```

| Dossier | Contenu |
| --- | --- |
| `src/api` | Client de l'API Jellyfin (authentification, catalogue, lecture, administration). |
| `src/pages` | Profils, connexion, accueil, fiche, lecteur, bibliothèque, recherche, Ma liste, appareil. |
| `src/admin` | Espace d'administration et profils adulte / ado / enfant. |
| `src/components` | Bannière, rangées, cartes, intro, en-tête, icônes. |
| `server/serve.mjs` | Sert `dist/` et relaie `/jf/*` vers Jellyfin (variables `ADARK_PORT`, `JELLYFIN_URL`). |
| `public/` | Intro animée, logo, icônes de l'application installable, service worker. |
