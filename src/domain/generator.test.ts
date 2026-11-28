import { describe, expect, it } from 'vitest'
import { allAvailable, makeData, makePlayer, makeWeek, testId } from '@/test/fixtures'
import { pairKey } from './history'
import { buildScoringContext } from './context'
import { analyseGroups, gamesWanted, generateGroups, previewWeek } from './generator'
import { EXPERIENCED_LEVEL } from './constants'
import { isAmericanoSize } from './sizing'
import type { Player, Week } from './types'

/** Generic tests use no practical court limit; court tests pass `maxCourts`. */
function run(
  players: Player[],
  week: Week,
  extra: Parameters<typeof makeData>[0] = {},
  seed = 42,
  maxCourts = 99,
) {
  const data = makeData({ players, weeks: [week], ...extra })
  data.settings = { ...data.settings, maxCourtsPerDay: maxCourts }
  const ctx = buildScoringContext(data, week.date)
  return {
    ctx,
    result: generateGroups(
      { week, players, ctx, settings: data.settings },
      { seed, createId: testId, restarts: 6, iterations: 2500 },
    ),
  }
}

const range = (n: number, f: (i: number) => Partial<Player> = () => ({})) =>
  Array.from({ length: n }, (_, i) => makePlayer({ name: `P${i}`, ...f(i) }))

describe('generateGroups', () => {
  it.each([4, 5, 6, 7, 8, 10, 13, 29])('places %i players with no singles', (n) => {
    const players = range(n, (i) => ({ skill: 1 + (i % 7) }))
    const week = allAvailable(makeWeek(), players)
    const { result } = run(players, week)
    const placed = result.groups.flatMap((g) => g.playerIds)
    expect(new Set([...placed, ...result.benched]).size).toBe(n)
    expect(placed.length + result.benched.length).toBe(n)
    expect(
      result.groups.every((g) => g.playerIds.length === 4 || isAmericanoSize(g.playerIds.length)),
    ).toBe(true)
    // Odd numbers join the americano: nobody sits out.
    expect(result.benched).toEqual([])
    expect(result.groups.filter((g) => g.format === 'americano').length).toBeLessThanOrEqual(1)
  })

  it('ignores inactive and unavailable players', () => {
    const players = range(9)
    players[0]!.active = false
    const week = allAvailable(makeWeek(), players)
    delete week.availability[players[1]!.id]
    const { result } = run(players, week)
    const placed = result.groups.flatMap((g) => g.playerIds)
    expect(placed).not.toContain(players[0]!.id)
    expect(placed).not.toContain(players[1]!.id)
    expect(placed.length + result.benched.length).toBe(7)
  })

  it('groups similar skill levels together', () => {
    const players = [
      ...range(4, () => ({ skill: 2 })),
      ...range(4, () => ({ skill: 6 })),
      ...range(4, () => ({ skill: 4 })),
    ]
    const week = allAvailable(makeWeek(), players)
    const { result, ctx } = run(players, week)
    for (const g of result.groups) {
      const skills = new Set(g.playerIds.map((id) => ctx.players.get(id)!.skill))
      expect(skills.size).toBe(1)
    }
  })

  it('never leaves an uncomfortable woman alone when it can be avoided', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const players = [
        ...range(2, () => ({ gender: 'female', comfortableAsOnlyWoman: false, skill: 3 })),
        ...range(6, (i) => ({ skill: 2 + i })),
      ]
      const week = allAvailable(makeWeek(), players)
      const { result, ctx } = run(players, week, {}, seed)
      expect(analyseGroups(result.groups, result.benched, ctx.players)).toEqual([])
    }
  })

  it('allows a lone woman who is comfortable with it', () => {
    const players = [
      makePlayer({ gender: 'female', comfortableAsOnlyWoman: true }),
      ...range(3, () => ({ gender: 'male' })),
    ]
    const week = allAvailable(makeWeek(), players)
    const { result, ctx } = run(players, week)
    expect(result.groups).toHaveLength(1)
    expect(analyseGroups(result.groups, result.benched, ctx.players)).toEqual([])
  })

  it('avoids repeating last week’s groups', () => {
    const players = range(8, () => ({ skill: 4 }))
    const ids = players.map((p) => p.id)
    const last = makeWeek({
      id: 'last',
      date: '2026-05-25',
      status: 'confirmed',
      groups: [
        { id: 'a', slotId: 'slot-1', format: 'doubles', playerIds: ids.slice(0, 4) },
        { id: 'b', slotId: 'slot-1', format: 'doubles', playerIds: ids.slice(4) },
      ],
    })
    const week = allAvailable(makeWeek({ date: '2026-06-01' }), players)
    const { result } = run(players, week, { weeks: [last, week] })
    const lastPairs = new Set(
      last.groups.flatMap((g) =>
        g.playerIds.flatMap((a, i) => g.playerIds.slice(i + 1).map((b) => pairKey(a, b))),
      ),
    )
    const repeats = result.groups
      .flatMap((g) =>
        g.playerIds.flatMap((a, i) => g.playerIds.slice(i + 1).map((b) => pairKey(a, b))),
      )
      .filter((k) => lastPairs.has(k)).length
    // Best possible is 4 repeated pairs (2 from each old group in each new group).
    expect(repeats).toBe(4)
  })

  it('when a day is full, benches the player who sat out least recently', () => {
    // 8 players, max 1 court: an americano of 7 plays and one sits out.
    const players = range(8, () => ({ skill: 4 }))
    const satOut = players[2]!.id
    const last = makeWeek({
      id: 'last',
      date: '2026-05-25',
      status: 'confirmed',
      benched: [satOut],
      groups: [
        {
          id: 'x',
          slotId: 'slot-1',
          format: 'doubles',
          playerIds: players.filter((p) => p.id !== satOut).map((p) => p.id),
        },
      ],
    })
    const week = allAvailable(makeWeek({ date: '2026-06-01' }), players)
    const { result } = run(players, week, { weeks: [last, week] }, 42, 1)
    expect(result.benched).toHaveLength(1)
    expect(result.benched).not.toContain(satOut)
  })

  it('spreads flexible players across slots so nobody sits out', () => {
    const slots = [
      { id: 's1', label: 'Tue' },
      { id: 's2', label: 'Thu' },
    ]
    const players = range(8)
    const week = makeWeek({
      slots,
      availability: Object.fromEntries(
        players.map((p, i) => [p.id, i < 3 ? ['s1'] : i < 5 ? ['s2'] : ['s1', 's2']]),
      ),
    })
    const { result } = run(players, week)
    expect(result.benched).toEqual([])
    const bySlot = (s: string) =>
      result.groups.filter((g) => g.slotId === s).flatMap((g) => g.playerIds)
    expect(bySlot('s1')).toHaveLength(4)
    expect(bySlot('s2')).toHaveLength(4)
    for (const id of bySlot('s1')) expect(week.availability[id]).toContain('s1')
    for (const id of bySlot('s2')) expect(week.availability[id]).toContain('s2')
  })

  it('creates balanced teams and a valid americano rotation', () => {
    const players = range(6, (i) => ({ skill: 2 + i }))
    const week = allAvailable(makeWeek(), players)
    const { result } = run(players, week)
    expect(result.groups).toHaveLength(1)
    const g = result.groups[0]!
    expect(g.format).toBe('americano')
    expect(g.rounds).toHaveLength(6)
    const rests = new Map<string, number>()
    const partners = new Set<string>()
    for (const r of g.rounds!) {
      expect(new Set([...r.teams.flat(), ...r.resting]).size).toBe(6)
      for (const id of r.resting) rests.set(id, (rests.get(id) ?? 0) + 1)
      for (const t of r.teams) {
        const k = pairKey(t[0], t[1])
        expect(partners.has(k)).toBe(false)
        partners.add(k)
      }
    }
    expect([...rests.values()].every((n) => n === 2)).toBe(true)
  })

  it.each([5, 7])('builds a fair rotation for a %i-player americano', (n) => {
    const players = range(n, (i) => ({ skill: 2 + (i % 4) }))
    const week = allAvailable(makeWeek(), players)
    const { result } = run(players, week)
    expect(result.groups).toHaveLength(1)
    const g = result.groups[0]!
    expect(g.format).toBe('americano')
    expect(g.rounds).toHaveLength(n)
    const rests = new Map<string, number>()
    const partners = new Set<string>()
    for (const r of g.rounds!) {
      expect(new Set([...r.teams.flat(), ...r.resting]).size).toBe(n)
      expect(r.resting).toHaveLength(n - 4)
      for (const id of r.resting) rests.set(id, (rests.get(id) ?? 0) + 1)
      for (const t of r.teams) {
        const k = pairKey(t[0], t[1])
        expect(partners.has(k)).toBe(false)
        partners.add(k)
      }
    }
    expect([...rests.values()].every((x) => x === n - 4)).toBe(true)
  })

  it('puts an experienced player with every beginner, even against the skill weighting', () => {
    for (let seed = 1; seed <= 5; seed++) {
      // 2 beginners, 6 at level 2 and 4 at level 3: skill alone would group beginners
      // with the level 2s, but each beginner needs a level 2.5+ player.
      const players = [
        ...range(2, () => ({ skill: 1 })),
        ...range(6, () => ({ skill: 2 })),
        ...range(4, () => ({ skill: 3 })),
      ]
      const week = allAvailable(makeWeek(), players)
      const { result, ctx } = run(players, week, {}, seed)
      const kinds = analyseGroups(result.groups, result.benched, ctx.players).map((w) => w.kind)
      expect(kinds).not.toContain('no-mentor')
      for (const g of result.groups) {
        const skills = g.playerIds.map((id) => ctx.players.get(id)!.skill)
        if (skills.includes(1))
          expect(Math.max(...skills)).toBeGreaterThanOrEqual(EXPERIENCED_LEVEL)
      }
    }
  })

  it('warns when a beginner has nobody experienced', () => {
    const players = [makePlayer({ skill: 1 }), ...range(3, () => ({ skill: 2 }))]
    const week = allAvailable(makeWeek(), players)
    const { result, ctx } = run(players, week)
    expect(analyseGroups(result.groups, result.benched, ctx.players).map((w) => w.kind)).toEqual([
      'no-mentor',
    ])
  })

  it('puts players who favour the americano in it, and pairs fans in fours', () => {
    for (let seed = 1; seed <= 5; seed++) {
      // 9 players = a group of 4 + an americano of 5. Same level, so only favours decide.
      const players = [
        ...range(3, () => ({ favours: 'americano' as const })),
        ...range(4, () => ({ favours: 'doubles' as const })),
        ...range(2),
      ]
      const week = allAvailable(makeWeek(), players)
      const { result, ctx } = run(players, week, {}, seed)
      const americano = result.groups.find((g) => g.format === 'americano')!
      const four = result.groups.find((g) => g.format === 'doubles')!
      for (const id of americano.playerIds) expect(ctx.players.get(id)!.favours).not.toBe('doubles')
      for (const id of four.playerIds) expect(ctx.players.get(id)!.favours).not.toBe('americano')
    }
  })

  it('nudges players towards people they like and away from people they avoid', () => {
    let together = 0
    let apart = 0
    for (let seed = 1; seed <= 10; seed++) {
      const players = range(8, () => ({ skill: 4 }))
      const [a, b, c, d] = players as [Player, Player, Player, Player]
      a.prefers = [b.id]
      c.avoids = [d.id]
      const week = allAvailable(makeWeek(), players)
      const { result } = run(players, week, {}, seed)
      const groupOf = (id: string) => result.groups.findIndex((g) => g.playerIds.includes(id))
      if (groupOf(a.id) === groupOf(b.id)) together++
      if (groupOf(c.id) !== groupOf(d.id)) apart++
    }
    expect(together).toBe(10)
    expect(apart).toBe(10)
  })

  it('keeps prefer/avoid low priority: level still wins', () => {
    const players = [...range(4, () => ({ skill: 2 })), ...range(4, () => ({ skill: 6 }))]
    players[0]!.prefers = [players[4]!.id] // a beginner-ish player likes a strong one
    const week = allAvailable(makeWeek(), players)
    const { result, ctx } = run(players, week)
    for (const g of result.groups) {
      expect(new Set(g.playerIds.map((id) => ctx.players.get(id)!.skill)).size).toBe(1)
    }
  })

  describe('playing more than once a week', () => {
    const days = ['Mon', 'Tue', 'Wed']
    const slots = days.map((d) => ({ id: d, label: d }))

    it('gives a second game in a different session when there is room', () => {
      // 7 players: Mon and Tue each need a 4th. "Twice" can make both and wants 2 games.
      const players = range(7)
      const twice = players[0]!
      twice.gamesPerWeek = 2
      const availability: Record<string, string[]> = { [twice.id]: ['Mon', 'Tue'] }
      players.slice(1, 4).forEach((p) => (availability[p.id] = ['Mon']))
      players.slice(4).forEach((p) => (availability[p.id] = ['Tue']))
      const week = makeWeek({ slots, availability })
      const { result, ctx } = run(players, week)
      const twiceGroups = result.groups.filter((g) => g.playerIds.includes(twice.id))
      expect(twiceGroups.map((g) => g.slotId).sort()).toEqual(['Mon', 'Tue'])
      expect(result.benched).toEqual([])
      expect(analyseGroups(result.groups, result.benched, ctx.players, week)).toEqual([])
    })

    it('never puts a player in the same session twice', () => {
      for (let seed = 1; seed <= 5; seed++) {
        const players = range(20, (i) => ({
          gamesPerWeek: i % 3 === 0 ? 3 : 1,
          skill: 1 + (i % 6),
        }))
        const week = allAvailable(makeWeek({ slots }), players)
        const { result } = run(players, week, {}, seed)
        for (const p of players) {
          const sessions = result.groups
            .filter((g) => g.playerIds.includes(p.id))
            .map((g) => g.slotId)
          expect(new Set(sessions).size).toBe(sessions.length)
          expect(sessions.length).toBeLessThanOrEqual(p.gamesPerWeek)
        }
      }
    })

    it('never sits anyone out of their first game to give someone a second', () => {
      for (let seed = 1; seed <= 5; seed++) {
        // Max 1 court per day over 2 days = room for 7 + 7 = 14. 12 players want 1 game,
        // 2 want 2: 16 games asked for, so 2 extra games must be dropped, not first games.
        const players = range(14, (i) => ({ gamesPerWeek: i < 2 ? 2 : 1 }))
        const week = allAvailable(makeWeek({ slots: slots.slice(0, 2) }), players)
        const { result, ctx } = run(players, week, {}, seed, 1)
        expect(result.benched).toEqual([])
        const placed = new Set(result.groups.flatMap((g) => g.playerIds))
        expect(placed.size).toBe(14)
        const warnings = analyseGroups(result.groups, result.benched, ctx.players, week)
        expect(warnings.map((w) => w.kind)).toEqual(['fewer-games'])
      }
    })

    it('uses the week override over the usual number, capped by days available', () => {
      const p = makePlayer({ gamesPerWeek: 3 })
      const week = makeWeek({ gamesWanted: { [p.id]: 2 } })
      expect(gamesWanted(week, p, 3)).toBe(2)
      expect(gamesWanted(makeWeek(), p, 2)).toBe(2)
    })

    it('previews extra games and what will not fit', () => {
      const players = range(14, (i) => ({ gamesPerWeek: i < 2 ? 2 : 1 }))
      const week = allAvailable(makeWeek({ slots: slots.slice(0, 2) }), players)
      const preview = previewWeek(week, players, { allowAmericano: true, maxCourts: 1 })
      expect(preview).toMatchObject({ sittingOut: 0, extraGamesDropped: 2, games: 14 })
    })
  })

  it('is deterministic for a given seed', () => {
    const players = range(13, (i) => ({ skill: 1 + (i % 6) }))
    const week = allAvailable(makeWeek(), players)
    const a = run(players, week, {}, 7).result
    const b = run(players, week, {}, 7).result
    expect(a.groups.map((g) => g.playerIds)).toEqual(b.groups.map((g) => g.playerIds))
  })

  it('places all 29 players across Mon–Fri sessions', () => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
    const slots = days.map((d) => ({ id: d, label: `${d} 17:30` }))
    for (let seed = 1; seed <= 5; seed++) {
      const players = range(29, (i) => ({ skill: 1 + (i % 7) }))
      // Each player can make 2–3 days (deterministic pseudo-random spread).
      const availability = Object.fromEntries(
        players.map((p, i) => [
          p.id,
          days.filter((_, d) => (i * 7 + d * 3 + seed) % 5 < 2 + (i % 2)),
        ]),
      )
      const week = makeWeek({ slots, availability })
      const { result } = run(players, week, {}, seed)
      expect(result.benched).toEqual([])
      for (const g of result.groups) {
        expect([4, 5, 6, 7]).toContain(g.playerIds.length)
        for (const id of g.playerIds) expect(availability[id]).toContain(g.slotId)
      }
      for (const day of days) {
        const americanos = result.groups.filter((g) => g.slotId === day && g.playerIds.length > 4)
        expect(americanos.length).toBeLessThanOrEqual(1)
      }
    }
  })

  it('works out courts per day, never more than the max, spreading players across days', () => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
    const slots = days.map((d) => ({ id: d, label: `${d} 17:30` }))
    const players = range(28, (i) => ({ skill: 1 + (i % 7) }))
    // Everyone can make every day; with max 1 court/day the 28 must spread over all 5 days.
    const week = allAvailable(makeWeek({ slots }), players)
    const { result } = run(players, week, {}, 42, 1)
    for (const d of days) {
      expect(result.groups.filter((g) => g.slotId === d).length).toBeLessThanOrEqual(1)
    }
    expect(result.benched).toEqual([])
    expect(result.groups).toHaveLength(5)
  })

  it('uses a second court on a busy day when the max allows it', () => {
    const slots = [
      { id: 'Mon', label: 'Mon' },
      { id: 'Tue', label: 'Tue' },
    ]
    const players = range(12)
    // 8 can only make Monday, 4 only Tuesday.
    const availability = Object.fromEntries(players.map((p, i) => [p.id, [i < 8 ? 'Mon' : 'Tue']]))
    const week = makeWeek({ slots, availability })
    const { result } = run(players, week, {}, 42, 2)
    expect(result.groups.filter((g) => g.slotId === 'Mon')).toHaveLength(2)
    expect(result.groups.filter((g) => g.slotId === 'Tue')).toHaveLength(1)
    expect(result.benched).toEqual([])
  })

  it('benches the overflow when a day is full', () => {
    const players = range(12)
    const week = allAvailable(makeWeek({ slots: [{ id: 's', label: 'Mon' }] }), players)
    const { result } = run(players, week, {}, 42, 2)
    // 2 courts hold at most 4 + an americano of 7.
    expect(result.groups.map((g) => g.playerIds.length).sort()).toEqual([4, 7])
    expect(result.benched).toHaveLength(1)
  })

  it('moves flexible players along a chain to fit everyone in', () => {
    // Max 1 court a day. 4 Mon-only, A (Mon/Tue), B–E (Tue/Wed), F–H (Wed-only).
    // Everyone plays only if A goes to Tue and one of B–E goes to Wed.
    const slots = ['Mon', 'Tue', 'Wed'].map((d) => ({ id: d, label: d }))
    const players = range(12)
    const avail: Record<string, string[]> = {}
    players.forEach((p, i) => {
      avail[p.id] = i < 4 ? ['Mon'] : i === 4 ? ['Mon', 'Tue'] : i < 9 ? ['Tue', 'Wed'] : ['Wed']
    })
    const week = makeWeek({ slots, availability: avail })
    for (let seed = 1; seed <= 5; seed++) {
      const { result } = run(players, week, {}, seed, 1)
      expect(result.benched).toEqual([])
      expect(result.groups.map((g) => g.slotId).sort()).toEqual(['Mon', 'Tue', 'Wed'])
    }
  })

  it('previews courts needed per day', () => {
    const slots = ['Mon', 'Tue', 'Wed'].map((d) => ({ id: d, label: d }))
    const players = range(13)
    const availability = Object.fromEntries(
      players.map((p, i) => [p.id, [i < 8 ? 'Mon' : i < 13 ? 'Tue' : 'Wed']]),
    )
    const week = makeWeek({ slots, availability })
    const preview = previewWeek(week, players, { allowAmericano: true, maxCourts: 2 })
    expect(preview.courts).toEqual({ Mon: 2, Tue: 1, Wed: 0 })
    expect(preview.sittingOut).toBe(0) // Tue's 5 play an americano
  })

  it('handles 29 players over Mon–Fri quickly (default max 2 courts a day)', () => {
    const players = range(29, (i) => ({
      skill: 1 + ((i * 7) % 13) / 2,
      gender: i % 3 === 0 ? 'female' : 'male',
      comfortableAsOnlyWoman: i % 2 === 0,
    }))
    const slots = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((d) => ({ id: d, label: `${d} 17:30` }))
    const week = allAvailable(makeWeek({ slots }), players)
    const data = makeData({ players, weeks: [week] })
    const ctx = buildScoringContext(data, week.date)
    const start = performance.now()
    const result = generateGroups({ week, players, ctx, settings: data.settings }, { seed: 1 })
    expect(performance.now() - start).toBeLessThan(3000)
    expect(result.groups).toHaveLength(7)
    expect(result.benched).toEqual([])
    expect(analyseGroups(result.groups, result.benched, ctx.players)).toEqual([])
  })
})
