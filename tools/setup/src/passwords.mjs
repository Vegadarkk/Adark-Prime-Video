// Mots de passe lisibles et faciles à dicter à la famille, par ex. "Comete-Lagon-Tigre-47".
import { randomInt } from 'node:crypto';

const WORDS = [
  'Abeille', 'Ancre', 'Aurore', 'Baleine', 'Bambou', 'Boussole', 'Cactus', 'Castor', 'Cerise', 'Comete',
  'Corail', 'Dauphin', 'Dune', 'Eclair', 'Erable', 'Falaise', 'Faucon', 'Fjord', 'Galaxie', 'Geyser',
  'Glacier', 'Grenade', 'Hibou', 'Iceberg', 'Jaguar', 'Jungle', 'Kiwi', 'Lagon', 'Lanterne', 'Loutre',
  'Lynx', 'Mangue', 'Meteore', 'Mistral', 'Nebuleuse', 'Oasis', 'Orage', 'Panda', 'Phare', 'Pirate',
  'Planete', 'Quartz', 'Rafale', 'Renard', 'Saphir', 'Savane', 'Sequoia', 'Tigre', 'Toucan', 'Tornade',
  'Tulipe', 'Vanille', 'Volcan', 'Zebre', 'Zenith', 'Licorne', 'Pegase', 'Orque', 'Cobalt', 'Topaze',
];

export function generatePassword(words = 3) {
  const picked = [];
  while (picked.length < words) {
    const w = WORDS[randomInt(WORDS.length)];
    if (!picked.includes(w)) picked.push(w);
  }
  return `${picked.join('-')}-${randomInt(10, 100)}`;
}

/** Mot de passe long et aléatoire pour le compte administrateur. */
export function generateStrongPassword(length = 24) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < length; i++) out += alphabet[randomInt(alphabet.length)];
  return out;
}
