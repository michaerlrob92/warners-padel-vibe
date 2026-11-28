import { describe, expect, it } from 'vitest'
import { makePlayer } from '@/test/fixtures'
import { parseAvailabilityReplies } from './availabilityImport'

const players = [
  makePlayer({ id: 'sam', name: 'Sam Smith' }),
  makePlayer({ id: 'sara', name: 'Sara Jones' }),
  makePlayer({ id: 'sam2', name: 'Sam Patel' }),
  makePlayer({ id: 'priya', name: 'Priya Shah' }),
  makePlayer({ id: 'zoe', name: 'Zoë O’Neill' }),
]
const slots = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((d) => ({ id: d, label: `${d} 17:30` }))
const parse = (text: string) => parseAvailabilityReplies(text, players, slots)

describe('parseAvailabilityReplies', () => {
  it('reads names and days in loose formats', () => {
    const [a, b, c] = parse('Sam Smith: Mon, Thu\nsara - monday & weds\nPriya Shah Tuesday')
    expect(a).toMatchObject({ playerId: 'sam', slotIds: ['Mon', 'Thu'] })
    expect(b).toMatchObject({ playerId: 'sara', slotIds: ['Mon', 'Wed'] })
    expect(c).toMatchObject({ playerId: 'priya', slotIds: ['Tue'] })
  })

  it('handles any day, except, not available and games wanted', () => {
    const [a, b, c, d] = parse(
      'Priya: any day except Fri\nSara Jones: cant make it\nSam Smith mon wed x2\nPriya Shah: any day not thursday',
    )
    expect(a!.issue).toBe('Replaced by a later reply')
    expect(b).toMatchObject({ playerId: 'sara', slotIds: [], issue: undefined })
    expect(c).toMatchObject({ playerId: 'sam', slotIds: ['Mon', 'Wed'], games: 2 })
    expect(d).toMatchObject({ playerId: 'priya', slotIds: ['Mon', 'Tue', 'Wed', 'Fri'] })
  })

  it('needs the full name when a first name is shared, and ignores accents', () => {
    const [a, b, c] = parse('Sam: Mon\nSam Patel: Fri\nzoe oneill: tue')
    expect(a).toMatchObject({ issue: 'No matching player' })
    expect(b).toMatchObject({ playerId: 'sam2', slotIds: ['Fri'] })
    expect(c).toMatchObject({ playerId: 'zoe', slotIds: ['Tue'] })
  })

  it('reads a Forms / spreadsheet export and skips the header row', () => {
    const rows = parse('Name,Which days?\nSam Smith,Monday;Thursday\nPriya Shah,Friday')
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ playerId: 'sam', slotIds: ['Mon', 'Thu'] })
  })

  it('flags replies with no usable days', () => {
    const [a, b] = parse('Sara Jones: Saturday\nPriya Shah: maybe')
    expect(a!.issue).toBe('Those days aren’t sessions this week')
    expect(b!.issue).toBe('No days found')
  })
})
