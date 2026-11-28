import { scoreForA } from './sets'
import type { Match, Player, Week } from './types'

/** Logistic scale: a 1-level gap is roughly a 75% expected win rate. */
const SCALE = 2.1
/** Results can move a player at most this far from their assessed level. */
export const MAX_DRIFT = 1.5

export function expectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / SCALE))
}

/**
 * Effective rating = assessed skill nudged by recorded results (Elo-style;
 * a team's rating is the mean of the pair). Matches are replayed in week order.
 */
export function computeRatings(
  players: readonly Player[],
  matches: readonly Match[],
  weeks: readonly Week[],
  k: number,
): Map<string, number> {
  const ratings = new Map(players.map((p) => [p.id, p.skill]))
  if (k <= 0) return ratings

  const base = new Map(ratings)
  const weekDate = new Map(weeks.map((w) => [w.id, w.date]))
  const ordered = matches
    .filter((m) => weekDate.has(m.weekId))
    .sort((a, b) => {
      const da = weekDate.get(a.weekId) ?? ''
      const db = weekDate.get(b.weekId) ?? ''
      return da === db ? a.recordedAt.localeCompare(b.recordedAt) : da.localeCompare(db)
    })

  const r = (id: string) => ratings.get(id) ?? 0
  const clamp = (id: string, value: number) => {
    const b = base.get(id) ?? value
    return Math.min(b + MAX_DRIFT, Math.max(b - MAX_DRIFT, value))
  }

  for (const m of ordered) {
    if (![...m.teamA, ...m.teamB].every((id) => ratings.has(id))) continue
    const ra = (r(m.teamA[0]) + r(m.teamA[1])) / 2
    const rb = (r(m.teamB[0]) + r(m.teamB[1])) / 2
    const delta = k * (scoreForA(m.winner) - expectedScore(ra, rb))
    for (const id of m.teamA) ratings.set(id, clamp(id, r(id) + delta))
    for (const id of m.teamB) ratings.set(id, clamp(id, r(id) - delta))
  }
  return ratings
}

export interface RatingPoint {
  weekId: string
  date: string
  rating: number
}

/**
 * A player's effective level after each week they had a recorded result, oldest
 * first, starting from their assessed level. Replays results week by week.
 */
export function ratingTimeline(
  playerId: string,
  players: readonly Player[],
  matches: readonly Match[],
  weeks: readonly Week[],
  k: number,
): RatingPoint[] {
  const player = players.find((p) => p.id === playerId)
  if (!player) return []
  const played = new Set(
    matches.filter((m) => [...m.teamA, ...m.teamB].includes(playerId)).map((m) => m.weekId),
  )
  const ordered = [...weeks]
    .filter((w) => played.has(w.id))
    .sort((a, b) => a.date.localeCompare(b.date))
  const points: RatingPoint[] = []
  for (const w of ordered) {
    const upTo = new Set(weeks.filter((x) => x.date <= w.date).map((x) => x.id))
    const ratings = computeRatings(
      players,
      matches.filter((m) => upTo.has(m.weekId)),
      weeks,
      k,
    )
    points.push({ weekId: w.id, date: w.date, rating: ratings.get(playerId) ?? player.skill })
  }
  return points
}
