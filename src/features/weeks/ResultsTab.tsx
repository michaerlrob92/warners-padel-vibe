import { useState, type FormEvent } from 'react'
import { MatchRow } from '@/components/MatchRow'
import { Alert, Button, Card, EmptyState, Input, Select } from '@/components/ui'
import { summariseSets, validateSets, type Outcome } from '@/domain/sets'
import type { Group, Match, Player, SetScore, Team } from '@/domain/types'
import { useAppStore } from '@/store/appStore'
import { usePlayerMap } from '@/store/hooks'
import { useWeek } from './useWeek'

type Pairing = [Team, Team]

function teamName(t: Team, players: ReadonlyMap<string, Player>) {
  return `${players.get(t[0])?.name ?? '?'} & ${players.get(t[1])?.name ?? '?'}`
}

/** The three ways 4 players can pair up, with the group's fixed teams first. */
function doublesPairings(group: Group): Pairing[] {
  const [a, b, c, d] = group.playerIds as [string, string, string, string]
  const all: Pairing[] = [
    [
      [a, b],
      [c, d],
    ],
    [
      [a, c],
      [b, d],
    ],
    [
      [a, d],
      [b, c],
    ],
  ]
  if (!group.teams) return all
  const key = (p: Pairing) =>
    p
      .map((t) => [...t].sort().join('+'))
      .sort()
      .join(' v ')
  const fixed = all.find((p) => key(p) === key(group.teams!)) ?? group.teams
  return [fixed, ...all.filter((p) => key(p) !== key(fixed))]
}

export function ResultsTab() {
  const week = useWeek()
  const matches = useAppStore((s) => s.matches)
  const deleteMatch = useAppStore((s) => s.deleteMatch)
  const players = usePlayerMap()
  const weekMatches = matches.filter((m) => m.weekId === week.id)

  if (week.groups.length === 0) {
    return <EmptyState title="No groups yet">Generate groups before recording results.</EmptyState>
  }

  return (
    <div className="space-y-4">
      {week.status !== 'confirmed' && (
        <Alert>
          Groups aren't confirmed yet. Confirm them on the Groups tab so this week counts towards
          “played with” history.
        </Alert>
      )}
      <p className="text-sm text-slate-600">
        Results are optional but improve future groups: they adjust each player's effective level
        and track head-to-heads. Pairs groups play the same teams all session, best of 3 sets.
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        {week.groups.map((g) => {
          const slot = week.slots.find((s) => s.id === g.slotId)
          const idx = week.groups.filter((x) => x.slotId === g.slotId).indexOf(g)
          const groupMatches = weekMatches.filter((m) => m.groupId === g.id)
          const isPairs = g.format === 'doubles' && g.playerIds.length === 4
          return (
            <Card
              key={g.id}
              title={`${week.slots.length > 1 ? `${slot?.label} · ` : ''}Court ${idx + 1}${g.format === 'americano' ? ' (Americano)' : ''}`}
            >
              <MatchList matches={groupMatches} players={players} onDelete={deleteMatch} />
              {isPairs ? (
                groupMatches.length === 0 ? (
                  <PairsResultForm group={g} weekId={week.id} players={players} />
                ) : (
                  <p className="text-xs text-slate-500">
                    Result recorded. Delete it (✕) to enter it again.
                  </p>
                )
              ) : (
                g.rounds && <AmericanoRoundForm group={g} weekId={week.id} players={players} />
              )}
            </Card>
          )
        })}
      </div>
    </div>
  )
}

function MatchList({
  matches,
  players,
  onDelete,
}: {
  matches: Match[]
  players: ReadonlyMap<string, Player>
  onDelete: (id: string) => void
}) {
  if (!matches.length) return <p className="mb-3 text-sm text-slate-500">No results yet.</p>
  return (
    <ul className="mb-4 space-y-1.5">
      {matches.map((m) => (
        <MatchRow key={m.id} match={m} players={players} onDelete={() => onDelete(m.id)} />
      ))}
    </ul>
  )
}

const toNumber = (v: string) => (v.trim() === '' ? undefined : Number(v))

/** Pairs: fixed teams, best of 3 sets, third set optional. */
function PairsResultForm({
  group,
  weekId,
  players,
}: {
  group: Group
  weekId: string
  players: ReadonlyMap<string, Player>
}) {
  const addMatch = useAppStore((s) => s.addMatch)
  const pairings = doublesPairings(group)
  const [pairingIdx, setPairingIdx] = useState(0)
  const [games, setGames] = useState<string[][]>([
    ['', ''],
    ['', ''],
    ['', ''],
  ])
  const [teamA, teamB] = pairings[pairingIdx] ?? pairings[0]!

  // Sets with both scores filled in, in order.
  const sets: SetScore[] = []
  for (const [a, b] of games) {
    const na = toNumber(a!)
    const nb = toNumber(b!)
    if (na === undefined || nb === undefined) break
    sets.push([na, nb])
  }
  const firstTwo = summariseSets(sets.slice(0, 2))
  const thirdAllowed = sets.length >= 2 && firstTwo.setsA === firstTwo.setsB
  const counted = thirdAllowed ? sets : sets.slice(0, 2)
  const error = counted.length ? validateSets(counted) : null
  const summary = counted.length ? summariseSets(counted) : null

  const setGame = (set: number, side: number, value: string) =>
    setGames((g) =>
      g.map((row, i) => (i === set ? row.map((v, j) => (j === side ? value : v)) : row)),
    )

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!summary || error) return
    addMatch({
      weekId,
      groupId: group.id,
      teamA,
      teamB,
      sets: counted,
      scoreA: summary.gamesA,
      scoreB: summary.gamesB,
      winner: summary.winner,
    })
  }

  return (
    <form onSubmit={submit} className="space-y-3 border-t border-slate-100 pt-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium text-slate-700">Teams</span>
        <Select
          aria-label="Teams"
          className="flex-1"
          value={pairingIdx}
          onChange={(e) => setPairingIdx(Number(e.target.value))}
        >
          {pairings.map((p, i) => (
            <option key={i} value={i}>
              {teamName(p[0], players)} vs {teamName(p[1], players)}
              {i === 0 && group.teams ? ' (as generated)' : ''}
            </option>
          ))}
        </Select>
      </div>

      <table className="w-full text-sm">
        <thead className="text-xs text-slate-500">
          <tr>
            <th className="w-16 py-1 text-left font-medium">Games</th>
            <th className="px-1 py-1 text-left font-medium">{teamName(teamA, players)}</th>
            <th className="px-1 py-1 text-left font-medium">{teamName(teamB, players)}</th>
          </tr>
        </thead>
        <tbody>
          {[0, 1, 2].map((set) => {
            const disabled = set === 2 && !thirdAllowed
            return (
              <tr key={set}>
                <td className="py-1 text-slate-600">
                  Set {set + 1}
                  {set === 2 && <span className="block text-[11px] text-slate-400">if played</span>}
                </td>
                {[0, 1].map((side) => (
                  <td key={side} className="px-1 py-1">
                    <Input
                      type="number"
                      min={0}
                      max={99}
                      inputMode="numeric"
                      disabled={disabled}
                      aria-label={`Set ${set + 1} games for ${teamName(side === 0 ? teamA : teamB, players)}`}
                      value={disabled ? '' : games[set]![side]}
                      onChange={(e) => setGame(set, side, e.target.value)}
                    />
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>

      {summary && !error && (
        <p className="text-sm text-slate-700">
          {resultText(summary.winner, teamA, teamB, players)} ({summary.setsA}–{summary.setsB} in
          sets
          {summary.setsA === summary.setsB && `, ${summary.gamesA}–${summary.gamesB} in games`})
        </p>
      )}
      {error && <p className="text-sm text-amber-700">{error}</p>}
      <Button type="submit" size="sm" disabled={!summary || !!error}>
        Save result
      </Button>
    </form>
  )
}

function resultText(
  winner: Outcome,
  teamA: Team,
  teamB: Team,
  players: ReadonlyMap<string, Player>,
): string {
  if (winner === 'draw') return 'Draw'
  return `${teamName(winner === 'A' ? teamA : teamB, players)} win`
}

/** Americano: one result per round, games score optional; equal games = draw. */
function AmericanoRoundForm({
  group,
  weekId,
  players,
}: {
  group: Group
  weekId: string
  players: ReadonlyMap<string, Player>
}) {
  const addMatch = useAppStore((s) => s.addMatch)
  const rounds = group.rounds ?? []
  const [roundIdx, setRoundIdx] = useState(0)
  const [scoreA, setScoreA] = useState('')
  const [scoreB, setScoreB] = useState('')
  const [winner, setWinner] = useState<'A' | 'B'>('A')
  const round = rounds[roundIdx] ?? rounds[0]
  if (!round) return null
  const [teamA, teamB] = round.teams

  const a = toNumber(scoreA)
  const b = toNumber(scoreB)
  const derived: Outcome | null =
    a !== undefined && b !== undefined ? (a === b ? 'draw' : a > b ? 'A' : 'B') : null

  const submit = (e: FormEvent) => {
    e.preventDefault()
    addMatch({
      weekId,
      groupId: group.id,
      teamA,
      teamB,
      winner: derived ?? winner,
      scoreA: a,
      scoreB: b,
    })
    setScoreA('')
    setScoreB('')
    setRoundIdx((i) => Math.min(i + 1, rounds.length - 1))
  }

  return (
    <form onSubmit={submit} className="space-y-3 border-t border-slate-100 pt-3">
      <Select
        aria-label="Round"
        value={roundIdx}
        onChange={(e) => setRoundIdx(Number(e.target.value))}
      >
        {rounds.map((r, i) => (
          <option key={i} value={i}>
            Round {i + 1}: {teamName(r.teams[0], players)} vs {teamName(r.teams[1], players)}
          </option>
        ))}
      </Select>
      <div className="grid grid-cols-2 gap-3">
        {(['A', 'B'] as const).map((side) => {
          const t = side === 'A' ? teamA : teamB
          return (
            <div key={side} className="rounded-lg border border-slate-200 p-2">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="radio"
                  name={`winner-${group.id}`}
                  className="accent-brand-700"
                  checked={(derived ?? winner) === side}
                  disabled={!!derived}
                  onChange={() => setWinner(side)}
                />
                {teamName(t, players)} won
              </label>
              <Input
                className="mt-2"
                type="number"
                min={0}
                inputMode="numeric"
                placeholder="Games (optional)"
                aria-label={`Games for ${teamName(t, players)}`}
                value={side === 'A' ? scoreA : scoreB}
                onChange={(e) => (side === 'A' ? setScoreA : setScoreB)(e.target.value)}
              />
            </div>
          )
        })}
      </div>
      {derived === 'draw' && <p className="text-sm text-slate-600">Level on games: a draw.</p>}
      <Button type="submit" size="sm">
        Save round {roundIdx + 1}
      </Button>
    </form>
  )
}
