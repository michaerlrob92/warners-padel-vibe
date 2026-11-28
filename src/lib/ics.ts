import { slotDate } from './message'
import type { Group, Player, Week } from '@/domain/types'

/** How long a session lasts in the calendar invite. */
export const SESSION_MINUTES = 90

const pad = (n: number) => String(n).padStart(2, '0')

/** Escape text for an iCalendar property value. */
function esc(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')
}

/** "20261207T173000": local ("floating") time, so it shows at 17:30 wherever it's opened. */
function local(date: string, hh: number, mm: number): string {
  return `${date.replace(/-/g, '')}T${pad(hh)}${pad(mm)}00`
}

function utcStamp(d = new Date()): string {
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
}

/** One VEVENT for a group, or null if its session has no weekday/date. */
function groupEvent(week: Week, group: Group, players: ReadonlyMap<string, Player>, index: number) {
  const slot = week.slots.find((s) => s.id === group.slotId)
  const date = slot && slotDate(week, slot)
  if (!slot || !date) return null
  const [, h = '17', m = '30'] = slot.label.match(/(\d{1,2})[:.](\d{2})/) ?? []
  const start = Number(h) * 60 + Number(m)
  const end = start + SESSION_MINUTES
  const name = (id: string) => players.get(id)?.name ?? 'Unknown'
  const details = [
    `Players: ${group.playerIds.map(name).join(', ')}`,
    group.bookerId ? `Booking the court: ${name(group.bookerId)}` : '',
    group.teams
      ? `Teams: ${name(group.teams[0][0])} & ${name(group.teams[0][1])} vs ${name(group.teams[1][0])} & ${name(group.teams[1][1])}`
      : '',
    group.format === 'americano' ? `Americano (${group.playerIds.length} players)` : '',
  ].filter(Boolean)
  return [
    'BEGIN:VEVENT',
    `UID:${group.id}@warners-padel`,
    `DTSTAMP:${utcStamp()}`,
    `DTSTART:${local(date, Math.floor(start / 60), start % 60)}`,
    `DTEND:${local(date, Math.floor(end / 60) % 24, end % 60)}`,
    `SUMMARY:${esc(`🎾 Padel: Court ${index + 1}${group.format === 'americano' ? ' (Americano)' : ''}`)}`,
    `DESCRIPTION:${esc(details.join('\n'))}`,
    'END:VEVENT',
  ].join('\r\n')
}

function calendar(events: (string | null)[]): string {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Warners Padel//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...events.filter((e): e is string => !!e),
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}

/** Calendar file (.ics) for one group: open it to add the game to Outlook/Google/Apple Calendar. */
export function groupToIcs(week: Week, group: Group, players: ReadonlyMap<string, Player>): string {
  const index = week.groups.filter((g) => g.slotId === group.slotId).indexOf(group)
  return calendar([groupEvent(week, group, players, index)])
}

/** Calendar file with every group in the week. */
export function weekToIcs(week: Week, players: ReadonlyMap<string, Player>): string {
  return calendar(
    week.groups.map((g) =>
      groupEvent(week, g, players, week.groups.filter((x) => x.slotId === g.slotId).indexOf(g)),
    ),
  )
}
