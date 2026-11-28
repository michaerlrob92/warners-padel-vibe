import { buildGroup } from './generator'
import type { ScoringContext } from './scoring'
import type { Group, Week } from './types'

/**
 * Where a player is in a week's line-up: a group, or the bench (`groupId: null`).
 * A player who plays more than once is in several groups, so the group matters.
 */
export interface Spot {
  playerId: string
  groupId: string | null
}

/**
 * Rebuild a group with new players (teams, rotation, booker) while keeping what
 * the organiser set on it: the lock, the saved court price, and who's already paid
 * (if they're still in the group).
 */
function rebuild(group: Group, ids: string[], ctx: ScoringContext, keepBooker?: string): Group {
  const next = buildGroup(group.id, group.slotId, ids, ctx, 1, keepBooker)
  if (group.locked) next.locked = true
  if (group.courtCost !== undefined) next.courtCost = group.courtCost
  const paid = group.paidIds?.filter((id) => ids.includes(id))
  if (paid?.length) next.paidIds = paid
  return next
}

/**
 * Swap two players between groups (or a group and the bench) after generation.
 * Affected groups get their teams / rotation recomputed. Returns the same week
 * if the swap isn't possible: a player can't make the other session, would be
 * in the same session twice, or both spots are in the same group / the bench.
 */
export function swapPlayers(week: Week, a: Spot, b: Spot, ctx: ScoringContext): Week {
  if (a.playerId === b.playerId) return week
  if (a.groupId === b.groupId) return week // same group, or both on the bench

  const groupOf = (s: Spot) => (s.groupId ? week.groups.find((g) => g.id === s.groupId) : null)
  const ga = groupOf(a)
  const gb = groupOf(b)
  const present = (s: Spot, g: ReturnType<typeof groupOf>) =>
    s.groupId ? !!g?.playerIds.includes(s.playerId) : week.benched.includes(s.playerId)
  if (!present(a, ga) || !present(b, gb)) return week

  // Moving `who` into group `into` (leaving `from`): must make that session, and not
  // already be playing in another group in the same session.
  const canJoin = (who: string, into: typeof ga, from: typeof ga) => {
    if (!into) return true
    if (!(week.availability[who] ?? []).includes(into.slotId)) return false
    return !week.groups.some(
      (g) => g !== into && g !== from && g.slotId === into.slotId && g.playerIds.includes(who),
    )
  }
  if (!canJoin(a.playerId, gb, ga) || !canJoin(b.playerId, ga, gb)) return week

  const replace = (ids: string[], from: string, to: string) => ids.map((x) => (x === from ? to : x))
  const groups = week.groups.map((g) => {
    if (g === ga) return rebuild(g, replace(g.playerIds, a.playerId, b.playerId), ctx, g.bookerId)
    if (g === gb) return rebuild(g, replace(g.playerIds, b.playerId, a.playerId), ctx, g.bookerId)
    return g
  })

  // The bench lists players with no game at all: whoever came off it is playing now,
  // and whoever was moved out goes on it only if they have no other game this week.
  const playing = new Set(groups.flatMap((g) => g.playerIds))
  const benched = [...week.benched, a.playerId, b.playerId].filter(
    (id, i, all) => all.indexOf(id) === i && !playing.has(id),
  )
  return { ...week, groups, benched }
}

/**
 * Someone can't make it: take `outId` out of the group and put `inId` in (or play
 * one short if `inId` is null). The dropout's availability for that session is
 * removed so they aren't put back, and the substitute comes off the bench. The
 * booker stays unless they're the one dropping out. Works on confirmed weeks too.
 */
export function replacePlayer(
  week: Week,
  groupId: string,
  outId: string,
  inId: string | null,
  ctx: ScoringContext,
): Week {
  const group = week.groups.find((g) => g.id === groupId)
  if (!group || !group.playerIds.includes(outId)) return week
  if (inId) {
    const inSession = week.groups.some(
      (g) => g.slotId === group.slotId && g.playerIds.includes(inId),
    )
    if (inSession || !(week.availability[inId] ?? []).includes(group.slotId)) return week
  }
  const ids = inId
    ? group.playerIds.map((id) => (id === outId ? inId : id))
    : group.playerIds.filter((id) => id !== outId)
  const keepBooker = group.bookerId === outId ? undefined : group.bookerId
  const rebuilt = rebuild(group, ids, ctx, keepBooker)
  return {
    ...week,
    groups: week.groups.map((g) => (g.id === groupId ? rebuilt : g)),
    benched: week.benched.filter((id) => id !== inId),
    availability: {
      ...week.availability,
      [outId]: (week.availability[outId] ?? []).filter((s) => s !== group.slotId),
    },
  }
}

/** Available players who aren't in a group or on the bench (availability changed since generating). */
export function unplacedPlayers(week: Week, activeIds: ReadonlySet<string>): string[] {
  const placed = new Set([...week.groups.flatMap((g) => g.playerIds), ...week.benched])
  const slotIds = new Set(week.slots.map((s) => s.id))
  return Object.entries(week.availability)
    .filter(
      ([id, slots]) => activeIds.has(id) && slots.some((s) => slotIds.has(s)) && !placed.has(id),
    )
    .map(([id]) => id)
}
