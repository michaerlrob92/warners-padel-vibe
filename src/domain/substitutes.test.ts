import { describe, expect, it } from 'vitest'
import { makeData, makePlayer, makeWeek } from '@/test/fixtures'
import { buildScoringContext } from './context'
import { replacePlayer } from './edit'
import { suggestSubstitutes } from './substitutes'
import type { Group } from './types'

const slots = [
  { id: 'mon', label: 'Mon 17:30' },
  { id: 'tue', label: 'Tue 17:30' },
]
const g = (id: string, slotId: string, playerIds: string[], bookerId?: string): Group => ({
  id,
  slotId,
  format: 'doubles',
  playerIds,
  bookerId,
})

describe('suggestSubstitutes', () => {
  // Group on Monday: a b c d (level 4). Candidates: e (sitting out, level 4), f (free, level 4),
  // h (free, level 1: poor fit), t (plays Tuesday already, level 4), x (can't make Monday).
  const players = [
    ...['a', 'b', 'c', 'd', 'e', 'f', 't', 'x'].map((id) => makePlayer({ id, name: id, skill: 4 })),
    makePlayer({ id: 'h', name: 'h', skill: 1 }),
  ]
  const week = makeWeek({
    slots,
    availability: {
      a: ['mon'],
      b: ['mon'],
      c: ['mon'],
      d: ['mon'],
      e: ['mon'],
      f: ['mon'],
      h: ['mon'],
      t: ['mon', 'tue'],
      x: ['tue'],
    },
    groups: [g('g1', 'mon', ['a', 'b', 'c', 'd'], 'a'), g('g2', 'tue', ['t', 'x', 'e2', 'e3'])],
    benched: ['e'],
  })
  const ctx = buildScoringContext(makeData({ players, weeks: [week] }))

  it('ranks people sitting out first, then free players, then people already playing', () => {
    const subs = suggestSubstitutes(week, 'g1', 'b', players, ctx).map((s) => s.playerId)
    expect(subs[0]).toBe('e')
    expect(subs.indexOf('f')).toBeLessThan(subs.indexOf('t'))
    expect(subs).not.toContain('x') // can't make Monday
    expect(subs).not.toContain('a') // already in this session
  })

  it('explains each suggestion', () => {
    const [first] = suggestSubstitutes(week, 'g1', 'b', players, ctx)
    expect(first!.reasons).toEqual(['Sitting out this week', 'Level 4.0'])
    const t = suggestSubstitutes(week, 'g1', 'b', players, ctx).find((s) => s.playerId === 't')!
    expect(t.reasons[0]).toBe('Already plays Tue 17:30')
  })

  it('replaces the dropout, keeps the booker, and stops them being re-added', () => {
    const after = replacePlayer(week, 'g1', 'b', 'e', ctx)
    const group = after.groups[0]!
    expect(group.playerIds).toContain('e')
    expect(group.playerIds).not.toContain('b')
    expect(group.bookerId).toBe('a')
    expect(after.benched).not.toContain('e')
    expect(after.availability.b).toEqual([])
  })

  it("keeps the group's lock, saved price and payments", () => {
    const marked: typeof week = {
      ...week,
      groups: week.groups.map((x) =>
        x.id === 'g1' ? { ...x, locked: true, courtCost: 40, paidIds: ['b', 'c'] } : x,
      ),
    }
    const g1 = replacePlayer(marked, 'g1', 'b', 'e', ctx).groups[0]!
    expect(g1).toMatchObject({ locked: true, courtCost: 40, paidIds: ['c'] })
  })

  it('picks a new booker if the booker drops out, and can play one short', () => {
    const after = replacePlayer(week, 'g1', 'a', null, ctx)
    expect(after.groups[0]!.playerIds).toHaveLength(3)
    expect(after.groups[0]!.bookerId).not.toBe('a')
  })
})
