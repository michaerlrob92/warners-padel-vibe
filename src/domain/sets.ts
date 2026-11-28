import type { Match, SetScore } from './types'

export type Outcome = 'A' | 'B' | 'draw'

export interface SetsSummary {
  setsA: number
  setsB: number
  gamesA: number
  gamesB: number
  winner: Outcome
}

/**
 * Result of a pairs match from its set scores (best of 3, third set optional).
 * Most sets wins. If sets are level (e.g. 1–1 when the third set wasn't
 * played), most games wins; if games are level too, it's a draw.
 */
export function summariseSets(sets: readonly SetScore[]): SetsSummary {
  let setsA = 0
  let setsB = 0
  let gamesA = 0
  let gamesB = 0
  for (const [a, b] of sets) {
    gamesA += a
    gamesB += b
    if (a > b) setsA++
    else if (b > a) setsB++
  }
  const winner: Outcome =
    setsA !== setsB
      ? setsA > setsB
        ? 'A'
        : 'B'
      : gamesA !== gamesB
        ? gamesA > gamesB
          ? 'A'
          : 'B'
        : 'draw'
  return { setsA, setsB, gamesA, gamesB, winner }
}

/** Why these set scores can't be saved, or null if they're fine. */
export function validateSets(sets: readonly SetScore[]): string | null {
  if (sets.length === 0) return 'Enter at least one set.'
  if (sets.length > 3) return 'Best of 3: at most 3 sets.'
  if (sets.some(([a, b]) => a < 0 || b < 0 || !Number.isInteger(a) || !Number.isInteger(b))) {
    return 'Scores must be whole numbers.'
  }
  if (sets.some(([a, b]) => a === b)) return 'A set needs a winner (e.g. 6–4 or 7–6).'
  const first = summariseSets(sets.slice(0, 2))
  if (sets.length === 3 && first.setsA !== first.setsB) {
    return 'A third set is only played when it’s one set all.'
  }
  return null
}

/**
 * Score as text, from the winner's side (team A's for a draw):
 * "6–4, 3–6, 7–5" for sets, or "6–3" for a games-only score.
 */
export function formatScore(
  match: Pick<Match, 'sets' | 'scoreA' | 'scoreB' | 'winner'>,
): string | null {
  const flip = match.winner === 'B'
  if (match.sets?.length) {
    return match.sets.map(([a, b]) => (flip ? `${b}–${a}` : `${a}–${b}`)).join(', ')
  }
  if (match.scoreA !== undefined && match.scoreB !== undefined) {
    return flip ? `${match.scoreB}–${match.scoreA}` : `${match.scoreA}–${match.scoreB}`
  }
  return null
}

/** 1 for a win, 0.5 for a draw, 0 for a loss, from team A's side. */
export function scoreForA(winner: Outcome): number {
  return winner === 'A' ? 1 : winner === 'draw' ? 0.5 : 0
}
