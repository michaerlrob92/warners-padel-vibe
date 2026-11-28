import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { GenderMark } from '@/components/PlayerChip'
import { Alert, Button, Card, EmptyState, Input } from '@/components/ui'
import { MAX_GAMES_PER_WEEK } from '@/domain/constants'
import { eligibleOptions, gamesWanted, previewWeek, rulesFrom } from '@/domain/generator'
import { sessionCapacity } from '@/domain/sizing'
import type { Week } from '@/domain/types'
import { createId } from '@/lib/id'
import { useAppStore } from '@/store/appStore'
import { CollectAvailability } from './CollectAvailability'
import { useWeek } from './useWeek'

export function AvailabilityTab() {
  const week = useWeek()
  const navigate = useNavigate()
  const players = useAppStore((s) => s.players)
  const weeks = useAppStore((s) => s.weeks)
  const settings = useAppStore((s) => s.settings)
  const setAvailability = useAppStore((s) => s.setAvailability)
  const setGamesWanted = useAppStore((s) => s.setGamesWanted)
  const replaceAvailability = useAppStore((s) => s.replaceAvailability)
  const setSlots = useAppStore((s) => s.setSlots)
  const generate = useAppStore((s) => s.generate)
  const [query, setQuery] = useState('')
  const locked = week.status === 'confirmed'

  const active = players.filter((p) => p.active).sort((a, b) => a.name.localeCompare(b.name))
  const visible = active.filter((p) => p.name.toLowerCase().includes(query.toLowerCase()))
  const options = eligibleOptions(week, players)
  const availableCount = options.size
  const previous = [...weeks]
    .filter((w) => w.date < week.date)
    .sort((a, b) => b.date.localeCompare(a.date))[0]

  const toggle = (playerId: string, slotId: string, on: boolean) => {
    const current = week.availability[playerId] ?? []
    setAvailability(
      week.id,
      playerId,
      on ? [...new Set([...current, slotId])] : current.filter((s) => s !== slotId),
    )
  }

  const copyFrom = (prev: Week) => {
    const map = new Map<string, string>()
    prev.slots.forEach((s, i) => {
      const match = week.slots.find((x) => x.label === s.label) ?? week.slots[i]
      if (match) map.set(s.id, match.id)
    })
    const next: Record<string, string[]> = {}
    for (const [pid, slots] of Object.entries(prev.availability)) {
      const mapped = slots.map((s) => map.get(s)).filter((s): s is string => !!s)
      if (mapped.length) next[pid] = mapped
    }
    replaceAvailability(week.id, next)
  }

  const multi = week.slots.length > 1
  const perSlot = week.slots.map(
    (s) => [...options.values()].filter((opts) => opts.includes(s.id)).length,
  )
  const rules = rulesFrom(settings, week)
  const preview = previewWeek(week, players, rules)
  const totalCourts = Object.values(preview.courts).reduce((a, b) => a + b, 0)
  const capacityPerDay = sessionCapacity(rules.maxCourts, rules.allowAmericano)
  const fullDays = week.slots
    .filter((_, i) => perSlot[i]! > capacityPerDay)
    .map((s) => s.label)
    .join(', ')

  if (active.length === 0) {
    return (
      <EmptyState title="No active players">
        <Link to="/players" className="font-medium text-brand-700 underline">
          Add players
        </Link>{' '}
        first.
      </EmptyState>
    )
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <Card
          title="Who can play?"
          actions={
            !locked && (
              <>
                {previous && (
                  <Button variant="secondary" size="sm" onClick={() => copyFrom(previous)}>
                    Copy last week
                  </Button>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    replaceAvailability(
                      week.id,
                      Object.fromEntries(active.map((p) => [p.id, week.slots.map((s) => s.id)])),
                    )
                  }
                >
                  Everyone
                </Button>
                <Button variant="ghost" size="sm" onClick={() => replaceAvailability(week.id, {})}>
                  Clear
                </Button>
              </>
            )
          }
        >
          {locked && (
            <div className="mb-3">
              <Alert tone="brand">
                This week is confirmed. Reopen it on the Groups tab to edit.
              </Alert>
            </div>
          )}
          <Input
            className="mb-3 max-w-xs"
            type="search"
            placeholder="Search players"
            aria-label="Search players"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Player</th>
                  {week.slots.map((s) => (
                    <th key={s.id} className="px-2 py-2 text-center">
                      {multi ? s.label : 'Available'}
                    </th>
                  ))}
                  {multi && (
                    <th className="px-2 py-2 text-center" title="Games wanted this week">
                      Games
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((p) => {
                  const mine = week.availability[p.id] ?? []
                  return (
                    <tr key={p.id} className={mine.length ? 'bg-brand-50/60' : ''}>
                      <td className="py-1.5 pr-3">
                        {p.name} <GenderMark player={p} />
                      </td>
                      {week.slots.map((s) => (
                        <td key={s.id} className="px-2 py-1.5 text-center">
                          <input
                            type="checkbox"
                            className="size-5 accent-brand-700"
                            disabled={locked}
                            aria-label={`${p.name} available ${s.label}`}
                            checked={mine.includes(s.id)}
                            onChange={(e) => toggle(p.id, s.id, e.target.checked)}
                          />
                        </td>
                      ))}
                      {multi && (
                        <td className="px-2 py-1.5 text-center">
                          {mine.length >= 2 ? (
                            <select
                              className="rounded-md border border-slate-300 bg-white px-1.5 py-0.5 text-sm tabular-nums disabled:opacity-60"
                              aria-label={`Games for ${p.name} this week`}
                              disabled={locked}
                              value={gamesWanted(week, p, mine.length)}
                              onChange={(e) => {
                                const n = Number(e.target.value)
                                const usual = Math.min(p.gamesPerWeek, mine.length)
                                setGamesWanted(week.id, p.id, n === usual ? undefined : n)
                              }}
                            >
                              {Array.from(
                                { length: Math.min(MAX_GAMES_PER_WEEK, mine.length) },
                                (_, i) => i + 1,
                              ).map((n) => (
                                <option key={n} value={n}>
                                  {n}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-slate-400">{mine.length}</span>
                          )}
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
              <tfoot className="border-t border-slate-200 text-xs text-slate-600">
                <tr>
                  <td className="py-2 pr-3 font-medium">Can make it</td>
                  {perSlot.map((n, i) => (
                    <td key={week.slots[i]!.id} className="px-2 py-2 text-center tabular-nums">
                      {n}
                    </td>
                  ))}
                  {multi && <td />}
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-medium">Courts needed</td>
                  {week.slots.map((s) => {
                    const n = preview.courts[s.id] ?? 0
                    return (
                      <td
                        key={s.id}
                        className={
                          n > 0
                            ? 'px-2 py-2 text-center text-sm font-semibold tabular-nums text-brand-800'
                            : 'px-2 py-2 text-center tabular-nums text-slate-400'
                        }
                      >
                        {n}
                      </td>
                    )
                  })}
                  {multi && <td />}
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>
      </div>

      <div className="space-y-6">
        {!locked && <CollectAvailability week={week} />}
        <Card title="Summary">
          <p className="text-3xl font-bold tabular-nums">{availableCount}</p>
          <p className="text-sm text-slate-600">players available</p>
          {availableCount < 4 ? (
            <p className="mt-3 text-sm text-amber-700">
              At least 4 players are needed for a group.
            </p>
          ) : (
            <>
              <p className="mt-3 text-sm text-slate-700">
                <strong>
                  {totalCourts} court{totalCourts === 1 ? '' : 's'}
                </strong>{' '}
                to book this week (worked out from availability, max {rules.maxCourts} per day).
              </p>
              {preview.games > availableCount - preview.sittingOut && (
                <p className="mt-2 text-sm text-slate-700">
                  Includes {preview.games - (availableCount - preview.sittingOut)} extra game
                  {preview.games - (availableCount - preview.sittingOut) === 1 ? '' : 's'} for
                  people playing more than once.
                </p>
              )}
              {preview.extraGamesDropped > 0 && (
                <p className="mt-2 text-sm text-amber-700">
                  {preview.extraGamesDropped} extra game
                  {preview.extraGamesDropped === 1 ? '' : 's'} won't fit (first games come first).
                </p>
              )}
              {preview.sittingOut > 0 ? (
                <p className="mt-2 text-sm text-amber-700">
                  About {preview.sittingOut} player{preview.sittingOut === 1 ? '' : 's'} will sit
                  out:{' '}
                  {fullDays
                    ? `${fullDays} ${fullDays.includes(',') ? 'are' : 'is'} full.`
                    : 'not enough people can make the same day.'}
                </p>
              ) : (
                <p className="mt-2 text-sm text-slate-600">
                  Everyone plays. Odd numbers join an americano.
                </p>
              )}
            </>
          )}
          {!locked && (
            <Button
              className="mt-4 w-full"
              disabled={availableCount < 4}
              onClick={() => {
                generate(week.id)
                navigate('../groups')
              }}
            >
              {week.groups.length ? 'Regenerate groups →' : 'Generate groups →'}
            </Button>
          )}
        </Card>

        {!locked && (
          <Card title="Sessions">
            <ul className="space-y-2">
              {week.slots.map((s) => (
                <li key={s.id} className="flex gap-2">
                  <Input
                    defaultValue={s.label}
                    aria-label="Session name"
                    onBlur={(e) => {
                      const label = e.target.value.trim()
                      if (label && label !== s.label)
                        setSlots(
                          week.id,
                          week.slots.map((x) => (x.id === s.id ? { ...x, label } : x)),
                        )
                    }}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={week.slots.length <= 1}
                    aria-label={`Remove ${s.label}`}
                    onClick={() => {
                      if (window.confirm(`Remove ${s.label}? Availability for it will be cleared.`))
                        setSlots(
                          week.id,
                          week.slots.filter((x) => x.id !== s.id),
                        )
                    }}
                  >
                    ✕
                  </Button>
                </li>
              ))}
            </ul>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={() =>
                setSlots(week.id, [
                  ...week.slots,
                  { id: createId(), label: `Session ${week.slots.length + 1}` },
                ])
              }
            >
              + Add session
            </Button>
          </Card>
        )}
      </div>
    </div>
  )
}
