import { createRng, shuffle } from './random'
import { rating, type ScoringContext } from './scoring'
import { pairKey } from './history'
import { AMERICANO_MAX, AMERICANO_MIN } from './sizing'
import type { AmericanoRound, Team } from './types'

interface Option {
  teams: [Team, Team]
  resting: string[]
}

/** Every way to pick 4 players for the court and split them into two teams. */
function allOptions(ids: readonly string[]): Option[] {
  const out: Option[] = []
  const n = ids.length
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++)
      for (let c = b + 1; c < n; c++)
        for (let d = c + 1; d < n; d++) {
          const [p, q, r, s] = [ids[a]!, ids[b]!, ids[c]!, ids[d]!]
          const resting = ids.filter((_, k) => k !== a && k !== b && k !== c && k !== d)
          const splits: [Team, Team][] = [
            [
              [p, q],
              [r, s],
            ],
            [
              [p, r],
              [q, s],
            ],
            [
              [p, s],
              [q, r],
            ],
          ]
          for (const teams of splits) out.push({ teams, resting })
        }
  return out
}

/** Rounds in the rotation: one per player, so everyone rests the same number of times. */
export function americanoRoundCount(players: number): number {
  return players
}

/**
 * Build a rotation for a 5–7 player americano on one court. Each round 4 play
 * and the rest sit out. With one round per player, everyone rests exactly
 * (n − 4) times and plays 4 rounds. It avoids repeat partners, resting two rounds
 * in a row (where possible) and lopsided teams.
 */
export function americanoRounds(
  ids: readonly string[],
  ctx: ScoringContext,
  seed = 1,
): AmericanoRound[] {
  const n = ids.length
  if (n < AMERICANO_MIN || n > AMERICANO_MAX) {
    throw new Error(`Americano needs ${AMERICANO_MIN}–${AMERICANO_MAX} players, got ${n}`)
  }
  const rng = createRng(seed)
  const options = allOptions(ids)
  const rounds = americanoRoundCount(n)
  const maxRest = n - 4

  let best: { rounds: Option[]; cost: number } | null = null

  for (let attempt = 0; attempt < 60; attempt++) {
    const rest = new Map(ids.map((id) => [id, 0]))
    const partners = new Set<string>()
    const chosen: Option[] = []
    let cost = 0
    let prev: Option | null = null

    for (let r = 0; r < rounds; r++) {
      let pick: { opt: Option; c: number } | null = null
      for (const opt of shuffle(rng, options)) {
        if (opt.resting.some((id) => (rest.get(id) ?? 0) >= maxRest)) continue
        let c = 0
        for (const t of opt.teams) if (partners.has(pairKey(t[0], t[1]))) c += 20
        if (prev) c += 5 * opt.resting.filter((id) => prev!.resting.includes(id)).length
        const avg = (t: Team) => (rating(ctx, t[0]) + rating(ctx, t[1])) / 2
        const diff = avg(opt.teams[0]) - avg(opt.teams[1])
        c += diff * diff
        if (!pick || c < pick.c) pick = { opt, c }
      }
      if (!pick) {
        cost = Infinity
        break
      }
      chosen.push(pick.opt)
      cost += pick.c
      prev = pick.opt
      for (const id of pick.opt.resting) rest.set(id, (rest.get(id) ?? 0) + 1)
      for (const t of pick.opt.teams) partners.add(pairKey(t[0], t[1]))
    }
    if (!best || cost < best.cost) best = { rounds: chosen, cost }
  }

  return best!.rounds.map((o) => ({ teams: o.teams, resting: [...o.resting] }))
}
