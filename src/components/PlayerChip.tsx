import { clsx } from 'clsx'
import type { Player } from '@/domain/types'

export function GenderMark({ player }: { player: Player }) {
  if (player.gender !== 'female') return null
  return (
    <span
      className={clsx(
        'text-xs',
        player.comfortableAsOnlyWoman ? 'text-pink-500' : 'text-pink-700 font-semibold',
      )}
      title={
        player.comfortableAsOnlyWoman
          ? 'Woman: happy to be the only woman in a group'
          : 'Woman: prefers not to be the only woman in a group'
      }
      aria-label={player.comfortableAsOnlyWoman ? 'woman' : 'woman, prefers another woman in group'}
    >
      ♀{player.comfortableAsOnlyWoman ? '' : '+'}
    </span>
  )
}

export function LevelPill({ value }: { value: number }) {
  return (
    <span
      className="inline-flex min-w-9 justify-center rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-slate-700"
      title="Effective level (assessed skill adjusted by results)"
    >
      {value.toFixed(1)}
    </span>
  )
}
