import { clsx } from 'clsx'
import { useState } from 'react'
import { Link } from 'react-router'
import { GenderMark, LevelPill } from '@/components/PlayerChip'
import { Alert, Badge, Button, Card, EmptyState } from '@/components/ui'
import { unplacedPlayers, type Spot } from '@/domain/edit'
import { analyseGroups, avgRating, eligibleOptions, gamesPerPlayer } from '@/domain/generator'
import { costPerHead, formatMoney } from '@/domain/costs'
import { explainGroup } from '@/domain/explain'
import { rating, type ScoringContext } from '@/domain/scoring'
import type { Group, Player, Week } from '@/domain/types'
import { EXPERIENCED_LEVEL } from '@/domain/constants'
import { canShare, copyText, shareText } from '@/lib/clipboard'
import { downloadFile } from '@/lib/download'
import { groupToIcs, weekToIcs } from '@/lib/ics'
import { groupToMessage, weekToMessage } from '@/lib/message'
import { useAppStore } from '@/store/appStore'
import { useScoringContext } from '@/store/hooks'
import { DropoutPanel } from './DropoutPanel'
import { useWeek } from './useWeek'

export function GroupsTab() {
  const week = useWeek()
  const players = useAppStore((s) => s.players)
  const generate = useAppStore((s) => s.generate)
  const clearGroups = useAppStore((s) => s.clearGroups)
  const swap = useAppStore((s) => s.swap)
  const setBooker = useAppStore((s) => s.setBooker)
  const toggleLock = useAppStore((s) => s.toggleLock)
  const confirmWeek = useAppStore((s) => s.confirmWeek)
  const reopenWeek = useAppStore((s) => s.reopenWeek)
  const ctx = useScoringContext(week.date)
  const [selected, setSelected] = useState<Spot | null>(null)
  const [copied, setCopied] = useState(false)
  const locked = week.status === 'confirmed'
  const playerMap = ctx.players
  const available = eligibleOptions(week, players).size

  if (week.groups.length === 0) {
    return (
      <EmptyState title="No groups yet">
        {available >= 4 ? (
          <Button className="mt-2" onClick={() => generate(week.id)}>
            Generate groups for {available} players
          </Button>
        ) : (
          <>
            Only {available} player{available === 1 ? '' : 's'} available.{' '}
            <Link to="../availability" className="font-medium text-brand-700 underline">
              Add availability
            </Link>{' '}
            first (at least 4 needed).
          </>
        )}
      </EmptyState>
    )
  }

  const warnings = analyseGroups(week.groups, week.benched, playerMap, week)
  const timesPlaying = gamesPerPlayer(week.groups)
  const unplaced = unplacedPlayers(week, new Set(players.filter((p) => p.active).map((p) => p.id)))
  const placedIds = new Set([...week.groups.flatMap((g) => g.playerIds), ...week.benched])
  const noLongerAvailable = [...placedIds].filter(
    (id) => !(week.availability[id] ?? []).length || !playerMap.get(id)?.active,
  )

  const isSelected = (spot: Spot) =>
    selected?.playerId === spot.playerId && selected.groupId === spot.groupId
  const onPick = (spot: Spot) => {
    if (locked) return
    if (!selected) return setSelected(spot)
    if (!isSelected(spot)) swap(week.id, selected, spot)
    setSelected(null)
  }

  const copy = async () => {
    if (await copyText(weekToMessage(week, playerMap))) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {!locked && (
          <>
            <Button onClick={() => generate(week.id)}>↻ Regenerate</Button>
            <Button
              variant="primary"
              className="bg-green-700 hover:bg-green-800"
              onClick={() => confirmWeek(week.id)}
            >
              ✓ Confirm groups
            </Button>
          </>
        )}
        <Button variant="secondary" onClick={copy}>
          {copied ? 'Copied!' : 'Copy week summary'}
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            downloadFile(`padel-${week.date}.ics`, weekToIcs(week, playerMap), 'text/calendar')
          }
        >
          📅 Calendar (.ics)
        </Button>
        {locked ? (
          <Button variant="ghost" onClick={() => reopenWeek(week.id)}>
            Reopen for changes
          </Button>
        ) : (
          <Button
            variant="ghost"
            onClick={() => {
              if (window.confirm('Clear these groups (and any results recorded for them)?'))
                clearGroups(week.id)
            }}
          >
            Clear
          </Button>
        )}
      </div>

      {(warnings.length > 0 || unplaced.length > 0 || noLongerAvailable.length > 0) && (
        <div className="space-y-2">
          {warnings.map((w, i) => (
            <Alert
              key={i}
              tone={w.kind === 'lone-woman' || w.kind === 'no-mentor' ? 'red' : 'amber'}
            >
              {w.message}
            </Alert>
          ))}
          {unplaced.length > 0 && (
            <Alert>
              Availability changed since these groups were made:{' '}
              {unplaced.map((id) => playerMap.get(id)?.name).join(', ')} not placed.{' '}
              {!locked && 'Regenerate to include them.'}
            </Alert>
          )}
          {noLongerAvailable.length > 0 && (
            <Alert>
              No longer available:{' '}
              {noLongerAvailable.map((id) => playerMap.get(id)?.name).join(', ')}.{' '}
              {!locked && 'Regenerate or swap them out.'}
            </Alert>
          )}
        </div>
      )}

      {!locked && (
        <p className="text-sm text-slate-600">
          {selected
            ? `Swapping ${playerMap.get(selected.playerId)?.name}: click who to swap with (or click again to cancel).`
            : 'Tip: click a player, then another, to swap them between groups. Lock a group to keep it when you regenerate.'}
        </p>
      )}

      {week.slots.map((slot) => {
        const groups = week.groups.filter((g) => g.slotId === slot.id)
        if (!groups.length) return null
        return (
          <section key={slot.id}>
            {week.slots.length > 1 && (
              <h2 className="mb-3 text-lg font-semibold text-slate-800">
                {slot.label}
                <span className="ml-2 text-sm font-normal text-slate-500">
                  {groups.length} court{groups.length === 1 ? '' : 's'}
                </span>
              </h2>
            )}
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {groups.map((g, i) => (
                <GroupCard
                  key={g.id}
                  week={week}
                  onSetBooker={(playerId) => setBooker(week.id, g.id, playerId)}
                  onToggleLock={locked ? undefined : () => toggleLock(week.id, g.id)}
                  group={g}
                  index={i}
                  ctx={ctx}
                  isSelected={isSelected}
                  timesPlaying={timesPlaying}
                  onPick={locked ? undefined : onPick}
                />
              ))}
            </div>
          </section>
        )
      })}

      {week.benched.length > 0 && (
        <Card title="Sitting out">
          <div className="flex flex-wrap gap-2">
            {week.benched.map((id) => {
              const p = playerMap.get(id)
              return p ? (
                <PlayerButton
                  key={id}
                  player={p}
                  level={rating(ctx, id)}
                  selected={isSelected({ playerId: id, groupId: null })}
                  onClick={locked ? undefined : () => onPick({ playerId: id, groupId: null })}
                />
              ) : null
            })}
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Chosen to spread sitting out fairly. Swap someone in if you'd rather.
          </p>
        </Card>
      )}
    </div>
  )
}

function GroupCard({
  week,
  group,
  index,
  ctx,
  isSelected,
  timesPlaying,
  onPick,
  onSetBooker,
  onToggleLock,
}: {
  week: Week
  group: Group
  index: number
  ctx: ScoringContext
  isSelected: (spot: Spot) => boolean
  timesPlaying: ReadonlyMap<string, number>
  onPick?: (spot: Spot) => void
  onSetBooker: (playerId: string) => void
  /** Undefined when the week is confirmed (no regenerating). */
  onToggleLock?: () => void
}) {
  const [copied, setCopied] = useState(false)
  const [dropout, setDropout] = useState(false)
  const settings = useAppStore((s) => s.settings)
  const togglePaid = useAppStore((s) => s.togglePaid)
  const share = costPerHead(group, settings)
  const copy = async () => {
    if (await copyText(groupToMessage(week, group, ctx.players, share))) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }
  const name = (id: string) => ctx.players.get(id)?.name ?? '?'
  const levels = group.playerIds.map((id) => rating(ctx, id))
  const spread = Math.max(...levels) - Math.min(...levels)
  let pairs = 0
  let fresh = 0
  group.playerIds.forEach((a, i) =>
    group.playerIds.slice(i + 1).forEach((b) => {
      pairs++
      if (ctx.history.timesTogether(a, b) === 0) fresh++
    }),
  )

  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          Court {index + 1}
          {group.format === 'americano' && (
            <Badge tone="violet">Americano · {group.playerIds.length}</Badge>
          )}
        </span>
      }
      actions={
        <span className="flex items-center gap-2 text-xs text-slate-500">
          avg {avgRating(group.playerIds, ctx).toFixed(1)}
          {onToggleLock && (
            <button
              type="button"
              className={clsx(
                'rounded-md border px-1.5 py-0.5 text-xs font-medium',
                group.locked
                  ? 'border-brand-600 bg-brand-50 text-brand-800'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50',
              )}
              aria-pressed={!!group.locked}
              title="Keep this group exactly as it is when you regenerate"
              onClick={onToggleLock}
            >
              {group.locked ? '🔒 Locked' : '🔓 Lock'}
            </button>
          )}
        </span>
      }
    >
      <div className="flex flex-col gap-1.5">
        {group.playerIds.map((id) => {
          const p = ctx.players.get(id)
          return p ? (
            <PlayerButton
              key={id}
              player={p}
              level={rating(ctx, id)}
              games={timesPlaying.get(id)}
              selected={isSelected({ playerId: id, groupId: group.id })}
              onClick={onPick ? () => onPick({ playerId: id, groupId: group.id }) : undefined}
            />
          ) : null
        })}
      </div>

      {group.teams && (
        <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
          <span className="text-slate-500">Teams:</span> {name(group.teams[0][0])} &{' '}
          {name(group.teams[0][1])} <span className="text-slate-400">vs</span>{' '}
          {name(group.teams[1][0])} & {name(group.teams[1][1])}
        </p>
      )}

      {group.rounds && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-medium text-brand-700">
            Rotation ({group.rounds.length} rounds)
          </summary>
          <ol className="mt-2 space-y-1">
            {group.rounds.map((r, i) => (
              <li key={i} className="rounded bg-slate-50 px-2 py-1">
                <span className="font-medium">R{i + 1}:</span> {name(r.teams[0][0])} &{' '}
                {name(r.teams[0][1])} vs {name(r.teams[1][0])} & {name(r.teams[1][1])}
                <span className="block text-xs text-slate-500">
                  Resting: {r.resting.map(name).join(', ')}
                </span>
              </li>
            ))}
          </ol>
        </details>
      )}

      <p className="mt-3 text-xs text-slate-500">
        Level spread {spread.toFixed(1)} · {fresh}/{pairs} new pairings
      </p>
      <details className="mt-1 text-xs">
        <summary className="cursor-pointer font-medium text-brand-700">Why this group?</summary>
        <ul className="mt-1.5 space-y-0.5">
          {explainGroup(group, ctx).map((r, i) => (
            <li key={i} className={r.tone === 'good' ? 'text-slate-700' : 'text-amber-800'}>
              <span aria-hidden="true">{r.tone === 'good' ? '✓ ' : '! '}</span>
              {r.text}
            </li>
          ))}
        </ul>
      </details>

      <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
        <label className="flex items-center gap-2 text-sm">
          <span className="whitespace-nowrap text-slate-600">📞 Books court:</span>
          <select
            className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-sm"
            aria-label={`Who books Court ${index + 1}`}
            value={group.bookerId ?? ''}
            onChange={(e) => onSetBooker(e.target.value)}
          >
            {!group.bookerId && <option value="">Choose…</option>}
            {group.playerIds.map((id) => (
              <option key={id} value={id}>
                {name(id)}
                {(ctx.players.get(id)?.skill ?? 0) >= EXPERIENCED_LEVEL ? '' : ' (not experienced)'}
              </option>
            ))}
          </select>
        </label>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" className="flex-1" onClick={copy}>
            {copied ? 'Copied!' : 'Copy group message'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            title="Download a calendar invite (.ics) to share with the group"
            onClick={() =>
              downloadFile(
                `padel-${week.date}-court-${index + 1}.ics`,
                groupToIcs(week, group, ctx.players),
                'text/calendar',
              )
            }
          >
            📅
            <span className="sr-only">Download calendar invite</span>
          </Button>
          {canShare() && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => shareText(groupToMessage(week, group, ctx.players, share))}
            >
              Share
            </Button>
          )}
        </div>
        {share > 0 && group.bookerId && (
          <details className="text-sm">
            <summary className="cursor-pointer text-slate-700">
              💷 {formatMoney(share)} each to {name(group.bookerId)} ·{' '}
              <span className="text-slate-500">
                {
                  group.playerIds.filter(
                    (id) => id !== group.bookerId && group.paidIds?.includes(id),
                  ).length
                }{' '}
                of {group.playerIds.length - 1} paid
              </span>
            </summary>
            <ul className="mt-1.5 grid grid-cols-2 gap-1">
              {group.playerIds
                .filter((id) => id !== group.bookerId)
                .map((id) => (
                  <li key={id}>
                    <label className="flex items-center gap-1.5 text-xs">
                      <input
                        type="checkbox"
                        className="size-4 accent-brand-700"
                        checked={!!group.paidIds?.includes(id)}
                        onChange={() => togglePaid(week.id, group.id, id)}
                      />
                      {name(id)}
                    </label>
                  </li>
                ))}
            </ul>
          </details>
        )}
        {dropout ? (
          <DropoutPanel week={week} group={group} ctx={ctx} onClose={() => setDropout(false)} />
        ) : (
          <button
            type="button"
            className="text-xs font-medium text-amber-700 hover:underline"
            onClick={() => setDropout(true)}
          >
            Someone can't make it?
          </button>
        )}
      </div>
    </Card>
  )
}

function PlayerButton({
  player,
  level,
  games,
  selected,
  onClick,
}: {
  player: Player
  level: number
  /** Games this week; shows a "×2" badge when more than one. */
  games?: number
  selected: boolean
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      disabled={!onClick}
      onClick={onClick}
      aria-pressed={selected}
      className={clsx(
        'flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-left text-sm transition',
        selected
          ? 'border-brand-600 bg-brand-50 ring-2 ring-brand-100'
          : 'border-slate-200 bg-white',
        onClick ? 'hover:border-brand-500' : 'cursor-default',
      )}
    >
      <span>
        {player.name} <GenderMark player={player} />
        {games !== undefined && games > 1 && (
          <span
            className="ml-1 rounded bg-violet-100 px-1 text-xs font-semibold text-violet-800"
            title={`Plays ${games} times this week`}
          >
            ×{games}
          </span>
        )}
      </span>
      <LevelPill value={level} />
    </button>
  )
}
