import { addDays, formatWeek, parseIsoDate } from './dates'
import type { Group, Player, Slot, Week } from '@/domain/types'

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']

/**
 * The calendar date of a session, if its label starts with a weekday
 * ("Mon 17:30" in the week of Mon 30 Nov -> 2026-11-30). Weeks start on Monday.
 */
export function slotDate(week: Week, slot: Slot): string | null {
  const day = WEEKDAYS.indexOf(slot.label.trim().slice(0, 3).toLowerCase())
  return day >= 0 ? addDays(week.date, day) : null
}

/** "Mon 30 Nov, 17:30" when the label has a weekday, else the label as written. */
export function slotHeading(week: Week, slot: Slot): string {
  const date = slotDate(week, slot)
  if (!date) return slot.label
  const time = slot.label.match(/\d{1,2}[:.]\d{2}/)?.[0]
  const day = parseIsoDate(date).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
  return time ? `${day}, ${time}` : day
}

/** "Court 2" (numbered within its session). */
export function courtLabel(week: Week, group: Group): string {
  const index = week.groups.filter((g) => g.slotId === group.slotId).indexOf(group)
  return `Court ${index + 1}`
}

/**
 * Message for one group, to paste into a group chat with just those players:
 * when, who, who's booking, and how they'll play.
 */
export function groupToMessage(
  week: Week,
  group: Group,
  players: ReadonlyMap<string, Player>,
  /** Each player's share of the court in £, if costs are tracked. */
  costPerHead = 0,
): string {
  const name = (id: string) => players.get(id)?.name ?? 'Unknown'
  const first = (id: string) => name(id).split(' ')[0]
  const slot = week.slots.find((s) => s.id === group.slotId)
  const when = slot ? slotHeading(week, slot) : formatWeek(week.date)
  const lines = [
    `🎾 Padel: ${when}`,
    '',
    `${group.format === 'americano' ? `Americano (${group.playerIds.length} players)` : 'Doubles'}: ${group.playerIds.map(name).join(', ')}`,
  ]
  if (group.bookerId) {
    lines.push(
      '',
      `📞 ${name(group.bookerId)}, please book a court${slot ? ` for ${when}` : ''} and confirm here once it's done 👍`,
    )
  }
  if (costPerHead > 0 && group.bookerId) {
    lines.push(`💷 £${costPerHead.toFixed(2)} each to ${name(group.bookerId)}`)
  }
  if (group.teams) {
    const [t1, t2] = group.teams
    lines.push(
      '',
      `Teams: ${first(t1[0])} & ${first(t1[1])} vs ${first(t2[0])} & ${first(t2[1])} (same pairs all session, best of 3 sets)`,
    )
  }
  if (group.rounds) {
    lines.push('', 'Rotation (4 play, the rest sit out that round):')
    group.rounds.forEach((r, i) => {
      const [t1, t2] = r.teams
      lines.push(
        `R${i + 1}: ${first(t1[0])} & ${first(t1[1])} vs ${first(t2[0])} & ${first(t2[1])} (sitting out: ${r.resting.map(first).join(', ')})`,
      )
    })
  }
  lines.push('', "Can't make it any more? Let us know ASAP so we can find a replacement.")
  return lines.join('\n')
}

/** Message asking everyone which days they can play, to post before the week. */
export function availabilityRequestMessage(week: Week): string {
  const timeOf = (s: Slot) => s.label.match(/\d{1,2}[:.]\d{2}/)?.[0]
  const times = [...new Set(week.slots.map(timeOf))]
  const sameTime = times.length === 1 && times[0] ? times[0] : null
  const days = week.slots.map((s) => {
    const date = slotDate(week, s)
    if (!date) return s.label
    const day = parseIsoDate(date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })
    return sameTime ? day : `${day} ${timeOf(s) ?? ''}`.trim()
  })
  return [
    `🎾 Padel: ${formatWeek(week.date)}`,
    `Which days can you play${sameTime ? ` (all at ${sameTime})` : ''}?`,
    days.join(' · '),
    '',
    'Reply with your name and days, e.g. "Sam Smith: Mon, Thu" or "any day except Fri".',
    'Up for playing twice? Add "x2".',
  ].join('\n')
}

/** Message for a group after a dropout: who's out, who's in, then the updated details. */
export function changeMessage(
  week: Week,
  group: Group,
  outId: string,
  inId: string | null,
  players: ReadonlyMap<string, Player>,
): string {
  const name = (id: string) => players.get(id)?.name ?? 'Unknown'
  const slot = week.slots.find((s) => s.id === group.slotId)
  const when = slot ? slotHeading(week, slot) : formatWeek(week.date)
  const headline = inId
    ? `🔄 Change for ${when}: ${name(outId)} can't make it, ${name(inId)} is in. Thanks ${name(inId).split(' ')[0]}!`
    : `🔄 Change for ${when}: ${name(outId)} can't make it. We're one short. Can anyone step in?`
  return [headline, '', groupToMessage(week, group, players)].join('\n')
}

/** Summary of a whole week's groups, ready to paste into Teams/WhatsApp/Slack. */
export function weekToMessage(week: Week, players: ReadonlyMap<string, Player>): string {
  const name = (id: string) => players.get(id)?.name ?? 'Unknown'
  const lines: string[] = [`🎾 Padel: ${formatWeek(week.date)}`]
  for (const slot of week.slots) {
    const groups = week.groups.filter((g) => g.slotId === slot.id)
    if (!groups.length) continue
    lines.push('', `📅 ${slotHeading(week, slot)}`)
    groups.forEach((g, i) => {
      const label = g.format === 'americano' ? `Court ${i + 1} (Americano)` : `Court ${i + 1}`
      lines.push(`${label}: ${g.playerIds.map(name).join(', ')}`)
      if (g.bookerId) lines.push(`   📞 Booking: ${name(g.bookerId)}`)
    })
  }
  if (week.benched.length) {
    lines.push('', `Sorry, sitting out this week: ${week.benched.map(name).join(', ')}`)
  }
  return lines.join('\n')
}
