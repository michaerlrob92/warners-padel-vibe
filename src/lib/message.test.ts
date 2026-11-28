import { describe, expect, it } from 'vitest'
import { makePlayer, makeWeek } from '@/test/fixtures'
import {
  availabilityRequestMessage,
  groupToMessage,
  slotDate,
  slotHeading,
  weekToMessage,
} from './message'

const players = new Map(
  [
    ['a', 'Alex Carter'],
    ['b', 'Ben Okafor'],
    ['c', 'Cara Lee'],
    ['d', 'Dan Murphy'],
  ].map(([id, name]) => [id!, makePlayer({ id, name })]),
)

const week = makeWeek({
  date: '2026-11-30', // a Monday
  slots: [
    { id: 'mon', label: 'Mon 17:30' },
    { id: 'thu', label: 'Thu 17:30' },
  ],
  groups: [
    {
      id: 'g1',
      slotId: 'thu',
      format: 'doubles',
      playerIds: ['a', 'b', 'c', 'd'],
      teams: [
        ['a', 'd'],
        ['b', 'c'],
      ],
      bookerId: 'b',
    },
  ],
})

describe('slot dates', () => {
  it('works out the date from the weekday in the label', () => {
    expect(slotDate(week, week.slots[1]!)).toBe('2026-12-03')
    expect(slotHeading(week, week.slots[1]!)).toBe('Thu 3 Dec, 17:30')
    expect(slotDate(week, { id: 'x', label: 'Evening' })).toBeNull()
  })
})

describe('groupToMessage', () => {
  it('names the day, players, booker and starting teams', () => {
    const msg = groupToMessage(week, week.groups[0]!, players)
    expect(msg).toContain('Thu 3 Dec, 17:30')
    expect(msg).toContain('Alex Carter, Ben Okafor, Cara Lee, Dan Murphy')
    expect(msg).toContain('📞 Ben Okafor, please book a court for Thu 3 Dec, 17:30')
    expect(msg).toContain(
      'Teams: Alex & Dan vs Ben & Cara (same pairs all session, best of 3 sets)',
    )
  })
})

describe('availabilityRequestMessage', () => {
  it('lists the days with dates and the common time', () => {
    const msg = availabilityRequestMessage(week)
    expect(msg).toContain('Which days can you play (all at 17:30)?')
    expect(msg).toContain('Mon 30 · Thu 3')
  })
})

describe('weekToMessage', () => {
  it('lists the booker for each court', () => {
    expect(weekToMessage(week, players)).toContain('📞 Booking: Ben Okafor')
  })
})
