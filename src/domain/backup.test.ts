import { describe, expect, it } from 'vitest'
import { makeData, makeWeek } from '@/test/fixtures'
import { needsBackupReminder } from './backup'

const now = new Date('2026-12-20T12:00:00Z')
const withWeek = (settings: object = {}) => {
  const d = makeData({ weeks: [makeWeek()] })
  return { ...d, settings: { ...d.settings, ...settings } }
}

describe('needsBackupReminder', () => {
  it('stays quiet until there is a week worth losing', () => {
    expect(needsBackupReminder(makeData(), now)).toBe(false)
    expect(needsBackupReminder(withWeek(), now)).toBe(true)
  })

  it('reminds after 14 days, unless snoozed', () => {
    expect(needsBackupReminder(withWeek({ lastBackupAt: '2026-12-10T12:00:00Z' }), now)).toBe(false)
    expect(needsBackupReminder(withWeek({ lastBackupAt: '2026-12-01T12:00:00Z' }), now)).toBe(true)
    expect(
      needsBackupReminder(
        withWeek({
          lastBackupAt: '2026-12-01T12:00:00Z',
          backupSnoozedUntil: '2026-12-25T00:00:00Z',
        }),
        now,
      ),
    ).toBe(false)
  })
})
