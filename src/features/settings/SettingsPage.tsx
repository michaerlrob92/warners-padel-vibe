import { useRef, useState, type ChangeEvent } from 'react'
import { Alert, Button, Card, Input, PageHeader } from '@/components/ui'
import {
  BEGINNER_LEVEL,
  DEFAULT_SETTINGS,
  EXPERIENCED_LEVEL,
  MAX_COURTS_OPTIONS,
} from '@/domain/constants'
import type { Weights } from '@/domain/types'
import { toIsoDate } from '@/lib/dates'
import { selectData, useAppStore } from '@/store/appStore'
import { SlotListEditor } from '../weeks/SlotListEditor'

const weightInfo: { key: keyof Weights; label: string; help: string }[] = [
  {
    key: 'skill',
    label: 'Similar levels',
    help: 'Keep players of a similar level in the same group.',
  },
  {
    key: 'variety',
    label: 'Mix it up',
    help: 'Avoid putting people together who played together recently.',
  },
  {
    key: 'gender',
    label: 'Only-woman preference',
    help: "Avoid leaving a woman as the only woman in her group if she's said she'd rather not. 10 = treat as a hard rule.",
  },
  { key: 'balance', label: 'Even teams', help: 'Make the suggested 2 v 2 teams evenly matched.' },
  {
    key: 'rivalry',
    label: 'Avoid one-sided rematches',
    help: 'Avoid grouping players whose head-to-head record is very lopsided.',
  },
  {
    key: 'mentor',
    label: 'Look after beginners',
    help: `Put someone experienced (level ${EXPERIENCED_LEVEL}+) in any group with a beginner (level ${BEGINNER_LEVEL}). 10 = treat as a hard rule.`,
  },
  {
    key: 'format',
    label: 'Pairs vs americano preference',
    help: 'Put people who favour the americano in it, and keep those who favour pairs in groups of 4.',
  },
  {
    key: 'social',
    label: 'Likes / would rather avoid',
    help: 'Nudge people towards those they like playing with, and away from those they’d rather avoid. Kept low on purpose.',
  },
  {
    key: 'fairness',
    label: 'Fair sitting out',
    help: 'If someone must sit out, pick someone who hasn’t recently.',
  },
]

export function SettingsPage() {
  const settings = useAppStore((s) => s.settings)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const importData = useAppStore((s) => s.importData)
  const loadSample = useAppStore((s) => s.loadSample)
  const resetAll = useAppStore((s) => s.resetAll)
  const hasData = useAppStore((s) => s.players.length > 0 || s.weeks.length > 0)
  const fileRef = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState<{ tone: 'brand' | 'red'; text: string } | null>(null)

  const setWeight = (key: keyof Weights, value: number) =>
    updateSettings({ weights: { ...settings.weights, [key]: value } })

  const exportData = () => {
    const data = selectData(useAppStore.getState())
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `warners-padel-${toIsoDate(new Date())}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const onImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (hasData && !window.confirm('Importing replaces all current data. Continue?')) return
    try {
      importData(JSON.parse(await file.text()))
      setStatus({ tone: 'brand', text: `Imported ${file.name}.` })
    } catch (err) {
      console.error(err)
      setStatus({ tone: 'red', text: "That file isn't a valid Warners Padel export." })
    }
  }

  return (
    <>
      <PageHeader title="Settings" subtitle="Tune how groups are generated and manage your data." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="What matters when grouping"
          actions={
            <Button
              variant="ghost"
              size="sm"
              onClick={() => updateSettings({ weights: DEFAULT_SETTINGS.weights })}
            >
              Reset
            </Button>
          }
        >
          <div className="space-y-5">
            {weightInfo.map((w) => (
              <label key={w.key} className="block">
                <span className="flex items-center justify-between text-sm font-medium text-slate-800">
                  {w.label}
                  <span className="tabular-nums text-slate-500">{settings.weights[w.key]}</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={10}
                  step={1}
                  className="mt-1 w-full accent-brand-700"
                  value={settings.weights[w.key]}
                  onChange={(e) => setWeight(w.key, Number(e.target.value))}
                />
                <span className="block text-xs text-slate-500">{w.help}</span>
              </label>
            ))}
          </div>
        </Card>

        <div className="space-y-6">
          <Card title="Groups">
            <div className="space-y-5">
              <label className="flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 accent-brand-700"
                  checked={settings.allowAmericano}
                  onChange={(e) => updateSettings({ allowAmericano: e.target.checked })}
                />
                <span>
                  <span className="font-medium">Allow an americano (5–7 players)</span>
                  <span className="block text-xs text-slate-500">
                    When numbers don't split into 4s, the 1–3 left over join a group to make a
                    rotating americano of 5, 6 or 7 on one court, so nobody sits out. Turn off to
                    make groups of 4 only, with the rest sitting out.
                  </span>
                </span>
              </label>
              <label className="block text-sm">
                <span className="flex justify-between font-medium">
                  History memory
                  <span className="tabular-nums text-slate-500">
                    {Math.round(settings.historyDecay * 100)}%
                  </span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={0.95}
                  step={0.05}
                  className="mt-1 w-full accent-brand-700"
                  value={settings.historyDecay}
                  onChange={(e) => updateSettings({ historyDecay: Number(e.target.value) })}
                />
                <span className="block text-xs text-slate-500">
                  How much a week still counts one week later. Higher = longer memory for “who
                  played with whom”.
                </span>
              </label>
              <label className="block text-sm">
                <span className="flex justify-between font-medium">
                  Results influence
                  <span className="tabular-nums text-slate-500">
                    {settings.resultsInfluence.toFixed(2)}
                  </span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={0.5}
                  step={0.05}
                  className="mt-1 w-full accent-brand-700"
                  value={settings.resultsInfluence}
                  onChange={(e) => updateSettings({ resultsInfluence: Number(e.target.value) })}
                />
                <span className="block text-xs text-slate-500">
                  How much each recorded win/loss nudges a player's effective level (0 = ignore
                  results). Capped at ±1.5 from their assessed level.
                </span>
              </label>
              <div>
                <span className="mb-1 block text-sm font-medium">
                  Default sessions for new weeks
                </span>
                <SlotListEditor
                  labels={settings.defaultSlots}
                  onChange={(defaultSlots) => updateSettings({ defaultSlots })}
                />
              </div>
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Court cost per session (£)</span>
                <Input
                  type="number"
                  min={0}
                  step={0.5}
                  inputMode="decimal"
                  className="max-w-32"
                  value={settings.courtCost || ''}
                  placeholder="0"
                  onChange={(e) =>
                    updateSettings({ courtCost: Math.max(0, Number(e.target.value) || 0) })
                  }
                />
                <span className="mt-1 block text-xs text-slate-500">
                  Price of one court for one session. Each group splits it, pays the booker, and you
                  can tick off who's paid. Leave at 0 to hide costs.
                </span>
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Max courts per day</span>
                <select
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={settings.maxCourtsPerDay}
                  onChange={(e) => updateSettings({ maxCourtsPerDay: Number(e.target.value) })}
                >
                  {MAX_COURTS_OPTIONS.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
                <span className="mt-1 block text-xs text-slate-500">
                  The generator works out how many courts each day needs from who's available, but
                  never more than this.
                </span>
              </label>
            </div>
          </Card>

          <Card title="Your data">
            <p className="mb-3 text-sm text-slate-600">
              Data is saved in this browser only. Export a backup regularly, or to move it to
              another computer.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={exportData}>
                Export backup
              </Button>
              <Button variant="secondary" onClick={() => fileRef.current?.click()}>
                Import backup
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={onImport}
              />
              <Button
                variant="secondary"
                onClick={() => {
                  if (
                    !hasData ||
                    window.confirm('Replace all current data with 29 sample players?')
                  ) {
                    loadSample()
                    setStatus({ tone: 'brand', text: 'Loaded 29 sample players.' })
                  }
                }}
              >
                Load sample data
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  if (
                    window.confirm('Delete ALL players, weeks and results? This cannot be undone.')
                  ) {
                    resetAll()
                    setStatus({ tone: 'brand', text: 'All data cleared.' })
                  }
                }}
              >
                Reset everything
              </Button>
            </div>
            {status && (
              <div className="mt-3">
                <Alert tone={status.tone}>{status.text}</Alert>
              </div>
            )}
          </Card>
        </div>
      </div>
    </>
  )
}
