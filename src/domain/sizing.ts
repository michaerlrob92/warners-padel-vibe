export interface GroupPlan {
  /** Group sizes: fours first, then at most one americano (5, 6 or 7). */
  sizes: number[]
  /** How many available players can't be placed. */
  bench: number
}

/** Smallest and largest americano (one court: 4 play each round, the rest sit a round out). */
export const AMERICANO_MIN = 5
export const AMERICANO_MAX = 7

export function isAmericanoSize(size: number): boolean {
  return size >= AMERICANO_MIN && size <= AMERICANO_MAX
}

/**
 * Split `n` players into groups. Rules:
 * - never singles: a group is 4 (doubles) or one americano of 5–7
 * - as many groups of 4 as possible; the remainder (1, 2 or 3) joins one
 *   group to make an americano of 5, 6 or 7, so nobody sits out over odd numbers
 * - at most `courts` groups (one group per court; the americano uses one court).
 *   `courts` undefined = no limit. Only players beyond the courts' capacity sit out.
 * - fewer than 4 players can't make a group
 * - with americanos turned off, only fours are made and the remainder sits out
 */
export function planGroupSizes(n: number, allowAmericano = true, courts?: number): GroupPlan {
  const fits = Math.min(Math.max(0, n), sessionCapacity(courts, allowAmericano))
  if (fits < 4) return { sizes: [], bench: Math.max(0, n) }
  const remainder = allowAmericano ? fits % 4 : 0
  const fours = Math.floor(fits / 4) - (remainder ? 1 : 0)
  const sizes: number[] = Array.from({ length: fours }, () => 4)
  if (remainder) sizes.push(4 + remainder)
  const placed = sizes.reduce((a, b) => a + b, 0)
  return { sizes, bench: n - placed }
}

/** Most players a session can take: 4 per court, one court can run an americano of up to 7. */
export function sessionCapacity(courts: number | undefined, allowAmericano = true): number {
  if (courts === undefined) return Infinity
  return courts <= 0 ? 0 : courts * 4 + (allowAmericano ? AMERICANO_MAX - 4 : 0)
}
