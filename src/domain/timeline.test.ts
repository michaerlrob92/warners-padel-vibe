import { describe, expect, it } from 'vitest'
import { makePlayer, makeWeek } from '@/test/fixtures'
import { ratingTimeline } from './rating'
import { partnerRecords } from './stats'
import type { Match } from './types'

const players = ['a', 'b', 'c', 'd'].map((id) => makePlayer({ id, skill: 4 }))
const weeks = [
  makeWeek({ id: 'w1', date: '2026-01-05' }),
  makeWeek({ id: 'w2', date: '2026-01-12' }),
  makeWeek({ id: 'w3', date: '2026-01-19' }),
]
const m = (id: string, weekId: string, over: Partial<Match> = {}): Match => ({
  id,
  weekId,
  groupId: 'g',
  teamA: ['a', 'b'],
  teamB: ['c', 'd'],
  winner: 'A',
  recordedAt: '2026-01-01T00:00:00Z',
  ...over,
})

describe('ratingTimeline', () => {
  it('has a point per week the player had results, rising with wins', () => {
    const matches = [m('1', 'w1'), m('2', 'w3')]
    const points = ratingTimeline('a', players, matches, weeks, 0.2)
    expect(points.map((p) => p.weekId)).toEqual(['w1', 'w3'])
    expect(points[0]!.rating).toBeGreaterThan(4)
    expect(points[1]!.rating).toBeGreaterThan(points[0]!.rating)
  })
})

describe('partnerRecords', () => {
  it('tallies results with each partner', () => {
    const matches = [
      m('1', 'w1'),
      m('2', 'w2', { winner: 'B' }),
      m('3', 'w3', { teamA: ['a', 'c'], teamB: ['b', 'd'], winner: 'draw' }),
    ]
    expect(partnerRecords('a', matches)).toEqual([
      { partnerId: 'b', played: 2, wins: 1, losses: 1, draws: 0 },
      { partnerId: 'c', played: 1, wins: 0, losses: 0, draws: 1 },
    ])
  })
})
