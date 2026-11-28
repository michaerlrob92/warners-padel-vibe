import { z } from 'zod'
import { DATA_VERSION, DEFAULT_SETTINGS, MAX_GAMES_PER_WEEK } from './constants'
import type { AppData } from './types'

/** Runtime validation for persisted / imported data. Mirrors `types.ts`. */
const team = z.tuple([z.string(), z.string()])

export const playerSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  gender: z.enum(['female', 'male', 'unspecified']),
  skill: z.number().min(1).max(7),
  comfortableAsOnlyWoman: z.boolean(),
  favours: z.enum(['none', 'doubles', 'americano']).default('none'),
  prefers: z.array(z.string()).default([]),
  avoids: z.array(z.string()).default([]),
  gamesPerWeek: z.number().int().min(1).max(MAX_GAMES_PER_WEEK).default(1),
  active: z.boolean(),
  notes: z.string().optional(),
  createdAt: z.string(),
})

const groupSchema = z.object({
  id: z.string(),
  slotId: z.string(),
  format: z.enum(['doubles', 'americano']),
  playerIds: z.array(z.string()),
  teams: z.tuple([team, team]).optional(),
  rounds: z
    .array(z.object({ teams: z.tuple([team, team]), resting: z.array(z.string()) }))
    .optional(),
  bookerId: z.string().optional(),
  locked: z.boolean().optional(),
  courtCost: z.number().min(0).optional(),
  paidIds: z.array(z.string()).optional(),
})

const weekSchema = z.object({
  id: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slots: z.array(z.object({ id: z.string(), label: z.string() })),
  availability: z.record(z.string(), z.array(z.string())),
  groups: z.array(groupSchema),
  gamesWanted: z.record(z.string(), z.number().int().min(1).max(MAX_GAMES_PER_WEEK)).optional(),
  benched: z.array(z.string()),
  status: z.enum(['planning', 'confirmed']),
  generatedAt: z.string().optional(),
})

const matchSchema = z.object({
  id: z.string(),
  weekId: z.string(),
  groupId: z.string(),
  teamA: team,
  teamB: team,
  sets: z.array(z.tuple([z.number().int().min(0), z.number().int().min(0)])).optional(),
  scoreA: z.number().int().min(0).optional(),
  scoreB: z.number().int().min(0).optional(),
  winner: z.enum(['A', 'B', 'draw']),
  recordedAt: z.string(),
})

const weight = z.number().min(0).max(10)

const settingsSchema = z.object({
  weights: z.object({
    skill: weight,
    variety: weight,
    gender: weight,
    balance: weight,
    rivalry: weight,
    fairness: weight,
    mentor: weight.default(DEFAULT_SETTINGS.weights.mentor),
    format: weight.default(DEFAULT_SETTINGS.weights.format),
    social: weight.default(DEFAULT_SETTINGS.weights.social),
  }),
  allowAmericano: z.boolean(),
  historyDecay: z.number().min(0).max(1),
  resultsInfluence: z.number().min(0).max(1),
  defaultSlots: z.array(z.string()),
  maxCourtsPerDay: z.number().int().min(1).default(DEFAULT_SETTINGS.maxCourtsPerDay),
  courtCost: z.number().min(0).default(DEFAULT_SETTINGS.courtCost),
  lastBackupAt: z.string().optional(),
  backupSnoozedUntil: z.string().optional(),
})

export const appDataSchema = z.object({
  // Older exports (v1) are a subset of v2, so they're accepted and upgraded on parse.
  version: z
    .union([z.literal(1), z.literal(2), z.literal(DATA_VERSION)])
    .transform(() => DATA_VERSION),
  players: z.array(playerSchema),
  weeks: z.array(weekSchema),
  matches: z.array(matchSchema),
  settings: settingsSchema.default(DEFAULT_SETTINGS),
})

export function parseAppData(input: unknown): AppData {
  return appDataSchema.parse(input) as AppData
}
