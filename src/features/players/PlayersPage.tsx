import { useState } from 'react'
import { Link } from 'react-router'
import { GenderMark, LevelPill } from '@/components/PlayerChip'
import { Badge, Button, Card, EmptyState, Input, PageHeader } from '@/components/ui'
import { BEGINNER_LEVEL, skillLabel } from '@/domain/constants'
import { useAppStore } from '@/store/appStore'
import { useScoringContext } from '@/store/hooks'
import { PlayerForm } from './PlayerForm'

export function PlayersPage() {
  const players = useAppStore((s) => s.players)
  const weeks = useAppStore((s) => s.weeks)
  const addPlayer = useAppStore((s) => s.addPlayer)
  const updatePlayer = useAppStore((s) => s.updatePlayer)
  const ctx = useScoringContext()
  const [adding, setAdding] = useState(false)
  const [formKey, setFormKey] = useState(0)
  const [query, setQuery] = useState('')
  const [showInactive, setShowInactive] = useState(false)

  const weeksPlayed = new Map<string, number>()
  for (const w of weeks) {
    if (w.status !== 'confirmed') continue
    for (const g of w.groups)
      for (const id of g.playerIds) weeksPlayed.set(id, (weeksPlayed.get(id) ?? 0) + 1)
  }

  const visible = players
    .filter((p) => showInactive || p.active)
    .filter((p) => p.name.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name))
  const activeCount = players.filter((p) => p.active).length

  return (
    <>
      <PageHeader
        title="Players"
        subtitle={`${activeCount} active member${activeCount === 1 ? '' : 's'}`}
        actions={!adding && <Button onClick={() => setAdding(true)}>Add player</Button>}
      />

      {adding && (
        <Card title="New player" className="mb-6">
          <PlayerForm
            key={formKey}
            submitLabel="Add player"
            onSubmit={(p) => {
              addPlayer(p)
              setFormKey((k) => k + 1) // reset the form for the next entry
            }}
            onCancel={() => setAdding(false)}
          />
        </Card>
      )}

      {players.length === 0 ? (
        <EmptyState title="No players yet">
          Add your members above, or{' '}
          <Link to="/settings" className="font-medium text-brand-700 underline">
            load sample data
          </Link>{' '}
          to try things out.
        </EmptyState>
      ) : (
        <Card>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <Input
              className="max-w-xs"
              type="search"
              placeholder="Search players"
              aria-label="Search players"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                className="size-4 accent-brand-700"
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
              />
              Show inactive
            </label>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Assessed level</th>
                  <th className="py-2 pr-3">Effective</th>
                  <th className="py-2 pr-3">Weeks played</th>
                  <th className="py-2 pr-3">Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((p) => (
                  <tr key={p.id} className={p.active ? '' : 'text-slate-400'}>
                    <td className="py-2 pr-3">
                      <Link
                        to={`/players/${p.id}`}
                        className="font-medium text-slate-900 hover:text-brand-700 hover:underline"
                      >
                        {p.name}
                      </Link>{' '}
                      <GenderMark player={p} />
                      {p.skill <= BEGINNER_LEVEL && (
                        <span className="ml-1">
                          <Badge tone="amber">Beginner</Badge>
                        </span>
                      )}
                      {p.gamesPerWeek > 1 && (
                        <span className="ml-1">
                          <Badge tone="brand">Up to {p.gamesPerWeek}× a week</Badge>
                        </span>
                      )}
                      {p.favours !== 'none' && (
                        <span className="ml-1">
                          <Badge tone="violet">
                            Favours {p.favours === 'americano' ? 'americano' : 'pairs'}
                          </Badge>
                        </span>
                      )}
                    </td>
                    <td className="py-2 pr-3">
                      {p.skill.toFixed(1)}{' '}
                      <span className="text-slate-500">{skillLabel(p.skill)}</span>
                    </td>
                    <td className="py-2 pr-3">
                      <LevelPill value={ctx.ratings.get(p.id) ?? p.skill} />
                    </td>
                    <td className="py-2 pr-3 tabular-nums">{weeksPlayed.get(p.id) ?? 0}</td>
                    <td className="py-2 pr-3">
                      <label className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          className="size-4 accent-brand-700"
                          checked={p.active}
                          aria-label={`${p.name} active`}
                          onChange={(e) => updatePlayer(p.id, { active: e.target.checked })}
                        />
                        {!p.active && <Badge>Inactive</Badge>}
                      </label>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            ♀ = woman, happy to be the only woman · ♀+ = woman who'd prefer another woman in the
            group. Effective level is the assessed level adjusted by recorded results.
          </p>
        </Card>
      )}
    </>
  )
}
