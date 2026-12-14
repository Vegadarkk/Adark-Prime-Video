# Accès depuis l'extérieur

Objectif : la famille ouvre `https://mafamille.duckdns.org` (ou votre domaine) depuis n'importe où, en HTTPS, sans rien installer.

## Comment ça marche

```
Téléphone / TV / PC  ──HTTPS──>  box (ports 80, 443)  ──>  PC : Caddy  ──>  Application Adark (8080)  ──>  Jellyfin (8096)
```

- **Caddy** obtient et renouvelle seul le certificat HTTPS (Let's Encrypt).
- **DuckDNS** (gratuit) donne une adresse fixe même si l'IP de la box change ; mise à jour toutes les 5 minutes.
- Seuls les ports 80 et 443 sont ouverts sur Internet. Jellyfin (8096) reste limité au réseau de la maison et son tableau de bord d'origine n'est pas exposé.
- Les comptes sont invisibles, verrouillés après 5 mauvais mots de passe, et le site est exclu des moteurs de recherche.

## Mise en place (une fois, environ 10 minutes)

1. Créez l'adresse sur [duckdns.org](https://www.duckdns.org) (connexion Google ou GitHub), notez le sous-domaine et le token.
2. Double-cliquez sur **`Acces-Exterieur.cmd`** et répondez aux questions.
3. Sur la box, ajoutez deux redirections de ports vers le PC (le script affiche l'adresse exacte) :

   | Box | Où |
   | --- | --- |
   | Freebox | mafreebox.freebox.fr > Paramètres de la Freebox > Gestion des ports |
   | Livebox | 192.168.1.1 > Paramètres avancés > Réseau > NAT/PAT |
   | SFR | 192.168.1.1 > Réseau > NAT/PAT |
   | Bbox | mabbox.bytel.fr > Services de la box > Redirection de ports |

   Ports **443** et **80** (TCP) vers le PC, plus un **bail DHCP statique** pour que le PC garde son adresse.
4. Le script vérifie l'accès depuis Internet et affiche l'adresse à partager.

Pour tout couper : `Acces-Exterieur.cmd -Desactiver`.

## Si ça ne marche pas

- **IP partagée (CGNAT)** : certaines offres (4G/5G box, quelques offres fibre) n'ont pas d'IP publique à elles. Chez Free, demandez une « IP fixe V4 full-stack » (gratuit, espace abonné). Sinon, alternative : Tailscale (chaque appareil de la famille installe l'appli Tailscale).
- **Certificat pas encore prêt** : attendez 5 minutes, le journal est dans `C:\ProgramData\AdarkPrimeVideo\caddy\logs`.
- **Applis TV Jellyfin depuis l'extérieur** : adresse du serveur `https://votre-domaine/jf`.

## Serveur définitif sous Docker

`server/docker/docker-compose.yml` contient Jellyfin, l'application et Caddy :

```bash
cp .env.example .env        # chemins des vidéos + ADARK_DOMAINE
docker compose --profile exterieur up -d
```
