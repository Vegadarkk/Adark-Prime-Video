// Profils de comptes : ce que chaque type de membre peut voir et faire.
// Les classifications sont résolues au démarrage via /Localization/ParentalRatings,
// en essayant d'abord la classification française puis des équivalents.

export const PROFILES = {
  adulte: {
    label: 'Adulte',
    ratingCandidates: null, // aucune limite
    blockUnrated: [],
    maxActiveSessions: 4,
    canDownload: true,
  },
  ado: {
    label: 'Adolescent (12 ans et plus)',
    ratingCandidates: ['FR-12', '12', 'PG-13', 'TV-14'],
    blockUnrated: [],
    maxActiveSessions: 2,
    canDownload: true,
  },
  enfant: {
    label: 'Enfant',
    ratingCandidates: ['FR-10', '10', 'PG', 'TV-Y7'],
    blockUnrated: ['Movie', 'Series', 'Trailer', 'Book', 'ChannelContent', 'LiveTvChannel', 'LiveTvProgram'],
    maxActiveSessions: 2,
    canDownload: false,
  },
};

/** Trouve le score numérique de la première classification connue du serveur. */
export function resolveRatingScore(ratings, candidates) {
  if (!candidates) return null;
  for (const name of candidates) {
    const hit = ratings.find((r) => r.Name?.toUpperCase() === name.toUpperCase());
    if (!hit) continue;
    // Jellyfin 10.11+ expose RatingScore { score, subScore } ; les versions plus anciennes exposent Value.
    const score = hit.RatingScore?.score ?? hit.RatingScore?.Score ?? hit.Value;
    if (typeof score === 'number') return score;
  }
  throw new Error(`Aucune des classifications ${candidates.join(', ')} n'est connue du serveur.`);
}

/** Construit la politique Jellyfin d'un membre de la famille à partir de sa politique actuelle. */
export function buildPolicy(current, profileName, ratings) {
  const profile = PROFILES[profileName];
  if (!profile) throw new Error(`Profil inconnu "${profileName}" (attendu : ${Object.keys(PROFILES).join(', ')})`);
  return {
    ...current,
    IsAdministrator: false,
    IsHidden: true, // les comptes n'apparaissent pas sur l'écran de connexion
    IsDisabled: false,
    EnableRemoteAccess: true,
    EnableMediaPlayback: true,
    EnableAudioPlaybackTranscoding: true,
    EnableVideoPlaybackTranscoding: true,
    EnablePlaybackRemuxing: true,
    EnableContentDeletion: false,
    EnableContentDeletionFromFolders: [],
    EnableContentDownloading: profile.canDownload,
    EnableSubtitleManagement: false,
    EnableCollectionManagement: false,
    EnableLiveTvManagement: false,
    EnablePublicSharing: false,
    EnableRemoteControlOfOtherUsers: false,
    EnableSharedDeviceControl: false,
    EnableUserPreferenceAccess: true,
    EnableAllFolders: true,
    EnableAllDevices: true,
    MaxParentalRating: resolveRatingScore(ratings, profile.ratingCandidates),
    MaxParentalSubRating: null,
    BlockUnratedItems: profile.blockUnrated,
    LoginAttemptsBeforeLockout: 5,
    MaxActiveSessions: profile.maxActiveSessions,
    SyncPlayAccess: 'CreateAndJoinGroups',
  };
}

/** Durcit le compte administrateur sans lui retirer de droits. */
export function hardenAdminPolicy(current) {
  return {
    ...current,
    IsAdministrator: true,
    IsHidden: true,
    IsDisabled: false,
    LoginAttemptsBeforeLockout: 5,
    EnablePublicSharing: false,
  };
}
