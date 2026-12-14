// Types réduits aux champs utilisés de l'API Jellyfin.
export type ItemType = 'Movie' | 'Series' | 'Season' | 'Episode' | 'CollectionFolder' | 'BoxSet' | 'Person' | string

export interface UserData {
  PlaybackPositionTicks?: number
  PlayedPercentage?: number
  Played?: boolean
  IsFavorite?: boolean
  UnplayedItemCount?: number
}

export interface MediaStream {
  Index: number
  Type: 'Video' | 'Audio' | 'Subtitle' | string
  Codec?: string
  Language?: string
  DisplayTitle?: string
  Title?: string
  IsDefault?: boolean
  IsForced?: boolean
  IsExternal?: boolean
  IsTextSubtitleStream?: boolean
  DeliveryMethod?: 'Encode' | 'Embed' | 'External' | 'Hls' | string
  DeliveryUrl?: string
  Height?: number
  Width?: number
  VideoRangeType?: string
  Channels?: number
}

export interface MediaSource {
  Id: string
  Container?: string
  SupportsDirectPlay?: boolean
  SupportsDirectStream?: boolean
  SupportsTranscoding?: boolean
  TranscodingUrl?: string
  RunTimeTicks?: number
  MediaStreams: MediaStream[]
  DefaultAudioStreamIndex?: number
  DefaultSubtitleStreamIndex?: number
}

export interface TrickplayInfo {
  Width: number
  Height: number
  TileWidth: number
  TileHeight: number
  ThumbnailCount: number
  Interval: number
}

export interface Person {
  Id: string
  Name: string
  Role?: string
  Type?: string
  PrimaryImageTag?: string
}

export interface BaseItem {
  Id: string
  Name: string
  Type: ItemType
  ServerId?: string
  CollectionType?: string
  Overview?: string
  Taglines?: string[]
  ProductionYear?: number
  PremiereDate?: string
  EndDate?: string
  OfficialRating?: string
  CommunityRating?: number
  CriticRating?: number
  RunTimeTicks?: number
  Genres?: string[]
  Studios?: { Name: string }[]
  People?: Person[]
  ImageTags?: Record<string, string>
  BackdropImageTags?: string[]
  ParentBackdropItemId?: string
  ParentBackdropImageTags?: string[]
  ParentLogoItemId?: string
  ParentLogoImageTag?: string
  ParentThumbItemId?: string
  ParentThumbImageTag?: string
  SeriesId?: string
  SeriesName?: string
  SeriesPrimaryImageTag?: string
  SeasonId?: string
  SeasonName?: string
  IndexNumber?: number
  ParentIndexNumber?: number
  ChildCount?: number
  UserData?: UserData
  MediaSources?: MediaSource[]
  Trickplay?: Record<string, Record<string, TrickplayInfo>>
  RemoteTrailers?: { Url: string; Name?: string }[]
  Status?: string
  PrimaryImageAspectRatio?: number
}

export interface ItemsResult {
  Items: BaseItem[]
  TotalRecordCount: number
}

export interface UserPolicy {
  IsAdministrator: boolean
  IsHidden: boolean
  IsDisabled: boolean
  MaxParentalRating?: number | null
  BlockUnratedItems?: string[]
  EnableContentDownloading?: boolean
  MaxActiveSessions?: number
  [key: string]: unknown
}

export interface User {
  Id: string
  Name: string
  PrimaryImageTag?: string
  HasPassword?: boolean
  LastLoginDate?: string
  LastActivityDate?: string
  Policy: UserPolicy
}

export interface AuthResult {
  User: User
  AccessToken: string
  ServerId: string
}

export interface PlaybackInfo {
  MediaSources: MediaSource[]
  PlaySessionId: string
  ErrorCode?: string
}

export interface MediaSegment {
  Id: string
  ItemId: string
  Type: 'Intro' | 'Outro' | 'Recap' | 'Preview' | 'Commercial' | string
  StartTicks: number
  EndTicks: number
}

export interface SessionInfo {
  Id: string
  UserName?: string
  Client?: string
  DeviceName?: string
  LastActivityDate?: string
  NowPlayingItem?: BaseItem
  PlayState?: { PositionTicks?: number; IsPaused?: boolean; PlayMethod?: string }
}

export interface VirtualFolder {
  Name: string
  ItemId: string
  CollectionType?: string
  Locations: string[]
  RefreshStatus?: string
  RefreshProgress?: number
}

export interface ParentalRating {
  Name: string
  Value?: number
  RatingScore?: { score: number; subScore?: number | null }
}
