import type { Group, Settings, Week } from './types'

/** Court cost for a group: the price saved when the week was confirmed, else today's setting. */
export function groupCourtCost(group: Group, settings: Pick<Settings, 'courtCost'>): number {
  return group.courtCost ?? settings.courtCost
}

/**
 * Each player's share of the court, in pounds. Rounded up to the penny so the
 * booker is never short (e.g. £40 between 6 = £6.67 each).
 */
export function costPerHead(group: Group, settings: Pick<Settings, 'courtCost'>): number {
  const cost = groupCourtCost(group, settings)
  if (cost <= 0 || !group.playerIds.length) return 0
  return Math.ceil((cost * 100) / group.playerIds.length) / 100
}

export function formatMoney(amount: number): string {
  return `£${amount.toFixed(2)}`
}

export interface Debt {
  weekId: string
  date: string
  groupId: string
  playerId: string
  /** Who they owe: the group's booker. */
  bookerId: string
  amount: number
}

/** Unpaid shares from confirmed weeks: everyone except the booker owes the booker. */
export function outstandingDebts(
  weeks: readonly Week[],
  settings: Pick<Settings, 'courtCost'>,
): Debt[] {
  const debts: Debt[] = []
  for (const w of weeks) {
    if (w.status !== 'confirmed') continue
    for (const g of w.groups) {
      const amount = costPerHead(g, settings)
      if (!amount || !g.bookerId) continue
      for (const id of g.playerIds) {
        if (id === g.bookerId || g.paidIds?.includes(id)) continue
        debts.push({
          weekId: w.id,
          date: w.date,
          groupId: g.id,
          playerId: id,
          bookerId: g.bookerId,
          amount,
        })
      }
    }
  }
  return debts.sort((a, b) => a.date.localeCompare(b.date))
}
