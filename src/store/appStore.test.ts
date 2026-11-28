import { beforeEach, describe, expect, it } from 'vitest'
import { useAppStore } from './appStore'

const store = () => useAppStore.getState()

describe('appStore', () => {
  beforeEach(() => store().resetAll())

  it('runs the weekly flow: players -> availability -> generate -> confirm -> results', () => {
    store().loadSample()
    store().updateSettings({ maxCourtsPerDay: 3 })
    const players = store().players
    expect(players).toHaveLength(29)

    const weekId = store().createWeek('2026-12-07', ['Mon 17:30'])
    const week = store().weeks.find((w) => w.id === weekId)!
    for (const p of players.slice(0, 14)) store().setAvailability(weekId, p.id, [week.slots[0]!.id])

    store().generate(weekId, 3)
    const generated = store().weeks.find((w) => w.id === weekId)!
    expect(generated.groups.map((g) => g.playerIds.length).sort()).toEqual([4, 4, 6])
    expect(generated.benched).toEqual([])

    store().confirmWeek(weekId)
    const g = generated.groups[0]!
    store().addMatch({
      weekId,
      groupId: g.id,
      teamA: g.teams![0],
      teamB: g.teams![1],
      winner: 'A',
      scoreA: 6,
      scoreB: 3,
    })
    expect(store().matches).toHaveLength(1)

    // Players with history can't be deleted.
    expect(store().deletePlayer(g.playerIds[0]!)).toBe(false)
    // Confirmed weeks can't be regenerated.
    store().generate(weekId, 99)
    const after = store().weeks.find((w) => w.id === weekId)!.groups
    expect(after.map((g) => g.playerIds)).toEqual(generated.groups.map((g) => g.playerIds))
  })

  it('swaps players between groups and rebuilds teams', () => {
    store().loadSample()
    store().updateSettings({ maxCourtsPerDay: 3 })
    const weekId = store().createWeek('2026-12-07', ['Tue'])
    const slot = store().weeks[0]!.slots[0]!.id
    for (const p of store().players.slice(0, 8)) store().setAvailability(weekId, p.id, [slot])
    store().generate(weekId, 1)
    const [g1, g2] = store().weeks[0]!.groups
    const a = g1!.playerIds[0]!
    const b = g2!.playerIds[0]!
    store().swap(weekId, { playerId: a, groupId: g1!.id }, { playerId: b, groupId: g2!.id })
    const [n1, n2] = store().weeks[0]!.groups
    expect(n1!.playerIds).toContain(b)
    expect(n2!.playerIds).toContain(a)
    expect(n1!.teams!.flat()).toContain(b)
  })

  it('rejects invalid imports and keeps existing data', () => {
    store().loadSample()
    store().updateSettings({ maxCourtsPerDay: 3 })
    expect(() => store().importData({ version: 1, players: 'nope' })).toThrow()
    expect(store().players).toHaveLength(29)
  })
})
