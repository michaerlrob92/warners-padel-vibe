import { Button } from '@/components/ui'
import { daysSinceBackup, needsBackupReminder } from '@/domain/backup'
import { useAppStore } from '@/store/appStore'
import { useAppData } from '@/store/hooks'

/** Banner nudging the organiser to export a backup (data only lives in this browser). */
export function BackupReminder() {
  const data = useAppData()
  const exportBackup = useAppStore((s) => s.exportBackup)
  const snooze = useAppStore((s) => s.snoozeBackupReminder)
  if (!needsBackupReminder(data)) return null
  const days = daysSinceBackup(data)
  return (
    <div className="border-b border-amber-200 bg-amber-50">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-2 text-sm text-amber-900">
        <span>
          💾{' '}
          {days === null ? "You haven't backed up yet." : `Your last backup was ${days} days ago.`}{' '}
          Everything is stored in this browser only, so keep a copy somewhere safe.
        </span>
        <span className="flex gap-2">
          <Button size="sm" onClick={exportBackup}>
            Download backup
          </Button>
          <Button size="sm" variant="ghost" onClick={() => snooze(7)}>
            Remind me next week
          </Button>
        </span>
      </div>
    </div>
  )
}
