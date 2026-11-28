import { clsx } from 'clsx'
import { Link } from 'react-router'
import { formatScore } from '@/domain/sets'
import type { Match, Player, Team } from '@/domain/types'

/**
 * One recorded result: "A & B beat C & D 6–4, 3–6, 7–5" (or "drew with").
 * Shows W/L/D for `highlightId` if given, and a delete button if `onDelete` is set.
 */
export function MatchRow({
  match,
  players,
  highlightId,
  caption,
  onDelete,
}: {
  match: Match
  players: ReadonlyMap<string, Player>
  highlightId?: string
  /** Small text on the right, e.g. the week. */
  caption?: string
  onDelete?: () => void
}) {
  const draw = match.winner === 'draw'
  const [first, second] =
    match.winner === 'B' ? [match.teamB, match.teamA] : [match.teamA, match.teamB]
  const score = formatScore(match)
  const outcome = !highlightId
    ? null
    : draw
      ? 'D'
      : first.includes(highlightId)
        ? 'W'
        : second.includes(highlightId)
          ? 'L'
          : null

  const team = (t: Team) => (
    <>
      {t.map((id, i) => (
        <span key={id}>
          {i > 0 && ' & '}
          <Link
            to={`/players/${id}`}
            className={clsx('hover:underline', id === highlightId && 'font-semibold')}
          >
            {players.get(id)?.name ?? 'Unknown'}
          </Link>
        </span>
      ))}
    </>
  )

  return (
    <li className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-slate-50 px-3 py-2 text-sm">
      {outcome && (
        <span
          className={clsx(
            'rounded px-1.5 py-0.5 text-xs font-bold',
            outcome === 'W' && 'bg-green-100 text-green-800',
            outcome === 'L' && 'bg-red-100 text-red-800',
            outcome === 'D' && 'bg-slate-200 text-slate-700',
          )}
        >
          {outcome}
        </span>
      )}
      <span>
        {draw ? team(first) : <strong className="font-medium">{team(first)}</strong>}
        <span className="text-slate-500">{draw ? ' drew with ' : ' beat '}</span>
        {team(second)}
      </span>
      {score && <span className="tabular-nums text-slate-600">{score}</span>}
      {caption && <span className="ml-auto text-xs text-slate-500">{caption}</span>}
      {onDelete && (
        <button
          type="button"
          className="ml-auto rounded px-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
          aria-label="Delete result"
          onClick={onDelete}
        >
          ✕
        </button>
      )}
    </li>
  )
}
