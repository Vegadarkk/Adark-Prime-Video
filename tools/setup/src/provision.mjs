// Étapes de configuration du serveur. Chaque étape est idempotente :
// relancer l'outil ne casse rien et ne réinitialise aucun mot de passe existant.
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { Jellyfin, JellyfinError } from './jellyfin.mjs';
import { buildPolicy, hardenAdminPolicy, PROFILES } from './profiles.mjs';
import { generatePassword, generateStrongPassword } from './passwords.mjs';

const LOGIN_DISCLAIMER = 'Adark Prime Video · Accès privé réservé à la famille. Demandez votre compte à l’administrateur.';

export async function provision(cfg, secrets, { themeCssPath, log = console.log, scan = true } = {}) {
  const jf = new Jellyfin(cfg.serveur.url);
  log(`Connexion à ${cfg.serveur.url}…`);
  await jf.waitUntilReady();
  const info = await jf.get('/System/Info/Public');
  log(`Serveur ${info.ProductName} ${info.Version} trouvé.`);

  // 1. Assistant de premier démarrage
  if (!info.StartupWizardCompleted) {
    const motDePasse = cfg.admin.motDePasse || secrets.admin?.motDePasse || generateStrongPassword();
    log('Premier démarrage : création du compte administrateur…');
    await jf.post('/Startup/Configuration', {
      body: {
        ServerName: cfg.serveur.nom,
        UICulture: cfg.langue,
        MetadataCountryCode: cfg.pays,
        PreferredMetadataLanguage: cfg.langue,
      },
    });
    await jf.get('/Startup/User'); // crée l'utilisateur initial côté serveur
    await jf.post('/Startup/User', { body: { Name: cfg.admin.nom, Password: motDePasse } });
    await jf.post('/Startup/RemoteAccess', { body: { EnableRemoteAccess: true } });
    await jf.post('/Startup/Complete');
    secrets.admin = { nom: cfg.admin.nom, motDePasse };
  } else if (!secrets.admin && !cfg.admin.motDePasse) {
    throw new Error(
      'Le serveur est déjà initialisé. Indiquez le mot de passe administrateur avec ADARK_ADMIN_PASSWORD ' +
        'ou dans "admin.motDePasse" du fichier de configuration.'
    );
  }

  const adminNom = secrets.admin?.nom ?? cfg.admin.nom;
  const adminMdp = cfg.admin.motDePasse || secrets.admin?.motDePasse;
  const adminUser = await jf.login(adminNom, adminMdp);
  secrets.admin = { nom: adminNom, motDePasse: adminMdp };
  log(`Connecté en tant que ${adminNom}.`);

  await configureServer(jf, cfg, log);
  await configureBranding(jf, themeCssPath, log);
  await jf.post(`/Users/${adminUser.Id}/Policy`, { body: hardenAdminPolicy(adminUser.Policy) });
  log('Compte administrateur sécurisé (masqué de l’écran de connexion, verrouillage après 5 essais).');

  await configureLibraries(jf, cfg, log);
  await configureFamily(jf, cfg, secrets, log);

  if (scan) {
    await jf.post('/Library/Refresh');
    log('Analyse des bibliothèques lancée (affiches et résumés se téléchargent en arrière-plan).');
  }
  return secrets;
}

async function configureServer(jf, cfg, log) {
  const conf = await jf.get('/System/Configuration');
  Object.assign(conf, {
    ServerName: cfg.serveur.nom,
    UICulture: cfg.langue,
    PreferredMetadataLanguage: cfg.langue,
    MetadataCountryCode: cfg.pays,
    QuickConnectAvailable: true, // connexion des TV avec un code saisi depuis le téléphone
    EnableFolderView: false,
    EnableGroupingMoviesIntoCollections: true,
    EnableExternalContentInSuggestions: false,
    DisplaySpecialsWithinSeasons: true,
    ActivityLogRetentionDays: 90,
  });
  await jf.post('/System/Configuration', { body: conf });
  // L'application Adark (et Caddy pour l'accès extérieur) relaient les requêtes depuis cette machine :
  // Jellyfin doit leur faire confiance pour voir la vraie adresse des appareils.
  const net = await jf.get('/System/Configuration/network');
  net.KnownProxies = [...new Set([...(net.KnownProxies ?? []), '127.0.0.1', '::1'])];
  await jf.post('/System/Configuration/network', { body: net });
  log('Serveur réglé en français, connexion rapide (Quick Connect) activée.');
}

async function configureBranding(jf, themeCssPath, log) {
  let CustomCss = '';
  if (themeCssPath) {
    const themeDir = dirname(themeCssPath);
    const logo = await readFile(join(themeDir, 'adark-logo-clair-480.webp'));
    CustomCss = (await readFile(themeCssPath, 'utf8')).replaceAll(
      '__ADARK_LOGO__',
      `data:image/webp;base64,${logo.toString('base64')}`
    );
    // Écran de démarrage des applications (TV, mobile)
    const splash = await readFile(join(themeDir, 'adark-splash.png'));
    await jf.upload('/Branding/Splashscreen', splash, 'image/png');
  }
  await jf.post('/System/Configuration/Branding', {
    body: { LoginDisclaimer: LOGIN_DISCLAIMER, CustomCss, SplashscreenEnabled: true },
  });
  log('Thème et logo Adark Prime appliqués (interface web, applications TV, écran de démarrage).');
}

function libraryOptions(lib, cfg) {
  return {
    Enabled: true,
    EnableRealtimeMonitor: true, // un nouveau fichier apparaît sans rescanner à la main
    EnableInternetProviders: true,
    PreferredMetadataLanguage: cfg.langue,
    MetadataCountryCode: cfg.pays,
    SaveLocalMetadata: false,
    EnableChapterImageExtraction: true,
    ExtractChapterImagesDuringLibraryScan: false,
    EnableTrickplayImageExtraction: true, // vignettes d'aperçu sur la barre de lecture
    ExtractTrickplayImagesDuringLibraryScan: false,
    EnableEmbeddedTitles: false,
    EnableAutomaticSeriesGrouping: lib.collectionType === 'tvshows',
    AutomaticallyAddToCollection: lib.collectionType === 'movies',
    AutomaticRefreshIntervalDays: 30,
    SeasonZeroDisplayName: 'Épisodes spéciaux',
    SubtitleDownloadLanguages: ['fre', 'eng'],
    SkipSubtitlesIfEmbeddedSubtitlesPresent: true,
    SkipSubtitlesIfAudioTrackMatches: true,
    AllowEmbeddedSubtitles: 'AllowAll',
    PathInfos: lib.dossiers.map((Path) => ({ Path })),
  };
}

async function checkPath(jf, path) {
  try {
    await jf.post('/Environment/ValidatePath', { body: { Path: path, ValidateWritable: false, IsFile: false } });
    return true;
  } catch (e) {
    if (e instanceof JellyfinError && e.status < 500) return false;
    throw e;
  }
}

async function configureLibraries(jf, cfg, log) {
  const existing = await jf.get('/Library/VirtualFolders');
  for (const lib of cfg.bibliotheques) {
    const missingOnDisk = [];
    for (const d of lib.dossiers) if (!(await checkPath(jf, d))) missingOnDisk.push(d);
    if (missingOnDisk.length) {
      log(`  ⚠ ${lib.nom} : dossier(s) introuvable(s) sur le serveur, ignoré(s) : ${missingOnDisk.join(', ')}`);
    }
    const dossiers = lib.dossiers.filter((d) => !missingOnDisk.includes(d));
    if (dossiers.length === 0) continue;

    const found = existing.find((f) => f.Name.toLowerCase() === lib.nom.toLowerCase());
    if (!found) {
      await jf.post('/Library/VirtualFolders', {
        query: { name: lib.nom, collectionType: lib.collectionType, refreshLibrary: false },
        body: { LibraryOptions: libraryOptions({ ...lib, dossiers }, cfg) },
      });
      log(`  ✓ Bibliothèque « ${lib.nom} » créée (${dossiers.length} dossier(s)).`);
      continue;
    }
    const known = new Set((found.Locations ?? []).map((p) => p.toLowerCase()));
    for (const d of dossiers.filter((d) => !known.has(d.toLowerCase()))) {
      await jf.post('/Library/VirtualFolders/Paths', {
        query: { refreshLibrary: false },
        body: { Name: found.Name, PathInfo: { Path: d } },
      });
      log(`  ✓ Dossier ajouté à « ${found.Name} » : ${d}`);
    }
    const options = { ...found.LibraryOptions, ...libraryOptions({ ...lib, dossiers: found.Locations ?? [] }, cfg) };
    delete options.PathInfos; // les chemins se gèrent via /Paths, pas via les options
    await jf.post('/Library/VirtualFolders/LibraryOptions', { body: { Id: found.ItemId, LibraryOptions: options } });
    log(`  ✓ Bibliothèque « ${found.Name} » à jour.`);
  }
}

async function configureFamily(jf, cfg, secrets, log) {
  if (cfg.famille.length === 0) return;
  const ratings = await jf.get('/Localization/ParentalRatings');
  const users = await jf.get('/Users');
  for (const membre of cfg.famille) {
    let user = users.find((u) => u.Name.toLowerCase() === membre.nom.toLowerCase());
    if (!user) {
      const motDePasse = membre.motDePasse || generatePassword();
      user = await jf.post('/Users/New', { body: { Name: membre.nom, Password: motDePasse } });
      secrets.comptes[membre.nom] = motDePasse;
      log(`  ✓ Compte « ${membre.nom} » créé (${PROFILES[membre.profil]?.label ?? membre.profil}).`);
    } else {
      log(`  ✓ Compte « ${membre.nom} » déjà présent, droits mis à jour (${PROFILES[membre.profil]?.label ?? membre.profil}).`);
    }
    await jf.post(`/Users/${user.Id}/Policy`, { body: buildPolicy(user.Policy, membre.profil, ratings) });
  }
}
