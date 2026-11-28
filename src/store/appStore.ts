import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { DATA_VERSION, DEFAULT_SETTINGS } from '@/domain/constants'
import { buildScoringContext } from '@/domain/context'
import { replacePlayer, swapPlayers, type Spot } from '@/domain/edit'
import { generateGroups } from '@/domain/generator'
import { createSampleData } from '@/domain/sampleData'
import { parseAppData } from '@/domain/schema'
import type { AppData, Match, Player, Settings, Slot, Week } from '@/domain/types'
import { downloadBackup } from '@/lib/backup'
import { createId } from '@/lib/id'

export const STORAGE_KEY = 'warners-padel'

export type NewPlayer = Omit<Player, 'id' | 'createdAt'>
export type NewMatch = Omit<Match, 'id' | 'recordedAt'>

interface Actions {
  addPlayer(input: NewPlayer): string
  updatePlayer(id: string, patch: Partial<NewPlayer>): void
  /** Deletes a player only if they have no confirmed history; returns false otherwise. */
  deletePlayer(id: string): boolean

  createWeek(date: string, slotLabels: string[]): string
  deleteWeek(id: string): void
  setSlots(weekId: string, slots: Slot[]): void
  setAvailability(weekId: string, playerId: string, slotIds: string[]): void
  /** Games a player wants this week; pass undefined to go back to their usual number. */
  setGamesWanted(weekId: string, playerId: string, games: number | undefined): void
  replaceAvailability(weekId: string, availability: Record<string, string[]>): void
  /** Apply parsed replies: sets each listed player's days (and games, if given). */
  importAvailability(
    weekId: string,
    replies: { playerId: string; slotIds: string[]; games?: number }[],
  ): void
  generate(weekId: string, seed?: number): void
  clearGroups(weekId: string): void
  swap(weekId: string, a: Spot, b: Spot): void
  /** Someone dropped out: replace them (or play one short with `inId` null). Allowed after confirming. */
  replacePlayer(weekId: string, groupId: string, outId: string, inId: string | null): void
  /** Change who books the court for a group (allowed after confirming too). */
  setBooker(weekId: string, groupId: string, playerId: string): void
  /** Keep (or release) a group when regenerating. */
  toggleLock(weekId: string, groupId: string): void
  /** Mark a player as having paid (or not) the booker for a group. */
  togglePaid(weekId: string, groupId: string, playerId: string): void
  confirmWeek(weekId: string): void
  reopenWeek(weekId: string): void

  addMatch(input: NewMatch): void
  deleteMatch(id: string): void

  updateSettings(patch: Partial<Settings>): void
  /** Download a backup and remember when. */
  exportBackup(): void
  /** Hide the backup reminder for a few days. */
  snoozeBackupReminder(days: number): void
  importData(raw: unknown): void
  loadSample(): void
  resetAll(): void
}

export type AppState = AppData & Actions

const emptyData = (): AppData => ({
  version: DATA_VERSION,
  players: [],
  weeks: [],
  matches: [],
  settings: DEFAULT_SETTINGS,
})

const mapWeek = (weeks: Week[], id: string, f: (w: Week) => Week) =>
  weeks.map((w) => (w.id === id ? f(w) : w))

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...emptyData(),

      addPlayer(input) {
        const id = createId()
        set((s) => ({
          players: [...s.players, { ...input, id, createdAt: new Date().toISOString() }],
        }))
        return id
      },
      updatePlayer(id, patch) {
        set((s) => ({ players: s.players.map((p) => (p.id === id ? { ...p, ...patch } : p)) }))
      },
      deletePlayer(id) {
        const s = get()
        const inHistory =
          s.weeks.some(
            (w) =>
              w.status === 'confirmed' &&
              (w.groups.some((g) => g.playerIds.includes(id)) || w.benched.includes(id)),
          ) || s.matches.some((m) => [...m.teamA, ...m.teamB].includes(id))
        if (inHistory) return false
        set({
          players: s.players
            .filter((p) => p.id !== id)
            .map((p) => ({
              ...p,
              prefers: p.prefers.filter((x) => x !== id),
              avoids: p.avoids.filter((x) => x !== id),
            })),
          weeks: s.weeks.map((w) => {
            const availability = { ...w.availability }
            delete availability[id]
            return { ...w, availability }
          }),
        })
        return true
      },

      createWeek(date, slotLabels) {
        const id = createId()
        const week: Week = {
          id,
          date,
          slots: slotLabels.map((label) => ({ id: createId(), label })),
          availability: {},
          groups: [],
          benched: [],
          status: 'planning',
        }
        set((s) => ({ weeks: [...s.weeks, week] }))
        return id
      },
      deleteWeek(id) {
        set((s) => ({
          weeks: s.weeks.filter((w) => w.id !== id),
          matches: s.matches.filter((m) => m.weekId !== id),
        }))
      },
      setSlots(weekId, slots) {
        const ids = new Set(slots.map((s) => s.id))
        set((s) => ({
          weeks: mapWeek(s.weeks, weekId, (w) => ({
            ...w,
            slots,
            availability: Object.fromEntries(
              Object.entries(w.availability).map(([p, sl]) => [p, sl.filter((x) => ids.has(x))]),
            ),
            groups: w.groups.filter((g) => ids.has(g.slotId)),
          })),
        }))
      },
      setGamesWanted(weekId, playerId, games) {
        set((s) => ({
          weeks: mapWeek(s.weeks, weekId, (w) => {
            const gamesWanted = { ...w.gamesWanted }
            if (games === undefined) delete gamesWanted[playerId]
            else gamesWanted[playerId] = games
            return { ...w, gamesWanted }
          }),
        }))
      },
      setAvailability(weekId, playerId, slotIds) {
        set((s) => ({
          weeks: mapWeek(s.weeks, weekId, (w) => ({
            ...w,
            availability: { ...w.availability, [playerId]: slotIds },
          })),
        }))
      },
      importAvailability(weekId, replies) {
        set((s) => ({
          weeks: mapWeek(s.weeks, weekId, (w) => {
            const availability = { ...w.availability }
            const gamesWanted = { ...w.gamesWanted }
            for (const r of replies) {
              availability[r.playerId] = r.slotIds
              if (r.games) gamesWanted[r.playerId] = r.games
            }
            return { ...w, availability, gamesWanted }
          }),
        }))
      },
      replaceAvailability(weekId, availability) {
        set((s) => ({ weeks: mapWeek(s.weeks, weekId, (w) => ({ ...w, availability })) }))
      },
      generate(weekId, seed) {
        const s = get()
        const week = s.weeks.find((w) => w.id === weekId)
        if (!week || week.status === 'confirmed') return
        const ctx = buildScoringContext(s, week.date)
        const result = generateGroups(
          { week, players: s.players, ctx, settings: s.settings },
          { seed: seed ?? Math.floor(Math.random() * 2 ** 31), createId },
        )
        set({
          weeks: mapWeek(s.weeks, weekId, (w) => ({
            ...w,
            groups: result.groups,
            benched: result.benched,
            generatedAt: new Date().toISOString(),
          })),
        })
      },
      clearGroups(weekId) {
        set((s) => ({
          weeks: mapWeek(s.weeks, weekId, (w) => ({
            ...w,
            groups: [],
            benched: [],
            generatedAt: undefined,
          })),
          matches: s.matches.filter((m) => m.weekId !== weekId),
        }))
      },
      replacePlayer(weekId, groupId, outId, inId) {
        const s = get()
        const week = s.weeks.find((w) => w.id === weekId)
        if (!week) return
        const ctx = buildScoringContext(s, week.date)
        set({
          weeks: mapWeek(s.weeks, weekId, (w) => replacePlayer(w, groupId, outId, inId, ctx)),
        })
      },
      swap(weekId, a, b) {
        const s = get()
        const week = s.weeks.find((w) => w.id === weekId)
        if (!week || week.status === 'confirmed') return
        const ctx = buildScoringContext(s, week.date)
        set({ weeks: mapWeek(s.weeks, weekId, (w) => swapPlayers(w, a, b, ctx)) })
      },
      setBooker(weekId, groupId, playerId) {
        set((s) => ({
          weeks: mapWeek(s.weeks, weekId, (w) => ({
            ...w,
            groups: w.groups.map((g) =>
              g.id === groupId && g.playerIds.includes(playerId) ? { ...g, bookerId: playerId } : g,
            ),
          })),
        }))
      },
      togglePaid(weekId, groupId, playerId) {
        set((s) => ({
          weeks: mapWeek(s.weeks, weekId, (w) => ({
            ...w,
            groups: w.groups.map((g) => {
              if (g.id !== groupId) return g
              const paid = new Set(g.paidIds ?? [])
              if (paid.has(playerId)) paid.delete(playerId)
              else paid.add(playerId)
              return { ...g, paidIds: [...paid] }
            }),
          })),
        }))
      },
      toggleLock(weekId, groupId) {
        set((s) => ({
          weeks: mapWeek(s.weeks, weekId, (w) => ({
            ...w,
            groups: w.groups.map((g) => (g.id === groupId ? { ...g, locked: !g.locked } : g)),
          })),
        }))
      },
      confirmWeek(weekId) {
        set((s) => ({
          weeks: mapWeek(s.weeks, weekId, (w) => ({
            ...w,
            status: 'confirmed',
            groups: w.groups.map((g) => ({ ...g, courtCost: g.courtCost ?? s.settings.courtCost })),
          })),
        }))
      },
      reopenWeek(weekId) {
        set((s) => ({ weeks: mapWeek(s.weeks, weekId, (w) => ({ ...w, status: 'planning' })) }))
      },

      addMatch(input) {
        set((s) => ({
          matches: [
            ...s.matches,
            { ...input, id: createId(), recordedAt: new Date().toISOString() },
          ],
        }))
      },
      deleteMatch(id) {
        set((s) => ({ matches: s.matches.filter((m) => m.id !== id) }))
      },

      exportBackup() {
        downloadBackup(selectData(get()))
        set((s) => ({ settings: { ...s.settings, lastBackupAt: new Date().toISOString() } }))
      },
      snoozeBackupReminder(days) {
        const until = new Date(Date.now() + days * 86_400_000).toISOString()
        set((s) => ({ settings: { ...s.settings, backupSnoozedUntil: until } }))
      },
      updateSettings(patch) {
        set((s) => ({ settings: { ...s.settings, ...patch } }))
      },
      importData(raw) {
        set(parseAppData(raw))
      },
      loadSample() {
        set(createSampleData(createId))
      },
      resetAll() {
        set(emptyData())
      },
    }),
    {
      name: STORAGE_KEY,
      version: DATA_VERSION,
      storage: createJSONStorage(() => localStorage),
      // v1 -> v2 -> v3 only added optional/defaulted fields (set scores, draws, games per
      // week), so the stored state is valid as-is. `merge` below validates it and stamps the current version.
      migrate: (persisted) => persisted as AppData,
      partialize: (s): AppData => ({
        version: s.version,
        players: s.players,
        weeks: s.weeks,
        matches: s.matches,
        settings: s.settings,
      }),
      // Validate what comes out of storage; fall back to empty data if it's corrupt.
      merge: (persisted, current) => {
        if (!persisted) return current
        try {
          return { ...current, ...parseAppData(persisted) }
        } catch (err) {
          console.error('Stored data failed validation; starting fresh.', err)
          return current
        }
      },
    },
  ),
)

/** Snapshot of just the data (no actions), e.g. for export or scoring. */
export function selectData(s: AppState): AppData {
  return {
    version: s.version,
    players: s.players,
    weeks: s.weeks,
    matches: s.matches,
    settings: s.settings,
  }
}
