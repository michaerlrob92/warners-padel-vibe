import { clsx } from 'clsx'
import type { Player } from '@/domain/types'

/** Pick several players: selected ones show as removable chips, add more from a dropdown. */
export function PlayerPicker({
  label,
  hint,
  tone,
  options,
  selected,
  onChange,
}: {
  label: string
  hint?: string
  tone: 'green' | 'red'
  options: readonly Player[]
  selected: readonly string[]
  onChange: (ids: string[]) => void
}) {
  const byId = new Map(options.map((p) => [p.id, p]))
  const remaining = options.filter((p) => !selected.includes(p.id))
  return (
    <div>
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      <div className="flex flex-wrap items-center gap-1.5">
        {selected
          .filter((id) => byId.has(id))
          .map((id) => (
            <span
              key={id}
              className={clsx(
                'inline-flex items-center gap-1 rounded-full py-0.5 pr-1 pl-2.5 text-sm',
                tone === 'green' ? 'bg-green-100 text-green-900' : 'bg-red-100 text-red-900',
              )}
            >
              {byId.get(id)!.name}
              <button
                type="button"
                className="rounded-full px-1 hover:bg-black/10"
                aria-label={`Remove ${byId.get(id)!.name} from ${label}`}
                onClick={() => onChange(selected.filter((x) => x !== id))}
              >
                ✕
              </button>
            </span>
          ))}
        <select
          className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm text-slate-600"
          aria-label={`Add to ${label}`}
          value=""
          onChange={(e) => e.target.value && onChange([...selected, e.target.value])}
        >
          <option value="">+ Add player…</option>
          {remaining.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </div>
  )
}
