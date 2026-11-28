import { americanoRounds } from './americano'
import { chooseBooker } from './booking'
import { EXPERIENCED_LEVEL } from './constants'
import { createRng, randInt, shuffle, type Rng } from './random'
import {
  beginnersWithoutMentor,
  benchCost,
  bestDoublesSplit,
  groupCost,
  rating,
  uncomfortableLoneWoman,
  type ScoringContext,
} from './scoring'
import { isAmericanoSize, planGroupSizes } from './sizing'
import type { Group, Player, Settings, Week } from './types'

export interface GenerateInput {
  week: Week
  players: readonly Player[]
  ctx: ScoringContext
  settings: Settings
}

export interface GenerateOptions {
  seed?: number
  /** Independent attempts; the best one wins. */
  restarts?: number
  /** Annealing steps per attempt. */
  iterations?: number
  createId?: () => string
}

export interface GenerateResult {
  groups: Group[]
  /** Available players who got no game at all. */
  benched: string[]
  cost: number
}

/**
 * Cost of not fitting in an extra game for someone who's already playing.
 * Much lower than benching someone's only game (`BENCH_PENALTY`), so second
 * games never push anyone out, but high enough that they're given when there's room.
 */
export const EXTRA_GAME_BENCH_COST = 300

/**
 * An entry is one game a player wants: their first is their player id, extra
 * ones are `id~2`, `id~3`. Entries of the same player always sit in different
 * sessions, so nobody is ever in two places at once.
 */
const ENTRY_SEP = '~'
export const playerOf = (entry: string): string => entry.split(ENTRY_SEP)[0]!

/** A bin is a group being built (size = 4, or 5–7 americano) or a slot's bench (size = null). */
interface Bin {
  slotId: string
  size: number | null
  members: string[]
}

/** Slots each eligible player can make this week (active players only). */
export function eligibleOptions(week: Week, players: readonly Player[]): Map<string, string[]> {
  const slotIds = new Set(week.slots.map((s) => s.id))
  const out = new Map<string, string[]>()
  for (const p of players) {
    if (!p.active) continue
    const opts = (week.availability[p.id] ?? []).filter((s) => slotIds.has(s))
    if (opts.length) out.set(p.id, opts)
  }
  return out
}

/**
 * Games a player wants this week: the week's override, else their usual
 * `gamesPerWeek`, never more than the number of sessions they can make.
 */
export function gamesWanted(week: Week, player: Player, sessionsAvailable: number): number {
  const wanted = week.gamesWanted?.[player.id] ?? player.gamesPerWeek ?? 1
  return Math.max(0, Math.min(wanted, sessionsAvailable))
}

/** Locked groups, the courts they use per session, and the sessions each locked player is in. */
export function lockedState(week: Week) {
  const locked = week.groups.filter((g) => g.locked)
  const usedCourts = new Map<string, number>()
  const lockedSlots = new Map<string, Set<string>>()
  for (const g of locked) {
    usedCourts.set(g.slotId, (usedCourts.get(g.slotId) ?? 0) + 1)
    for (const id of g.playerIds)
      lockedSlots.set(id, new Set([...(lockedSlots.get(id) ?? []), g.slotId]))
  }
  return { locked, usedCourts, lockedSlots }
}

/**
 * Every game still to place this week as an entry, with the sessions it could go
 * in. Games already in locked groups are taken off, along with their sessions.
 */
export function entryOptions(week: Week, players: readonly Player[]): Map<string, string[]> {
  const byId = new Map(players.map((p) => [p.id, p]))
  const { lockedSlots } = lockedState(week)
  const out = new Map<string, string[]>()
  for (const [id, all] of eligibleOptions(week, players)) {
    const taken = lockedSlots.get(id) ?? new Set<string>()
    const opts = all.filter((s) => !taken.has(s))
    const k = Math.min(gamesWanted(week, byId.get(id)!, all.length) - taken.size, opts.length)
    for (let n = 1; n <= k; n++) out.set(n === 1 ? id : `${id}${ENTRY_SEP}${n}`, opts)
  }
  return out
}

/**
 * Generate groups for a week.
 *
 * 1. Assign each entry (game wanted) to a session its player can make, never two
 *    of one player's entries in the same session, so as few as possible sit out
 *    (local search over session counts).
 * 2. Within those counts, simulated annealing swaps entries between groups (and
 *    the bench, and across sessions when both players can make the other one)
 *    to minimise `groupCost` plus the cost of who sits out.
 * 3. Best of several seeded restarts wins; teams / americano rounds are then
 *    derived for each group.
 */
export function generateGroups(input: GenerateInput, opts: GenerateOptions = {}): GenerateResult {
  const { week, players, ctx, settings } = input
  const seed = opts.seed ?? Date.now()
  const restarts = opts.restarts ?? 12
  const iterations = opts.iterations ?? 4000
  const createId = opts.createId ?? (() => crypto.randomUUID())
  const rng = createRng(seed)
  const options = entryOptions(week, players)
  const rules = rulesFrom(settings, week)
  const { locked } = lockedState(week)

  let best: { bins: Bin[]; cost: number } | null = null
  for (let r = 0; r < restarts; r++) {
    const assignment = assignSlots(options, week, rules, rng)
    const bins = initialBins(assignment, week, rules, ctx, rng)
    const result = anneal(bins, options, ctx, rng, iterations)
    if (!best || result.cost < best.cost) best = result
  }

  const slotOrder = new Map(week.slots.map((s, i) => [s.id, i]))
  const fresh = (best?.bins ?? [])
    .filter((b) => b.size !== null && b.members.length > 0)
    .map((b) => buildGroup(createId(), b.slotId, b.members.map(playerOf), ctx, seed))
  const groups = [...locked, ...fresh].sort((a, b) => {
    const so = (slotOrder.get(a.slotId) ?? 0) - (slotOrder.get(b.slotId) ?? 0)
    return so !== 0 ? so : avgRating(b.playerIds, ctx) - avgRating(a.playerIds, ctx)
  })
  const playing = new Set(groups.flatMap((g) => g.playerIds))
  const benched = [
    ...new Set(
      (best?.bins ?? [])
        .filter((b) => b.size === null)
        .flatMap((b) => b.members.map(playerOf))
        .filter((id) => !playing.has(id)),
    ),
  ]
  return { groups, benched, cost: best?.cost ?? 0 }
}

/** Create a group with derived format, teams and (for six) rotation. */
export function buildGroup(
  id: string,
  slotId: string,
  playerIds: string[],
  ctx: ScoringContext,
  seed = 1,
  /** Keep this booker if they're still in the group (e.g. after a manual swap). */
  keepBooker?: string,
): Group {
  const members = [...playerIds].sort((a, b) => rating(ctx, b) - rating(ctx, a))
  const bookerId =
    keepBooker && members.includes(keepBooker) ? keepBooker : chooseBooker(members, ctx)
  if (isAmericanoSize(members.length)) {
    return {
      id,
      slotId,
      format: 'americano',
      playerIds: members,
      rounds: americanoRounds(members, ctx, seed),
      bookerId,
    }
  }
  const group: Group = { id, slotId, format: 'doubles', playerIds: members, bookerId }
  if (members.length === 4) group.teams = bestDoublesSplit(members, ctx).teams
  return group
}

export function avgRating(ids: readonly string[], ctx: ScoringContext): number {
  return ids.length ? ids.reduce((s, id) => s + rating(ctx, id), 0) / ids.length : 0
}

/** Limits that decide how many players a day can take. */
export interface SessionRules {
  allowAmericano: boolean
  /** Courts the generator may use per session (it decides how many, up to this). */
  maxCourts: number
  /** Courts already taken per session by locked groups. */
  usedCourts?: ReadonlyMap<string, number>
}

export function rulesFrom(
  settings: Pick<Settings, 'allowAmericano' | 'maxCourtsPerDay'>,
  week?: Week,
): SessionRules {
  return {
    allowAmericano: settings.allowAmericano,
    maxCourts: settings.maxCourtsPerDay,
    usedCourts: week ? lockedState(week).usedCourts : undefined,
  }
}

/** Courts still free for new groups in a session. */
export function courtsLeft(rules: SessionRules, slotId: string): number {
  return Math.max(0, rules.maxCourts - (rules.usedCourts?.get(slotId) ?? 0))
}

export interface WeekPreview {
  /** Available players expected to get no game at all. */
  sittingOut: number
  /** Extra games (2nd/3rd) asked for that won't fit. */
  extraGamesDropped: number
  /** Total games that will be played (one per player per group). */
  games: number
  /** Courts each session is expected to need (slotId -> 0..maxCourts). */
  courts: Record<string, number>
}

interface Tally {
  /** Entries per session. */
  counts: Map<string, number>
  /** Extra (2nd/3rd game) entries per session. */
  extras: Map<string, number>
}

interface BenchScore {
  firsts: number
  extras: number
  score: number
}

/** Who'd sit out given entries per session: extras go to the bench before anyone's first game. */
function benchScore({ counts, extras }: Tally, rules: SessionRules): BenchScore {
  let firsts = 0
  let extraBench = 0
  let americanos = 0
  for (const [slotId, n] of counts) {
    const plan = planGroupSizes(n, rules.allowAmericano, courtsLeft(rules, slotId))
    const fromExtras = Math.min(plan.bench, extras.get(slotId) ?? 0)
    extraBench += fromExtras
    firsts += plan.bench - fromExtras
    americanos += plan.sizes.filter(isAmericanoSize).length
  }
  // Fewer first games lost first, then fewer extra games lost, then prefer fours.
  return { firsts, extras: extraBench, score: firsts + extraBench * 0.25 + americanos * 0.01 }
}

/**
 * Quick preview of courts needed per day and how many will sit out, from who
 * can make which day. Uses the same slot-assignment step as `generateGroups`
 * (best of a few seeded tries), so it's what Generate will most likely do.
 */
export function previewWeek(
  week: Week,
  players: readonly Player[],
  rules: SessionRules,
): WeekPreview {
  const options = entryOptions(week, players)
  const empty = Object.fromEntries(week.slots.map((s) => [s.id, rules.usedCourts?.get(s.id) ?? 0]))
  if (!options.size) return { sittingOut: 0, extraGamesDropped: 0, games: 0, courts: empty }
  let best: { bench: BenchScore; tally: Tally } | null = null
  for (let seed = 1; seed <= 4 && (!best || best.bench.score > 0.005); seed++) {
    const tally = tallyOf(assignSlots(options, week, rules, createRng(seed)), week)
    const bench = benchScore(tally, rules)
    if (!best || bench.score < best.bench.score) best = { bench, tally }
  }
  const courts = { ...empty }
  let games = 0
  for (const [slotId, used] of rules.usedCourts ?? []) courts[slotId] = used
  for (const [slotId, n] of best!.tally.counts) {
    const plan = planGroupSizes(n, rules.allowAmericano, courtsLeft(rules, slotId))
    courts[slotId] = (courts[slotId] ?? 0) + plan.sizes.length
    games += n - plan.bench
  }
  return {
    sittingOut: best!.bench.firsts,
    extraGamesDropped: best!.bench.extras,
    games,
    courts,
  }
}

function tallyOf(assignment: Map<string, string>, week: Week): Tally {
  const counts = new Map(week.slots.map((s) => [s.id, 0]))
  const extras = new Map(week.slots.map((s) => [s.id, 0]))
  for (const [entry, slot] of assignment) {
    counts.set(slot, (counts.get(slot) ?? 0) + 1)
    if (entry.includes(ENTRY_SEP)) extras.set(slot, (extras.get(slot) ?? 0) + 1)
  }
  return { counts, extras }
}

/**
 * Put each entry in a session its player can make (one entry per player per
 * session), minimising who sits out. Greedy start: least flexible players
 * first, each entry into the emptiest session still free for that player.
 * Then a local search that also accepts sideways moves so it can walk chains
 * like "move X from Wed to Thu so Y can move from Mon to Wed".
 */
function assignSlots(
  options: Map<string, string[]>,
  week: Week,
  rules: SessionRules,
  rng: Rng,
): Map<string, string> {
  const assignment = new Map<string, string>()
  const counts = new Map(week.slots.map((s) => [s.id, 0]))
  const extras = new Map(week.slots.map((s) => [s.id, 0]))
  const tally: Tally = { counts, extras }
  const isExtra = (e: string) => e.includes(ENTRY_SEP)
  const taken = new Map<string, Set<string>>() // playerId -> sessions already used
  const used = (e: string) => taken.get(playerOf(e)) ?? new Set<string>()
  const bump = (e: string, slot: string, by: number) => {
    counts.set(slot, counts.get(slot)! + by)
    if (isExtra(e)) extras.set(slot, extras.get(slot)! + by)
  }

  // First games before extras, least flexible first.
  const order = shuffle(rng, [...options.keys()]).sort(
    (a, b) =>
      Number(isExtra(a)) - Number(isExtra(b)) || options.get(a)!.length - options.get(b)!.length,
  )
  for (const e of order) {
    const free = shuffle(rng, options.get(e)!).filter((s) => !used(e).has(s))
    if (!free.length) continue // can't happen: entries <= sessions available
    let pick = free[0]!
    for (const s of free) if (counts.get(s)! < counts.get(pick)!) pick = s
    assignment.set(e, pick)
    bump(e, pick, 1)
    taken.set(playerOf(e), new Set([...used(e), pick]))
  }

  const movable = order.filter((e) => options.get(e)!.length > 1)
  if (!movable.length) return assignment

  let score = benchScore(tally, rules).score
  let best = { score, assignment: new Map(assignment) }
  const steps = movable.length * 60
  for (let step = 0; step < steps && best.score > 0.005; step++) {
    const e = movable[randInt(rng, movable.length)]!
    const from = assignment.get(e)!
    const opts = options.get(e)!
    const to = opts[randInt(rng, opts.length)]!
    if (to === from || used(e).has(to)) continue
    bump(e, from, -1)
    bump(e, to, 1)
    const next = benchScore(tally, rules).score
    // Accept improvements always, sideways moves often, worse moves rarely.
    const accept = next < score - 1e-9 || (next <= score + 1e-9 ? rng() < 0.6 : rng() < 0.02)
    if (accept) {
      assignment.set(e, to)
      const set = used(e)
      set.delete(from)
      set.add(to)
      score = next
      if (score < best.score - 1e-9) best = { score, assignment: new Map(assignment) }
    } else {
      bump(e, to, -1)
      bump(e, from, 1)
    }
  }
  return best.assignment
}

function initialBins(
  assignment: Map<string, string>,
  week: Week,
  rules: SessionRules,
  ctx: ScoringContext,
  rng: Rng,
): Bin[] {
  const bins: Bin[] = []
  for (const slot of week.slots) {
    const entries = [...assignment].filter(([, s]) => s === slot.id).map(([e]) => e)
    // Start from a rough skill sort (with noise so restarts differ); extras last so
    // they're the ones that start on the bench if the day is full.
    const key = new Map(
      entries.map((e) => [
        e,
        rating(ctx, playerOf(e)) + rng() * 1.2 - (e.includes(ENTRY_SEP) ? 100 : 0),
      ]),
    )
    entries.sort((a, b) => key.get(b)! - key.get(a)!)
    const plan = planGroupSizes(entries.length, rules.allowAmericano, courtsLeft(rules, slot.id))
    const grouped = entries.slice(0, entries.length - plan.bench)
    // Re-sort the playing entries by level only, so groups start level-matched.
    grouped.sort((a, b) => rating(ctx, playerOf(b)) - rating(ctx, playerOf(a)))
    let i = 0
    for (const size of plan.sizes) {
      bins.push({ slotId: slot.id, size, members: grouped.slice(i, i + size) })
      i += size
    }
    bins.push({ slotId: slot.id, size: null, members: entries.slice(grouped.length) })
  }
  return bins
}

function anneal(
  start: Bin[],
  options: Map<string, string[]>,
  ctx: ScoringContext,
  rng: Rng,
  iterations: number,
): { bins: Bin[]; cost: number } {
  const bins = start.map((b) => ({ ...b, members: [...b.members] }))

  // Which session each entry is in, and each player's entries, for the
  // "never twice in one session" check.
  const slotOf = new Map<string, string>()
  const entriesOf = new Map<string, string[]>()
  for (const b of bins) {
    for (const e of b.members) {
      slotOf.set(e, b.slotId)
      entriesOf.set(playerOf(e), [...(entriesOf.get(playerOf(e)) ?? []), e])
    }
  }
  const clashes = (entry: string, slot: string) =>
    (entriesOf.get(playerOf(entry)) ?? []).some((o) => o !== entry && slotOf.get(o) === slot)

  // Bench cost depends on how many of a player's entries are benched: benching
  // their only/last game costs a full bench penalty, extras cost much less.
  const benchedCount = new Map<string, number>()
  for (const b of bins) {
    if (b.size === null) {
      for (const e of b.members) {
        benchedCount.set(playerOf(e), (benchedCount.get(playerOf(e)) ?? 0) + 1)
      }
    }
  }
  const playerBench = (pid: string, benched: number) => {
    const total = entriesOf.get(pid)?.length ?? 1
    if (benched <= 0) return 0
    return benched >= total
      ? benchCost(pid, ctx) + EXTRA_GAME_BENCH_COST * (benched - 1)
      : EXTRA_GAME_BENCH_COST * benched
  }
  const groupCostOf = (b: Bin) =>
    b.size === null ? 0 : groupCost(b.members.map(playerOf), ctx).total

  const costs = bins.map(groupCostOf)
  let current =
    costs.reduce((a, b) => a + b, 0) +
    [...entriesOf.keys()].reduce((s, pid) => s + playerBench(pid, benchedCount.get(pid) ?? 0), 0)
  let best = { bins: bins.map((b) => ({ ...b, members: [...b.members] })), cost: current }

  const nonEmpty = bins.map((_, i) => i).filter((i) => bins[i]!.members.length > 0)
  if (nonEmpty.length < 2) return best

  const t0 = 30
  const tEnd = 0.05
  for (let step = 0; step < iterations; step++) {
    const temp = t0 * Math.pow(tEnd / t0, step / iterations)
    const ai = nonEmpty[randInt(rng, nonEmpty.length)]!
    const bi = nonEmpty[randInt(rng, nonEmpty.length)]!
    if (ai === bi) continue
    const A = bins[ai]!
    const B = bins[bi]!
    if (A.size === null && B.size === null) continue
    const x = randInt(rng, A.members.length)
    const y = randInt(rng, B.members.length)
    const ea = A.members[x]!
    const eb = B.members[y]!
    const pa = playerOf(ea)
    const pb = playerOf(eb)
    if (pa === pb) continue
    if (A.slotId !== B.slotId) {
      if (!options.get(ea)?.includes(B.slotId) || !options.get(eb)?.includes(A.slotId)) continue
      if (clashes(ea, B.slotId) || clashes(eb, A.slotId)) continue
    }

    // Bench status changes only when an entry crosses between a group and the bench.
    const aBenchDelta = (B.size === null ? 1 : 0) - (A.size === null ? 1 : 0)
    const benchBefore =
      playerBench(pa, benchedCount.get(pa) ?? 0) + playerBench(pb, benchedCount.get(pb) ?? 0)
    const benchAfter =
      playerBench(pa, (benchedCount.get(pa) ?? 0) + aBenchDelta) +
      playerBench(pb, (benchedCount.get(pb) ?? 0) - aBenchDelta)

    A.members[x] = eb
    B.members[y] = ea
    const ca = groupCostOf(A)
    const cb = groupCostOf(B)
    const delta = ca + cb - costs[ai]! - costs[bi]! + benchAfter - benchBefore
    if (delta <= 0 || rng() < Math.exp(-delta / temp)) {
      costs[ai] = ca
      costs[bi] = cb
      current += delta
      slotOf.set(ea, B.slotId)
      slotOf.set(eb, A.slotId)
      if (aBenchDelta) {
        benchedCount.set(pa, (benchedCount.get(pa) ?? 0) + aBenchDelta)
        benchedCount.set(pb, (benchedCount.get(pb) ?? 0) - aBenchDelta)
      }
      if (current < best.cost - 1e-9) {
        best = { bins: bins.map((b) => ({ ...b, members: [...b.members] })), cost: current }
      }
    } else {
      A.members[x] = ea
      B.members[y] = eb
    }
  }
  return best
}

export type WarningKind = 'lone-woman' | 'no-mentor' | 'benched' | 'short-slot' | 'fewer-games'

export interface WeekWarning {
  kind: WarningKind
  message: string
  playerIds: string[]
}

/** Human-readable problems with a set of groups (also used after manual edits). */
export function analyseGroups(
  groups: readonly Group[],
  benched: readonly string[],
  players: ReadonlyMap<string, Player>,
  /** Pass the week to also report players who got fewer games than they asked for. */
  week?: Week,
): WeekWarning[] {
  const name = (id: string) => players.get(id)?.name ?? 'Unknown'
  const warnings: WeekWarning[] = []
  for (const g of groups) {
    const lone = uncomfortableLoneWoman(g.playerIds, players)
    if (lone) {
      warnings.push({
        kind: 'lone-woman',
        message: `${name(lone)} is the only woman in her group and isn't comfortable with that.`,
        playerIds: [lone],
      })
    }
    const alone = beginnersWithoutMentor(g.playerIds, players)
    if (alone.length) {
      warnings.push({
        kind: 'no-mentor',
        message: `${alone.map(name).join(' and ')} ${alone.length === 1 ? 'is a beginner' : 'are beginners'} with nobody experienced (level ${EXPERIENCED_LEVEL}+) in the group.`,
        playerIds: alone,
      })
    }
    const size = g.playerIds.length
    if (size !== 4 && !isAmericanoSize(size)) {
      warnings.push({
        kind: 'short-slot',
        message: `A group has ${size} players. Groups need 4, or 5–7 for an americano.`,
        playerIds: g.playerIds,
      })
    }
  }
  if (benched.length) {
    warnings.push({
      kind: 'benched',
      message: `${benched.map(name).join(', ')} can't be placed this week: their days are full (max courts per day) or not enough people can make the same day.`,
      playerIds: [...benched],
    })
  }
  if (week) {
    const short = gamesShortfall(week, groups, [...players.values()])
    if (short.length) {
      warnings.push({
        kind: 'fewer-games',
        message: `Not enough room for everyone's extra games: ${short
          .map((s) => `${name(s.playerId)} (${s.got} of ${s.wanted})`)
          .join(', ')}.`,
        playerIds: short.map((s) => s.playerId),
      })
    }
  }
  return warnings
}

export interface Shortfall {
  playerId: string
  wanted: number
  got: number
}

/** Players who are playing but got fewer games than they asked for. */
export function gamesShortfall(
  week: Week,
  groups: readonly Group[],
  players: readonly Player[],
): Shortfall[] {
  const options = eligibleOptions(week, players)
  const byId = new Map(players.map((p) => [p.id, p]))
  const out: Shortfall[] = []
  for (const [id, opts] of options) {
    const wanted = gamesWanted(week, byId.get(id)!, opts.length)
    const got = groups.filter((g) => g.playerIds.includes(id)).length
    if (got > 0 && got < wanted) out.push({ playerId: id, wanted, got })
  }
  return out
}

/** How many groups each player is in this week (for "plays twice" badges). */
export function gamesPerPlayer(groups: readonly Group[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const g of groups) for (const id of g.playerIds) out.set(id, (out.get(id) ?? 0) + 1)
  return out
}
