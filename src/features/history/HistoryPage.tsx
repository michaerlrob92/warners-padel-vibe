import { useState } from 'react'
import { Link } from 'react-router'
import { MatchRow } from '@/components/MatchRow'
import { GenderMark, LevelPill } from '@/components/PlayerChip'
import { Card, EmptyState, PageHeader, Select } from '@/components/ui'
import { matchHistory, standings, type MatchEntry } from '@/domain/stats'
import { formatWeek } from '@/lib/dates'
import { useAppStore } from '@/store/appStore'
import { useScoringContext } from '@/store/hooks'
import { MoneyOwed } from './MoneyOwed'

export function HistoryPage() {
  const players = useAppStore((s) => s.players)
  const matches = useAppStore((s) => s.matches)
  const weeks = useAppStore((s) => s.weeks)
  const ctx = useScoringContext()
  const [playerId, setPlayerId] = useState('')
  const playerMap = ctx.players

  if (matches.length === 0) {
    return (
      <>
        <PageHeader title="History" />
        <MoneyOwed />
        <EmptyState title="No results recorded yet">
          After a week's games, open the week and use the <strong>3. Results</strong> tab to record
          who won. Results show up here, and they tune each player's effective level.
        </EmptyState>
      </>
    )
  }

  const table = standings(players, matches)
    .filter((r) => r.played > 0)
    .sort(
      (a, b) =>
        b.wins - a.wins ||
        (b.winRate ?? 0) - (a.winRate ?? 0) ||
        b.gamesFor - b.gamesAgainst - (a.gamesFor - a.gamesAgainst),
    )

  const entries = matchHistory(matches, weeks, playerId || undefined)
  const byWeek = new Map<string, MatchEntry[]>()
  for (const e of entries) {
    const key = e.match.weekId
    byWeek.set(key, [...(byWeek.get(key) ?? []), e])
  }

  const withMatches = players
    .filter((p) => table.some((r) => r.playerId === p.id))
    .sort((a, b) => a.name.localeCompare(b.name))

  return (
    <>
      <PageHeader
        title="History"
        subtitle={`${matches.length} result${matches.length === 1 ? '' : 's'} recorded across ${byWeekCount(matches)} week${byWeekCount(matches) === 1 ? '' : 's'}`}
      />
      <MoneyOwed />
      <div className="grid gap-6 lg:grid-cols-5">
        <Card title="Standings" className="lg:col-span-2">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="py-2 pr-2">Player</th>
                  <th className="px-1 py-2 text-right">P</th>
                  <th className="px-1 py-2 text-right">W</th>
                  <th className="px-1 py-2 text-right">L</th>
                  <th className="px-1 py-2 text-right">D</th>
                  <th className="px-1 py-2 text-right">Win %</th>
                  <th className="py-2 pl-2 text-right">Level</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {table.map((r) => {
                  const p = playerMap.get(r.playerId)
                  if (!p) return null
                  return (
                    <tr
                      key={r.playerId}
                      className={r.playerId === playerId ? 'bg-brand-50' : undefined}
                    >
                      <td className="py-1.5 pr-2">
                        <button
                          type="button"
                          className="text-left hover:text-brand-700 hover:underline"
                          onClick={() => setPlayerId(r.playerId === playerId ? '' : r.playerId)}
                          aria-pressed={r.playerId === playerId}
                        >
                          {p.name}
                        </button>{' '}
                        <GenderMark player={p} />
                      </td>
                      <td className="px-1 py-1.5 text-right tabular-nums">{r.played}</td>
                      <td className="px-1 py-1.5 text-right tabular-nums text-green-700">
                        {r.wins}
                      </td>
                      <td className="px-1 py-1.5 text-right tabular-nums text-red-700">
                        {r.losses}
                      </td>
                      <td className="px-1 py-1.5 text-right tabular-nums text-slate-500">
                        {r.draws}
                      </td>
                      <td className="px-1 py-1.5 text-right tabular-nums">
                        {Math.round((r.winRate ?? 0) * 100)}%
                      </td>
                      <td className="py-1.5 pl-2 text-right">
                        <LevelPill value={ctx.ratings.get(r.playerId) ?? p.skill} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Click a name to filter the match list. A draw counts as half a win. Level is the
            assessed level adjusted by results.
          </p>
        </Card>

        <Card
          title="Matches"
          className="lg:col-span-3"
          actions={
            <Select
              aria-label="Filter by player"
              className="w-48"
              value={playerId}
              onChange={(e) => setPlayerId(e.target.value)}
            >
              <option value="">All players</option>
              {withMatches.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          }
        >
          <div className="space-y-5">
            {[...byWeek].map(([weekId, list]) => {
              const week = list[0]!.week
              return (
                <section key={weekId}>
                  <h3 className="mb-2 flex items-center justify-between text-sm font-semibold text-slate-700">
                    {week ? formatWeek(week.date) : 'Deleted week'}
                    {week && (
                      <Link
                        to={`/weeks/${week.id}/results`}
                        className="text-xs font-medium text-brand-700 hover:underline"
                      >
                        Edit results
                      </Link>
                    )}
                  </h3>
                  <ul className="space-y-1.5">
                    {list.map((e) => (
                      <MatchRow
                        key={e.match.id}
                        match={e.match}
                        players={playerMap}
                        highlightId={playerId || undefined}
                      />
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
        </Card>
      </div>
    </>
  )
}

function byWeekCount(matches: readonly { weekId: string }[]): number {
  return new Set(matches.map((m) => m.weekId)).size
}
