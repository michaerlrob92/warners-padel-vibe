import type { Match, Week } from './types'

export function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`
}

export interface HeadToHead {
  wins: number
  losses: number
}

export interface HistoryIndex {
  /** Recency-weighted count of times two players shared a group. */
  together(a: string, b: string): number
  /** Raw (undecayed) count of weeks two players shared a group. */
  timesTogether(a: string, b: string): number
  /** Recency-weighted count of times two players were teammates in a recorded match. */
  partnered(a: string, b: string): number
  /** Recency-weighted count of times a player sat out despite being available. */
  sitOuts(id: string): number
  /** Raw match results between two players as opponents, from `a`'s side. */
  headToHead(a: string, b: string): HeadToHead
  /** How many times a player has booked the court (confirmed weeks). */
  bookings(id: string): number
}

/**
 * Build lookups from confirmed weeks dated before `beforeDate` (exclusive).
 * Recency is counted in confirmed weeks, not calendar weeks, so a quiet month
 * doesn't wipe the memory. The newest week has weight 1, then decay, decay^2...
 */
export function buildHistory(
  weeks: readonly Week[],
  matches: readonly Match[],
  options: { beforeDate?: string; decay: number },
): HistoryIndex {
  const past = weeks
    .filter((w) => w.status === 'confirmed' && (!options.beforeDate || w.date < options.beforeDate))
    .sort((a, b) => b.date.localeCompare(a.date))

  const weekWeight = new Map<string, number>()
  past.forEach((w, i) => weekWeight.set(w.id, Math.pow(options.decay, i)))

  const together = new Map<string, number>()
  const togetherRaw = new Map<string, number>()
  const partnered = new Map<string, number>()
  const sitOuts = new Map<string, number>()
  const h2h = new Map<string, HeadToHead>()
  const bookings = new Map<string, number>()

  const add = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v)

  for (const week of past) {
    const wt = weekWeight.get(week.id) ?? 0
    for (const g of week.groups) {
      const ids = g.playerIds
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          const k = pairKey(ids[i]!, ids[j]!)
          add(together, k, wt)
          add(togetherRaw, k, 1)
        }
      }
    }
    for (const id of week.benched) add(sitOuts, id, wt)
    for (const g of week.groups) if (g.bookerId) add(bookings, g.bookerId, 1)
  }

  for (const m of matches) {
    const wt = weekWeight.get(m.weekId)
    if (wt === undefined) continue
    add(partnered, pairKey(m.teamA[0], m.teamA[1]), wt)
    add(partnered, pairKey(m.teamB[0], m.teamB[1]), wt)
    if (m.winner === 'draw') continue // draws don't count towards head-to-head records
    const [winners, losers] = m.winner === 'A' ? [m.teamA, m.teamB] : [m.teamB, m.teamA]
    for (const w of winners) {
      for (const l of losers) {
        const rw = h2h.get(`${w}>${l}`) ?? { wins: 0, losses: 0 }
        const rl = h2h.get(`${l}>${w}`) ?? { wins: 0, losses: 0 }
        h2h.set(`${w}>${l}`, { wins: rw.wins + 1, losses: rw.losses })
        h2h.set(`${l}>${w}`, { wins: rl.wins, losses: rl.losses + 1 })
      }
    }
  }

  return {
    together: (a, b) => together.get(pairKey(a, b)) ?? 0,
    timesTogether: (a, b) => togetherRaw.get(pairKey(a, b)) ?? 0,
    partnered: (a, b) => partnered.get(pairKey(a, b)) ?? 0,
    sitOuts: (id) => sitOuts.get(id) ?? 0,
    headToHead: (a, b) => h2h.get(`${a}>${b}`) ?? { wins: 0, losses: 0 },
    bookings: (id) => bookings.get(id) ?? 0,
  }
}
