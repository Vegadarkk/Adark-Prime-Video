import { TICKS_PER_SECOND } from '../api/client'
import type { BaseItem } from '../api/types'

export function runtime(ticks?: number): string {
  if (!ticks) return ''
  const min = Math.round(ticks / TICKS_PER_SECOND / 60)
  if (min < 60) return `${min} min`
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`
}

export function remaining(item: BaseItem): string {
  const total = item.RunTimeTicks ?? 0
  const pos = item.UserData?.PlaybackPositionTicks ?? 0
  if (!total || !pos) return ''
  const min = Math.max(1, Math.round((total - pos) / TICKS_PER_SECOND / 60))
  return min < 60 ? `Il reste ${min} min` : `Il reste ${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`
}

export function clock(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) seconds = 0
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`
}

export function years(item: BaseItem): string {
  if (!item.ProductionYear) return ''
  if (item.Type !== 'Series') return String(item.ProductionYear)
  const end = item.EndDate ? new Date(item.EndDate).getFullYear() : null
  if (item.Status === 'Continuing') return `${item.ProductionYear} – aujourd'hui`
  return end && end !== item.ProductionYear ? `${item.ProductionYear} – ${end}` : String(item.ProductionYear)
}

export function episodeLabel(ep: BaseItem): string {
  const s = ep.ParentIndexNumber, e = ep.IndexNumber
  if (s === undefined || e === undefined) return ep.Name
  return `S${s} · É${e}`
}

export function progressPct(item: BaseItem): number {
  if (item.UserData?.PlayedPercentage) return item.UserData.PlayedPercentage
  const total = item.RunTimeTicks ?? 0
  const pos = item.UserData?.PlaybackPositionTicks ?? 0
  return total ? (pos / total) * 100 : 0
}

export function plural(n: number, one: string, many: string) {
  return `${n} ${n > 1 ? many : one}`
}
