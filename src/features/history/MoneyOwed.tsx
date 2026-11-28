import { Button, Card } from '@/components/ui'
import { formatMoney, outstandingDebts } from '@/domain/costs'
import { formatShort } from '@/lib/dates'
import { useAppStore } from '@/store/appStore'

/** Unpaid court shares from confirmed weeks, grouped by who's owed. Hidden when nothing's owed. */
export function MoneyOwed() {
  const weeks = useAppStore((s) => s.weeks)
  const players = useAppStore((s) => s.players)
  const settings = useAppStore((s) => s.settings)
  const togglePaid = useAppStore((s) => s.togglePaid)
  const debts = outstandingDebts(weeks, settings)
  if (!debts.length) return null

  const name = (id: string) => players.find((p) => p.id === id)?.name ?? 'Unknown'
  const byBooker = new Map<string, typeof debts>()
  for (const d of debts) byBooker.set(d.bookerId, [...(byBooker.get(d.bookerId) ?? []), d])
  const total = debts.reduce((s, d) => s + d.amount, 0)

  return (
    <Card
      title="Money owed"
      className="mb-6"
      actions={<span className="text-sm text-slate-600">{formatMoney(total)} outstanding</span>}
    >
      <div className="grid gap-4 md:grid-cols-2">
        {[...byBooker].map(([bookerId, list]) => (
          <section key={bookerId}>
            <h3 className="mb-1.5 text-sm font-semibold text-slate-700">
              Owed to {name(bookerId)} · {formatMoney(list.reduce((s, d) => s + d.amount, 0))}
            </h3>
            <ul className="space-y-1">
              {list.map((d) => (
                <li
                  key={`${d.groupId}-${d.playerId}`}
                  className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-sm"
                >
                  <span>
                    {name(d.playerId)}{' '}
                    <span className="text-slate-500">
                      {formatMoney(d.amount)} · {formatShort(d.date)}
                    </span>
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => togglePaid(d.weekId, d.groupId, d.playerId)}
                  >
                    Mark paid
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Card>
  )
}
