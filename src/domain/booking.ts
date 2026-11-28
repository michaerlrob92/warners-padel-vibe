import { EXPERIENCED_LEVEL } from './constants'
import type { ScoringContext } from './scoring'

/**
 * Pick who books the court for a group: an experienced player (level 2.5+),
 * taking turns. The one who has booked least often goes first, then the higher
 * level, then alphabetical. Falls back to the whole group if nobody is experienced.
 */
export function chooseBooker(ids: readonly string[], ctx: ScoringContext): string | undefined {
  if (!ids.length) return undefined
  const player = (id: string) => ctx.players.get(id)
  const experienced = ids.filter((id) => (player(id)?.skill ?? 0) >= EXPERIENCED_LEVEL)
  const pool = experienced.length ? experienced : [...ids]
  return [...pool].sort(
    (a, b) =>
      ctx.history.bookings(a) - ctx.history.bookings(b) ||
      (player(b)?.skill ?? 0) - (player(a)?.skill ?? 0) ||
      (player(a)?.name ?? '').localeCompare(player(b)?.name ?? ''),
  )[0]
}
