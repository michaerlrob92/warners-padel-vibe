/**
 * Core domain types. These are plain serialisable data: everything in AppData
 * is persisted to localStorage and round-trips through JSON export/import.
 * If you change a shape here, update `schema.ts` and bump `DATA_VERSION`.
 */

export type Gender = 'female' | 'male' | 'unspecified'

/** Which format a player would rather play, if they have a preference. */
export type Favours = 'none' | 'doubles' | 'americano'

export interface Player {
  id: string
  name: string
  gender: Gender
  /** Organiser-assessed level, 1 (new) to 7 (expert) in 0.5 steps. */
  skill: number
  /** Only meaningful for women: OK being the only woman in a group. */
  comfortableAsOnlyWoman: boolean
  /** Preferred format: a fixed group of 4, or the rotating americano. */
  favours: Favours
  /** Player ids they'd like to be grouped with (a gentle nudge, not a rule). */
  prefers: string[]
  /** Player ids they'd rather not be grouped with (a gentle nudge, not a rule). */
  avoids: string[]
  /** How many sessions they usually want to play each week (1 = once). */
  gamesPerWeek: number
  /** Inactive players are hidden from availability but kept for history. */
  active: boolean
  notes?: string
  createdAt: string
}

/** A session within a week, e.g. "Mon 17:30". */
export interface Slot {
  id: string
  label: string
}

export type GroupFormat = 'doubles' | 'americano'

export type Team = [string, string]

export interface AmericanoRound {
  teams: [Team, Team]
  resting: string[]
}

export interface Group {
  id: string
  slotId: string
  format: GroupFormat
  playerIds: string[]
  /** Suggested starting teams for a doubles group. */
  teams?: [Team, Team]
  /** Rotation schedule for a 5–7 player americano. */
  rounds?: AmericanoRound[]
  /** Who books the court for this group. */
  bookerId?: string
  /** Kept exactly as-is when the week is regenerated. */
  locked?: boolean
  /** Court price (£) saved when the week was confirmed, so later price changes don't rewrite history. */
  courtCost?: number
  /** Players who've paid the booker their share. */
  paidIds?: string[]
}

/** Games in one set: [team A, team B]. */
export type SetScore = [number, number]

export interface Match {
  id: string
  weekId: string
  groupId: string
  teamA: Team
  teamB: Team
  /** Pairs matches: set scores, best of 3 (the third set is sometimes not played). */
  sets?: SetScore[]
  /** Total games for each team (americano rounds, or the sum of the sets). */
  scoreA?: number
  scoreB?: number
  /** 'draw' when it's one set all, the third wasn't played, and games are level. */
  winner: 'A' | 'B' | 'draw'
  recordedAt: string
}

/**
 * planning:  availability being collected / groups being drafted
 * confirmed: groups are locked and count towards history
 */
export type WeekStatus = 'planning' | 'confirmed'

export interface Week {
  id: string
  /** ISO date (yyyy-mm-dd) the week is for. */
  date: string
  slots: Slot[]
  /** playerId -> slotIds they can make. Missing/empty = not available. */
  availability: Record<string, string[]>
  groups: Group[]
  /** playerId -> games wanted this week, overriding the player's usual `gamesPerWeek`. */
  gamesWanted?: Record<string, number>
  /** Available players who couldn't get any game (days full, or too few on their day). */
  benched: string[]
  status: WeekStatus
  generatedAt?: string
}

/** Each weight is a 0-10 multiplier on a cost term in `scoring.ts`. */
export interface Weights {
  /** Keep players of similar level together. */
  skill: number
  /** Avoid repeating recent groupings. */
  variety: number
  /** Respect "not comfortable as the only woman". */
  gender: number
  /** Make the suggested teams evenly matched. */
  balance: number
  /** Avoid re-matching lopsided head-to-heads. */
  rivalry: number
  /** Spread sitting out fairly. */
  fairness: number
  /** Put an experienced player in any group with a beginner (level 1). */
  mentor: number
  /** Respect who favours doubles vs americano. */
  format: number
  /** Respect "prefer to play with" / "avoid" choices. */
  social: number
}

export interface Settings {
  weights: Weights
  allowAmericano: boolean
  /** 0..1: how much a week still counts each week later (variety/fairness memory). */
  historyDecay: number
  /** How strongly recorded results adjust a player's rating (0 = ignore). */
  resultsInfluence: number
  defaultSlots: string[]
  /** Most courts the generator may book in one session (it works out how many are needed). */
  maxCourtsPerDay: number
  /** Price of one court for one session in £ (0 = don't track costs). */
  courtCost: number
  /** When the data was last exported as a backup (ISO). */
  lastBackupAt?: string
  /** Don't show the backup reminder before this time (ISO). */
  backupSnoozedUntil?: string
}

export interface AppData {
  version: number
  players: Player[]
  weeks: Week[]
  matches: Match[]
  settings: Settings
}
