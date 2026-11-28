import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { buttonClass } from '@/components/buttonStyles'
import { LevelChart } from '@/components/LevelChart'
import { MatchRow } from '@/components/MatchRow'
import { GenderMark, LevelPill } from '@/components/PlayerChip'
import { ratingTimeline } from '@/domain/rating'
import { matchHistory, partnerRecords, standings } from '@/domain/stats'
import { formatShort } from '@/lib/dates'
import { Alert, Button, Card, EmptyState, PageHeader } from '@/components/ui'
import { useAppStore } from '@/store/appStore'
import { useScoringContext } from '@/store/hooks'
import { PlayerForm } from './PlayerForm'

export function PlayerPage() {
  const { playerId = '' } = useParams()
  const navigate = useNavigate()
  const players = useAppStore((s) => s.players)
  const matches = useAppStore((s) => s.matches)
  const weeks = useAppStore((s) => s.weeks)
  const resultsInfluence = useAppStore((s) => s.settings.resultsInfluence)
  const updatePlayer = useAppStore((s) => s.updatePlayer)
  const deletePlayer = useAppStore((s) => s.deletePlayer)
  const ctx = useScoringContext()
  const [message, setMessage] = useState<string | null>(null)
  const player = players.find((p) => p.id === playerId)

  if (!player) {
    return (
      <EmptyState title="Player not found">
        <Link to="/players" className="font-medium text-brand-700 underline">
          Back to players
        </Link>
      </EmptyState>
    )
  }

  const others = players.filter((p) => p.id !== player.id)
  const playedWith = others
    .map((o) => ({ player: o, times: ctx.history.timesTogether(player.id, o.id) }))
    .filter((x) => x.times > 0)
    .sort((a, b) => b.times - a.times)
  const rivals = others
    .map((o) => ({ player: o, ...ctx.history.headToHead(player.id, o.id) }))
    .filter((x) => x.wins + x.losses > 0)
    .sort((a, b) => b.wins + b.losses - (a.wins + a.losses))
  const history = matchHistory(matches, weeks, player.id)
  const timeline = ratingTimeline(player.id, players, matches, weeks, resultsInfluence)
  const partners = partnerRecords(player.id, matches)
  const record = standings([player], matches)[0]!

  return (
    <>
      <PageHeader
        title={
          <span className="flex items-center gap-2">
            {player.name} <GenderMark player={player} />
          </span>
        }
        subtitle={
          <>
            Effective level <LevelPill value={ctx.ratings.get(player.id) ?? player.skill} /> ·{' '}
            {record.wins}W {record.losses}L{record.draws ? ` ${record.draws}D` : ''} from recorded
            matches
          </>
        }
        actions={
          <Link to="/players" className={buttonClass('secondary')}>
            All players
          </Link>
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Details">
            <PlayerForm
              key={player.id}
              initial={player}
              selfId={player.id}
              submitLabel="Save changes"
              onSubmit={(p) => {
                updatePlayer(player.id, p)
                setMessage('Saved.')
              }}
            />
            {message && (
              <div className="mt-3">
                <Alert tone="brand">{message}</Alert>
              </div>
            )}
            <div className="mt-6 border-t border-slate-100 pt-4">
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  if (!window.confirm(`Delete ${player.name}? This can't be undone.`)) return
                  if (deletePlayer(player.id)) navigate('/players')
                  else
                    setMessage(
                      `${player.name} has played in confirmed weeks, so they can't be deleted without losing history. Untick "Active member" instead.`,
                    )
                }}
              >
                Delete player
              </Button>
            </div>
          </Card>
          <Card title="Level over time">
            <LevelChart points={timeline} assessed={player.skill} />
          </Card>
          <Card title={`Matches (${history.length})`}>
            {history.length === 0 ? (
              <p className="text-sm text-slate-500">No recorded results yet.</p>
            ) : (
              <ul className="space-y-1.5">
                {history.map((e) => (
                  <MatchRow
                    key={e.match.id}
                    match={e.match}
                    players={ctx.players}
                    highlightId={player.id}
                    caption={e.week ? formatShort(e.week.date) : 'Deleted week'}
                  />
                ))}
              </ul>
            )}
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="Played with">
            {playedWith.length === 0 ? (
              <p className="text-sm text-slate-500">No confirmed weeks yet.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {playedWith.map(({ player: o, times }) => (
                  <li key={o.id} className="flex justify-between">
                    <Link to={`/players/${o.id}`} className="hover:underline">
                      {o.name}
                    </Link>
                    <span className="tabular-nums text-slate-500">
                      {times} week{times === 1 ? '' : 's'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="With each partner">
            {partners.length === 0 ? (
              <p className="text-sm text-slate-500">No recorded results yet.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {partners.map((r) => (
                  <li key={r.partnerId} className="flex justify-between">
                    <Link to={`/players/${r.partnerId}`} className="hover:underline">
                      {ctx.players.get(r.partnerId)?.name ?? 'Unknown'}
                    </Link>
                    <span className="tabular-nums">
                      <span className="text-green-700">{r.wins}W</span>{' '}
                      <span className="text-red-700">{r.losses}L</span>
                      {r.draws > 0 && <span className="text-slate-500"> {r.draws}D</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Head to head">
            {rivals.length === 0 ? (
              <p className="text-sm text-slate-500">No recorded results yet.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {rivals.map((r) => (
                  <li key={r.player.id} className="flex justify-between">
                    <Link to={`/players/${r.player.id}`} className="hover:underline">
                      {r.player.name}
                    </Link>
                    <span className="tabular-nums">
                      <span className="text-green-700">{r.wins}W</span>{' '}
                      <span className="text-red-700">{r.losses}L</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  )
}
