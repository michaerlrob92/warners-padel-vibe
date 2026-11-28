import type { Match, Player, Week } from './types'

export interface Standing {
  playerId: string
  played: number
  wins: number
  losses: number
  draws: number
  /** 0..1 (a draw counts as half a win), or null if no matches. */
  winRate: number | null
  gamesFor: number
  gamesAgainst: number
}

/** A recorded match with its week, newest first when sorted with `matchHistory`. */
export interface MatchEntry {
  match: Match
  week: Week | undefined
}

/** Win/loss record per player from all recorded matches. Players with no matches are included. */
export function standings(players: readonly Player[], matches: readonly Match[]): Standing[] {
  const table = new Map<string, Standing>(
    players.map((p) => [
      p.id,
      {
        playerId: p.id,
        played: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        winRate: null,
        gamesFor: 0,
        gamesAgainst: 0,
      },
    ]),
  )
  for (const m of matches) {
    const sides: [readonly string[], 'A' | 'B', number | undefined, number | undefined][] = [
      [m.teamA, 'A', m.scoreA, m.scoreB],
      [m.teamB, 'B', m.scoreB, m.scoreA],
    ]
    for (const [team, side, forGames, againstGames] of sides) {
      for (const id of team) {
        const row = table.get(id)
        if (!row) continue
        row.played++
        if (m.winner === 'draw') row.draws++
        else if (m.winner === side) row.wins++
        else row.losses++
        row.gamesFor += forGames ?? 0
        row.gamesAgainst += againstGames ?? 0
      }
    }
  }
  for (const row of table.values()) {
    row.winRate = row.played ? (row.wins + row.draws / 2) / row.played : null
  }
  return [...table.values()]
}

/** All matches (optionally only those involving `playerId`), newest week first. */
export function matchHistory(
  matches: readonly Match[],
  weeks: readonly Week[],
  playerId?: string,
): MatchEntry[] {
  const weekById = new Map(weeks.map((w) => [w.id, w]))
  return matches
    .filter((m) => !playerId || [...m.teamA, ...m.teamB].includes(playerId))
    .map((match) => ({ match, week: weekById.get(match.weekId) }))
    .sort((a, b) => {
      const byWeek = (b.week?.date ?? '').localeCompare(a.week?.date ?? '')
      return byWeek !== 0 ? byWeek : b.match.recordedAt.localeCompare(a.match.recordedAt)
    })
}

export interface PartnerRecord {
  partnerId: string
  played: number
  wins: number
  losses: number
  draws: number
}

/** How a player has done alongside each partner, most matches first. */
export function partnerRecords(playerId: string, matches: readonly Match[]): PartnerRecord[] {
  const table = new Map<string, PartnerRecord>()
  for (const m of matches) {
    const side = m.teamA.includes(playerId) ? 'A' : m.teamB.includes(playerId) ? 'B' : null
    if (!side) continue
    const team = side === 'A' ? m.teamA : m.teamB
    const partnerId = team[0] === playerId ? team[1] : team[0]
    const row = table.get(partnerId) ?? { partnerId, played: 0, wins: 0, losses: 0, draws: 0 }
    row.played++
    if (m.winner === 'draw') row.draws++
    else if (m.winner === side) row.wins++
    else row.losses++
    table.set(partnerId, row)
  }
  return [...table.values()].sort((a, b) => b.played - a.played || b.wins - a.wins)
}
