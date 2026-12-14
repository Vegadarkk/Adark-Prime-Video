// Profils de membres (mêmes règles que tools/setup/src/profiles.mjs).
import type { ParentalRating, User, UserPolicy } from '../api/types'

export type ProfileKind = 'adulte' | 'ado' | 'enfant'

export const PROFILES: Record<ProfileKind, { label: string; hint: string; ratings: string[] | null; blockUnrated: string[]; sessions: number; download: boolean }> = {
  adulte: { label: 'Adulte', hint: 'Tout le catalogue', ratings: null, blockUnrated: [], sessions: 4, download: true },
  ado: { label: 'Ado', hint: 'Jusqu’à « 12 ans et plus »', ratings: ['FR-12', '12', 'PG-13', 'TV-14'], blockUnrated: [], sessions: 2, download: true },
  enfant: {
    label: 'Enfant', hint: 'Jusqu’à « 10 ans », titres non classés masqués', ratings: ['FR-10', '10', 'PG', 'TV-Y7'],
    blockUnrated: ['Movie', 'Series', 'Trailer', 'Book', 'ChannelContent', 'LiveTvChannel', 'LiveTvProgram'], sessions: 2, download: false,
  },
}

export function ratingScore(ratings: ParentalRating[], candidates: string[] | null): number | null {
  if (!candidates) return null
  for (const name of candidates) {
    const hit = ratings.find((r) => r.Name?.toUpperCase() === name.toUpperCase())
    const score = hit?.RatingScore?.score ?? hit?.Value
    if (typeof score === 'number') return score
  }
  throw new Error(`Classification inconnue du serveur (${candidates.join(', ')}).`)
}

export function buildPolicy(current: UserPolicy, kind: ProfileKind, ratings: ParentalRating[]): UserPolicy {
  const p = PROFILES[kind]
  return {
    ...current,
    IsAdministrator: false, IsHidden: true, IsDisabled: false,
    EnableRemoteAccess: true, EnableMediaPlayback: true,
    EnableAudioPlaybackTranscoding: true, EnableVideoPlaybackTranscoding: true, EnablePlaybackRemuxing: true,
    EnableContentDeletion: false, EnableContentDeletionFromFolders: [], EnableContentDownloading: p.download,
    EnableSubtitleManagement: false, EnableCollectionManagement: false, EnableLiveTvManagement: false,
    EnablePublicSharing: false, EnableRemoteControlOfOtherUsers: false, EnableSharedDeviceControl: false,
    EnableUserPreferenceAccess: true, EnableAllFolders: true, EnableAllDevices: true,
    MaxParentalRating: ratingScore(ratings, p.ratings), MaxParentalSubRating: null,
    BlockUnratedItems: p.blockUnrated, LoginAttemptsBeforeLockout: 5, MaxActiveSessions: p.sessions,
    SyncPlayAccess: 'CreateAndJoinGroups',
  }
}

/** Devine le profil d'après la politique en place. */
export function kindOf(u: User): ProfileKind | 'admin' {
  if (u.Policy.IsAdministrator) return 'admin'
  const max = u.Policy.MaxParentalRating
  if (max === null || max === undefined) return 'adulte'
  return max <= 10 ? 'enfant' : 'ado'
}

const WORDS = [
  'Abeille', 'Ancre', 'Aurore', 'Baleine', 'Bambou', 'Boussole', 'Cactus', 'Castor', 'Cerise', 'Comete',
  'Corail', 'Dauphin', 'Dune', 'Eclair', 'Erable', 'Falaise', 'Faucon', 'Fjord', 'Galaxie', 'Geyser',
  'Glacier', 'Grenade', 'Hibou', 'Iceberg', 'Jaguar', 'Jungle', 'Kiwi', 'Lagon', 'Lanterne', 'Loutre',
  'Lynx', 'Mangue', 'Meteore', 'Mistral', 'Nebuleuse', 'Oasis', 'Orage', 'Panda', 'Phare', 'Pirate',
  'Planete', 'Quartz', 'Rafale', 'Renard', 'Saphir', 'Savane', 'Sequoia', 'Tigre', 'Toucan', 'Tornade',
  'Tulipe', 'Vanille', 'Volcan', 'Zebre', 'Zenith', 'Licorne', 'Pegase', 'Orque', 'Cobalt', 'Topaze',
]
const rnd = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n

/** Mot de passe facile à dicter, par ex. « Comete-Lagon-Tigre-47 ». */
export function generatePassword() {
  const picked: string[] = []
  while (picked.length < 3) {
    const w = WORDS[rnd(WORDS.length)]
    if (!picked.includes(w)) picked.push(w)
  }
  return `${picked.join('-')}-${10 + rnd(90)}`
}
