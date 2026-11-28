import { describe, expect, it } from 'vitest'
import { allAvailable, makeData, makePlayer, makeWeek } from '@/test/fixtures'
import { buildScoringContext } from './context'
import { swapPlayers } from './edit'
import type { Group } from './types'

const group = (id: string, slotId: string, playerIds: string[]): Group => ({
  id,
  slotId,
  format: 'doubles',
  playerIds,
})

describe('swapPlayers with players who play more than once', () => {
  const players = 'abcdefghij'.split('').map((id) => makePlayer({ id, name: id }))
  const slots = [
    { id: 'mon', label: 'Mon' },
    { id: 'tue', label: 'Tue' },
  ]
  // "a" plays Monday (g1) and Tuesday (g3). g2 is a second Monday court.
  const week = allAvailable(
    makeWeek({
      slots,
      groups: [
        group('g1', 'mon', ['a', 'b', 'c', 'd']),
        group('g2', 'mon', ['e', 'f', 'g', 'h']),
        group('g3', 'tue', ['a', 'i', 'j', 'b']),
      ],
    }),
    players,
  )
  const ctx = buildScoringContext(makeData({ players, weeks: [week] }))

  it('swaps the chosen game only', () => {
    const after = swapPlayers(
      week,
      { playerId: 'a', groupId: 'g3' },
      { playerId: 'e', groupId: 'g2' },
      ctx,
    )
    // e can't join Tuesday's g3 while a joins Monday's g2: a already plays Monday in g1.
    expect(after).toBe(week)
  })

  it('allows a swap that keeps everyone to one game per session', () => {
    const after = swapPlayers(
      week,
      { playerId: 'c', groupId: 'g1' },
      { playerId: 'e', groupId: 'g2' },
      ctx,
    )
    expect(after.groups[0]!.playerIds).toContain('e')
    expect(after.groups[1]!.playerIds).toContain('c')
    // a's Tuesday game is untouched.
    expect(after.groups[2]!.playerIds).toContain('a')
  })
})
