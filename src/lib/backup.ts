import { downloadFile } from './download'
import { toIsoDate } from './dates'
import type { AppData } from '@/domain/types'

/** Download all data as a JSON backup file. */
export function downloadBackup(data: AppData): void {
  downloadFile(
    `warners-padel-${toIsoDate(new Date())}.json`,
    JSON.stringify(data, null, 2),
    'application/json',
  )
}
