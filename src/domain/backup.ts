import type { AppData } from './types'

/** Remind the organiser to export a backup after this many days. */
export const BACKUP_REMINDER_DAYS = 14

/**
 * Whether to nudge for a backup: there's something worth losing (at least one
 * week planned), the last backup is missing or older than 14 days, and the
 * reminder isn't snoozed.
 */
export function needsBackupReminder(data: AppData, now = new Date()): boolean {
  if (!data.weeks.length) return false
  const { lastBackupAt, backupSnoozedUntil } = data.settings
  if (backupSnoozedUntil && new Date(backupSnoozedUntil) > now) return false
  if (!lastBackupAt) return true
  const days = (now.getTime() - new Date(lastBackupAt).getTime()) / 86_400_000
  return days >= BACKUP_REMINDER_DAYS
}

/** Whole days since the last backup, or null if never. */
export function daysSinceBackup(data: AppData, now = new Date()): number | null {
  const at = data.settings.lastBackupAt
  return at ? Math.floor((now.getTime() - new Date(at).getTime()) / 86_400_000) : null
}
