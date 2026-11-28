import { describe, expect, it } from 'vitest'
import { makeWeek } from '@/test/fixtures'
import { costPerHead, formatMoney, outstandingDebts } from './costs'
import type { Group } from './types'

const group = (over: Partial<Group> = {}): Group => ({
  id: 'g',
  slotId: 'slot-1',
  format: 'doubles',
  playerIds: ['a', 'b', 'c', 'd'],
  bookerId: 'a',
  ...over,
})

describe('court costs', () => {
  it('splits the court between the group, rounding up to the penny', () => {
    expect(costPerHead(group(), { courtCost: 40 })).toBe(10)
    expect(
      costPerHead(group({ playerIds: ['a', 'b', 'c', 'd', 'e', 'f'] }), { courtCost: 40 }),
    ).toBe(6.67)
    expect(costPerHead(group(), { courtCost: 0 })).toBe(0)
    expect(formatMoney(6.5)).toBe('£6.50')
  })

  it('uses the price saved at confirmation over the current setting', () => {
    expect(costPerHead(group({ courtCost: 32 }), { courtCost: 40 })).toBe(8)
  })

  it('lists unpaid shares owed to the booker for confirmed weeks only', () => {
    const confirmed = makeWeek({
      id: 'w1',
      date: '2026-12-07',
      status: 'confirmed',
      groups: [group({ courtCost: 40, paidIds: ['b'] })],
    })
    const planning = makeWeek({ id: 'w2', date: '2026-12-14', groups: [group({ id: 'g2' })] })
    const debts = outstandingDebts([confirmed, planning], { courtCost: 40 })
    expect(debts.map((d) => d.playerId)).toEqual(['c', 'd'])
    expect(debts.every((d) => d.bookerId === 'a' && d.amount === 10)).toBe(true)
  })
})
