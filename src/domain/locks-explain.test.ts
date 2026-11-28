import { describe, expect, it } from 'vitest'
import { allAvailable, makeData, makePlayer, makeWeek, testId } from '@/test/fixtures'
import { groupToIcs } from '@/lib/ics'
import { buildScoringContext } from './context'
import { explainGroup } from './explain'
import { generateGroups, previewWeek, rulesFrom } from './generator'
import type { Group, Player, Week } from './types'

const slots = ['Mon', 'Tue'].map((d) => ({ id: d, label: `${d} 17:30` }))
const range = (n: number, f: (i: number) => Partial<Player> = () => ({})) =>
  Array.from({ length: n }, (_, i) => makePlayer({ name: `P${i} X`, ...f(i) }))

function gen(players: Player[], week: Week, seed = 1) {
  const data = makeData({ players, weeks: [week] })
  data.settings = { ...data.settings, maxCourtsPerDay: 2 }
  const ctx = buildScoringContext(data, week.date)
  return {
    ctx,
    data,
    result: generateGroups(
      { week, players, ctx, settings: data.settings },
      { seed, createId: testId, restarts: 4, iterations: 1500 },
    ),
  }
}

describe('locked groups', () => {
  it('keep their players and court when regenerating; everyone else fills the rest', () => {
    const players = range(12, (i) => ({ skill: 1 + (i % 6) }))
    const lockedGroup: Group = {
      id: 'locked',
      slotId: 'Mon',
      format: 'doubles',
      playerIds: players.slice(0, 4).map((p) => p.id),
      locked: true,
    }
    const week = allAvailable(makeWeek({ slots, groups: [lockedGroup] }), players)
    for (let seed = 1; seed <= 4; seed++) {
      const { result } = gen(players, week, seed)
      expect(result.groups.find((g) => g.id === 'locked')).toEqual(lockedGroup)
      // Max 2 courts a day: only one more group can go on Monday.
      expect(result.groups.filter((g) => g.slotId === 'Mon')).toHaveLength(2)
      // Locked players aren't placed again (they want one game each).
      const others = result.groups.filter((g) => g.id !== 'locked').flatMap((g) => g.playerIds)
      for (const p of players.slice(0, 4)) expect(others).not.toContain(p.id)
      expect(result.benched).toEqual([])
    }
  })

  it('count towards the courts shown in the preview', () => {
    const players = range(8)
    const lockedGroup: Group = {
      id: 'l',
      slotId: 'Tue',
      format: 'doubles',
      playerIds: players.slice(0, 4).map((p) => p.id),
      locked: true,
    }
    const week = allAvailable(makeWeek({ slots, groups: [lockedGroup] }), players)
    const data = makeData({ players })
    const preview = previewWeek(week, players, rulesFrom(data.settings, week))
    expect(preview.courts.Tue! + preview.courts.Mon!).toBe(2)
    expect(preview.courts.Tue).toBeGreaterThanOrEqual(1)
  })
})

describe('explainGroup', () => {
  it('describes levels, beginners, favours and likes/avoids', () => {
    const [a, b, c, d] = [
      makePlayer({ id: 'a', name: 'Ann A', skill: 1 }),
      makePlayer({ id: 'b', name: 'Bob B', skill: 3, prefers: ['c'] }),
      makePlayer({ id: 'c', name: 'Cat C', skill: 3, avoids: ['d'] }),
      makePlayer({ id: 'd', name: 'Dan D', skill: 3, favours: 'americano' }),
    ] as Player[]
    const ctx = buildScoringContext(makeData({ players: [a!, b!, c!, d!] }))
    const group: Group = {
      id: 'g',
      slotId: 'Mon',
      format: 'doubles',
      playerIds: ['a', 'b', 'c', 'd'],
    }
    const texts = explainGroup(group, ctx).map((r) => `${r.tone}: ${r.text}`)
    expect(texts).toContain('warn: Wide level spread (2.0)')
    expect(texts).toContain('good: 6 of 6 pairings are new')
    expect(texts).toContain('good: Ann (beginner) with Bob & Cat')
    expect(texts).toContain('warn: Dan favours the americano but is in a 4')
    expect(texts).toContain('good: Bob & Cat like playing together')
    expect(texts).toContain('warn: Cat & Dan would rather not be together')
  })
})

describe('calendar invite', () => {
  it('creates an event at the session time with the players', () => {
    const players = range(4)
    const map = new Map(players.map((p) => [p.id, p]))
    const group: Group = {
      id: 'g1',
      slotId: 'Tue',
      format: 'doubles',
      playerIds: players.map((p) => p.id),
      bookerId: players[0]!.id,
    }
    const week = makeWeek({ date: '2026-12-07', slots, groups: [group] })
    const ics = groupToIcs(week, group, map)
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('DTSTART:20261208T173000')
    expect(ics).toContain('DTEND:20261208T190000')
    expect(ics).toContain('Booking the court: P0 X')
    expect(ics.split('\r\n').length).toBeGreaterThan(8)
  })
})
