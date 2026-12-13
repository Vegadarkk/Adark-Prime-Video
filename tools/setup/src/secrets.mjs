// Stockage local des identifiants générés (dossier ignoré par git).
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function loadSecrets(dir) {
  try {
    return JSON.parse(await readFile(join(dir, 'identifiants.json'), 'utf8'));
  } catch {
    return { admin: null, comptes: {} };
  }
}

export async function saveSecrets(dir, secrets, serverUrl) {
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'identifiants.json'), JSON.stringify(secrets, null, 2), { mode: 0o600 });
  const lines = [
    'ADARK PRIME VIDEO : IDENTIFIANTS',
    '================================',
    `Adresse du serveur : ${serverUrl}`,
    '',
    `Administrateur : ${secrets.admin?.nom}   Mot de passe : ${secrets.admin?.motDePasse}`,
    '',
    'Comptes de la famille :',
    ...Object.entries(secrets.comptes).map(([nom, mdp]) => `  - ${nom.padEnd(16)} ${mdp}`),
    '',
    'Gardez ce fichier en lieu sûr. Chacun peut changer son mot de passe dans ses paramètres.',
  ];
  await writeFile(join(dir, 'identifiants.txt'), lines.join('\n') + '\n', { mode: 0o600 });
}
