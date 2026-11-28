import { DATA_VERSION, DEFAULT_SETTINGS } from './constants'
import type { AppData, Gender, Player } from './types'

/** 29 fictional members for trying the app out. */
const SAMPLE: [string, Gender, number, boolean?][] = [
  ['Alex Carter', 'male', 5.5],
  ['Priya Shah', 'female', 4, true],
  ['Tom Hughes', 'male', 3],
  ['Grace Liu', 'female', 3.5, false],
  ['Ben Okafor', 'male', 6],
  ['Hannah Moore', 'female', 5, true],
  ['Sam Patel', 'unspecified', 4],
  ['Chris Evans', 'male', 2.5],
  ['Olivia Brown', 'female', 2, false],
  ['Dan Murphy', 'male', 4.5],
  ['Jess Walker', 'female', 4.5, true],
  ['Ryan Clarke', 'male', 3.5],
  ['Leo Martins', 'male', 5],
  ['Mia Johnson', 'female', 3, false],
  ['Jack Wilson', 'male', 4],
  ['Ella Davies', 'female', 6, true],
  ['Noah Turner', 'male', 1],
  ['Ruby Hall', 'female', 3.5, true],
  ['Harry Green', 'male', 5],
  ['Zara Ahmed', 'female', 4, false],
  ['Luke Baker', 'male', 3],
  ['Isla Wright', 'female', 1, false],
  ['Owen Price', 'male', 6.5],
  ['Freya King', 'female', 5.5, true],
  ['Max Scott', 'male', 3.5],
  ['Amy Young', 'female', 4.5, false],
  ['Josh Adams', 'male', 4],
  ['Lily Hill', 'female', 3, true],
  ['Ethan Ward', 'male', 2.5],
]

export function createSampleData(createId: () => string = () => crypto.randomUUID()): AppData {
  const now = new Date().toISOString()
  const players: Player[] = SAMPLE.map(([name, gender, skill, comfy]) => ({
    id: createId(),
    name,
    gender,
    skill,
    comfortableAsOnlyWoman: comfy ?? false,
    favours: 'none',
    prefers: [],
    avoids: [],
    gamesPerWeek: 1,
    active: true,
    createdAt: now,
  }))
  // A few example preferences so the features are visible in the demo.
  const byName = (n: string) => players.find((p) => p.name === n)!
  byName('Sam Patel').favours = 'americano'
  byName('Ruby Hall').favours = 'americano'
  byName('Owen Price').favours = 'doubles'
  byName('Priya Shah').prefers = [byName('Jess Walker').id]
  byName('Jess Walker').prefers = [byName('Priya Shah').id]
  byName('Tom Hughes').avoids = [byName('Luke Baker').id]
  byName('Alex Carter').gamesPerWeek = 2
  byName('Lily Hill').gamesPerWeek = 2
  return { version: DATA_VERSION, players, weeks: [], matches: [], settings: DEFAULT_SETTINGS }
}
