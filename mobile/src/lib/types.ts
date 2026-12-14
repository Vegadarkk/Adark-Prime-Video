// Sous-ensemble des modèles de l'API Jellyfin utilisés par l'appli.

export type ItemType =
  | 'Movie'
  | 'Series'
  | 'Season'
  | 'Episode'
  | 'BoxSet'
  | 'CollectionFolder'
  | 'Folder'
  | 'Person'
  | 'Video'
  | 'Trailer';

export interface UserData {
  PlaybackPositionTicks?: number;
  PlayedPercentage?: number;
  UnplayedItemCount?: number;
  Played?: boolean;
  IsFavorite?: boolean;
  LastPlayedDate?: string;
}

export interface MediaStream {
  Index: number;
  Type: 'Video' | 'Audio' | 'Subtitle' | 'EmbeddedImage' | 'Data';
  Codec?: string;
  Language?: string;
  Title?: string;
  DisplayTitle?: string;
  IsDefault?: boolean;
  IsForced?: boolean;
  IsExternal?: boolean;
  IsTextSubtitleStream?: boolean;
  Width?: number;
  Height?: number;
  Channels?: number;
  VideoRange?: string; // SDR, HDR
  VideoRangeType?: string; // HDR10, DOVI…
}

export interface MediaSource {
  Id: string;
  Name?: string;
  Container?: string;
  RunTimeTicks?: number;
  SupportsDirectPlay?: boolean;
  SupportsDirectStream?: boolean;
  SupportsTranscoding?: boolean;
  TranscodingUrl?: string;
  MediaStreams?: MediaStream[];
  DefaultAudioStreamIndex?: number;
  DefaultSubtitleStreamIndex?: number;
  Bitrate?: number;
}

export interface Person {
  Id: string;
  Name: string;
  Role?: string;
  Type?: string;
  PrimaryImageTag?: string;
  ImageBlurHashes?: ImageBlurHashes;
}

export type ImageBlurHashes = Partial<Record<string, Record<string, string>>>;

export interface TrickplayInfo {
  Width: number;
  Height: number;
  TileWidth: number;
  TileHeight: number;
  ThumbnailCount: number;
  Interval: number;
}

export interface BaseItem {
  Id: string;
  Name: string;
  OriginalTitle?: string;
  Type: ItemType;
  CollectionType?: string;
  ServerId?: string;
  Overview?: string;
  Taglines?: string[];
  ProductionYear?: number;
  PremiereDate?: string;
  EndDate?: string;
  Status?: string;
  OfficialRating?: string;
  CommunityRating?: number;
  CriticRating?: number;
  RunTimeTicks?: number;
  Genres?: string[];
  Studios?: { Name: string }[];
  People?: Person[];
  ImageTags?: Partial<Record<'Primary' | 'Logo' | 'Thumb' | 'Backdrop' | 'Banner', string>>;
  BackdropImageTags?: string[];
  ParentBackdropImageTags?: string[];
  ParentBackdropItemId?: string;
  ParentLogoImageTag?: string;
  ParentLogoItemId?: string;
  ParentThumbItemId?: string;
  ParentThumbImageTag?: string;
  SeriesPrimaryImageTag?: string;
  ImageBlurHashes?: ImageBlurHashes;
  PrimaryImageAspectRatio?: number;
  UserData?: UserData;
  SeriesId?: string;
  SeriesName?: string;
  SeasonId?: string;
  SeasonName?: string;
  IndexNumber?: number;
  ParentIndexNumber?: number;
  ChildCount?: number;
  RecursiveItemCount?: number;
  MediaSources?: MediaSource[];
  MediaStreams?: MediaStream[];
  RemoteTrailers?: { Url: string; Name?: string }[];
  DateCreated?: string;
  DateLastContentAdded?: string;
  Trickplay?: Record<string, Record<string, TrickplayInfo>>;
  HasSubtitles?: boolean;
}

export interface ItemsResponse {
  Items: BaseItem[];
  TotalRecordCount: number;
  StartIndex?: number;
}

export interface JellyfinUser {
  Id: string;
  Name: string;
  ServerId: string;
  PrimaryImageTag?: string;
  HasPassword?: boolean;
  Policy?: { IsAdministrator?: boolean; MaxParentalRating?: number | null; EnableContentDownloading?: boolean };
  Configuration?: {
    AudioLanguagePreference?: string;
    SubtitleLanguagePreference?: string;
    SubtitleMode?: string;
    PlayDefaultAudioTrack?: boolean;
    EnableNextEpisodeAutoPlay?: boolean;
  };
}

export interface PublicSystemInfo {
  ServerName: string;
  Version: string;
  Id: string;
  LocalAddress?: string;
  StartupWizardCompleted?: boolean;
}

export interface AuthResult {
  User: JellyfinUser;
  AccessToken: string;
  ServerId: string;
}

export interface PlaybackInfoResponse {
  MediaSources: MediaSource[];
  PlaySessionId: string;
  ErrorCode?: string;
}

export interface MediaSegment {
  Id: string;
  ItemId: string;
  Type: 'Unknown' | 'Commercial' | 'Preview' | 'Recap' | 'Outro' | 'Intro';
  StartTicks: number;
  EndTicks: number;
}

export interface RecommendationCategory {
  Items: BaseItem[];
  RecommendationType: string;
  BaselineItemName: string;
  CategoryId: string;
}
