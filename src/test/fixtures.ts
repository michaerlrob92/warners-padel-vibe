import { DATA_VERSION, DEFAULT_SETTINGS } from '@/domain/constants'
import type { AppData, Gender, Player, Week } from '@/domain/types'

let counter = 0
export const testId = () => `id-${++counter}`

export function makePlayer(overrides: Partial<Player> = {}): Player {
  const id = overrides.id ?? testId()
  return {
    id,
    name: overrides.name ?? `Player ${id}`,
    gender: 'male' as Gender,
    skill: 4,
    comfortableAsOnlyWoman: false,
    favours: 'none' as const,
    prefers: [],
    avoids: [],
    gamesPerWeek: 1,
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

export function makeWeek(overrides: Partial<Week> = {}): Week {
  return {
    id: overrides.id ?? testId(),
    date: '2026-06-01',
    slots: [{ id: 'slot-1', label: 'Mon 17:30' }],
    availability: {},
    groups: [],
    benched: [],
    status: 'planning',
    ...overrides,
  }
}

/** Everyone available for every slot of the week. */
export function allAvailable(week: Week, players: Player[]): Week {
  return {
    ...week,
    availability: Object.fromEntries(players.map((p) => [p.id, week.slots.map((s) => s.id)])),
  }
}

export function makeData(overrides: Partial<AppData> = {}): AppData {
  return {
    version: DATA_VERSION,
    players: [],
    weeks: [],
    matches: [],
    settings: DEFAULT_SETTINGS,
    ...overrides,
  }
}
