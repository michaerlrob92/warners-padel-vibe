import { BEGINNER_LEVEL, EXPERIENCED_LEVEL } from './constants'
import type { HistoryIndex } from './history'
import type { Player, Team, Weights } from './types'

/**
 * Everything the cost function needs. Built once per generation run.
 * Lower cost = better grouping. Each term is a weight (0-10) times a base cost.
 */
export interface ScoringContext {
  players: ReadonlyMap<string, Player>
  ratings: ReadonlyMap<string, number>
  history: HistoryIndex
  weights: Weights
}

/** Cost of leaving one available player out. Dominates every other term. */
export const BENCH_PENALTY = 1000
/** Base cost of an uncomfortable lone woman (times the gender weight). */
export const LONE_WOMAN_COST = 50
/** Base cost of a beginner with nobody experienced in the group (times the mentor weight). */
export const NO_MENTOR_COST = 50
/** Base cost per player in the format they don't favour (times the format weight). */
export const FORMAT_COST = 3
/** Base cost when someone is grouped with a player they'd rather avoid (times the social weight). */
export const AVOID_COST = 3
/** Base bonus when someone is grouped with a player they'd like to play with (times the social weight). */
export const PREFER_BONUS = 1.5

export interface CostBreakdown {
  skill: number
  variety: number
  gender: number
  balance: number
  rivalry: number
  mentor: number
  format: number
  social: number
  total: number
}

export function rating(ctx: ScoringContext, id: string): number {
  return ctx.ratings.get(id) ?? ctx.players.get(id)?.skill ?? 0
}

/** The woman who would be alone in this group and isn't comfortable with it, if any. */
export function uncomfortableLoneWoman(
  ids: readonly string[],
  players: ReadonlyMap<string, Player>,
): string | null {
  const women = ids.filter((id) => players.get(id)?.gender === 'female')
  if (women.length !== 1) return null
  const only = women[0]!
  return players.get(only)?.comfortableAsOnlyWoman ? null : only
}

/** Beginners (assessed level 1) in a group that has nobody experienced to look after them. */
export function beginnersWithoutMentor(
  ids: readonly string[],
  players: ReadonlyMap<string, Player>,
): string[] {
  const skill = (id: string) => players.get(id)?.skill ?? 0
  const beginners = ids.filter((id) => skill(id) <= BEGINNER_LEVEL)
  if (!beginners.length) return []
  return ids.some((id) => skill(id) >= EXPERIENCED_LEVEL) ? [] : beginners
}

/**
 * Prefer/avoid score for a pair, from both players' lists. Positive = they'd
 * rather not be together, negative = they'd like to be. Not yet weighted.
 */
export function socialScore(a: string, b: string, players: ReadonlyMap<string, Player>): number {
  const pa = players.get(a)
  const pb = players.get(b)
  let score = 0
  if (pa?.avoids.includes(b)) score += AVOID_COST
  if (pb?.avoids.includes(a)) score += AVOID_COST
  if (pa?.prefers.includes(b)) score -= PREFER_BONUS
  if (pb?.prefers.includes(a)) score -= PREFER_BONUS
  return score
}

export interface TeamSplit {
  teams: [Team, Team]
  /** Absolute difference between the teams' mean ratings. */
  diff: number
  cost: number
}

/** Best way to split 4 players into two pairs: balanced and avoiding repeat partners. */
export function bestDoublesSplit(ids: readonly string[], ctx: ScoringContext): TeamSplit {
  const [a, b, c, d] = ids as [string, string, string, string]
  const options: [Team, Team][] = [
    [
      [a, b],
      [c, d],
    ],
    [
      [a, c],
      [b, d],
    ],
    [
      [a, d],
      [b, c],
    ],
  ]
  let best: TeamSplit | null = null
  for (const teams of options) {
    const split = scoreSplit(teams, ctx)
    if (!best || split.cost < best.cost) best = split
  }
  return best!
}

export function scoreSplit(teams: [Team, Team], ctx: ScoringContext): TeamSplit {
  const [t1, t2] = teams
  const avg = (t: Team) => (rating(ctx, t[0]) + rating(ctx, t[1])) / 2
  const diff = Math.abs(avg(t1) - avg(t2))
  const repeat = ctx.history.partnered(t1[0], t1[1]) + ctx.history.partnered(t2[0], t2[1])
  // Prefer/avoid also nudges who partners whom (on top of being in the same group).
  const social = socialScore(t1[0], t1[1], ctx.players) + socialScore(t2[0], t2[1], ctx.players)
  const cost =
    ctx.weights.balance * 4 * diff * diff +
    ctx.weights.variety * 0.5 * repeat +
    ctx.weights.social * 0.5 * social
  return { teams, diff, cost }
}

export function groupCost(ids: readonly string[], ctx: ScoringContext): CostBreakdown {
  const w = ctx.weights
  const rs = ids.map((id) => rating(ctx, id))
  const spread = rs.length ? Math.max(...rs) - Math.min(...rs) : 0
  const skill = w.skill * spread * spread

  let together = 0
  let rivalry = 0
  let social = 0
  let pairs = 0
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = ids[i]!
      const b = ids[j]!
      pairs++
      together += ctx.history.together(a, b)
      social += socialScore(a, b, ctx.players)
      const { wins, losses } = ctx.history.headToHead(a, b)
      const total = wins + losses
      if (total >= 2) {
        const lopsided = Math.abs(wins - losses) / total
        rivalry += 3 * lopsided * lopsided * (Math.min(total, 5) / 5)
      }
    }
  }
  // Normalise to a 4-player group (6 pairs) so a six isn't unfairly penalised.
  const norm = pairs ? 6 / pairs : 0
  const variety = w.variety * together * norm
  rivalry = w.rivalry * rivalry * norm

  const gender = uncomfortableLoneWoman(ids, ctx.players) ? w.gender * LONE_WOMAN_COST : 0
  const balance = ids.length === 4 ? bestDoublesSplit(ids, ctx).cost : 0
  const mentor = beginnersWithoutMentor(ids, ctx.players).length ? w.mentor * NO_MENTOR_COST : 0
  const isAmericano = ids.length > 4
  const unfavoured = ids.filter((id) => {
    const f = ctx.players.get(id)?.favours
    return (f === 'doubles' && isAmericano) || (f === 'americano' && !isAmericano)
  }).length
  const format = w.format * FORMAT_COST * unfavoured
  const socialCost = w.social * social

  return {
    skill,
    variety,
    gender,
    balance,
    rivalry,
    mentor,
    format,
    social: socialCost,
    total: skill + variety + gender + balance + rivalry + mentor + format + socialCost,
  }
}

/** Cost of benching a player: big flat penalty plus extra if they sat out recently. */
export function benchCost(id: string, ctx: ScoringContext): number {
  return BENCH_PENALTY + ctx.weights.fairness * 10 * ctx.history.sitOuts(id)
}
