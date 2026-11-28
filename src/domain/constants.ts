import type { Settings } from './types'

/** v2: matches can have set scores and draws. v3: players can play several times a week. */
export const DATA_VERSION = 3

/** Most games a player can ask for in one week. */
export const MAX_GAMES_PER_WEEK = 3

export const SKILL_MIN = 1
export const SKILL_MAX = 7
export const SKILL_STEP = 0.5

/** Players at or below this assessed level count as beginners. */
export const BEGINNER_LEVEL = 1
/** Players at or above this assessed level can look after a beginner. */
export const EXPERIENCED_LEVEL = 2.5

const SKILL_LABELS: Record<number, string> = {
  1: 'New',
  2: 'Beginner',
  3: 'Improver',
  4: 'Intermediate',
  5: 'Advanced',
  6: 'Strong',
  7: 'Expert',
}

export function skillLabel(skill: number): string {
  return SKILL_LABELS[Math.floor(skill)] ?? 'Unknown'
}

export const DEFAULT_SETTINGS: Settings = {
  weights: {
    skill: 6,
    variety: 4,
    gender: 10,
    balance: 3,
    rivalry: 2,
    fairness: 5,
    mentor: 10,
    format: 4,
    social: 2,
  },
  allowAmericano: true,
  historyDecay: 0.7,
  resultsInfluence: 0.15,
  defaultSlots: ['Mon 17:30', 'Tue 17:30', 'Wed 17:30', 'Thu 17:30', 'Fri 17:30'],
  maxCourtsPerDay: 2,
  courtCost: 0,
}

/** Choices offered for the max-courts-per-day setting. */
export const MAX_COURTS_OPTIONS = [1, 2, 3, 4]
