import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Badge, Button, Card, EmptyState, Field, Input, PageHeader } from '@/components/ui'
import { addDays, formatWeek, nextMonday } from '@/lib/dates'
import { useAppStore } from '@/store/appStore'
import { SlotListEditor } from './SlotListEditor'

export function WeeksPage() {
  const weeks = useAppStore((s) => s.weeks)
  const players = useAppStore((s) => s.players)
  const defaultSlots = useAppStore((s) => s.settings.defaultSlots)
  const createWeek = useAppStore((s) => s.createWeek)
  const navigate = useNavigate()

  const sorted = [...weeks].sort((a, b) => b.date.localeCompare(a.date))
  const latest = sorted[0]
  const suggestedDate =
    latest && latest.date >= nextMonday() ? addDays(latest.date, 7) : nextMonday()

  const [date, setDate] = useState(suggestedDate)
  const [slots, setSlots] = useState(defaultSlots.length ? defaultSlots : ['Session 1'])
  const clash = weeks.some((w) => w.date === date)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const labels = slots.map((s) => s.trim()).filter(Boolean)
    if (!labels.length || !date) return
    const id = createWeek(date, labels)
    navigate(`/weeks/${id}/availability`)
  }

  return (
    <>
      <PageHeader title="Weeks" subtitle="Collect availability, generate groups, record results." />
      {players.length === 0 && (
        <div className="mb-6">
          <EmptyState title="Start by adding your players">
            <Link to="/players" className="font-medium text-brand-700 underline">
              Add players
            </Link>{' '}
            or{' '}
            <Link to="/settings" className="font-medium text-brand-700 underline">
              load the sample squad
            </Link>
            .
          </EmptyState>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Plan a new week" className="lg:order-2">
          <form onSubmit={submit} className="space-y-4">
            <Field
              label="Week commencing"
              hint={clash ? 'You already have a week on this date.' : undefined}
            >
              <Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <div>
              <span className="mb-1 block text-sm font-medium text-slate-700">Sessions</span>
              <SlotListEditor labels={slots} onChange={setSlots} />
              <p className="mt-1 text-xs text-slate-500">
                Players play once a week unless their "Games per week" says more. Change the default
                sessions in Settings.
              </p>
            </div>
            <Button type="submit" className="w-full">
              Create week
            </Button>
          </form>
        </Card>
        <div className="space-y-3 lg:col-span-2">
          {sorted.length === 0 ? (
            <EmptyState title="No weeks planned yet">
              Create your first week to get going.
            </EmptyState>
          ) : (
            sorted.map((w) => {
              const available = Object.values(w.availability).filter((s) => s.length).length
              return (
                <Link
                  key={w.id}
                  to={`/weeks/${w.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm transition hover:border-brand-500 hover:shadow"
                >
                  <div>
                    <div className="font-semibold">{formatWeek(w.date)}</div>
                    <div className="text-sm text-slate-500">
                      {w.slots.map((s) => s.label).join(' · ')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Badge>{available} available</Badge>
                    {w.groups.length > 0 && <Badge tone="violet">{w.groups.length} groups</Badge>}
                    {w.status === 'confirmed' ? (
                      <Badge tone="green">Confirmed</Badge>
                    ) : (
                      <Badge tone="amber">Planning</Badge>
                    )}
                  </div>
                </Link>
              )
            })
          )}
        </div>
      </div>
    </>
  )
}
