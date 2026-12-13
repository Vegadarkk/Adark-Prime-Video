#!/usr/bin/env node
// adark-setup : configure (ou reconfigure) le serveur Jellyfin d'Adark Prime Video.
//
//   node adark-setup.mjs --config ../../server/config/adark.config.json
//
// Options :
//   --config <fichier>   configuration (défaut : server/config/adark.config.json)
//   --secrets <dossier>  où écrire les identifiants générés (défaut : secrets/ à la racine du dépôt)
//   --no-scan            ne pas lancer l'analyse des bibliothèques à la fin
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { loadConfig } from './src/config.mjs';
import { loadSecrets, saveSecrets } from './src/secrets.mjs';
import { provision } from './src/provision.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '..', '..');

const { values } = parseArgs({
  options: {
    config: { type: 'string', default: join(repoRoot, 'server', 'config', 'adark.config.json') },
    secrets: { type: 'string', default: join(repoRoot, 'secrets') },
    'no-scan': { type: 'boolean', default: false },
  },
});

try {
  const cfg = await loadConfig(values.config);
  if (process.env.ADARK_ADMIN_PASSWORD) cfg.admin.motDePasse = process.env.ADARK_ADMIN_PASSWORD;
  const secrets = await loadSecrets(values.secrets);
  try {
    await provision(cfg, secrets, {
      themeCssPath: join(repoRoot, 'server', 'theme', 'adark.css'),
      scan: !values['no-scan'],
    });
  } finally {
    // On sauvegarde même en cas d'erreur, pour ne jamais perdre un mot de passe déjà créé.
    if (secrets.admin) await saveSecrets(values.secrets, secrets, cfg.serveur.url);
  }
  console.log(`\n✔ Terminé. Identifiants : ${join(values.secrets, 'identifiants.txt')}`);
} catch (e) {
  console.error(`\n✖ ${e.message}`);
  process.exitCode = 1;
}
