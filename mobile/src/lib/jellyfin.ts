import * as Crypto from 'expo-crypto';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { getJSON, setJSON } from './storage';
import type {
  AuthResult,
  BaseItem,
  ItemsResponse,
  JellyfinUser,
  MediaSegment,
  PlaybackInfoResponse,
  PublicSystemInfo,
  RecommendationCategory,
} from './types';

export const CLIENT_NAME = 'Adark Prime Video';
export const CLIENT_VERSION = '1.0.0';

/** Champs demandés pour les listes (cartes, bannière). */
export const LIST_FIELDS = [
  'PrimaryImageAspectRatio',
  'Overview',
  'Genres',
  'OfficialRating',
  'CommunityRating',
  'ProductionYear',
  'RunTimeTicks',
  'DateLastContentAdded',
  'ImageBlurHashes',
  'ChildCount',
].join(',');

/** Champs demandés pour une fiche détaillée. */
export const DETAIL_FIELDS = [
  LIST_FIELDS,
  'People',
  'Studios',
  'Taglines',
  'MediaSources',
  'MediaStreams',
  'RemoteTrailers',
  'Trickplay',
  'OriginalTitle',
].join(',');

const IMAGE_TYPES = 'Primary,Backdrop,Logo,Thumb';

let deviceIdPromise: Promise<string> | null = null;

/** Identifiant stable de l'appareil (une session Jellyfin par appareil). */
export function getDeviceId(): Promise<string> {
  deviceIdPromise ??= (async () => {
    const stored = await getJSON<{ id?: string }>('adark.device', {});
    if (stored.id) return stored.id;
    const id = Crypto.randomUUID();
    await setJSON('adark.device', { id });
    return id;
  })();
  return deviceIdPromise;
}

export function deviceName(): string {
  return Device.deviceName ?? Device.modelName ?? (Platform.OS === 'ios' ? 'iPhone' : Platform.OS === 'android' ? 'Android' : 'Navigateur');
}

export class JellyfinError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** Normalise une adresse saisie à la main : schéma, port par défaut, slash final. */
export function normalizeServerUrl(input: string): string[] {
  const raw = input.trim().replace(/\/+$/, '');
  const m = /^(https?:\/\/)?([^/\s]+)(\/\S*)?$/i.exec(raw);
  if (!m) return [];
  const [, scheme, host, path = ''] = m;
  // Adresse nue : on essaie HTTPS puis HTTP, avec et sans le port Jellyfin.
  const bases = scheme
    ? [`${scheme.toLowerCase()}${host}`]
    : [`https://${host}`, `http://${host}`, ...(/:\d+$/.test(host) ? [] : [`http://${host}:8096`])];
  const out: string[] = [];
  for (const base of bases) {
    out.push(base + path);
    // L'interface web Adark sert l'API Jellyfin sous /jf (même origine).
    if (!path) out.push(`${base}/jf`);
  }
  return out;
}

async function timeoutFetch(url: string, init: RequestInit = {}, ms = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** Cherche un serveur Jellyfin joignable à partir de l'adresse saisie. */
export async function discoverServer(input: string): Promise<{ url: string; info: PublicSystemInfo }> {
  const candidates = normalizeServerUrl(input);
  let lastError: unknown = null;
  for (const url of candidates) {
    try {
      const res = await timeoutFetch(`${url}/System/Info/Public`, {}, 6000);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const info = (await res.json()) as PublicSystemInfo;
      if (!info.Id) throw new Error('Réponse inattendue');
      return { url, info };
    } catch (e) {
      lastError = e;
    }
  }
  throw new Error(
    lastError ? "Serveur introuvable. Vérifiez l'adresse et que le serveur est allumé." : 'Adresse invalide.',
  );
}

export interface ClientOptions {
  serverUrl: string;
  token?: string;
  userId?: string;
  deviceId: string;
  onUnauthorized?: () => void;
}

/** Client minimal de l'API Jellyfin. */
export class JellyfinClient {
  constructor(public opts: ClientOptions) {}

  get serverUrl() {
    return this.opts.serverUrl;
  }
  get userId() {
    return this.opts.userId!;
  }
  get token() {
    return this.opts.token;
  }

  authHeader(): string {
    const parts = [
      `Client="${CLIENT_NAME}"`,
      `Device="${deviceName().replace(/"/g, '')}"`,
      `DeviceId="${this.opts.deviceId}"`,
      `Version="${CLIENT_VERSION}"`,
    ];
    if (this.opts.token) parts.push(`Token="${this.opts.token}"`);
    return `MediaBrowser ${parts.join(', ')}`;
  }

  async request<T>(path: string, init: RequestInit & { query?: Record<string, unknown> } = {}): Promise<T> {
    const { query, ...rest } = init;
    let url = `${this.opts.serverUrl}${path}`;
    if (query) {
      const qs = Object.entries(query)
        .filter(([, v]) => v !== undefined && v !== null && v !== '')
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(Array.isArray(v) ? v.join(',') : String(v))}`)
        .join('&');
      if (qs) url += (url.includes('?') ? '&' : '?') + qs;
    }
    const res = await timeoutFetch(
      url,
      {
        ...rest,
        headers: {
          Authorization: this.authHeader(),
          Accept: 'application/json',
          ...(rest.body ? { 'Content-Type': 'application/json' } : {}),
          ...(rest.headers ?? {}),
        },
      },
      20000,
    );
    if (res.status === 401) {
      this.opts.onUnauthorized?.();
      throw new JellyfinError('Session expirée, reconnectez-vous.', 401);
    }
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new JellyfinError(text || `Erreur ${res.status}`, res.status);
    }
    if (res.status === 204) return undefined as T;
    const ct = res.headers.get('content-type') ?? '';
    return (ct.includes('json') ? res.json() : res.text()) as Promise<T>;
  }

  // ---------- Authentification ----------

  authenticate(username: string, password: string) {
    return this.request<AuthResult>('/Users/AuthenticateByName', {
      method: 'POST',
      body: JSON.stringify({ Username: username, Pw: password }),
    });
  }

  quickConnectEnabled() {
    return this.request<boolean>('/QuickConnect/Enabled');
  }

  quickConnectInitiate() {
    return this.request<{ Code: string; Secret: string; Authenticated: boolean }>('/QuickConnect/Initiate', {
      method: 'POST',
    });
  }

  quickConnectState(secret: string) {
    return this.request<{ Authenticated: boolean }>('/QuickConnect/Connect', { query: { secret } });
  }

  authenticateWithQuickConnect(secret: string) {
    return this.request<AuthResult>('/Users/AuthenticateWithQuickConnect', {
      method: 'POST',
      body: JSON.stringify({ Secret: secret }),
    });
  }

  /** Valide le code affiché sur une TV (Connexion rapide). */
  quickConnectAuthorize(code: string) {
    return this.request<boolean>('/QuickConnect/Authorize', {
      method: 'POST',
      query: { code, userId: this.userId },
    });
  }

  logout() {
    return this.request<void>('/Sessions/Logout', { method: 'POST' });
  }

  me() {
    return this.request<JellyfinUser>('/Users/Me');
  }

  // ---------- Catalogue ----------

  views() {
    return this.request<ItemsResponse>(`/UserViews`, { query: { userId: this.userId } });
  }

  items(query: Record<string, unknown>) {
    return this.request<ItemsResponse>('/Items', {
      query: {
        userId: this.userId,
        fields: LIST_FIELDS,
        enableImageTypes: IMAGE_TYPES,
        imageTypeLimit: 1,
        ...query,
      },
    });
  }

  item(id: string) {
    return this.request<BaseItem>(`/Items/${id}`, { query: { userId: this.userId, fields: DETAIL_FIELDS } });
  }

  latest(parentId?: string, limit = 20) {
    return this.request<BaseItem[]>(`/Items/Latest`, {
      query: {
        userId: this.userId,
        parentId,
        limit,
        fields: LIST_FIELDS,
        enableImageTypes: IMAGE_TYPES,
        imageTypeLimit: 1,
        groupItems: true,
      },
    });
  }

  resume(limit = 20) {
    return this.request<ItemsResponse>(`/UserItems/Resume`, {
      query: {
        userId: this.userId,
        limit,
        fields: LIST_FIELDS,
        enableImageTypes: IMAGE_TYPES,
        imageTypeLimit: 1,
        mediaTypes: 'Video',
        includeItemTypes: 'Movie,Episode',
      },
    });
  }

  nextUp(limit = 20, seriesId?: string) {
    return this.request<ItemsResponse>(`/Shows/NextUp`, {
      query: {
        userId: this.userId,
        limit,
        seriesId,
        fields: LIST_FIELDS,
        enableImageTypes: IMAGE_TYPES,
        imageTypeLimit: 1,
        enableResumable: false,
        enableRewatching: false,
      },
    });
  }

  recommendations() {
    return this.request<RecommendationCategory[]>(`/Movies/Recommendations`, {
      query: { userId: this.userId, categoryLimit: 3, itemLimit: 16, fields: LIST_FIELDS },
    });
  }

  similar(id: string, limit = 12) {
    return this.request<ItemsResponse>(`/Items/${id}/Similar`, {
      query: { userId: this.userId, limit, fields: LIST_FIELDS },
    });
  }

  seasons(seriesId: string) {
    return this.request<ItemsResponse>(`/Shows/${seriesId}/Seasons`, {
      query: { userId: this.userId, fields: 'ImageBlurHashes' },
    });
  }

  episodes(seriesId: string, seasonId?: string) {
    return this.request<ItemsResponse>(`/Shows/${seriesId}/Episodes`, {
      query: {
        userId: this.userId,
        seasonId,
        fields: 'Overview,RunTimeTicks,ImageBlurHashes,PrimaryImageAspectRatio,MediaSources',
        enableImageTypes: 'Primary,Thumb',
      },
    });
  }

  /** Épisode précédent / courant / suivant d'un épisode. */
  adjacentEpisodes(seriesId: string, episodeId: string) {
    return this.request<ItemsResponse>(`/Shows/${seriesId}/Episodes`, {
      query: { userId: this.userId, adjacentTo: episodeId, fields: 'Overview,RunTimeTicks,ImageBlurHashes' },
    });
  }

  genres(parentId?: string) {
    return this.request<ItemsResponse>(`/Genres`, {
      query: { userId: this.userId, parentId, sortBy: 'SortName', includeItemTypes: 'Movie,Series' },
    });
  }

  search(term: string, limit = 40) {
    return this.items({
      searchTerm: term,
      recursive: true,
      includeItemTypes: 'Movie,Series,Episode',
      limit,
    });
  }

  // ---------- Actions ----------

  setFavorite(id: string, favorite: boolean) {
    return this.request(`/UserFavoriteItems/${id}`, {
      method: favorite ? 'POST' : 'DELETE',
      query: { userId: this.userId },
    });
  }

  setPlayed(id: string, played: boolean) {
    return this.request(`/UserPlayedItems/${id}`, {
      method: played ? 'POST' : 'DELETE',
      query: { userId: this.userId },
    });
  }

  // ---------- Lecture ----------

  playbackInfo(id: string, body: Record<string, unknown>) {
    return this.request<PlaybackInfoResponse>(`/Items/${id}/PlaybackInfo`, {
      method: 'POST',
      query: { userId: this.userId },
      body: JSON.stringify({ UserId: this.userId, ...body }),
    });
  }

  mediaSegments(id: string) {
    // Sans filtre : Jellyfin renvoie 400 quand includeSegmentTypes est une liste.
    return this.request<{ Items: MediaSegment[] }>(`/MediaSegments/${id}`);
  }

  subtitleEvents(itemId: string, mediaSourceId: string, index: number) {
    return this.request<{ TrackEvents: { StartPositionTicks: number; EndPositionTicks: number; Text: string }[] }>(
      `/Videos/${itemId}/${mediaSourceId}/Subtitles/${index}/0/Stream.js`,
    );
  }

  reportStart(body: Record<string, unknown>) {
    return this.request('/Sessions/Playing', { method: 'POST', body: JSON.stringify(body) });
  }
  reportProgress(body: Record<string, unknown>) {
    return this.request('/Sessions/Playing/Progress', { method: 'POST', body: JSON.stringify(body) });
  }
  reportStopped(body: Record<string, unknown>) {
    return this.request('/Sessions/Playing/Stopped', { method: 'POST', body: JSON.stringify(body) });
  }
  stopEncoding(playSessionId: string) {
    return this.request('/Videos/ActiveEncodings', {
      method: 'DELETE',
      query: { deviceId: this.opts.deviceId, playSessionId },
    });
  }

  // ---------- Images ----------

  imageUrl(
    itemId: string,
    type: string,
    opts: { tag?: string; width?: number; height?: number; quality?: number; index?: number } = {},
  ): string {
    const q = [`quality=${opts.quality ?? 90}`];
    if (opts.width && opts.height) q.push(`fillWidth=${Math.round(opts.width)}`, `fillHeight=${Math.round(opts.height)}`);
    else if (opts.width) q.push(`maxWidth=${Math.round(opts.width)}`);
    else if (opts.height) q.push(`maxHeight=${Math.round(opts.height)}`);
    if (opts.tag) q.push(`tag=${opts.tag}`);
    const idx = opts.index !== undefined ? `/${opts.index}` : '';
    return `${this.opts.serverUrl}/Items/${itemId}/Images/${type}${idx}?${q.join('&')}`;
  }

  userImageUrl(userId: string, tag?: string, size = 240): string {
    return `${this.opts.serverUrl}/Users/${userId}/Images/Primary?fillWidth=${size}&fillHeight=${size}&quality=90${tag ? `&tag=${tag}` : ''}`;
  }
}
