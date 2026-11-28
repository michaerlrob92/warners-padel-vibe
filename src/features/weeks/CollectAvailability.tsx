import { useState } from 'react'
import { Button, Card } from '@/components/ui'
import { parseAvailabilityReplies } from '@/domain/availabilityImport'
import type { Week } from '@/domain/types'
import { copyText } from '@/lib/clipboard'
import { availabilityRequestMessage } from '@/lib/message'
import { useAppStore } from '@/store/appStore'

/** Copy the "which days can you play?" message, then paste replies to tick the boxes. */
export function CollectAvailability({ week }: { week: Week }) {
  const players = useAppStore((s) => s.players)
  const importAvailability = useAppStore((s) => s.importAvailability)
  const [copied, setCopied] = useState(false)
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [applied, setApplied] = useState<number | null>(null)

  const replies = text.trim() ? parseAvailabilityReplies(text, players, week.slots) : []
  const usable = replies.filter((r) => r.playerId && !r.issue)
  const name = (id?: string) => players.find((p) => p.id === id)?.name ?? ''
  const slotLabel = (id: string) => week.slots.find((s) => s.id === id)?.label.split(' ')[0] ?? id

  return (
    <Card title="Collect availability">
      <p className="text-sm text-slate-600">
        Post the request in your team chat, then paste the replies here to tick the boxes for you.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          onClick={async () => {
            if (await copyText(availabilityRequestMessage(week))) setCopied(true)
          }}
        >
          {copied ? 'Copied!' : 'Copy request message'}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setOpen((o) => !o)}>
          {open ? 'Hide' : 'Paste replies'}
        </Button>
      </div>

      {open && (
        <div className="mt-3 space-y-3">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Replies</span>
            <textarea
              className="block h-36 w-full rounded-lg border border-slate-300 p-2 font-mono text-xs focus:border-brand-600 focus:ring-2 focus:ring-brand-100 focus:outline-none"
              placeholder={'Sam Smith: Mon, Thu\nPriya: any day except Fri\nBen - wed x2'}
              value={text}
              onChange={(e) => {
                setText(e.target.value)
                setApplied(null)
              }}
            />
            <span className="mt-1 block text-xs text-slate-500">
              One reply per line. Chat messages, poll results or a Forms/Excel export all work.
            </span>
          </label>

          {replies.length > 0 && (
            <ul className="max-h-60 space-y-1 overflow-y-auto text-sm">
              {replies.map((r, i) => (
                <li
                  key={i}
                  className={
                    r.issue
                      ? 'rounded bg-amber-50 px-2 py-1 text-amber-900'
                      : 'rounded bg-green-50 px-2 py-1 text-green-900'
                  }
                >
                  {r.playerId ? (
                    <>
                      <span className="font-medium">{name(r.playerId)}</span>:{' '}
                      {r.slotIds.length ? r.slotIds.map(slotLabel).join(', ') : 'not available'}
                      {r.games ? ` · ${r.games} games` : ''}
                    </>
                  ) : (
                    <span className="font-mono text-xs">{r.line}</span>
                  )}
                  {r.issue && <span className="block text-xs">{r.issue}</span>}
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-center gap-3">
            <Button
              size="sm"
              disabled={!usable.length || week.status === 'confirmed'}
              onClick={() => {
                importAvailability(
                  week.id,
                  usable.map((r) => ({
                    playerId: r.playerId!,
                    slotIds: r.slotIds,
                    games: r.games,
                  })),
                )
                setApplied(usable.length)
              }}
            >
              Apply {usable.length || ''} repl{usable.length === 1 ? 'y' : 'ies'}
            </Button>
            {applied !== null && (
              <span className="text-sm text-green-700">Updated {applied} players.</span>
            )}
          </div>
        </div>
      )}
    </Card>
  )
}
