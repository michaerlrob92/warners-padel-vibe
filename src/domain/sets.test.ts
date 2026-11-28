import { describe, expect, it } from 'vitest'
import { makeData, makePlayer, makeWeek } from '@/test/fixtures'
import { DATA_VERSION } from './constants'
import { buildHistory } from './history'
import { computeRatings } from './rating'
import { parseAppData } from './schema'
import { formatScore, summariseSets, validateSets } from './sets'
import { standings } from './stats'
import type { Match } from './types'

describe('summariseSets', () => {
  it('2–0: winner by sets, no third set needed', () => {
    expect(
      summariseSets([
        [6, 3],
        [6, 4],
      ]),
    ).toEqual({ setsA: 2, setsB: 0, gamesA: 12, gamesB: 7, winner: 'A' })
  })

  it('2–1 after a third set', () => {
    expect(
      summariseSets([
        [6, 3],
        [4, 6],
        [5, 7],
      ]).winner,
    ).toBe('B')
  })

  it('1–1 with no third set: most games wins, level games is a draw', () => {
    expect(
      summariseSets([
        [6, 2],
        [4, 6],
      ]).winner,
    ).toBe('A')
    expect(
      summariseSets([
        [6, 4],
        [4, 6],
      ]).winner,
    ).toBe('draw')
  })
})

describe('validateSets', () => {
  it('rejects level sets and an unnecessary third set', () => {
    expect(validateSets([[6, 6]])).toMatch(/needs a winner/)
    expect(
      validateSets([
        [6, 3],
        [6, 4],
        [6, 1],
      ]),
    ).toMatch(/one set all/)
    expect(
      validateSets([
        [6, 3],
        [4, 6],
        [7, 6],
      ]),
    ).toBeNull()
  })
})

describe('formatScore', () => {
  it("shows sets from the winner's side", () => {
    const base = { scoreA: undefined, scoreB: undefined }
    expect(
      formatScore({
        ...base,
        winner: 'B',
        sets: [
          [3, 6],
          [6, 4],
          [5, 7],
        ],
      }),
    ).toBe('6–3, 4–6, 7–5')
  })
})

describe('draws', () => {
  const players = ['a', 'b', 'c', 'd'].map((id) => makePlayer({ id, skill: 4 }))
  const week = makeWeek({ id: 'w', date: '2026-01-05', status: 'confirmed' })
  const draw: Match = {
    id: 'm',
    weekId: 'w',
    groupId: 'g',
    teamA: ['a', 'b'],
    teamB: ['c', 'd'],
    sets: [
      [6, 4],
      [4, 6],
    ],
    scoreA: 10,
    scoreB: 10,
    winner: 'draw',
    recordedAt: '2026-01-05T20:00:00Z',
  }

  it('leave equal ratings unchanged and count as half a win', () => {
    const r = computeRatings(players, [draw], [week], 0.2)
    expect(r.get('a')).toBeCloseTo(4)
    expect(r.get('c')).toBeCloseTo(4)
    const a = standings(players, [draw]).find((s) => s.playerId === 'a')!
    expect(a).toMatchObject({ played: 1, wins: 0, losses: 0, draws: 1, winRate: 0.5 })
  })

  it("don't count towards head-to-head records", () => {
    const h = buildHistory([week], [draw], { decay: 0.7 })
    expect(h.headToHead('a', 'c')).toEqual({ wins: 0, losses: 0 })
  })
})

describe('saved data upgrade', () => {
  it.each([1, 2])('accepts version %i data and upgrades it', (version) => {
    expect(parseAppData({ ...makeData(), version }).version).toBe(DATA_VERSION)
  })
})
