import { buildHistory } from './history'
import { computeRatings } from './rating'
import type { ScoringContext } from './scoring'
import type { AppData } from './types'

/**
 * Build the scoring context used to generate (or evaluate) groups for a week.
 * Only history from confirmed weeks *before* `forDate` counts, so regenerating
 * an old week gives the same picture the organiser had at the time.
 */
export function buildScoringContext(data: AppData, forDate?: string): ScoringContext {
  const priorWeeks = forDate ? data.weeks.filter((w) => w.date < forDate) : data.weeks
  const priorIds = new Set(priorWeeks.map((w) => w.id))
  const priorMatches = data.matches.filter((m) => priorIds.has(m.weekId))
  return {
    players: new Map(data.players.map((p) => [p.id, p])),
    ratings: computeRatings(data.players, priorMatches, priorWeeks, data.settings.resultsInfluence),
    history: buildHistory(priorWeeks, priorMatches, {
      beforeDate: forDate,
      decay: data.settings.historyDecay,
    }),
    weights: data.settings.weights,
  }
}
