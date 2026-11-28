import { useState, type FormEvent } from 'react'
import { Button, Field, Input, Select } from '@/components/ui'
import {
  MAX_GAMES_PER_WEEK,
  SKILL_MAX,
  SKILL_MIN,
  SKILL_STEP,
  skillLabel,
} from '@/domain/constants'
import type { Favours, Gender } from '@/domain/types'
import { useAppStore, type NewPlayer } from '@/store/appStore'
import { PlayerPicker } from './PlayerPicker'

const skillOptions: number[] = []
for (let s = SKILL_MIN; s <= SKILL_MAX; s += SKILL_STEP) skillOptions.push(s)

const blankPlayer: NewPlayer = {
  name: '',
  gender: 'male',
  skill: 3,
  comfortableAsOnlyWoman: false,
  favours: 'none',
  prefers: [],
  avoids: [],
  gamesPerWeek: 1,
  active: true,
  notes: '',
}

export function PlayerForm({
  initial = blankPlayer,
  selfId,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: NewPlayer
  /** The player being edited, so they can't pick themselves. */
  selfId?: string
  submitLabel: string
  onSubmit: (value: NewPlayer) => void
  onCancel?: () => void
}) {
  const players = useAppStore((s) => s.players)
  const others = players
    .filter((p) => p.id !== selfId && p.active)
    .sort((a, b) => a.name.localeCompare(b.name))
  const [value, setValue] = useState<NewPlayer>(initial)
  const set = <K extends keyof NewPlayer>(k: K, v: NewPlayer[K]) =>
    setValue((p) => ({ ...p, [k]: v }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const name = value.name.trim()
    if (!name) return
    onSubmit({ ...value, name, notes: value.notes?.trim() || undefined })
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <Field label="Name">
        <Input
          required
          autoFocus
          value={value.name}
          onChange={(e) => set('name', e.target.value)}
          placeholder="e.g. Sam Smith"
        />
      </Field>
      <Field label="Level" hint="1 = brand new, 4 = solid intermediate, 7 = expert">
        <Select value={value.skill} onChange={(e) => set('skill', Number(e.target.value))}>
          {skillOptions.map((s) => (
            <option key={s} value={s}>
              {s.toFixed(1)} · {skillLabel(s)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Gender">
        <Select value={value.gender} onChange={(e) => set('gender', e.target.value as Gender)}>
          <option value="male">Man</option>
          <option value="female">Woman</option>
          <option value="unspecified">Prefer not to say</option>
        </Select>
      </Field>
      <div className="flex flex-col justify-end gap-2 pb-1">
        {value.gender === 'female' && (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-brand-700"
              checked={value.comfortableAsOnlyWoman}
              onChange={(e) => set('comfortableAsOnlyWoman', e.target.checked)}
            />
            Happy to be the only woman in a group of 4
          </label>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-brand-700"
            checked={value.active}
            onChange={(e) => set('active', e.target.checked)}
          />
          Active member
        </label>
      </div>
      <Field
        label="Favours"
        hint="Nudges who ends up in the americano when numbers don't split into 4s."
      >
        <Select value={value.favours} onChange={(e) => set('favours', e.target.value as Favours)}>
          <option value="none">No preference</option>
          <option value="doubles">Pairs (fixed group of 4)</option>
          <option value="americano">Americano (rotating partners)</option>
        </Select>
      </Field>
      <Field
        label="Games per week"
        hint="How many sessions they usually want. Change it for a single week on its Availability tab."
      >
        <Select
          value={value.gamesPerWeek}
          onChange={(e) => set('gamesPerWeek', Number(e.target.value))}
        >
          {Array.from({ length: MAX_GAMES_PER_WEEK }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n === 1 ? 'Once a week' : `Up to ${n} times a week`}
            </option>
          ))}
        </Select>
      </Field>
      <PlayerPicker
        label="Likes playing with"
        hint="A gentle nudge, not a guarantee."
        tone="green"
        options={others.filter((p) => !value.avoids.includes(p.id))}
        selected={value.prefers}
        onChange={(ids) => set('prefers', ids)}
      />
      <PlayerPicker
        label="Would rather avoid"
        hint="A gentle nudge, not a guarantee. Not shown to anyone else."
        tone="red"
        options={others.filter((p) => !value.prefers.includes(p.id))}
        selected={value.avoids}
        onChange={(ids) => set('avoids', ids)}
      />
      <div className="sm:col-span-2">
        <Field label="Notes (optional)">
          <Input value={value.notes ?? ''} onChange={(e) => set('notes', e.target.value)} />
        </Field>
      </div>
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit">{submitLabel}</Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  )
}
