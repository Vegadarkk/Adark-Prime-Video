// Lecture et validation du fichier de configuration (adark.config.json).
import { readFile } from 'node:fs/promises';

const LIBRARY_TYPES = {
  films: 'movies',
  series: 'tvshows',
  animes: 'tvshows',
  videos: 'homevideos',
  mixte: 'mixed',
};

export async function loadConfig(path) {
  let raw;
  try {
    raw = await readFile(path, 'utf8');
  } catch {
    throw new Error(`Fichier de configuration introuvable : ${path}`);
  }
  let cfg;
  try {
    cfg = JSON.parse(raw.replace(/^﻿/, ''));
  } catch (e) {
    throw new Error(`Configuration JSON invalide (${path}) : ${e.message}`);
  }
  return validateConfig(cfg);
}

export function validateConfig(cfg) {
  const errors = [];
  const serveur = { url: 'http://localhost:8096', nom: 'Adark Prime Video', ...(cfg.serveur ?? {}) };
  const admin = { nom: 'admin', motDePasse: '', ...(cfg.admin ?? {}) };
  if (!/^[\w.@-]{2,}$/.test(admin.nom)) errors.push(`admin.nom invalide : "${admin.nom}"`);

  const bibliotheques = (cfg.bibliotheques ?? []).map((b, i) => {
    const collectionType = LIBRARY_TYPES[b.type];
    if (!b.nom) errors.push(`bibliotheques[${i}].nom manquant`);
    if (!collectionType) errors.push(`bibliotheques[${i}].type "${b.type}" inconnu (attendu : ${Object.keys(LIBRARY_TYPES).join(', ')})`);
    if (!Array.isArray(b.dossiers) || b.dossiers.length === 0) errors.push(`bibliotheques[${i}].dossiers doit contenir au moins un dossier`);
    return { ...b, collectionType, anime: b.type === 'animes' };
  });

  const seen = new Set();
  const famille = (cfg.famille ?? []).map((m, i) => {
    if (!m.nom) errors.push(`famille[${i}].nom manquant`);
    const key = String(m.nom).toLowerCase();
    if (seen.has(key)) errors.push(`famille : "${m.nom}" apparaît deux fois`);
    seen.add(key);
    if (key === admin.nom.toLowerCase()) errors.push(`famille : "${m.nom}" porte le même nom que l'administrateur`);
    return { profil: 'adulte', ...m };
  });

  if (errors.length) throw new Error('Configuration invalide :\n  - ' + errors.join('\n  - '));
  return { serveur, admin, bibliotheques, famille, langue: cfg.langue ?? 'fr', pays: cfg.pays ?? 'FR' };
}
