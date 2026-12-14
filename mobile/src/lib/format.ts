import type { BaseItem, MediaStream } from './types';

export const TICKS_PER_SECOND = 10_000_000;
export const ticksToSeconds = (t?: number) => (t ?? 0) / TICKS_PER_SECOND;
export const secondsToTicks = (s: number) => Math.round(s * TICKS_PER_SECOND);

/** 2 h 28 min · 47 min */
export function formatRuntime(ticks?: number): string | null {
  if (!ticks) return null;
  const minutes = Math.round(ticks / TICKS_PER_SECOND / 60);
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}

/** 1:02:03 ou 4:05 */
export function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
  const s = Math.floor(seconds % 60);
  const m = Math.floor((seconds / 60) % 60);
  const h = Math.floor(seconds / 3600);
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? `${h}:` : ''}${mm}:${String(s).padStart(2, '0')}`;
}

/** « Reste 34 min » pour une reprise de lecture. */
export function remainingLabel(item: BaseItem): string | null {
  const total = item.RunTimeTicks ?? 0;
  const pos = item.UserData?.PlaybackPositionTicks ?? 0;
  if (!total || !pos) return null;
  const minutes = Math.max(1, Math.round((total - pos) / TICKS_PER_SECOND / 60));
  if (minutes < 60) return `Reste ${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `Reste ${h} h ${String(m).padStart(2, '0')}`;
}

export function progressOf(item: BaseItem): number {
  const pct = item.UserData?.PlayedPercentage;
  if (pct) return Math.min(1, pct / 100);
  const total = item.RunTimeTicks ?? 0;
  const pos = item.UserData?.PlaybackPositionTicks ?? 0;
  return total ? Math.min(1, pos / total) : 0;
}

/** S1:É3 */
export function episodeCode(item: BaseItem): string {
  const s = item.ParentIndexNumber;
  const e = item.IndexNumber;
  if (s === undefined && e === undefined) return '';
  return `S${s ?? '?'}:É${e ?? '?'}`;
}

export function yearRange(item: BaseItem): string | null {
  if (!item.ProductionYear) return null;
  if (item.Type !== 'Series') return String(item.ProductionYear);
  const end = item.EndDate ? new Date(item.EndDate).getFullYear() : null;
  if (item.Status === 'Continuing') return `${item.ProductionYear} –`;
  if (end && end !== item.ProductionYear) return `${item.ProductionYear} – ${end}`;
  return String(item.ProductionYear);
}

/** « FR-12 » → « 12+ », « FR-TP » → « Tous publics ». */
export function ratingLabel(rating?: string): string | null {
  if (!rating) return null;
  const r = rating.replace(/^FR-/i, '').toUpperCase();
  if (r === 'TP' || r === 'U' || r === 'G' || r === 'TV-G' || r === 'TV-Y') return 'Tous publics';
  const n = r.match(/\d+/)?.[0];
  if (n) return `${n}+`;
  return rating;
}

/** Badges techniques : 4K, HD, HDR, Dolby Vision, 5.1… */
export function techBadges(streams?: MediaStream[]): string[] {
  if (!streams) return [];
  const out: string[] = [];
  const video = streams.find((s) => s.Type === 'Video');
  if (video?.Width) {
    if (video.Width >= 3200) out.push('4K');
    else if (video.Width >= 1260) out.push('HD');
  }
  const range = video?.VideoRangeType ?? video?.VideoRange;
  if (range && /DOVI/i.test(range)) out.push('Dolby Vision');
  else if (range && /HDR/i.test(range)) out.push('HDR');
  const audio = streams.filter((s) => s.Type === 'Audio');
  const maxCh = Math.max(0, ...audio.map((a) => a.Channels ?? 0));
  if (maxCh >= 8) out.push('7.1');
  else if (maxCh >= 6) out.push('5.1');
  if (streams.some((s) => s.Type === 'Subtitle')) out.push('ST');
  return out;
}

const LANGS: Record<string, string> = {
  fre: 'Français',
  fra: 'Français',
  fr: 'Français',
  eng: 'Anglais',
  en: 'Anglais',
  jpn: 'Japonais',
  ja: 'Japonais',
  spa: 'Espagnol',
  es: 'Espagnol',
  ger: 'Allemand',
  deu: 'Allemand',
  de: 'Allemand',
  ita: 'Italien',
  it: 'Italien',
  kor: 'Coréen',
  ko: 'Coréen',
  por: 'Portugais',
  pt: 'Portugais',
  ara: 'Arabe',
  ar: 'Arabe',
  chi: 'Chinois',
  zho: 'Chinois',
  zh: 'Chinois',
  rus: 'Russe',
  ru: 'Russe',
  und: 'Inconnue',
};

export function languageName(code?: string): string | null {
  if (!code) return null;
  return LANGS[code.toLowerCase()] ?? code.toUpperCase();
}

/** Libellé lisible d'une piste audio ou de sous-titres. */
export function streamLabel(s: MediaStream): string {
  const lang = languageName(s.Language);
  const bits: string[] = [];
  if (lang) bits.push(lang);
  if (s.Title && !bits.some((b) => s.Title!.toLowerCase().includes(b.toLowerCase()))) bits.push(s.Title);
  if (s.Type === 'Audio' && s.Channels) bits.push(s.Channels >= 6 ? `${s.Channels - 1}.1` : s.Channels === 2 ? 'Stéréo' : 'Mono');
  if (s.Type === 'Subtitle' && s.IsForced) bits.push('forcés');
  if (!bits.length) bits.push(s.DisplayTitle ?? `Piste ${s.Index}`);
  return bits.join(' · ');
}

export function isNew(item: BaseItem, days = 14): boolean {
  const d = item.DateLastContentAdded ?? item.DateCreated;
  if (!d) return false;
  return Date.now() - new Date(d).getTime() < days * 86400_000;
}
