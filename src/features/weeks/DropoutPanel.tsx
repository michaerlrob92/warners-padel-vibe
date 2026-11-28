import { useState } from 'react'
import { Button, Select } from '@/components/ui'
import type { ScoringContext } from '@/domain/scoring'
import { suggestSubstitutes } from '@/domain/substitutes'
import type { Group, Week } from '@/domain/types'
import { copyText } from '@/lib/clipboard'
import { changeMessage } from '@/lib/message'
import { useAppStore } from '@/store/appStore'

/** "Someone can't make it": pick who, see ranked substitutes, swap one in, copy the change message. */
export function DropoutPanel({
  week,
  group,
  ctx,
  onClose,
}: {
  week: Week
  group: Group
  ctx: ScoringContext
  onClose: () => void
}) {
  const players = useAppStore((s) => s.players)
  const replacePlayer = useAppStore((s) => s.replacePlayer)
  const [outId, setOutId] = useState('')
  const [done, setDone] = useState<{ outId: string; inId: string | null } | null>(null)
  const [copied, setCopied] = useState(false)
  const name = (id: string) => ctx.players.get(id)?.name ?? '?'

  if (done) {
    return (
      <div className="mt-3 space-y-2 rounded-lg border border-brand-100 bg-brand-50 p-3 text-sm">
        <p>
          {done.inId
            ? `${name(done.inId)} is in for ${name(done.outId)}.`
            : `${name(done.outId)} is out. The group is one short.`}
        </p>
        <div className="flex gap-2">
          <Button
            size="sm"
            onClick={async () => {
              const msg = changeMessage(week, group, done.outId, done.inId, ctx.players)
              if (await copyText(msg)) {
                setCopied(true)
              }
            }}
          >
            {copied ? 'Copied!' : 'Copy change message'}
          </Button>
          <Button size="sm" variant="ghost" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    )
  }

  const suggestions = outId ? suggestSubstitutes(week, group.id, outId, players, ctx) : []

  return (
    <div className="mt-3 space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
      <label className="flex items-center gap-2">
        <span className="whitespace-nowrap font-medium">Who can't make it?</span>
        <Select
          className="py-1"
          aria-label="Who can't make it"
          value={outId}
          onChange={(e) => setOutId(e.target.value)}
        >
          <option value="">Choose…</option>
          {group.playerIds.map((id) => (
            <option key={id} value={id}>
              {name(id)}
            </option>
          ))}
        </Select>
      </label>

      {outId && (
        <>
          {suggestions.length === 0 ? (
            <p className="text-slate-700">Nobody else has said they can make this session.</p>
          ) : (
            <div>
              <p className="mb-1 font-medium">Best replacements</p>
              <ul className="space-y-1">
                {suggestions.map((s, i) => (
                  <li
                    key={s.playerId}
                    className="flex items-center justify-between gap-2 rounded-md bg-white px-2 py-1.5"
                  >
                    <span>
                      <span className="font-medium">{name(s.playerId)}</span>
                      {i === 0 && <span className="ml-1 text-xs text-green-700">best fit</span>}
                      <span className="block text-xs text-slate-500">{s.reasons.join(' · ')}</span>
                    </span>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        replacePlayer(week.id, group.id, outId, s.playerId)
                        setDone({ outId, inId: s.playerId })
                      }}
                    >
                      Swap in
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              replacePlayer(week.id, group.id, outId, null)
              setDone({ outId, inId: null })
            }}
          >
            No replacement: play one short
          </Button>
        </>
      )}
      <div>
        <Button size="sm" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </div>
  )
}
