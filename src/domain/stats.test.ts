import { describe, expect, it } from 'vitest'
import { makePlayer, makeWeek } from '@/test/fixtures'
import { matchHistory, standings } from './stats'
import type { Match } from './types'

const match = (over: Partial<Match>): Match => ({
  id: over.id ?? 'm',
  weekId: 'w1',
  groupId: 'g',
  teamA: ['a', 'b'],
  teamB: ['c', 'd'],
  winner: 'A',
  recordedAt: '2026-01-05T20:00:00Z',
  ...over,
})

describe('standings', () => {
  it('counts wins, losses and games for each player', () => {
    const players = ['a', 'b', 'c', 'd', 'e'].map((id) => makePlayer({ id }))
    const rows = standings(players, [
      match({ id: 'm1', scoreA: 6, scoreB: 3 }),
      match({ id: 'm2', winner: 'B', scoreA: 4, scoreB: 6 }),
      match({ id: 'm3', teamA: ['a', 'c'], teamB: ['b', 'd'] }),
    ])
    const a = rows.find((r) => r.playerId === 'a')!
    expect(a).toMatchObject({ played: 3, wins: 2, losses: 1, gamesFor: 10, gamesAgainst: 9 })
    expect(a.winRate).toBeCloseTo(2 / 3)
    const e = rows.find((r) => r.playerId === 'e')!
    expect(e).toMatchObject({ played: 0, winRate: null })
  })
})

describe('matchHistory', () => {
  it('sorts newest first and filters by player', () => {
    const w1 = makeWeek({ id: 'w1', date: '2026-01-05' })
    const w2 = makeWeek({ id: 'w2', date: '2026-01-12' })
    const ms = [
      match({ id: 'old', weekId: 'w1' }),
      match({ id: 'new', weekId: 'w2', teamA: ['a', 'e'], teamB: ['f', 'g'] }),
    ]
    expect(matchHistory(ms, [w1, w2]).map((e) => e.match.id)).toEqual(['new', 'old'])
    expect(matchHistory(ms, [w1, w2], 'c').map((e) => e.match.id)).toEqual(['old'])
  })
})
