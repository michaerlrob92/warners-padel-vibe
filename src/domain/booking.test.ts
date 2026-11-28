import { describe, expect, it } from 'vitest'
import { allAvailable, makeData, makePlayer, makeWeek } from '@/test/fixtures'
import { chooseBooker } from './booking'
import { buildScoringContext } from './context'
import { swapPlayers } from './edit'
import type { Group, Player } from './types'

const group = (id: string, playerIds: string[], bookerId?: string): Group => ({
  id,
  slotId: 'slot-1',
  format: 'doubles',
  playerIds,
  bookerId,
})

describe('chooseBooker', () => {
  const players: Player[] = [
    makePlayer({ id: 'new', name: 'Newbie', skill: 1 }),
    makePlayer({ id: 'mid', name: 'Mid', skill: 3 }),
    makePlayer({ id: 'pro', name: 'Pro', skill: 6 }),
    makePlayer({ id: 'low', name: 'Low', skill: 2 }),
  ]
  const ids = players.map((p) => p.id)

  it('picks an experienced player, highest level first when nobody has booked', () => {
    const ctx = buildScoringContext(makeData({ players }))
    expect(chooseBooker(ids, ctx)).toBe('pro')
  })

  it('takes turns: whoever has booked least goes next', () => {
    const past = makeWeek({
      id: 'past',
      date: '2026-05-25',
      status: 'confirmed',
      groups: [group('g', ids, 'pro')],
    })
    const ctx = buildScoringContext(makeData({ players, weeks: [past] }), '2026-06-01')
    expect(chooseBooker(ids, ctx)).toBe('mid')
  })

  it('falls back to anyone if nobody is experienced', () => {
    const ctx = buildScoringContext(makeData({ players }))
    expect(['new', 'low']).toContain(chooseBooker(['new', 'low'], ctx))
  })
})

describe('swapPlayers booker', () => {
  it('keeps the booker if they stay, and picks a new one if they leave', () => {
    const players = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) =>
      makePlayer({ id, name: id, skill: 4 }),
    )
    const week = allAvailable(
      makeWeek({
        groups: [group('g1', ['a', 'b', 'c', 'd'], 'a'), group('g2', ['e', 'f', 'g', 'h'], 'e')],
      }),
      players,
    )
    const ctx = buildScoringContext(makeData({ players, weeks: [week] }))
    const after = swapPlayers(
      week,
      { playerId: 'b', groupId: 'g1' },
      { playerId: 'e', groupId: 'g2' },
      ctx,
    )
    expect(after.groups[0]!.bookerId).toBe('a') // a stayed
    expect(after.groups[1]!.bookerId).not.toBe('e') // e moved away
    expect(after.groups[1]!.playerIds).toContain(after.groups[1]!.bookerId)
  })
})
