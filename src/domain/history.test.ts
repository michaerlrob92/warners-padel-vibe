import { describe, expect, it } from 'vitest'
import { makeWeek } from '@/test/fixtures'
import { buildHistory } from './history'
import { computeRatings } from './rating'
import type { Match } from './types'
import { makePlayer } from '@/test/fixtures'

const g = (id: string, playerIds: string[]) => ({
  id,
  slotId: 'slot-1',
  format: 'doubles' as const,
  playerIds,
})

describe('buildHistory', () => {
  const w1 = makeWeek({
    id: 'w1',
    date: '2026-01-05',
    status: 'confirmed',
    groups: [g('g1', ['a', 'b', 'c', 'd'])],
    benched: ['e'],
  })
  const w2 = makeWeek({
    id: 'w2',
    date: '2026-01-12',
    status: 'confirmed',
    groups: [g('g2', ['a', 'b', 'e', 'f'])],
  })
  const draft = makeWeek({ id: 'w3', date: '2026-01-19', groups: [g('g3', ['a', 'c', 'x', 'y'])] })

  it('weights recent weeks more and ignores unconfirmed weeks', () => {
    const h = buildHistory([w1, w2, draft], [], { decay: 0.5 })
    expect(h.together('a', 'b')).toBeCloseTo(1.5) // 1 (w2) + 0.5 (w1)
    expect(h.together('a', 'c')).toBeCloseTo(0.5)
    expect(h.timesTogether('a', 'b')).toBe(2)
    expect(h.together('x', 'y')).toBe(0)
    expect(h.sitOuts('e')).toBeCloseTo(0.5)
  })

  it('respects beforeDate', () => {
    const h = buildHistory([w1, w2], [], { decay: 0.5, beforeDate: '2026-01-12' })
    expect(h.together('a', 'b')).toBeCloseTo(1)
    expect(h.together('e', 'f')).toBe(0)
  })

  it('tracks head-to-head and partnerships', () => {
    const m: Match = {
      id: 'm1',
      weekId: 'w1',
      groupId: 'g1',
      teamA: ['a', 'b'],
      teamB: ['c', 'd'],
      winner: 'A',
      recordedAt: '2026-01-05T20:00:00Z',
    }
    const h = buildHistory([w1], [m], { decay: 0.5 })
    expect(h.headToHead('a', 'c')).toEqual({ wins: 1, losses: 0 })
    expect(h.headToHead('c', 'a')).toEqual({ wins: 0, losses: 1 })
    expect(h.partnered('a', 'b')).toBeCloseTo(1)
    expect(h.partnered('a', 'c')).toBe(0)
  })
})

describe('computeRatings', () => {
  it('moves winners up and losers down, capped by drift', () => {
    const players = ['a', 'b', 'c', 'd'].map((id) => makePlayer({ id, skill: 4 }))
    const w = makeWeek({ id: 'w', date: '2026-01-05' })
    const matches: Match[] = Array.from({ length: 200 }, (_, i) => ({
      id: `m${i}`,
      weekId: 'w',
      groupId: 'g',
      teamA: ['a', 'b'],
      teamB: ['c', 'd'],
      winner: 'A',
      recordedAt: `2026-01-05T20:${String(i % 60).padStart(2, '0')}:00Z`,
    }))
    const once = computeRatings(players, matches.slice(0, 1), [w], 0.2)
    expect(once.get('a')).toBeGreaterThan(4)
    expect(once.get('c')).toBeLessThan(4)
    const many = computeRatings(players, matches, [w], 0.2)
    expect(many.get('a')).toBeLessThanOrEqual(5.5)
    expect(many.get('c')).toBeGreaterThanOrEqual(2.5)
    expect(computeRatings(players, matches, [w], 0).get('a')).toBe(4)
  })
})
