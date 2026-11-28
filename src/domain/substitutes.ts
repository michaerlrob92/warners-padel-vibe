import { groupCost, rating, type ScoringContext } from './scoring'
import type { Player, Week } from './types'

export interface Substitute {
  playerId: string
  /** Lower is a better fit. */
  cost: number
  /** Short reasons, e.g. "Sitting out this week", "Level 3.5". */
  reasons: string[]
}

/** Extra cost per game a substitute is already playing this week (prefer people with none). */
const ALREADY_PLAYING_COST = 200
/** Bonus for someone who was left out this week (they get first refusal). */
const SITTING_OUT_BONUS = 150

/**
 * Who could replace `outId` in a group: active players who can make that
 * session and aren't already playing in it. Ranked by how well the group would
 * fit together (the normal cost function), with people sitting out first and
 * people already playing that week last.
 */
export function suggestSubstitutes(
  week: Week,
  groupId: string,
  outId: string,
  players: readonly Player[],
  ctx: ScoringContext,
  limit = 6,
): Substitute[] {
  const group = week.groups.find((g) => g.id === groupId)
  if (!group || !group.playerIds.includes(outId)) return []
  const inSession = new Set(
    week.groups.filter((g) => g.slotId === group.slotId).flatMap((g) => g.playerIds),
  )
  const staying = group.playerIds.filter((id) => id !== outId)
  const slotLabel = (slotId: string) => week.slots.find((s) => s.id === slotId)?.label ?? ''

  return players
    .filter(
      (p) =>
        p.active &&
        p.id !== outId &&
        !inSession.has(p.id) &&
        (week.availability[p.id] ?? []).includes(group.slotId),
    )
    .map((p) => {
      const otherGames = week.groups.filter((g) => g.playerIds.includes(p.id))
      const sittingOut = week.benched.includes(p.id)
      const reasons: string[] = []
      if (sittingOut) reasons.push('Sitting out this week')
      else if (otherGames.length)
        reasons.push(`Already plays ${otherGames.map((g) => slotLabel(g.slotId)).join(', ')}`)
      else reasons.push('Free that day')
      reasons.push(`Level ${rating(ctx, p.id).toFixed(1)}`)
      const cost =
        groupCost([...staying, p.id], ctx).total +
        ALREADY_PLAYING_COST * otherGames.length -
        (sittingOut ? SITTING_OUT_BONUS : 0)
      return { playerId: p.id, cost, reasons }
    })
    .sort((a, b) => a.cost - b.cost)
    .slice(0, limit)
}
