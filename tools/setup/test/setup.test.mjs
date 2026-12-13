import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateConfig } from '../src/config.mjs';
import { buildPolicy, resolveRatingScore } from '../src/profiles.mjs';
import { generatePassword, generateStrongPassword } from '../src/passwords.mjs';

const RATINGS = [
  { Name: '10', RatingScore: { score: 10 } },
  { Name: '12', RatingScore: { score: 12 } },
  { Name: 'PG', Value: 7 },
];

test('la configuration minimale reçoit des valeurs par défaut', () => {
  const cfg = validateConfig({ bibliotheques: [{ nom: 'Films', type: 'films', dossiers: ['D:\\Films'] }] });
  assert.equal(cfg.serveur.url, 'http://localhost:8096');
  assert.equal(cfg.bibliotheques[0].collectionType, 'movies');
  assert.equal(cfg.langue, 'fr');
});

test('les animés sont des séries', () => {
  const cfg = validateConfig({ bibliotheques: [{ nom: 'Animés', type: 'animes', dossiers: ['E:\\Animes'] }] });
  assert.equal(cfg.bibliotheques[0].collectionType, 'tvshows');
});

test('erreurs de configuration regroupées', () => {
  assert.throws(
    () => validateConfig({
      bibliotheques: [{ nom: 'X', type: 'inconnu', dossiers: [] }],
      famille: [{ nom: 'Lea' }, { nom: 'lea' }],
    }),
    (e) => /type "inconnu"/.test(e.message) && /au moins un dossier/.test(e.message) && /deux fois/.test(e.message)
  );
});

test('classification : FR puis équivalents, ancien format Value accepté', () => {
  assert.equal(resolveRatingScore(RATINGS, ['FR-12', '12']), 12);
  assert.equal(resolveRatingScore(RATINGS, ['FR-10', 'PG']), 7);
  assert.equal(resolveRatingScore(RATINGS, null), null);
  assert.throws(() => resolveRatingScore(RATINGS, ['XX']));
});

test('profil enfant : restreint, masqué, sans téléchargement ni suppression', () => {
  const p = buildPolicy({ AuthenticationProviderId: 'a', PasswordResetProviderId: 'b' }, 'enfant', RATINGS);
  assert.equal(p.MaxParentalRating, 10);
  assert.ok(p.BlockUnratedItems.includes('Movie'));
  assert.equal(p.IsHidden, true);
  assert.equal(p.IsAdministrator, false);
  assert.equal(p.EnableContentDownloading, false);
  assert.equal(p.EnableContentDeletion, false);
  assert.equal(p.AuthenticationProviderId, 'a'); // les champs existants sont conservés
});

test('profil adulte : aucune limite de classification', () => {
  assert.equal(buildPolicy({}, 'adulte', RATINGS).MaxParentalRating, null);
  assert.throws(() => buildPolicy({}, 'bebe', RATINGS), /Profil inconnu/);
});

test('mots de passe', () => {
  assert.match(generatePassword(), /^[A-Za-z]+-[A-Za-z]+-[A-Za-z]+-\d{2}$/);
  assert.equal(generateStrongPassword().length, 24);
});
